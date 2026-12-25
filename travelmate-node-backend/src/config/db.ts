import { Pool, PoolConfig } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DB_URL || process.env.DATABASE_URL || '';

const isLocalConnection =
  !connectionString ||
  connectionString.includes('localhost') ||
  connectionString.includes('127.0.0.1');

const shouldUseSsl =
  process.env.DB_SSL === 'true' ||
  (process.env.DB_SSL !== 'false' && !isLocalConnection);

const poolConfig: PoolConfig = {
  connectionString: connectionString || undefined,
  ssl: shouldUseSsl ? { rejectUnauthorized: false } : false,
  max: Number(process.env.DB_POOL_MAX || 5),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
};

const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

export const isDatabaseConfigured = (): boolean => Boolean(connectionString);

export const query = (text: string, params?: unknown[]) => pool.query(text, params);

export const checkDatabaseHealth = async (): Promise<{
  configured: boolean;
  connected: boolean;
  error?: string;
}> => {
  if (!connectionString) {
    return { configured: false, connected: false, error: 'DB_URL / DATABASE_URL not set' };
  }
  try {
    await pool.query('SELECT 1');
    return { configured: true, connected: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown database error';
    return { configured: true, connected: false, error: message };
  }
};

export default pool;
