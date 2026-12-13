import type { FastifyInstance } from 'fastify';
import type { Pool } from 'mysql2/promise';
import { z } from 'zod';
import { ListingsQuery, queryToPreferences, type ListingsResponse } from '@estate/shared';
import { getListing, getListingsByIds } from '../search/repository.js';
import { search } from '../search/service.js';

export async function listingsRoutes(app: FastifyInstance, { pool }: { pool: Pool }) {
  app.get('/api/listings', async (req, reply): Promise<ListingsResponse | void> => {
    const parsed = ListingsQuery.safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_query', issues: parsed.error.issues });
    const q = parsed.data;
    const preferences = queryToPreferences(q);
    const { items, total, resolution } = await search(pool, preferences, q.sort, q.page, q.pageSize);
    return { items, total, page: q.page, pageSize: q.pageSize, preferences, resolution };
  });

  // Saved offers: up to 50 ids in one request ("?ids=3,17,42"), instead of one request per offer.
  const BatchQuery = z.object({
    ids: z
      .string()
      .transform((v) => [...new Set(v.split(',').filter(Boolean).map(Number))])
      .pipe(z.array(z.number().int().positive()).min(1).max(50)),
  });
  app.get('/api/listings/batch', async (req, reply) => {
    const parsed = BatchQuery.safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_ids' });
    return { items: await getListingsByIds(pool, parsed.data.ids) };
  });

  app.get('/api/listings/:id', async (req, reply) => {
    const id = z.coerce
      .number()
      .int()
      .positive()
      .safeParse((req.params as { id: string }).id);
    if (!id.success) return reply.code(400).send({ error: 'invalid_id' });
    const listing = await getListing(pool, id.data);
    if (!listing) return reply.code(404).send({ error: 'not_found' });
    return listing;
  });
}
