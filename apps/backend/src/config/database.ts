import mysql, { type Pool, type PoolOptions } from 'mysql2/promise';
import { env } from './env';
import { logger } from '../utils/logger';

let pool: Pool | null = null;

const poolOptions: PoolOptions = {
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: env.db.connectionLimit,
  queueLimit: 0,
  namedPlaceholders: true,
  decimalNumbers: true,
};

/** Lazily create and return the shared connection pool. */
export function getPool(): Pool {
  if (!pool) {
    pool = mysql.createPool(poolOptions);
    logger.info(
      `MySQL pool created for ${env.db.host}:${env.db.port}/${env.db.database}`,
    );
  }
  return pool;
}

/** Verify the database is reachable; used at boot. */
export async function assertDatabaseConnection(): Promise<void> {
  const connection = await getPool().getConnection();
  try {
    await connection.ping();
    logger.info('Database connection verified.');
  } finally {
    connection.release();
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
