import Fastify from 'fastify';
import { createPool } from './db/pool.js';
import { interpretRoutes } from './routes/interpret.js';
import { listingsRoutes } from './routes/listings.js';
import { recommendationsRoutes } from './routes/recommendations.js';

const pool = createPool();
const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } });

app.get('/api/health', async () => {
  await pool.query('SELECT 1');
  return { ok: true };
});
await app.register(listingsRoutes, { pool });
await app.register(interpretRoutes, { pool });
await app.register(recommendationsRoutes, { pool });

const port = Number(process.env.API_PORT ?? 3101);
await app.listen({ port, host: '127.0.0.1' });

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  });
}
