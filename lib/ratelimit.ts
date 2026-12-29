import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { onFailure } from "./usage";

// --- Tunable defaults --------------------------------------------------------
// Per-IP, per-endpoint, per hour. Sliding window.
const PER_ENDPOINT_HOURLY = 3;
// Per-IP, aggregated across ALL AI endpoints, per hour. Sliding window.
const PER_IP_HOURLY = 7;
// Per-IP, aggregated across ALL AI endpoints, per day. Sliding window.
const PER_IP_DAILY = 10;
// Global safety cap across all users + all endpoints. Fixed window (resets 00:00 UTC).
// 1000 ≈ $5/day at current per-tool routing prices.
const GLOBAL_DAILY_CAP =
  Number(process.env.DAILY_AI_BUDGET_CALLS) || 1000;

// --- Image generation limits (separate budget, much pricier per call) --------
// Image-gen endpoints (editor, pet portraits, text effects, cartoon) cost $0.01 per call on Muse, $0.03-0.04 on the fal.ai fallback.
// 3 per hour lets a visitor fix a first attempt right away, 5 per day is still
// a reason to come back (decision 2026-12-26, was 1/hour and 3/day).
//
// All three numbers are env-tunable so we can temporarily bump them during
// seeding (e.g. when generating showcase carousels) without a code deploy.
// Production defaults: 3/hour, 5/day, 150/day global ≈ $1.50/day on Muse,
// up to ~$4.50/day if every call falls back to Seedream.
const IMAGEGEN_PER_IP_HOURLY =
  Number(process.env.IMAGEGEN_PER_IP_HOURLY) || 3;
const IMAGEGEN_PER_IP_DAILY =
  Number(process.env.IMAGEGEN_PER_IP_DAILY) || 5;
const IMAGEGEN_GLOBAL_DAILY =
  Number(process.env.DAILY_IMAGEGEN_BUDGET_CALLS) || 150;

// Failed runs give the attempt back, but only this many times per IP in 24 h,
// so nobody can hammer a paid API with requests that are bound to fail.
const REFUNDS_PER_IP_DAILY = 3;

// -----------------------------------------------------------------------------

function getRedis(): Redis | null {
  if (
    !process.env.UPSTASH_REDIS_REST_URL ||
    !process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    return null;
  }
  return Redis.fromEnv();
}

type Limiters = {
  perEndpointHourly: Ratelimit;
  ipHourly: Ratelimit;
  ipDaily: Ratelimit;
  global: Ratelimit;
  imagegenIpHourly: Ratelimit;
  imagegenIpDaily: Ratelimit;
  imagegenGlobal: Ratelimit;
  refunds: Ratelimit;
};

let cached: Limiters | null = null;

function getLimiters(): Limiters | null {
  if (cached) return cached;
  const redis = getRedis();
  if (!redis) return null;
  cached = {
    perEndpointHourly: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(PER_ENDPOINT_HOURLY, "1 h"),
      prefix: "tp:eh",
      analytics: true,
    }),
    ipHourly: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(PER_IP_HOURLY, "1 h"),
      prefix: "tp:ih",
      analytics: true,
    }),
    ipDaily: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(PER_IP_DAILY, "24 h"),
      prefix: "tp:id",
      analytics: true,
    }),
    global: new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(GLOBAL_DAILY_CAP, "24 h"),
      prefix: "tp:g",
      analytics: true,
    }),
    // Image-gen separate counters (different budget bucket)
    imagegenIpHourly: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(IMAGEGEN_PER_IP_HOURLY, "1 h"),
      prefix: "tp:igh",
      analytics: true,
    }),
    imagegenIpDaily: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(IMAGEGEN_PER_IP_DAILY, "24 h"),
      prefix: "tp:igd",
      analytics: true,
    }),
    imagegenGlobal: new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(IMAGEGEN_GLOBAL_DAILY, "24 h"),
      prefix: "tp:igg",
      analytics: true,
    }),
    refunds: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(REFUNDS_PER_IP_DAILY, "24 h"),
      prefix: "tp:rf",
    }),
  };
  return cached;
}

/**
 * Separate rate-limit check for image-generation endpoints (Nano Banana etc.)
 * Tighter per-IP limits + separate global budget bucket.
 */
export async function checkImageGenRateLimit(
  ip: string,
): Promise<RateLimitResult> {
  const lim = getLimiters();
  if (!lim) {
    if (process.env.NODE_ENV === "production") {
      console.warn(
        "RATE LIMIT DISABLED: Upstash env vars missing. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.",
      );
    }
    return {
      ok: true,
      remaining: { perEndpointHourly: -1, ipHourly: -1, ipDaily: -1 },
    };
  }

  // 1. Global image-gen budget
  const g = await lim.imagegenGlobal.limit("imagegen");
  if (!g.success) {
    return {
      ok: false,
      status: 503,
      reason: "global",
      error:
        "Today's free AI image generations are used up across the whole site. Resets at 00:00 UTC. Our other photo tools and Neon Text still work.",
      retryAfter: Math.max(1, Math.ceil((g.reset - Date.now()) / 1000)),
    };
  }

  // 2. Per-IP hourly, checked WITHOUT consuming first: otherwise a request
  // blocked by the hourly limit would still burn one of the daily credits.
  const hPeek = await lim.imagegenIpHourly.getRemaining(ip);
  if (hPeek.remaining <= 0) {
    const mins = Math.max(1, Math.ceil((hPeek.reset - Date.now()) / 60000));
    return {
      ok: false,
      status: 429,
      reason: "ip_hourly",
      error: `Image generation is limited to ${IMAGEGEN_PER_IP_HOURLY} per hour to keep this tool free. Try again in ${mins} min.`,
      retryAfter: Math.max(1, Math.ceil((hPeek.reset - Date.now()) / 1000)),
    };
  }

  // 3. Per-IP daily: peek, then consume
  const dPeek = await lim.imagegenIpDaily.getRemaining(ip);
  if (dPeek.remaining <= 0) {
    const hours = Math.max(1, Math.ceil((dPeek.reset - Date.now()) / (60 * 60 * 1000)));
    return {
      ok: false,
      status: 429,
      reason: "ip_daily",
      error: `You've used your daily limit for image generation (${IMAGEGEN_PER_IP_DAILY} per day). Resets in ${hours}h. Try our other tools in the meantime.`,
      retryAfter: Math.max(1, Math.ceil((dPeek.reset - Date.now()) / 1000)),
    };
  }
  const d = await lim.imagegenIpDaily.limit(ip);
  if (!d.success) {
    const hours = Math.ceil((d.reset - Date.now()) / (60 * 60 * 1000));
    return {
      ok: false,
      status: 429,
      reason: "ip_daily",
      error: `You've used your daily limit for image generation (${IMAGEGEN_PER_IP_DAILY} per day). Resets in ${hours}h. Try our other tools in the meantime.`,
      retryAfter: Math.max(1, Math.ceil((d.reset - Date.now()) / 1000)),
    };
  }

  // 4. Per-IP hourly: consume
  const h = await lim.imagegenIpHourly.limit(ip);
  if (!h.success) {
    const mins = Math.ceil((h.reset - Date.now()) / 60000);
    return {
      ok: false,
      status: 429,
      reason: "ip_hourly",
      error: `Image generation is limited to ${IMAGEGEN_PER_IP_HOURLY} per hour to keep this tool free. Try again in ${mins} min.`,
      retryAfter: Math.max(1, Math.ceil((h.reset - Date.now()) / 1000)),
    };
  }

  refundOnFailure(lim, ip, [
    [lim.imagegenGlobal, "imagegen"],
    [lim.imagegenIpDaily, ip],
    [lim.imagegenIpHourly, ip],
  ]);
  return {
    ok: true,
    remaining: {
      perEndpointHourly: h.remaining,
      ipHourly: h.remaining,
      ipDaily: d.remaining,
    },
  };
}

/** Give one consumed attempt back on every counter it was taken from. */
function refundOnFailure(lim: Limiters, ip: string, counters: [Ratelimit, string][]): void {
  onFailure(async () => {
    const allowed = await lim.refunds.limit(ip);
    if (!allowed.success) return false;
    await Promise.all(counters.map(([l, id]) => l.limit(id, { rate: -1 })));
    return true;
  });
}

export type RateLimitResult =
  | {
      ok: true;
      remaining: {
        perEndpointHourly: number;
        ipHourly: number;
        ipDaily: number;
      };
    }
  | {
      ok: false;
      status: number;
      error: string;
      retryAfter: number; // seconds
      reason: "global" | "ip_daily" | "ip_hourly" | "endpoint_hourly";
    };

export async function checkRateLimit(
  ip: string,
  endpoint: string,
): Promise<RateLimitResult> {
  const lim = getLimiters();
  if (!lim) {
    if (process.env.NODE_ENV === "production") {
      console.warn(
        "RATE LIMIT DISABLED: Upstash env vars missing. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in Vercel.",
      );
    }
    return {
      ok: true,
      remaining: { perEndpointHourly: -1, ipHourly: -1, ipDaily: -1 },
    };
  }

  // 1. Global site-wide budget (cheapest check; doesn't touch user counters if exhausted)
  const g = await lim.global.limit("all");
  if (!g.success) {
    return {
      ok: false,
      status: 503,
      reason: "global",
      error:
        "Today's free AI generations are used up across the whole site. Resets at 00:00 UTC. Neon Text still works, it needs no AI.",
      retryAfter: Math.max(1, Math.ceil((g.reset - Date.now()) / 1000)),
    };
  }

  // 2. Peek at the per-user counters WITHOUT consuming. A refused request
  // must not burn credits, otherwise retries lock the user out for longer.
  const [epPeek, ipHPeek, ipDPeek] = await Promise.all([
    lim.perEndpointHourly.getRemaining(`${ip}:${endpoint}`),
    lim.ipHourly.getRemaining(ip),
    lim.ipDaily.getRemaining(ip),
  ]);
  if (epPeek.remaining <= 0) {
    const mins = Math.max(1, Math.ceil((epPeek.reset - Date.now()) / 60000));
    return {
      ok: false,
      status: 429,
      reason: "endpoint_hourly",
      error: `You've used your hourly limit for this tool (${PER_ENDPOINT_HOURLY} per hour). Try a different tool or come back in ${mins} min.`,
      retryAfter: Math.max(1, Math.ceil((epPeek.reset - Date.now()) / 1000)),
    };
  }
  if (ipHPeek.remaining <= 0) {
    const mins = Math.max(1, Math.ceil((ipHPeek.reset - Date.now()) / 60000));
    return {
      ok: false,
      status: 429,
      reason: "ip_hourly",
      error: `You've used your hourly limit across all AI tools (${PER_IP_HOURLY} per hour). Try again in ${mins} min.`,
      retryAfter: Math.max(1, Math.ceil((ipHPeek.reset - Date.now()) / 1000)),
    };
  }
  if (ipDPeek.remaining <= 0) {
    const hours = Math.max(1, Math.ceil((ipDPeek.reset - Date.now()) / (60 * 60 * 1000)));
    return {
      ok: false,
      status: 429,
      reason: "ip_daily",
      error: `You've used your daily limit across all AI tools (${PER_IP_DAILY} per day). Resets in ${hours}h.`,
      retryAfter: Math.max(1, Math.ceil((ipDPeek.reset - Date.now()) / 1000)),
    };
  }

  // 3. Consume. The limits below can still fail under a race (two requests
  // at once); then the result is the same refusal as before.
  const epH = await lim.perEndpointHourly.limit(`${ip}:${endpoint}`);
  if (!epH.success) {
    const mins = Math.ceil((epH.reset - Date.now()) / 60000);
    return {
      ok: false,
      status: 429,
      reason: "endpoint_hourly",
      error: `You've used your hourly limit for this tool (${PER_ENDPOINT_HOURLY} per hour). Try a different tool or come back in ${mins} min.`,
      retryAfter: Math.max(1, Math.ceil((epH.reset - Date.now()) / 1000)),
    };
  }

  const ipH = await lim.ipHourly.limit(ip);
  if (!ipH.success) {
    const mins = Math.ceil((ipH.reset - Date.now()) / 60000);
    return {
      ok: false,
      status: 429,
      reason: "ip_hourly",
      error: `You've used your hourly limit across all AI tools (${PER_IP_HOURLY} per hour). Try again in ${mins} min.`,
      retryAfter: Math.max(1, Math.ceil((ipH.reset - Date.now()) / 1000)),
    };
  }

  // 4. Per-IP daily aggregate (across all AI tools)
  const ipD = await lim.ipDaily.limit(ip);
  if (!ipD.success) {
    const hours = Math.ceil((ipD.reset - Date.now()) / (60 * 60 * 1000));
    return {
      ok: false,
      status: 429,
      reason: "ip_daily",
      error: `You've used your daily limit across all AI tools (${PER_IP_DAILY} per day). Resets in ${hours}h.`,
      retryAfter: Math.max(1, Math.ceil((ipD.reset - Date.now()) / 1000)),
    };
  }

  refundOnFailure(lim, ip, [
    [lim.global, "all"],
    [lim.perEndpointHourly, `${ip}:${endpoint}`],
    [lim.ipHourly, ip],
    [lim.ipDaily, ip],
  ]);
  return {
    ok: true,
    remaining: {
      perEndpointHourly: epH.remaining,
      ipHourly: ipH.remaining,
      ipDaily: ipD.remaining,
    },
  };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp;
  return "anonymous";
}

/**
 * Free image generations left for this IP, without consuming anything.
 * Used by the credits line in image tools. null = rate limiting is off
 * (no Upstash env), so the UI shows the nominal limits.
 */
export async function getImageGenRemaining(ip: string): Promise<{
  daily: number;
  hourly: number;
  dailyMax: number;
  hourlyMax: number;
  /** ms timestamp when the next generation becomes possible (0 = now) */
  nextAt: number;
} | null> {
  const lim = getLimiters();
  if (!lim) return null;
  const [d, h] = await Promise.all([
    lim.imagegenIpDaily.getRemaining(ip),
    lim.imagegenIpHourly.getRemaining(ip),
  ]);
  const daily = Math.max(0, d.remaining);
  const hourly = Math.max(0, h.remaining);
  const nextAt = daily <= 0 ? d.reset : hourly <= 0 ? h.reset : 0;
  return {
    daily,
    hourly,
    dailyMax: IMAGEGEN_PER_IP_DAILY,
    hourlyMax: IMAGEGEN_PER_IP_HOURLY,
    nextAt,
  };
}
