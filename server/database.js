const { Pool } = require('pg');

let pool;

async function checkDatabase() {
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
  await pool.query('SELECT 1');
}

module.exports = { checkDatabase };
