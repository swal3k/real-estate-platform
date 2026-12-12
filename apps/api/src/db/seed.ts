/** Loads the committed seed/listings.sql into the database (run `npm run migrate` first). */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createPool } from './pool.js';
import type { CountRow } from './rows.js';

const sql = await readFile(fileURLToPath(new URL('../../../../seed/listings.sql', import.meta.url)), 'utf8');
const pool = createPool();
await pool.query(sql);
const [[row]] = await pool.query<CountRow[]>('SELECT COUNT(*) AS n FROM listings');
console.log(`seeded: ${row?.n ?? 0} listings`);
await pool.end();
