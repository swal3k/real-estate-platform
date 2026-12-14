/**
 * npm run eval: measures the two places where AI decides something.
 *  1. Monthly cost extraction: 15 hand-labelled offers, AI-enriched data vs the portal fields alone.
 *  2. Search interpretation: 10 sentences, model reading vs the rule-based fallback.
 * Prints a table and writes eval/results.md. Part 2 calls the model (cost ~$0.01) when a key is configured.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import '../db/pool.js'; // loads .env
import { findKnownPlace } from '../geo/places.js';
import { readByAi, toInterpretation } from '../interpret/interpret.js';
import { readByRules } from '../interpret/rules.js';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const jsonl = (f: string) =>
  readFileSync(root + f, 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l));
type Rec = {
  sourceId: string;
  totalMonthlyPln: number | null;
  depositPln: number | null;
  utilitiesIncluded: boolean | null;
  utilitiesPln: number | null;
  qualityFlags?: string[];
};

const out: string[] = [];
const log = (s = '') => {
  console.log(s);
  out.push(s);
};
const pct = (a: number, b: number) => `${a}/${b} (${Math.round((100 * a) / b)}%)`;

// ---------- 1. Monthly cost ----------
const gold = JSON.parse(readFileSync(root + 'eval/offers.json', 'utf8')).offers as {
  sourceId: string;
  knownMonthly: number;
  complete: boolean;
  deposit: number | null;
}[];
// data/*.jsonl are local pipeline outputs (not committed). When they exist, refresh a small committed snapshot of the
// 15 labelled offers, so the eval also runs from a fresh clone.
const SNAPSHOT = 'eval/offers-snapshot.json';
const pickFields = ({ sourceId, totalMonthlyPln, depositPln, utilitiesIncluded, utilitiesPln, qualityFlags }: Rec): Rec => ({
  sourceId,
  totalMonthlyPln,
  depositPln,
  utilitiesIncluded,
  utilitiesPln,
  qualityFlags,
});
const ids = new Set(gold.map((g) => g.sourceId));
let snap: { portal: Rec[]; enriched: Rec[] };
if (existsSync(root + 'data/enriched.jsonl') && existsSync(root + 'data/normalized.jsonl')) {
  snap = {
    portal: jsonl('data/normalized.jsonl')
      .filter((r: Rec) => ids.has(r.sourceId))
      .map(pickFields),
    enriched: jsonl('data/enriched.jsonl')
      .filter((r: Rec) => ids.has(r.sourceId))
      .map(pickFields),
  };
  writeFileSync(root + SNAPSHOT, JSON.stringify(snap, null, 1) + '\n');
} else {
  snap = JSON.parse(readFileSync(root + SNAPSHOT, 'utf8'));
}
const byId = (rows: Rec[]) => new Map(rows.map((r) => [r.sourceId, r]));
const enriched = byId(snap.enriched);
const portal = byId(snap.portal);
const complete = (r: Rec) =>
  r.utilitiesIncluded === true || r.utilitiesPln !== null || (r.qualityFlags ?? []).includes('admin_fee_is_utilities');

function scoreCost(data: Map<string, Rec>) {
  let total = 0,
    completeRight = 0,
    falseComplete = 0,
    deposit = 0,
    depositGold = 0;
  const misses: string[] = [];
  for (const g of gold) {
    const r = data.get(g.sourceId)!;
    if (r.totalMonthlyPln === g.knownMonthly) total++;
    else misses.push(`${g.sourceId}: ${r.totalMonthlyPln} vs ${g.knownMonthly}`);
    if (complete(r) === g.complete) completeRight++;
    if (complete(r) && !g.complete) falseComplete++;
    if (g.deposit !== null) {
      depositGold++;
      if (r.depositPln === g.deposit) deposit++;
    }
  }
  return { total, completeRight, falseComplete, deposit, depositGold, misses };
}
const p = scoreCost(portal);
const e = scoreCost(enriched);
log('## 1. Full monthly cost (15 hand-labelled rent offers)\n');
log('| | Portal fields only | Portal + AI enrichment |');
log('|---|---|---|');
log(`| Monthly total matches the label | ${pct(p.total, 15)} | ${pct(e.total, 15)} |`);
log(`| "Complete or not" matches the label | ${pct(p.completeRight, 15)} | ${pct(e.completeRight, 15)} |`);
log(`| Claims complete when it is not (worst error) | ${p.falseComplete} | ${e.falseComplete} |`);
log(`| Deposit matches (where the text states one) | ${pct(p.deposit, p.depositGold)} | ${pct(e.deposit, e.depositGold)} |`);
log(`\nMisses with AI: ${e.misses.join('; ') || 'none'}\n`);

// ---------- 2. Interpretation ----------
type Expect = Record<string, unknown>;
const queries = JSON.parse(readFileSync(root + 'eval/queries.json', 'utf8')).queries as { text: string; expect: Expect }[];

function scoreReading(r: ReturnType<typeof toInterpretation>, expect: Expect) {
  const pr = r.preferences as Record<string, unknown>;
  const wrong: string[] = [];
  for (const [k, want] of Object.entries(expect)) {
    // near is scored as the app shows it: a known place (WEiTI, AGH…) is replaced by its name before the search.
    const near = r.preferences.near?.label ?? null;
    const got: unknown =
      k === 'clarify' ? r.clarify !== null : k === 'near' ? near && (findKnownPlace(near)?.name ?? near) : (pr[k] ?? null);
    let ok: boolean;
    if (k === 'near') ok = typeof got === 'string' && got.toLowerCase().includes(String(want));
    else if (Array.isArray(want)) ok = JSON.stringify([...((got as string[]) ?? [])].sort()) === JSON.stringify([...want].sort());
    else ok = got === want;
    if (!ok) wrong.push(`${k}=${JSON.stringify(got)}`);
  }
  return { fields: Object.keys(expect).length, right: Object.keys(expect).length - wrong.length, wrong };
}

const hasKey = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE);
const rows: string[] = [];
const sum = { ai: { f: 0, r: 0, q: 0, ms: 0 }, rules: { f: 0, r: 0, q: 0 } };
let aiAvailable = true;
for (const q of queries) {
  const rules = scoreReading(toInterpretation(readByRules(q.text), 'rules'), q.expect);
  sum.rules.f += rules.fields;
  sum.rules.r += rules.right;
  sum.rules.q += rules.wrong.length === 0 ? 1 : 0;
  let aiCell = 'n/a';
  if (aiAvailable) {
    try {
      const t = performance.now();
      const reading = await readByAi(q.text);
      sum.ai.ms += performance.now() - t;
      if (!reading) throw new Error('no reading');
      const ai = scoreReading(toInterpretation(reading, 'ai'), q.expect);
      sum.ai.f += ai.fields;
      sum.ai.r += ai.right;
      sum.ai.q += ai.wrong.length === 0 ? 1 : 0;
      aiCell = ai.wrong.length ? `${ai.right}/${ai.fields}: ${ai.wrong.join(', ')}` : `${ai.right}/${ai.fields}`;
    } catch (err) {
      aiAvailable = false;
      aiCell = `skipped (${hasKey ? (err as Error).message.slice(0, 60) : 'no API key'})`;
    }
  }
  const rulesCell = rules.wrong.length ? `${rules.right}/${rules.fields}: ${rules.wrong.join(', ')}` : `${rules.right}/${rules.fields}`;
  rows.push(`| ${q.text} | ${aiCell} | ${rulesCell} |`);
}
log(`## 2. Reading a search sentence (${queries.length} queries)\n`);
log('| Query | Model | Rules (fallback) |');
log('|---|---|---|');
rows.forEach((r) => log(r));
log(`| **Fields right** | **${aiAvailable ? pct(sum.ai.r, sum.ai.f) : 'n/a'}** | **${pct(sum.rules.r, sum.rules.f)}** |`);
log(`| **Queries fully right** | **${aiAvailable ? pct(sum.ai.q, queries.length) : 'n/a'}** | **${pct(sum.rules.q, queries.length)}** |`);
if (aiAvailable) log(`\nModel latency: ${Math.round(sum.ai.ms / queries.length)} ms per query on average.`);

writeFileSync(
  root + 'eval/results.md',
  `# Eval results\n\nGenerated by \`npm run eval\` on ${new Date().toISOString().slice(0, 10)}.\n\n${out.join('\n')}\n`,
);
console.log('\nWritten to eval/results.md');
process.exit(0);
