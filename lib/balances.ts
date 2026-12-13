/**
 * Prepaid balances of the paid services, for /admin/stats and the daily
 * Telegram report. Every call is optional (no key → "not configured"),
 * has a 6 s timeout and never throws.
 *
 *   fal        GET https://api.fal.ai/v1/account/billing?expand=credits
 *              key needs billing:usage:read (FAL_ADMIN_KEY, else FAL_KEY)
 *   OpenRouter GET https://openrouter.ai/api/v1/credits — management key only
 *              (OPENROUTER_MANAGEMENT_KEY); remaining = total_credits − total_usage
 *   Vast.ai    GET https://console.vast.ai/api/v0/users/current → balance
 *              (VAST_API_KEY; account shared with mictoo / vocalremover)
 *              + running instances' $/h for the daily burn
 *   Meta, Replicate, Anthropic: no balance API — Meta is postpaid (monthly bill).
 */

export type Balance = {
  service: string; // matches serviceOf() names in lib/usage-stats.ts
  status: "ok" | "not_configured" | "error" | "no_api";
  balance?: number; // USD
  dailyBurn?: number; // USD/day known from the provider itself (Vast instances)
  note?: string;
};

const TIMEOUT = 6000;

async function getJson(url: string, headers: Record<string, string>): Promise<unknown> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT), cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fal(): Promise<Balance> {
  const key = process.env.FAL_ADMIN_KEY || process.env.FAL_KEY;
  if (!key) return { service: "fal", status: "not_configured" };
  try {
    const j = (await getJson("https://api.fal.ai/v1/account/billing?expand=credits", {
      Authorization: `Key ${key}`,
    })) as { credits?: { current_balance?: number } };
    const b = j.credits?.current_balance;
    if (typeof b !== "number") throw new Error("no credits.current_balance");
    return { service: "fal", status: "ok", balance: b };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {
      service: "fal",
      status: "error",
      note: /40[13]/.test(msg) ? "key lacks billing permission — set FAL_ADMIN_KEY (READONLY key)" : msg,
    };
  }
}

async function openRouter(): Promise<Balance> {
  const key = process.env.OPENROUTER_MANAGEMENT_KEY;
  if (!key) return { service: "OpenRouter", status: "not_configured", note: "needs OPENROUTER_MANAGEMENT_KEY" };
  try {
    const j = (await getJson("https://openrouter.ai/api/v1/credits", { Authorization: `Bearer ${key}` })) as {
      data?: { total_credits?: number; total_usage?: number };
    };
    const c = j.data?.total_credits;
    const u = j.data?.total_usage;
    if (typeof c !== "number" || typeof u !== "number") throw new Error("unexpected response");
    return { service: "OpenRouter", status: "ok", balance: c - u };
  } catch (e) {
    return { service: "OpenRouter", status: "error", note: e instanceof Error ? e.message : String(e) };
  }
}

async function vast(): Promise<Balance> {
  const key = process.env.VAST_API_KEY;
  if (!key) return { service: "Own GPU", status: "not_configured", note: "needs VAST_API_KEY" };
  const h = { Authorization: `Bearer ${key}` };
  try {
    const u = (await getJson("https://console.vast.ai/api/v0/users/current", h)) as { balance?: number; credit?: number };
    const balance = typeof u.balance === "number" ? u.balance : u.credit;
    if (typeof balance !== "number") throw new Error("no balance field");
    let dailyBurn: number | undefined;
    try {
      const i = (await getJson("https://console.vast.ai/api/v0/instances/", h)) as {
        instances?: { dph_total?: number; actual_status?: string }[];
      };
      const running = (i.instances ?? []).filter((x) => x.actual_status === "running");
      if (running.length) dailyBurn = running.reduce((s, x) => s + (x.dph_total ?? 0), 0) * 24;
    } catch {
      // balance alone is still useful
    }
    return { service: "Own GPU", status: "ok", balance, dailyBurn, note: "Vast.ai account (shared box)" };
  } catch (e) {
    return { service: "Own GPU", status: "error", note: e instanceof Error ? e.message : String(e) };
  }
}

export async function fetchBalances(): Promise<Balance[]> {
  const live = await Promise.all([fal(), openRouter(), vast()]);
  return [
    ...live,
    { service: "Meta", status: "no_api", note: "postpaid — monthly bill at dev.meta.ai/billing" },
    { service: "Replicate", status: "no_api", note: "no balance API" },
  ];
}

/** "≈12 days", "<1 day", ">1 year". */
export function fmtDays(d: number): string {
  if (d < 1) return "<1 day";
  if (d > 365) return ">1 year";
  return `≈${Math.round(d)} days`;
}

/** Days the balance lasts at the given daily spend (null if unknown or no spend). */
export function daysLeft(balance: number | undefined, perDay: number | undefined): number | null {
  if (balance === undefined || !perDay || perDay <= 0) return null;
  return Math.max(0, balance / perDay);
}
