/** Applies plain .sql files from ./migrations in name order, once each. */
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { RowDataPacket } from 'mysql2/promise';
import { createPool } from './pool.js';

const dir = fileURLToPath(new URL('./migrations', import.meta.url));

const pool = createPool();
await pool.query(
  'CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(255) PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
);
const [rows] = await pool.query<RowDataPacket[]>('SELECT name FROM schema_migrations');
const applied = new Set(rows.map((r) => r.name));

for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
  if (applied.has(file)) continue;
  await pool.query(await readFile(`${dir}/${file}`, 'utf8'));
  await pool.query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
  console.log(`applied ${file}`);
}
await pool.end();
