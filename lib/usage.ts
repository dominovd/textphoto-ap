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
 *   tp:why:YYYY-MM-DD           hash <tool>|<provider>|<reason> → failed requests
 *                               (reason = error code of the response, plus a
 *                               detail from noteReason, e.g. content_blocked:prompt)
 *
 *   tp:topic:YYYY-MM-DD         hash <tool>|<topic>|<status> → requests by topic
 *                               (lib/prompt-topic.ts, collected since 2026-12-26)
 *
 * A failed run gives the visitor's attempt back: lib/ratelimit.ts registers a
 * refund with onFailure(), and withUsage calls it for status error/bad_input.
 * Safety refusals are not refunded.
 *
 * Uses the site's Upstash DB (UPSTASH_REDIS_REST_*). ~7 commands per request.
 * Stats must never break or slow down a tool: all failures are swallowed.
 */

type Ctx = {
  provider?: string;
  attempts: number;
  detail?: string;
  topic?: string;
  refund?: () => Promise<boolean>;
};
const als = new AsyncLocalStorage<Ctx>();

/** Record that a model/service is being tried (call right before each attempt). */
export function noteProvider(provider: string): void {
  const ctx = als.getStore();
  if (!ctx) return;
  ctx.provider = provider;
  ctx.attempts += 1;
}

/** Detail for the failure reason in the stats. Never pass user text here. */
export function noteReason(detail: string): void {
  const ctx = als.getStore();
  if (ctx) ctx.detail = detail;
}

/** Coarse topic of the request for the stats. Never pass user text here. */
export function noteTopic(topic: string): void {
  const ctx = als.getStore();
  if (ctx) ctx.topic = topic;
}

/** Called once if the request fails for a reason that is not the visitor's fault. */
export function onFailure(refund: () => Promise<boolean>): void {
  const ctx = als.getStore();
  if (ctx) ctx.refund = refund;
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
  reason?: string,
  topic?: string,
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
    if (reason) {
      p.hincrby(`tp:why:${day}`, `${clean(tool)}|${clean(provider)}|${clean(reason)}`, 1);
      p.expire(`tp:why:${day}`, 400 * 24 * 3600);
    }
    if (topic) {
      p.hincrby(`tp:topic:${day}`, `${clean(tool)}|${clean(topic)}|${status}`, 1);
      p.expire(`tp:topic:${day}`, 400 * 24 * 3600);
    }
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

type Outcome = { status: UsageStatus; provider?: string; code?: string; body?: Record<string, unknown> };

/** Must run before the response is returned: its body cannot be read after it is sent. */
async function classify(res: Response): Promise<Outcome> {
  let body: Record<string, unknown> | undefined;
  try {
    body = (await res.clone().json()) as Record<string, unknown>;
  } catch {
    // non-JSON body
  }
  const code = typeof body?.code === "string" ? body.code : undefined;
  const s = res.status;
  if (s >= 200 && s < 300) {
    return { status: "ok", provider: typeof body?.provider === "string" ? body.provider : undefined };
  }
  if (code === "content_blocked") return { status: "blocked", code, body };
  // Rate limits and the site-wide budget (503 with a "reason") never started a run.
  if (s === 429 || typeof body?.reason === "string") return { status: "limit" };
  if (s === 451) return { status: "region" };
  return { status: s >= 400 && s < 500 ? "bad_input" : "error", code: code ?? `http_${s}`, body };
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
    const giveBack = async (): Promise<boolean> => {
      try {
        return (await ctx.refund?.()) ?? false;
      } catch (e) {
        console.warn(`[usage] refund failed: ${e instanceof Error ? e.message : e}`);
        return false;
      }
    };
    try {
      let res = await als.run(ctx, () => handler(req));
      const ms = Date.now() - t0;
      const o = await classify(res);
      if (o.status === "error" || o.status === "bad_input") {
        const refunded = await giveBack();
        if (refunded && o.body) {
          res = Response.json(
            { ...o.body, error: `${o.body.error ?? "Something went wrong."} Your attempt was not used.`, refunded },
            { status: res.status },
          );
        }
      }
      const reason = o.code ? (ctx.detail ? `${o.code}:${ctx.detail}` : o.code) : undefined;
      after(() => record(tool, ctx.provider ?? o.provider ?? "none", country, ip, o.status, ms, ctx.attempts > 1, reason, ctx.topic));
      return res;
    } catch (err) {
      const ms = Date.now() - t0;
      await giveBack();
      after(() => record(tool, ctx.provider ?? "none", country, ip, "error", ms, false, "exception", ctx.topic));
      throw err;
    }
  };
}
