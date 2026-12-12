import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import mysql from 'mysql2/promise';

config({ path: fileURLToPath(new URL('../../../../.env', import.meta.url)) });

export const DATABASE_URL = process.env.DATABASE_URL ?? 'mysql://estate:estate@127.0.0.1:3307/estate';

export function createPool() {
  return mysql.createPool({ uri: DATABASE_URL, connectionLimit: 5, multipleStatements: true, dateStrings: true });
}
