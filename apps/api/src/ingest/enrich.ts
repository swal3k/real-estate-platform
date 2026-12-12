/**
 * Stage 4 — enrich (optional, needs ANTHROPIC_API_KEY or an `ant auth login` profile).
 *
 * Runs once at import time, not per search: a description is read by Claude Haiku 5.5 into a fixed
 * schema (structured output, validated with zod). Results are cached by a hash of the input, so
 * re-running the pipeline costs nothing unless a description or the prompt changes.
 * Without credentials the stage is skipped and the app works on portal data alone.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { NormalizedListing } from '@estate/shared';
import '../db/pool.js'; // loads .env
import { applyEnrichment, Enrichment } from './enrichment.js';
import { ENRICHED_FILE } from './load.js';
import { NORMALIZED_FILE } from './normalize.js';

const MODEL = 'claude-haiku-5-5';
const PROMPT_VERSION = 'v1';
const CONCURRENCY = 5;
const CACHE_DIR = fileURLToPath(new URL('../../../../data/enrich-cache', import.meta.url));

const SYSTEM = `You extract facts from Polish real-estate listings for a search engine used by students and young renters.

Rules:
- Use only what the description states. If something is not stated, return null (or an empty list). Never estimate amounts.
- Features: true if the text says the flat has it / it is allowed, false if the text says it does not / is not allowed, null if not mentioned.
  "students_welcome" is true only if the text explicitly welcomes or targets students.
- utilities_included is true only if the text says media/utilities (electricity, gas, water, heating) are included in the price the tenant pays.
  "Czynsz administracyjny" alone is the building admin fee, not utilities.
- Neighbourhood tags only for things the text mentions (e.g. park nearby → green, metro/tram stop nearby → good_transport, university nearby → near_university).
- conflicts: compare the description with the STRUCTURED FIELDS block and list concrete contradictions (e.g. "Text says 3rd floor, field says 2"). Do not list missing information.
- summary: two short neutral sentences in English. No adjectives like "stunning" or "unique".`;

function promptFor(l: NormalizedListing): string {
  const fields = {
    transaction: l.transaction,
    type: l.propertyType,
    price_pln: l.pricePln,
    admin_fee_pln: l.adminFeePln,
    area_m2: l.areaM2,
    rooms: l.rooms,
    floor: l.floor,
    district: l.district,
  };
  return `STRUCTURED FIELDS (from the portal):\n${JSON.stringify(fields)}\n\nTITLE: ${l.title}\n\nDESCRIPTION:\n${l.descriptionClean}`;
}

const cacheKey = (l: NormalizedListing) =>
  createHash('sha256')
    .update(`${MODEL}|${PROMPT_VERSION}|${SYSTEM}|${promptFor(l)}`)
    .digest('hex')
    .slice(0, 24);

async function enrichOne(client: Anthropic, l: NormalizedListing): Promise<Enrichment | null> {
  const file = join(CACHE_DIR, `${l.sourceId}-${cacheKey(l)}.json`);
  try {
    return Enrichment.parse(JSON.parse(await readFile(file, 'utf8')));
  } catch {
    /* not cached yet */
  }

  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    system: SYSTEM,
    output_config: { effort: 'low', format: zodOutputFormat(Enrichment) },
    messages: [{ role: 'user', content: promptFor(l) }],
  });
  if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens' || !response.parsed_output) {
    console.warn(`\n  no enrichment for ${l.sourceId}: stop_reason=${response.stop_reason}`);
    return null;
  }
  await writeFile(file, JSON.stringify(response.parsed_output, null, 1));
  return response.parsed_output;
}

/** Account-level problems (no credentials, invalid key, no credits) stop the whole stage instead of failing 100 times. */
const isAuthProblem = (err: unknown) =>
  err instanceof Anthropic.AuthenticationError ||
  err instanceof Anthropic.PermissionDeniedError ||
  /authentication method|api key|credit balance/i.test((err as Error)?.message ?? '');

async function main() {
  const listings = (await readFile(NORMALIZED_FILE, 'utf8'))
    .trim()
    .split('\n')
    .map((line) => NormalizedListing.parse(JSON.parse(line)));
  await mkdir(CACHE_DIR, { recursive: true });

  let client: Anthropic;
  try {
    client = new Anthropic();
  } catch {
    console.log('No Anthropic credentials (ANTHROPIC_API_KEY or `ant auth login`): enrichment skipped, portal data only.');
    return;
  }

  const out: NormalizedListing[] = new Array(listings.length);
  let enriched = 0;
  let next = 0;
  const worker = async () => {
    while (next < listings.length) {
      const i = next++;
      const l = listings[i]!;
      try {
        const e = await enrichOne(client, l);
        out[i] = e ? applyEnrichment(l, e) : l;
        if (e) enriched++;
        process.stdout.write('.');
      } catch (err) {
        if (isAuthProblem(err)) throw err;
        console.warn(`\n  enrich failed for ${l.sourceId}: ${(err as Error).message}`);
        out[i] = l;
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  } catch (err) {
    if (isAuthProblem(err)) {
      console.log(`\nEnrichment skipped (${(err as Error).message.split('(request_id')[0]!.trim()}). Portal data only.`);
      return;
    }
    throw err;
  }

  if (enriched === 0) {
    console.log('\nNothing enriched; data/enriched.jsonl not written.');
    return;
  }
  await writeFile(ENRICHED_FILE, out.map((l) => JSON.stringify(l)).join('\n') + '\n');
  console.log(`\nenriched ${enriched}/${listings.length} → data/enriched.jsonl (run ingest:load next)`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
