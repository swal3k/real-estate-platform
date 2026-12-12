import type { FastifyInstance } from 'fastify';
import type { Pool } from 'mysql2/promise';
import { z } from 'zod';
import { Preferences, type RecommendationsResponse } from '@estate/shared';
import { reasonsFor } from '../search/reasons.js';
import { search } from '../search/service.js';

const Body = z.object({ preferences: Preferences, limit: z.number().int().min(1).max(12).default(6) });

/**
 * The saved profile is the query: same search (with loosening when nothing fits), best-match order,
 * plus a short "why" for each offer. No account needed: the profile lives in the browser and is sent here.
 */
export async function recommendationsRoutes(app: FastifyInstance, { pool }: { pool: Pool }) {
  app.post('/api/recommendations', async (req, reply): Promise<RecommendationsResponse | void> => {
    const body = Body.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'invalid_body', issues: body.error.issues });
    const { preferences, limit } = body.data;
    const { items, total, resolution } = await search(pool, preferences, 'relevance', 1, limit);
    return { items: items.map((l) => ({ ...l, reasons: reasonsFor(l, preferences, resolution) })), total, resolution };
  });
}
