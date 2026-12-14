/**
 * Caps how often the model is called, so a shared URL or a script cannot run up the Claude bill.
 * Over a cap the search is not refused: the rule reader answers instead, as it does without a key.
 * In memory and per process, which is enough for one API instance; several instances would need a shared store.
 */
export interface ModelBudgetOptions {
  /** Model calls one client (IP) may make in any 60 seconds. */
  perClientPerMinute: number;
  /** Model calls for everyone per UTC day: the ceiling on daily spend. */
  perDay: number;
  now?: () => number;
}

export interface ModelBudget {
  /** Uses one call from the budget; false means "answer with rules". */
  take(client: string): boolean;
}

const MAX_TRACKED_CLIENTS = 10_000;

export function createModelBudget({ perClientPerMinute, perDay, now = Date.now }: ModelBudgetOptions): ModelBudget {
  const recent = new Map<string, number[]>();
  let day = '';
  let usedToday = 0;

  return {
    take(client) {
      const t = now();
      const today = new Date(t).toISOString().slice(0, 10);
      if (today !== day) {
        day = today;
        usedToday = 0;
        recent.clear();
      }
      if (usedToday >= perDay) return false;

      const hits = (recent.get(client) ?? []).filter((at) => at > t - 60_000);
      if (hits.length >= perClientPerMinute) {
        recent.set(client, hits);
        return false;
      }
      if (recent.size >= MAX_TRACKED_CLIENTS && !recent.has(client)) recent.clear();
      hits.push(t);
      recent.set(client, hits);
      usedToday += 1;
      return true;
    },
  };
}
