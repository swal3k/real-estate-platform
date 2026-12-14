import { describe, expect, it } from 'vitest';
import { createModelBudget } from './budget.js';

const clock = (start = Date.UTC(2026, 11, 14, 12)) => {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
};

describe('createModelBudget', () => {
  it('lets one client make the per-minute number of calls, then refuses until the minute has passed', () => {
    const c = clock();
    const budget = createModelBudget({ perClientPerMinute: 2, perDay: 100, now: c.now });
    expect(budget.take('a')).toBe(true);
    expect(budget.take('a')).toBe(true);
    expect(budget.take('a')).toBe(false);
    c.advance(61_000);
    expect(budget.take('a')).toBe(true);
  });

  it('counts clients separately', () => {
    const budget = createModelBudget({ perClientPerMinute: 1, perDay: 100, now: clock().now });
    expect(budget.take('a')).toBe(true);
    expect(budget.take('b')).toBe(true);
    expect(budget.take('a')).toBe(false);
  });

  it('stops everyone at the daily cap and starts again the next UTC day', () => {
    const c = clock();
    const budget = createModelBudget({ perClientPerMinute: 10, perDay: 2, now: c.now });
    expect(budget.take('a')).toBe(true);
    expect(budget.take('b')).toBe(true);
    expect(budget.take('c')).toBe(false);
    c.advance(24 * 60 * 60 * 1000);
    expect(budget.take('c')).toBe(true);
  });

  it('does not use the daily budget on refused calls', () => {
    const c = clock();
    const budget = createModelBudget({ perClientPerMinute: 1, perDay: 2, now: c.now });
    expect(budget.take('a')).toBe(true);
    expect(budget.take('a')).toBe(false);
    expect(budget.take('a')).toBe(false);
    expect(budget.take('b')).toBe(true);
  });
});
