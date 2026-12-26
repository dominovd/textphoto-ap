/**
 * Read side of lib/usage.ts: turns the daily Redis hashes into the numbers
 * shown on /admin/stats. Pure functions (aggregate, estCost) are kept apart
 * from Redis so they can be tested without a database.
 */
import { Redis } from "@upstash/redis";
import { LATENCY_BUCKETS_S, STATUSES, type UsageStatus } from "./usage";

export type Counts = Record<UsageStatus, number> & { ms: number; fb: number };
export type DayHash = {
  date: string;
  hash: Record<string, number | string> | null;
  lat?: Record<string, number | string> | null; // tp:lat:<date>
  why?: Record<string, number | string> | null; // tp:why:<date>
  topic?: Record<string, number | string> | null; // tp:topic:<date>
};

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

/** Which company/infra a provider belongs to (for the service filter). */
export function serviceOf(provider: string): string {
  if (provider === "none") return "Rejected";
  if (provider === "gpu") return "Own GPU";
  if (provider === "replicate") return "Replicate";
  if (provider.startsWith("anthropic-direct")) return "Anthropic";
  if (provider.startsWith("muse")) return "Meta";
  if (provider.includes("/")) return "OpenRouter"; // e.g. anthropic/claude-haiku-4.5
  if (["fal", "nano-banana", "nano-banana-edit", "seedream-edit", "qwen-edit", "ideogram"].includes(provider)) return "fal";
  return "Other";
}

export type StatsFilter = { provider?: string; service?: string; country?: string };

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
/** "US" → "United States"; "XX" (unknown) → "Unknown". */
export function countryName(code: string): string {
  if (code === "XX") return "Unknown";
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

export type Agg = {
  totals: Counts;
  cost: number;
  byTool: { tool: string; c: Counts; cost: number }[];
  byProvider: { provider: string; service: string; c: Counts; cost: number }[];
  byService: { service: string; c: Counts; cost: number }[];
  byCountry: { country: string; c: Counts; cost: number }[];
  byDay: { date: string; c: Counts }[];
  providers: { provider: string; service: string }[]; // all seen in the period (for the filters)
  services: string[];
  countries: string[]; // by request volume, all seen in the period
};

function add(a: Counts, b: Partial<Counts>) {
  for (const k of Object.keys(b) as (keyof Counts)[]) a[k] += Number(b[k] || 0);
}

const MISCOUNTED_UNTIL = "2026-12-26";

/** days must be in chronological order; filters are optional and combine (AND). */
export function aggregate(days: DayHash[], filter: StatsFilter = {}): Agg {
  const totals = emptyCounts();
  const tools = new Map<string, Counts>();
  const provs = new Map<string, Counts>();
  const servs = new Map<string, Counts>();
  const servCost = new Map<string, number>();
  const ctrs = new Map<string, Counts>();
  const ctrCost = new Map<string, number>();
  const ctrSeen = new Map<string, number>();
  const toolCost = new Map<string, number>();
  const provCost = new Map<string, number>();
  const seen = new Set<string>();
  const byDay: Agg["byDay"] = [];
  let cost = 0;

  for (const { date, hash } of days) {
    const dayC = emptyCounts();
    for (const [field, raw] of Object.entries(hash ?? {})) {
      const parts = field.split("|");
      // New fields: tool|provider|country|metric. Older ones had no country.
      const [tool, provider, country, rawMetric] =
        parts.length === 4 ? parts : [parts[0], parts[1], "XX", parts[2]];
      if (!tool || !provider || !rawMetric) continue;
      // Until 2026-12-26 safety refusals were counted as bad_input. A request that
      // reached an image model and came back 4xx was always such a refusal (logs).
      const metric =
        rawMetric === "bad_input" && date <= MISCOUNTED_UNTIL && /^(muse|seedream|nano)/.test(provider)
          ? "blocked"
          : rawMetric;
      seen.add(provider);
      const service = serviceOf(provider);
      if (metric !== "ms" && metric !== "fb") ctrSeen.set(country, (ctrSeen.get(country) ?? 0) + (Number(raw) || 0));
      if (filter.provider && provider !== filter.provider) continue;
      if (filter.service && service !== filter.service) continue;
      if (filter.country && country !== filter.country) continue;
      if (!(metric in dayC)) continue;
      const n = Number(raw) || 0;
      const part = { [metric]: n } as Partial<Counts>;
      add(dayC, part);
      if (!tools.has(tool)) tools.set(tool, emptyCounts());
      if (!provs.has(provider)) provs.set(provider, emptyCounts());
      if (!servs.has(service)) servs.set(service, emptyCounts());
      if (!ctrs.has(country)) ctrs.set(country, emptyCounts());
      add(ctrs.get(country)!, part);
      add(tools.get(tool)!, part);
      add(provs.get(provider)!, part);
      add(servs.get(service)!, part);
      if (metric === "ok") {
        const c = (costPerCall(tool, provider) ?? 0) * n;
        cost += c;
        toolCost.set(tool, (toolCost.get(tool) ?? 0) + c);
        provCost.set(provider, (provCost.get(provider) ?? 0) + c);
        servCost.set(service, (servCost.get(service) ?? 0) + c);
        ctrCost.set(country, (ctrCost.get(country) ?? 0) + c);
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
    byProvider: sortDesc(
      [...provs].map(([provider, c]) => ({ provider, service: serviceOf(provider), c, cost: provCost.get(provider) ?? 0 })),
    ),
    byService: sortDesc([...servs].map(([service, c]) => ({ service, c, cost: servCost.get(service) ?? 0 }))),
    byCountry: sortDesc([...ctrs].map(([country, c]) => ({ country, c, cost: ctrCost.get(country) ?? 0 }))),
    countries: [...ctrSeen].sort((a, b) => b[1] - a[1]).map(([c]) => c),
    byDay,
    providers: [...seen].sort().map((provider) => ({ provider, service: serviceOf(provider) })),
    services: [...new Set([...seen].map(serviceOf))].sort(),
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
    return dates.map((date) => ({ date, hash: null, lat: null }));
  }
  const r = Redis.fromEnv();
  const p = r.pipeline();
  for (const d of dates) {
    p.hgetall(`tp:stats:${d}`);
    p.hgetall(`tp:lat:${d}`);
    p.hgetall(`tp:why:${d}`);
    p.hgetall(`tp:topic:${d}`);
  }
  const res = (await p.exec()) as (Record<string, number | string> | null)[];
  return dates.map((date, i) => ({ date, hash: res[4 * i] ?? null, lat: res[4 * i + 1] ?? null, why: res[4 * i + 2] ?? null, topic: res[4 * i + 3] ?? null }));
}

// ---------------------------------------------------------------------------
// Latency percentiles from the bucket histogram (tp:lat:*)
// ---------------------------------------------------------------------------

export type LatencyHist = number[]; // counts per LATENCY_BUCKETS_S index

/** Upper bound (seconds) of the bucket holding the q-th quantile; null if no data. */
export function percentile(hist: LatencyHist, q: number): number | null {
  const n = hist.reduce((a, b) => a + b, 0);
  if (!n) return null;
  const target = Math.ceil(q * n);
  let acc = 0;
  for (let i = 0; i < hist.length; i++) {
    acc += hist[i];
    if (acc >= target) return LATENCY_BUCKETS_S[i];
  }
  return LATENCY_BUCKETS_S[LATENCY_BUCKETS_S.length - 1];
}

export const fmtP = (s: number | null) => (s === null ? "n/a" : s === Infinity ? "≥60 s" : `<${s} s`);

/** Histograms keyed by tool, provider and service, honouring the service/model filter. */
export function latencyHistograms(days: DayHash[], filter: StatsFilter = {}) {
  const empty = () => LATENCY_BUCKETS_S.map(() => 0);
  const out = { all: empty(), tool: new Map<string, LatencyHist>(), provider: new Map<string, LatencyHist>(), service: new Map<string, LatencyHist>() };
  const bump = (m: Map<string, LatencyHist>, k: string, i: number, n: number) => {
    if (!m.has(k)) m.set(k, empty());
    m.get(k)![i] += n;
  };
  for (const { lat } of days) {
    for (const [field, raw] of Object.entries(lat ?? {})) {
      const [tool, provider, b] = field.split("|");
      const i = Number(b?.slice(1));
      if (!tool || !provider || !Number.isInteger(i) || i < 0 || i >= LATENCY_BUCKETS_S.length) continue;
      const service = serviceOf(provider);
      if (filter.provider && provider !== filter.provider) continue;
      if (filter.service && service !== filter.service) continue;
      const n = Number(raw) || 0;
      out.all[i] += n;
      bump(out.tool, tool, i, n);
      bump(out.provider, provider, i, n);
      bump(out.service, service, i, n);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Unique / returning users (HyperLogLog, tp:u:*)
// ---------------------------------------------------------------------------

export type UserDay = { date: string; users: number; returning: number };
export type UserStats = { periodUsers: number; byDay: UserDay[]; byTool: Map<string, number> };

/**
 * returning(day) = users seen that day who were also seen in the 7 days before:
 * |A ∩ B| = |A| + |B| − |A ∪ B| (HLL estimates, clamped to 0…|A|).
 */
export function returningFrom(a: number, b: number, union: number): number {
  return Math.max(0, Math.min(a, a + b - union));
}

export async function loadUsers(dates: string[], tools: string[]): Promise<UserStats | null> {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN || !dates.length) return null;
  const r = Redis.fromEnv();
  const key = (d: string) => `tp:u:${d}`;
  const prev7 = (d: string) => {
    const base = new Date(`${d}T00:00:00Z`);
    return [1, 2, 3, 4, 5, 6, 7].map((k) => key(new Date(base.getTime() - k * 86400000).toISOString().slice(0, 10)));
  };
  const p = r.pipeline();
  p.pfcount(key(dates[0]), ...dates.slice(1).map(key));
  for (const d of dates) {
    const prev = prev7(d);
    p.pfcount(key(d));
    p.pfcount(prev[0], ...prev.slice(1));
    p.pfcount(key(d), ...prev);
  }
  for (const t of tools) p.pfcount(`tp:u:${dates[0]}:${t}`, ...dates.slice(1).map((d) => `tp:u:${d}:${t}`));
  const res = (await p.exec()) as number[];
  let i = 0;
  const periodUsers = Number(res[i++]) || 0;
  const byDay: UserDay[] = dates.map((date) => {
    const a = Number(res[i++]) || 0;
    const b = Number(res[i++]) || 0;
    const u = Number(res[i++]) || 0;
    return { date, users: a, returning: returningFrom(a, b, u) };
  });
  const byTool = new Map<string, number>();
  for (const t of tools) byTool.set(t, Number(res[i++]) || 0);
  return { periodUsers, byDay, byTool };
}

// ---------------------------------------------------------------------------
// Failure reasons (tp:why:*, collected since 2026-12-26)
// ---------------------------------------------------------------------------

export type Reason = { tool: string; provider: string; reason: string; n: number };

export function failureReasons(days: DayHash[], filter: StatsFilter = {}): Reason[] {
  const m = new Map<string, number>();
  for (const { why } of days) {
    for (const [field, raw] of Object.entries(why ?? {})) m.set(field, (m.get(field) ?? 0) + (Number(raw) || 0));
  }
  return [...m]
    .map(([field, n]) => {
      const [tool, provider, reason] = field.split("|");
      return { tool, provider, reason, n };
    })
    .filter((r) => (!filter.provider || r.provider === filter.provider) && (!filter.service || serviceOf(r.provider) === filter.service))
    .sort((a, b) => b.n - a.n);
}

const REASON_TEXT: Record<string, string> = {
  "content_blocked:sexual_words": "Safety filter, sexual words in the prompt",
  "content_blocked:no_sexual_words": "Safety filter, no sexual words found (check for false alarms)",
  content_blocked: "Safety filter",
  timeout: "Timeout",
  service_unavailable: "Model or service failed",
  image_unsupported: "Photo could not be read",
  bad_request: "Broken upload (often a bot)",
  http_400: "Missing file or field",
  http_413: "File over 10 MB",
  exception: "Unhandled error",
};
export const reasonText = (r: string) => REASON_TEXT[r] ?? r;

// ---------------------------------------------------------------------------
// Topics of edit requests (tp:topic:*, collected since 2026-12-26)
// ---------------------------------------------------------------------------

export type TopicRow = { topic: string; ok: number; blocked: number; failed: number };

export function editTopics(days: DayHash[]): TopicRow[] {
  const m = new Map<string, TopicRow>();
  for (const { topic: hash } of days) {
    for (const [field, raw] of Object.entries(hash ?? {})) {
      const [, topic, status] = field.split("|");
      const row = m.get(topic) ?? { topic, ok: 0, blocked: 0, failed: 0 };
      const n = Number(raw) || 0;
      if (status === "ok") row.ok += n;
      else if (status === "blocked") row.blocked += n;
      else row.failed += n;
      m.set(topic, row);
    }
  }
  return [...m.values()].sort((a, b) => b.ok - a.ok);
}
