import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { Redis } from "@upstash/redis";

/**
 * Tool usage statistics for /admin/stats.
 *
 * Every tool API route is wrapped with withUsage("tool", handler). After the
 * response is sent (next/server `after`), one daily Redis hash is updated:
 *
 *   key   tp:stats:YYYY-MM-DD   (UTC day, kept 400 days)
 *   field <tool>|<provider>|<country>|<status>  → count
 *         <tool>|<provider>|<country>|ms        → total ms of successful calls
 *         <tool>|<provider>|<country>|fb        → successful calls that needed a fallback
 *   (country = Vercel x-vercel-ip-country, "XX" if unknown; fields written
 *   before 2026-12-13 have no country segment and are read as "XX")
 *
 * status: ok | blocked (safety filter) | limit (rate limit / budget)
 *         | region (Muse geo block) | bad_input (4xx) | error (5xx / throw)
 *
 * provider: the model or service that answered (or was tried last). Lib code
 * reports attempts with noteProvider(); fal/GPU routes also return `provider`
 * in their JSON, which is used when nothing was noted.
 *
 * Also per UTC day:
 *   tp:lat:YYYY-MM-DD           hash <tool>|<provider>|b<i> → successful calls
 *                               whose latency fell into LATENCY_BUCKETS_S[i]
 *   tp:u:YYYY-MM-DD[:<tool>]    HyperLogLog of hashed visitor IPs (unique and
 *                               returning users; the IP itself is never stored)
 *
 * Uses the site's Upstash DB (UPSTASH_REDIS_REST_*). ~7 commands per request.
 * Stats must never break or slow down a tool: all failures are swallowed.
 */

type Ctx = { provider?: string; attempts: number };
const als = new AsyncLocalStorage<Ctx>();

/** Record that a model/service is being tried (call right before each attempt). */
export function noteProvider(provider: string): void {
  const ctx = als.getStore();
  if (!ctx) return;
  ctx.provider = provider;
  ctx.attempts += 1;
}

export type UsageStatus = "ok" | "blocked" | "limit" | "region" | "bad_input" | "error";
export const STATUSES: UsageStatus[] = ["ok", "blocked", "limit", "region", "bad_input", "error"];

let redis: Redis | null | undefined;
function getRedis(): Redis | null {
  if (redis !== undefined) return redis;
  redis =
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
      ? Redis.fromEnv()
      : null;
  return redis;
}

export function dayKey(d: Date): string {
  return `tp:stats:${d.toISOString().slice(0, 10)}`;
}

/** Upper bounds (seconds) of latency buckets; the last bucket is "≥ 60 s". */
export const LATENCY_BUCKETS_S = [2, 5, 10, 15, 20, 30, 45, 60, Infinity];

export function latencyBucket(ms: number): number {
  const s = ms / 1000;
  return LATENCY_BUCKETS_S.findIndex((b) => s < b);
}

/** Stable, non-reversible visitor id (HLL only needs equal ids to match across days). */
function visitorId(ip: string): string {
  const salt = process.env.USAGE_SALT || "textphoto-usage-v1";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 16);
}

const clean = (s: string) => s.replace(/[|\s]/g, "_").slice(0, 80) || "unknown";

async function record(
  tool: string,
  provider: string,
  country: string,
  ip: string,
  status: UsageStatus,
  ms: number,
  usedFallback: boolean,
): Promise<void> {
  const r = getRedis();
  if (!r) return;
  try {
    const day = new Date().toISOString().slice(0, 10);
    const key = dayKey(new Date());
    const cc = /^[A-Z]{2}$/.test(country) ? country : "XX";
    const base = `${clean(tool)}|${clean(provider)}|${cc}`;
    const p = r.pipeline();
    p.hincrby(key, `${base}|${status}`, 1);
    if (status === "ok") {
      p.hincrby(key, `${base}|ms`, Math.round(ms));
      if (usedFallback) p.hincrby(key, `${base}|fb`, 1);
      const latKey = `tp:lat:${day}`;
      p.hincrby(latKey, `${clean(tool)}|${clean(provider)}|b${latencyBucket(ms)}`, 1);
      p.expire(latKey, 400 * 24 * 3600);
    }
    p.expire(key, 400 * 24 * 3600);
    if (ip && ip !== "anonymous") {
      const vid = visitorId(ip);
      p.pfadd(`tp:u:${day}`, vid);
      p.pfadd(`tp:u:${day}:${clean(tool)}`, vid);
      p.expire(`tp:u:${day}`, 120 * 24 * 3600);
      p.expire(`tp:u:${day}:${clean(tool)}`, 120 * 24 * 3600);
    }
    await p.exec();
  } catch (e) {
    console.warn(`[usage] record failed: ${e instanceof Error ? e.message : e}`);
  }
}

async function classify(res: Response): Promise<{ status: UsageStatus; provider?: string }> {
  const s = res.status;
  if (s >= 200 && s < 300) {
    let provider: string | undefined;
    try {
      const body = (await res.clone().json()) as { provider?: unknown };
      if (typeof body?.provider === "string") provider = body.provider;
    } catch {
      // non-JSON body: provider stays unknown
    }
    return { status: "ok", provider };
  }
  if (s === 429) return { status: "limit" };
  if (s === 451) return { status: "region" };
  if (s === 422) {
    try {
      const body = (await res.clone().json()) as { code?: string };
      if (body?.code === "content_blocked") return { status: "blocked" };
    } catch {
      // fall through
    }
    return { status: "bad_input" };
  }
  if (s >= 400 && s < 500) return { status: "bad_input" };
  return { status: "error" };
}

/** Wrap a route handler so every call is counted (see file header). */
export function withUsage(
  tool: string,
  handler: (req: Request) => Promise<Response>,
): (req: Request) => Promise<Response> {
  return async (req: Request) => {
    const ctx: Ctx = { attempts: 0 };
    const t0 = Date.now();
    const country = (req.headers.get("x-vercel-ip-country") || "").toUpperCase();
    const ip = (req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "").split(",")[0].trim();
    try {
      const res = await als.run(ctx, () => handler(req));
      const ms = Date.now() - t0;
      after(async () => {
        const c = await classify(res);
        const provider = ctx.provider ?? c.provider ?? "none";
        await record(tool, provider, country, ip, c.status, ms, ctx.attempts > 1);
      });
      return res;
    } catch (err) {
      const ms = Date.now() - t0;
      after(() => record(tool, ctx.provider ?? "none", country, ip, "error", ms, false));
      throw err;
    }
  };
}
