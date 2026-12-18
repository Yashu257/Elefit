import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.resolve(__dirname, 'schema.sql');

function shouldUseSsl(connectionString) {
  if (!connectionString) return false;
  if (process.env.DATABASE_SSL === 'false') return false;
  if (process.env.DATABASE_SSL === 'true') return true;
  // Default: disable SSL for localhost/127.0.0.1 dev, enable for Render / remote hosts
  return !/@(localhost|127\.0\.0\.1)(:|\/)/i.test(connectionString);
}

let pool = null;

export function getPool() {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) return null;

  pool = new Pool({
    connectionString,
    ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : false,
    max: Number(process.env.PG_POOL_MAX || 10),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  pool.on('error', (err) => {
    console.error('[pg] Unexpected idle client error:', err.message);
  });

  return pool;
}

export async function initDatabaseSchema() {
  const activePool = getPool();
  if (!activePool) {
    console.warn('[pg] DATABASE_URL not configured — feedback PostgreSQL endpoints will return 503.');
    return false;
  }

  const ddl = fs.readFileSync(SCHEMA_PATH, 'utf8');
  await activePool.query(ddl);
  console.log('[pg] Feedback schema verified / initialized.');
  return true;
}

export async function checkDatabaseHealth() {
  const activePool = getPool();
  if (!activePool) return { configured: false, connected: false };
  try {
    await activePool.query('SELECT 1');
    return { configured: true, connected: true };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      error: err instanceof Error ? err.message : 'Connection failed',
    };
  }
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
