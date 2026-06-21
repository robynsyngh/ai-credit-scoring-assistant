import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { env } from '../config/env';
import { logger } from '../utils/logger';

// Resolved relative to this file (apps/backend/src/scripts) up to the repo root.
const MIGRATIONS_DIR = path.resolve(__dirname, '../../../../database/migrations');

/**
 * Apply all .sql migration files in order. Connects without a database first so
 * it can create the schema, then switches into it. Idempotent migrations
 * (CREATE TABLE IF NOT EXISTS) make this safe to re-run.
 */
async function migrate(): Promise<void> {
  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.db.database}\`
       CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await connection.query(`USE \`${env.db.database}\``);

    const files = (await readdir(MIGRATIONS_DIR))
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const sql = await readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
      logger.info(`Applying migration: ${file}`);
      await connection.query(sql);
    }

    logger.info(`Applied ${files.length} migration(s).`);
  } finally {
    await connection.end();
  }
}

migrate().catch((err) => {
  logger.error('Migration failed', {
    message: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
