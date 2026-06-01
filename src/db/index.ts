import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.js';

const connectionString = process.env.DATABASE_URL || 'postgres://postgres:password@localhost:5432/rental_pipeline';

export const pool = new pg.Pool({
  connectionString,
});

export const db = drizzle(pool, { schema });
export type DbType = typeof db;
