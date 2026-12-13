/**
 * Read side of lib/usage.ts: turns the daily Redis hashes into the numbers
 * shown on /admin/stats. Pure functions (aggregate, estCost) are kept apart
 * from Redis so they can be tested without a database.
 */
import { Redis } from "@upstash/redis";
import { STATUSES, type UsageStatus } from "./usage";

export type Counts = Record<UsageStatus, number> & { ms: number; fb: number };
export type DayHash = { date: string; hash: Record<string, number | string> | null };

export const emptyCounts = (): Counts => ({
  ok: 0, blocked: 0, limit: 0, region: 0, bad_input: 0, error: 0, ms: 0, fb: 0,
});

export const total = (c: Counts) => STATUSES.reduce((s, k) => s + c[k], 0);

/**
 * Approximate $ per successful call. Failed/blocked calls are treated as free
 * (fal and Meta don't bill filtered requests). Keys: "tool|provider" first,
 * then "provider". Unknown → 0 (shown as such on the page).
 */
const COST: Record<string, number> = {
  muse: 0.01,
  "muse-edit": 0.01,
  "nano-banana": 0.039,
  "nano-banana-edit": 0.0398,
  "seedream-edit": 0.03,
  "qwen-edit": 0.03,
  ideogram: 0.06,
  gpu: 0,
  "bg-remove|fal": 0.001,
  "bg-remove|replicate": 0.005,
  "upscale|fal": 0.005,
  "upscale|replicate": 0.005,
  "colorize|replicate": 0.01,
  "cartoon|replicate": 0.01,
  "anthropic/claude-haiku-4.5": 0.003,
  "anthropic-direct/haiku-4.5": 0.003,
  "openai/gpt-4o-mini": 0.0005,
  "meta/muse-ember": 0.0003,
};

export function costPerCall(tool: string, provider: string): number | null {
  const v = COST[`${tool}|${provider}`] ?? COST[provider];
  return v === undefined ? null : v;
}

export type Agg = {
  totals: Counts;
  cost: number;
  byTool: { tool: string; c: Counts; cost: number }[];
  byProvider: { provider: string; c: Counts; cost: number }[];
  byDay: { date: string; c: Counts }[];
  providers: string[]; // all providers seen in the period (for the filter)
};

function add(a: Counts, b: Partial<Counts>) {
  for (const k of Object.keys(b) as (keyof Counts)[]) a[k] += Number(b[k] || 0);
}

/** days must be in chronological order; provider filter is optional. */
export function aggregate(days: DayHash[], providerFilter?: string): Agg {
  const totals = emptyCounts();
  const tools = new Map<string, Counts>();
  const provs = new Map<string, Counts>();
  const toolCost = new Map<string, number>();
  const provCost = new Map<string, number>();
  const seen = new Set<string>();
  const byDay: Agg["byDay"] = [];
  let cost = 0;

  for (const { date, hash } of days) {
    const dayC = emptyCounts();
    for (const [field, raw] of Object.entries(hash ?? {})) {
      const [tool, provider, metric] = field.split("|");
      if (!tool || !provider || !metric) continue;
      seen.add(provider);
      if (providerFilter && provider !== providerFilter) continue;
      if (!(metric in dayC)) continue;
      const n = Number(raw) || 0;
      const part = { [metric]: n } as Partial<Counts>;
      add(dayC, part);
      if (!tools.has(tool)) tools.set(tool, emptyCounts());
      if (!provs.has(provider)) provs.set(provider, emptyCounts());
      add(tools.get(tool)!, part);
      add(provs.get(provider)!, part);
      if (metric === "ok") {
        const c = (costPerCall(tool, provider) ?? 0) * n;
        cost += c;
        toolCost.set(tool, (toolCost.get(tool) ?? 0) + c);
        provCost.set(provider, (provCost.get(provider) ?? 0) + c);
      }
    }
    add(totals, dayC);
    byDay.push({ date, c: dayC });
  }

  const sortDesc = <T extends { c: Counts }>(xs: T[]) => xs.sort((a, b) => total(b.c) - total(a.c));
  return {
    totals,
    cost,
    byTool: sortDesc([...tools].map(([tool, c]) => ({ tool, c, cost: toolCost.get(tool) ?? 0 }))),
    byProvider: sortDesc([...provs].map(([provider, c]) => ({ provider, c, cost: provCost.get(provider) ?? 0 }))),
    byDay,
    providers: [...seen].sort(),
  };
}

/** UTC dates, oldest first: today and the previous days-1 days. */
export function lastDays(days: number, now = new Date()): string[] {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export async function loadDays(dates: string[]): Promise<DayHash[]> {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return dates.map((date) => ({ date, hash: null }));
  }
  const r = Redis.fromEnv();
  const p = r.pipeline();
  for (const d of dates) p.hgetall(`tp:stats:${d}`);
  const res = (await p.exec()) as (Record<string, number | string> | null)[];
  return dates.map((date, i) => ({ date, hash: res[i] ?? null }));
}
