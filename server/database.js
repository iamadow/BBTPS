const { Pool } = require('pg');

let pool;
let schemaReady;

function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Database is not configured');
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 2,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000
    });
    pool.on('error', () => console.error('An idle database connection was lost'));
  }
  return pool;
}

async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getPool();
      await db.query(`CREATE TABLE IF NOT EXISTS shop_data (
        id integer PRIMARY KEY CHECK (id = 1),
        data jsonb NOT NULL,
        version bigint NOT NULL DEFAULT 1,
        migration_completed boolean NOT NULL DEFAULT false
      )`);
      await db.query(
        `INSERT INTO shop_data (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING`,
        [JSON.stringify({ products: [], customers: [], credits: [], entries: [], sales: [], settings: {} })]
      );
    })().catch(error => {
      schemaReady = undefined;
      throw error;
    });
  }
  await schemaReady;
}

async function checkDatabase() {
  await getPool().query('SELECT 1');
}

async function readShopData() {
  await ensureSchema();
  const result = await getPool().query('SELECT data, version FROM shop_data WHERE id = 1');
  return { data: result.rows[0].data, version: Number(result.rows[0].version) };
}

async function writeShopData(data, expectedVersion) {
  await ensureSchema();
  const result = await getPool().query(
    `UPDATE shop_data SET data = $1::jsonb, version = version + 1
     WHERE id = 1 AND version = $2 RETURNING version`,
    [JSON.stringify(data), expectedVersion]
  );
  return result.rowCount ? Number(result.rows[0].version) : null;
}

async function migrateShopData(data) {
  await ensureSchema();
  const db = getPool();
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query('SELECT data, version, migration_completed FROM shop_data WHERE id = 1 FOR UPDATE');
    const existing = current.rows[0].data;
    const isEmpty = ['products', 'customers', 'credits', 'entries', 'sales']
      .every(key => Array.isArray(existing[key]) && existing[key].length === 0);
    if (!isEmpty || current.rows[0].migration_completed) {
      await client.query('ROLLBACK');
      return null;
    }
    const updated = await client.query(
      `UPDATE shop_data SET data = $1::jsonb, version = version + 1, migration_completed = true
       WHERE id = 1 RETURNING version`,
      [JSON.stringify(data)]
    );
    await client.query('COMMIT');
    return Number(updated.rows[0].version);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { checkDatabase, migrateShopData, readShopData, writeShopData };
