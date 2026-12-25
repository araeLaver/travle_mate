import { Pool, PoolConfig } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Normalizes PostgreSQL connection configuration so both standard Node URLs
 * (postgresql://user:pass@host:5432/db) and legacy Spring Boot JDBC secrets
 * (DB_URL=jdbc:postgresql://host:5432/db + DB_USERNAME + DB_PASSWORD) work seamlessly.
 */
export function buildPoolConfig(env: NodeJS.ProcessEnv = process.env): {
  configured: boolean;
  config: PoolConfig;
} {
  const rawUrl = (env.DB_URL || env.DATABASE_URL || '').trim();
  const dbUser = (env.DB_USERNAME || env.PGUSER || '').trim();
  const dbPassword = env.DB_PASSWORD || env.PGPASSWORD || '';

  if (!rawUrl) {
    return {
      configured: false,
      config: {
        max: Number(env.DB_POOL_MAX || 5),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      },
    };
  }

  // Strip Spring JDBC prefix if present (e.g. "jdbc:postgresql://...")
  const normalizedUrl = rawUrl.replace(/^jdbc:/i, '');

  let parsed: URL | null = null;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    parsed = null;
  }

  const host = parsed?.hostname || '';
  const isLocalConnection =
    !host || host === 'localhost' || host === '127.0.0.1' || host === '::1';

  const sslMode = parsed?.searchParams.get('sslmode')?.toLowerCase();
  const shouldUseSsl =
    env.DB_SSL === 'true'
      ? true
      : env.DB_SSL === 'false' || sslMode === 'disable'
        ? false
        : !isLocalConnection;

  const baseConfig: PoolConfig = {
    ssl: shouldUseSsl ? { rejectUnauthorized: false } : false,
    max: Number(env.DB_POOL_MAX || 5),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };

  if (parsed) {
    const database = parsed.pathname.replace(/^\//, '') || undefined;
    const user = parsed.username ? decodeURIComponent(parsed.username) : dbUser || undefined;
    const password = parsed.password ? decodeURIComponent(parsed.password) : dbPassword || undefined;

    return {
      configured: true,
      config: {
        ...baseConfig,
        host,
        port: parsed.port ? Number(parsed.port) : 5432,
        database,
        user,
        password,
      },
    };
  }

  return {
    configured: true,
    config: {
      ...baseConfig,
      connectionString: normalizedUrl,
      ...(dbUser ? { user: dbUser } : {}),
      ...(dbPassword ? { password: dbPassword } : {}),
    },
  };
}

const { configured: dbConfigured, config: poolConfig } = buildPoolConfig();

const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

export const isDatabaseConfigured = (): boolean => dbConfigured;

export const query = (text: string, params?: unknown[]) => pool.query(text, params);

export const checkDatabaseHealth = async (): Promise<{
  configured: boolean;
  connected: boolean;
  error?: string;
}> => {
  if (!dbConfigured) {
    return { configured: false, connected: false, error: 'DB_URL / DATABASE_URL not set' };
  }
  try {
    await pool.query('SELECT 1');
    return { configured: true, connected: true };
  } catch (err) {
    let message = 'Unknown database error';
    if (err instanceof AggregateError && err.errors?.length) {
      message = err.errors.map((e: any) => e?.message || String(e)).join('; ');
    } else if (err instanceof Error) {
      message = err.message || (err as any).code || err.name;
    }
    return { configured: true, connected: false, error: message };
  }
};

export default pool;
