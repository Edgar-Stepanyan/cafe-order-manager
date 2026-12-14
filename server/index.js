import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { randomUUID } from 'node:crypto';
import { pool, initializeDatabase } from './db.js';
import { calculateOrderTotal, snapshotOrderItems } from './orderService.js';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json({ limit: '100kb' }));

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function mapMenuItem(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    price: Number(row.price),
    available: row.available,
  };
}

function mapOrderItem(row) {
  return {
    id: row.id,
    menuItemId: row.menu_item_id,
    name: row.name,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
  };
}

function mapOrder(row, items) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    notes: row.notes,
    status: row.status,
    items,
    total: Number(row.total),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

async function getMenu(db = pool) {
  const result = await db.query('SELECT * FROM menu_items ORDER BY id');
  return result.rows.map(mapMenuItem);
}

async function getItemsForOrder(orderId, db = pool) {
  const result = await db.query(
    'SELECT * FROM order_items WHERE order_id = $1 ORDER BY id',
    [orderId],
  );
  return result.rows.map(mapOrderItem);
}

async function getOrderById(orderId, db = pool) {
  const result = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  if (result.rowCount === 0) return null;
  const items = await getItemsForOrder(orderId, db);
  return mapOrder(result.rows[0], items);
}

async function insertOrderItems(db, orderId, items) {
  for (const item of items) {
    await db.query(
      `INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [item.id, orderId, item.menuItemId, item.name, item.quantity, item.unitPrice],
    );
  }
}

app.get('/api/health', asyncRoute(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', service: 'cafe-order-manager-api', database: 'connected' });
}));

app.get('/api/menu', asyncRoute(async (_req, res) => {
  res.json(await getMenu());
}));

// Menu price changes affect future additions/orders, not existing order snapshots.
app.patch('/api/menu/:id', asyncRoute(async (req, res) => {
  const currentResult = await pool.query('SELECT * FROM menu_items WHERE id = $1', [req.params.id]);
  if (currentResult.rowCount === 0) {
    return res.status(404).json({ message: 'Ուտեստը չի գտնվել։' });
  }

  const current = currentResult.rows[0];
  let price = Number(current.price);
  let available = current.available;

  if (req.body.price !== undefined) {
    price = Number(req.body.price);
    if (!Number.isFinite(price) || price <= 0 || price > 1_000_000) {
      return res.status(400).json({ message: 'Գինը պետք է լինի դրական թիվ։' });
    }
    price = Math.round(price);
  }
  if (req.body.available !== undefined) available = Boolean(req.body.available);

  const updated = await pool.query(
    `UPDATE menu_items SET price = $1, available = $2 WHERE id = $3 RETURNING *`,
    [price, available, req.params.id],
  );
  res.json(mapMenuItem(updated.rows[0]));
}));

app.get('/api/orders', asyncRoute(async (_req, res) => {
  const orderResult = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
  if (orderResult.rows.length === 0) return res.json([]);

  const ids = orderResult.rows.map((row) => row.id);
  const itemResult = await pool.query(
    'SELECT * FROM order_items WHERE order_id = ANY($1::text[]) ORDER BY id',
    [ids],
  );
  const itemsByOrder = new Map();
  for (const row of itemResult.rows) {
    const items = itemsByOrder.get(row.order_id) ?? [];
    items.push(mapOrderItem(row));
    itemsByOrder.set(row.order_id, items);
  }

  res.json(orderResult.rows.map((row) => mapOrder(row, itemsByOrder.get(row.id) ?? [])));
}));

app.get('/api/orders/:id', asyncRoute(async (req, res) => {
  const order = await getOrderById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Պատվերը չի գտնվել։' });
  res.json(order);
}));

app.post('/api/orders', asyncRoute(async (req, res) => {
  const customerName = String(req.body.customerName ?? '').trim();
  const notes = String(req.body.notes ?? '').trim();
  if (customerName.length < 2 || customerName.length > 80) {
    return res.status(400).json({ message: 'Հաճախորդի անունը պետք է պարունակի 2-ից 80 նիշ։' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const menu = await getMenu(client);
    let items;
    try {
      // Confirmation-time snapshot: prices are read from the database menu now.
      items = snapshotOrderItems(menu, req.body.items);
    } catch (error) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: error.message });
    }

    const now = new Date();
    const order = {
      id: randomUUID(),
      orderNumber: String(Date.now()).slice(-7),
      customerName,
      notes,
      status: 'new',
      items,
      total: calculateOrderTotal(items),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    await client.query(
      `INSERT INTO orders (id, order_number, customer_name, notes, status, total, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [order.id, order.orderNumber, order.customerName, order.notes, order.status, order.total, now, now],
    );
    await insertOrderItems(client, order.id, items);
    await client.query('COMMIT');
    res.status(201).json(order);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}));

app.patch('/api/orders/:id', asyncRoute(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const orderResult = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (orderResult.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Պատվերը չի գտնվել։' });
    }

    const currentRow = orderResult.rows[0];
    const previousItems = await getItemsForOrder(req.params.id, client);
    const allowedStatuses = ['new', 'preparing', 'ready', 'cancelled'];
    let customerName = currentRow.customer_name;
    let notes = currentRow.notes;
    let status = currentRow.status;
    let items = previousItems;
    let total = Number(currentRow.total);

    if (req.body.status !== undefined) {
      if (!allowedStatuses.includes(req.body.status)) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Պատվերի կարգավիճակը սխալ է։' });
      }
      status = req.body.status;
    }
    if (req.body.customerName !== undefined) {
      customerName = String(req.body.customerName).trim();
      if (customerName.length < 2 || customerName.length > 80) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Հաճախորդի անունը պետք է պարունակի 2-ից 80 նիշ։' });
      }
    }
    if (req.body.notes !== undefined) notes = String(req.body.notes).trim();

    if (req.body.items !== undefined) {
      try {
        const menu = await getMenu(client);
        // Existing items keep their saved price; only newly added items get today's menu price.
        items = snapshotOrderItems(menu, req.body.items, previousItems);
      } catch (error) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: error.message });
      }
      total = calculateOrderTotal(items);
      await client.query('DELETE FROM order_items WHERE order_id = $1', [req.params.id]);
      await insertOrderItems(client, req.params.id, items);
    }

    const now = new Date();
    const updatedResult = await client.query(
      `UPDATE orders
       SET customer_name = $1, notes = $2, status = $3, total = $4, updated_at = $5
       WHERE id = $6
       RETURNING *`,
      [customerName, notes, status, total, now, req.params.id],
    );
    await client.query('COMMIT');
    res.json(mapOrder(updatedResult.rows[0], items));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}));

app.delete('/api/orders/:id', asyncRoute(async (req, res) => {
  const result = await pool.query('DELETE FROM orders WHERE id = $1 RETURNING id', [req.params.id]);
  if (result.rowCount === 0) return res.status(404).json({ message: 'Պատվերը չի գտնվել։' });
  res.json({ message: 'Պատվերը ջնջված է։', id: result.rows[0].id });
}));

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: 'Սերվերի ներքին սխալ։ Փորձեք կրկին։' });
});

try {
  await initializeDatabase();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cafe API is running on port ${PORT}; PostgreSQL is connected.`);
  });
} catch (error) {
  console.error('Failed to start the API server:', error);
  process.exit(1);
}
