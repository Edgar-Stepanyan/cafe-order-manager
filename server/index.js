import express from 'express';
import cors from 'cors';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { calculateOrderTotal, snapshotOrderItems } from './orderService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
const dataFile = path.join(dataDir, 'db.json');
const seedFile = path.join(__dirname, 'seed.json');
const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json({ limit: '100kb' }));

async function readDb() {
  try {
    const raw = await fs.readFile(dataFile, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await fs.mkdir(dataDir, { recursive: true });
    await fs.copyFile(seedFile, dataFile);
    return JSON.parse(await fs.readFile(dataFile, 'utf8'));
  }
}

async function writeDb(db) {
  const tempFile = `${dataFile}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tempFile, dataFile);
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'cafe-order-manager-api' });
});

app.get('/api/menu', asyncRoute(async (_req, res) => {
  const db = await readDb();
  res.json(db.menu);
}));

// Ճաշացանկի գնի փոփոխությունը ազդում է միայն ապագա պատվերների վրա։
app.patch('/api/menu/:id', asyncRoute(async (req, res) => {
  const db = await readDb();
  const item = db.menu.find((entry) => entry.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Ուտեստը չի գտնվել։' });

  if (req.body.price !== undefined) {
    const price = Number(req.body.price);
    if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
      return res.status(400).json({ message: 'Գինը պետք է լինի դրական թիվ։' });
    }
    item.price = Math.round(price);
  }
  if (req.body.available !== undefined) item.available = Boolean(req.body.available);

  await writeDb(db);
  res.json(item);
}));

app.get('/api/orders', asyncRoute(async (_req, res) => {
  const db = await readDb();
  const orders = [...db.orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(orders);
}));

app.get('/api/orders/:id', asyncRoute(async (req, res) => {
  const db = await readDb();
  const order = db.orders.find((entry) => entry.id === req.params.id);
  if (!order) return res.status(404).json({ message: 'Պատվերը չի գտնվել։' });
  res.json(order);
}));

app.post('/api/orders', asyncRoute(async (req, res) => {
  const customerName = String(req.body.customerName ?? '').trim();
  const notes = String(req.body.notes ?? '').trim();
  if (customerName.length < 2 || customerName.length > 80) {
    return res.status(400).json({ message: 'Հաճախորդի անունը պետք է պարունակի 2-ից 80 նիշ։' });
  }

  const db = await readDb();
  let items;
  try {
    // Սա է հաստատման պահը․ վերցվում են սերվերի ճաշացանկի ընթացիկ գները։
    items = snapshotOrderItems(db.menu, req.body.items);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  const order = {
    id: randomUUID(),
    orderNumber: String(Date.now()).slice(-7),
    customerName,
    notes,
    status: 'new',
    items,
    total: calculateOrderTotal(items),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.orders.push(order);
  await writeDb(db);
  res.status(201).json(order);
}));

app.patch('/api/orders/:id', asyncRoute(async (req, res) => {
  const db = await readDb();
  const order = db.orders.find((entry) => entry.id === req.params.id);
  if (!order) return res.status(404).json({ message: 'Պատվերը չի գտնվել։' });

  const allowedStatuses = ['new', 'preparing', 'ready', 'cancelled'];
  if (req.body.status !== undefined) {
    if (!allowedStatuses.includes(req.body.status)) {
      return res.status(400).json({ message: 'Պատվերի կարգավիճակը սխալ է։' });
    }
    order.status = req.body.status;
  }
  if (req.body.customerName !== undefined) {
    const name = String(req.body.customerName).trim();
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ message: 'Հաճախորդի անունը պետք է պարունակի 2-ից 80 նիշ։' });
    }
    order.customerName = name;
  }
  if (req.body.notes !== undefined) order.notes = String(req.body.notes).trim();

  if (req.body.items !== undefined) {
    try {
      // Քանակը փոխելիս հին գինը պահպանվում է։ Նոր ավելացված ուտեստը
      // ստանում է ավելացման պահին գործող գինը։
      order.items = snapshotOrderItems(db.menu, req.body.items, order.items);
      order.total = calculateOrderTotal(order.items);
    } catch (error) {
      return res.status(400).json({ message: error.message });
    }
  }

  order.updatedAt = new Date().toISOString();
  await writeDb(db);
  res.json(order);
}));

app.delete('/api/orders/:id', asyncRoute(async (req, res) => {
  const db = await readDb();
  const index = db.orders.findIndex((entry) => entry.id === req.params.id);
  if (index === -1) return res.status(404).json({ message: 'Պատվերը չի գտնվել։' });
  const [deleted] = db.orders.splice(index, 1);
  await writeDb(db);
  res.json({ message: 'Պատվերը ջնջված է։', id: deleted.id });
}));

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: 'Սերվերի ներքին սխալ։ Փորձեք կրկին։' });
});

app.listen(PORT, () => {
  console.log(`Cafe API is running at http://localhost:${PORT}`);
});
