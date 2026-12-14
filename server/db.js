import 'dotenv/config';
import pg from 'pg';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing. Add it to your local .env file or hosting environment variables.');
}

// Neon provides an SSL-enabled connection string. pg reads sslmode=require from it.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error);
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedFile = path.join(__dirname, 'seed.json');

export async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS menu_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      price INTEGER NOT NULL CHECK (price > 0),
      available BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      total INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      menu_item_id TEXT NOT NULL,
      name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99),
      unit_price INTEGER NOT NULL CHECK (unit_price > 0)
    );

    CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders(created_at DESC);
  `);

  const countResult = await pool.query('SELECT COUNT(*)::int AS count FROM menu_items');
  if (countResult.rows[0].count === 0) {
    const seed = JSON.parse(await fs.readFile(seedFile, 'utf8'));
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const item of seed.menu ?? []) {
        await client.query(
          `INSERT INTO menu_items (id, name, description, category, price, available)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO NOTHING`,
          [item.id, item.name, item.description ?? '', item.category ?? '', item.price, item.available !== false],
        );
      }
      await client.query('COMMIT');
      console.log(`Seeded ${seed.menu?.length ?? 0} menu items into PostgreSQL.`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
