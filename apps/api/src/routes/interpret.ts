import type { FastifyInstance } from 'fastify';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import type { Interpretation } from '@estate/shared';
import { interpret } from '../interpret/interpret.js';
import { percentile } from '../search/service.js';

interface PriceLevelRow extends RowDataPacket {
  transaction: string;
  property_type: string;
  city: string | null;
  v: string | number;
}

const InterpretBody = z.object({ text: z.string().trim().min(2).max(500) });

/** Partial updates of one search event; together they give the success metric (see README). */
const EventPatch = z
  .object({
    resultCount: z.number().int().min(0).optional(),
    openedListingId: z.number().int().positive().optional(),
    openedRank: z.number().int().min(1).max(255).optional(),
    editedChips: z.literal(true).optional(),
  })
  .strict();

export async function interpretRoutes(app: FastifyInstance, { pool }: { pool: Pool }) {
  app.post('/api/interpret', async (req, reply): Promise<Interpretation | void> => {
    const body = InterpretBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'invalid_body', issues: body.error.issues });
    const result = await interpret(pool, body.data.text, req.log, req.ip);
    const [ins] = await pool.query<ResultSetHeader>('INSERT INTO search_events (text, preferences, result_count) VALUES (?, ?, 0)', [
      body.data.text,
      JSON.stringify(result.preferences),
    ]);
    return { ...result, eventId: ins.insertId };
  });

  app.patch('/api/search-events/:id', async (req, reply) => {
    const id = z.coerce
      .number()
      .int()
      .positive()
      .safeParse((req.params as { id: string }).id);
    const patch = EventPatch.safeParse(req.body);
    if (!id.success || !patch.success) return reply.code(400).send({ error: 'invalid_event' });
    const p = patch.data;
    const sets: string[] = [];
    const params: unknown[] = [];
    const set = (sql: string, value: unknown) => {
      sets.push(sql);
      params.push(value);
    };
    if (p.resultCount !== undefined) set('result_count = ?', p.resultCount);
    // Only the first opened offer is recorded: it measures the ranking.
    if (p.openedListingId !== undefined) set('opened_listing_id = COALESCE(opened_listing_id, ?)', p.openedListingId);
    if (p.openedRank !== undefined) set('opened_rank = COALESCE(opened_rank, ?)', p.openedRank);
    if (p.editedChips) sets.push('edited_chips = TRUE');
    if (sets.length) await pool.query(`UPDATE search_events SET ${sets.join(', ')} WHERE id = ?`, [...params, id.data]);
    return reply.code(204).send();
  });

  /** What "cheap" means per segment right now: the 33rd percentile the search uses. */
  app.get('/api/stats/price-levels', async () => {
    const [rows] = await pool.query<PriceLevelRow[]>(
      `SELECT transaction, property_type, city, IF(transaction = 'RENT', total_monthly_pln, price_per_m2) AS v
       FROM listings WHERE IF(transaction = 'RENT', total_monthly_pln, price_per_m2) IS NOT NULL ORDER BY v`,
    );
    const groups = new Map<string, { transaction: string; propertyType: string; city: string | null; values: number[] }>();
    for (const r of rows) {
      const k = `${r.transaction}|${r.property_type}|${r.city}`;
      const group = groups.get(k) ?? { transaction: r.transaction, propertyType: r.property_type, city: r.city, values: [] };
      group.values.push(Number(r.v));
      groups.set(k, group);
    }
    return [...groups.values()].map(({ values, ...g }) => ({
      ...g,
      metric: g.transaction === 'RENT' ? 'monthly' : 'per_m2',
      offers: values.length,
      cheapUpTo: percentile(values, 1 / 3),
      median: percentile(values, 1 / 2),
    }));
  });
}
