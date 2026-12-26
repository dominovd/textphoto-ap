/**
 * Daily usage report for Telegram (sent by app/api/cron/daily-report).
 * Reads the same Redis stats as /admin/stats (lib/usage-stats.ts).
 */
import { daysLeft, fetchBalances, fmtDays } from "./balances";
import {
  aggregate,
  failureReasons,
  fmtP,
  latencyHistograms,
  loadDays,
  loadUsers,
  percentile,
  reasonText,
  total,
  type Agg,
} from "./usage-stats";

const TOOL_LABEL: Record<string, string> = {
  "ai-image-edit": "AI Image Editor",
  "pet-portrait": "Pet Portrait",
  "ai-text-image": "AI Text Effects",
  "bg-remove": "Background Remover",
  upscale: "Upscaler",
  colorize: "Colorizer",
  cartoon: "Cartoon",
  caption: "Captions",
  "instagram-bio": "Instagram Bio",
  meme: "Memes",
  ocr: "Image to Text",
  handwriting: "Handwriting",
  "translate-from-photo": "Translate",
  "alt-text": "Alt Text",
};

const AI_IMAGE_TOOLS = new Set(["ai-image-edit", "pet-portrait", "ai-text-image"]);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const money = (n: number) => (n === 0 ? "$0" : n < 0.01 ? "<$0.01" : `$${n.toFixed(2)}`);

function delta(now: number, before: number): string {
  if (!before) return now ? " (new)" : "";
  const d = Math.round(((now - before) / before) * 100);
  return d === 0 ? " (=)" : ` (${d > 0 ? "+" : ""}${d}% vs prev day)`;
}

export type ReportAlert = string;

/** Pure: build alerts from one day's aggregate (exported for tests). */
export function alertsFor(a: Agg, p95s: number | null, prevRequests: number): ReportAlert[] {
  const out: ReportAlert[] = [];
  const all = total(a.totals);
  const costLimit = Number(process.env.REPORT_COST_ALERT) || 5;
  if (a.totals.error >= 3 && a.totals.error / Math.max(all, 1) > 0.05) {
    out.push(`Server errors ${a.totals.error} (${pct(a.totals.error, all)} of requests)`);
  }
  const ai = a.byTool.filter((t) => AI_IMAGE_TOOLS.has(t.tool));
  const aiOk = ai.reduce((s, t) => s + t.c.ok, 0);
  const aiFb = ai.reduce((s, t) => s + t.c.fb, 0);
  if (aiFb >= 3 && aiFb / Math.max(aiOk, 1) > 0.2) {
    out.push(`Fallback to backup models on ${pct(aiFb, aiOk)} of AI image results (${aiFb}) — check Muse`);
  }
  if (a.cost > costLimit) out.push(`Cost ${money(a.cost)} is above the $${costLimit} alert level`);
  if (p95s !== null && p95s >= 45) out.push(`Slow: P95 ${fmtP(p95s)} (route limit 60 s)`);
  if (all === 0 && prevRequests >= 20) out.push("No tool requests at all — is the site up?");
  return out;
}

export async function buildDailyReport(date: string): Promise<string> {
  const prev = new Date(new Date(`${date}T00:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10);
  const week = [...Array(7)].map((_, i) => new Date(new Date(`${date}T00:00:00Z`).getTime() - i * 86400000).toISOString().slice(0, 10)).reverse();
  const [days, users, balances, weekDays] = await Promise.all([
    loadDays([prev, date]),
    loadUsers([date], []),
    fetchBalances(),
    loadDays(week),
  ]);
  const burn = aggregate(weekDays);
  const perDay = (svc: string) => (burn.byService.find((s) => s.service === svc)?.cost ?? 0) / 7;
  const today = aggregate([days[1]]);
  const before = aggregate([days[0]]);
  const lat = latencyHistograms([days[1]]);
  const p95 = percentile(lat.all, 0.95);
  const t = today.totals;
  const all = total(t);
  const allPrev = total(before.totals);
  const u = users?.byDay[0];

  const lines: string[] = [];
  lines.push(`<b>textphoto.app, ${date}</b> (UTC day)`);
  lines.push("");
  lines.push(`Requests: <b>${all}</b>${delta(all, allPrev)}`);
  if (u) lines.push(`Users: <b>${u.users}</b> · returning ${pct(u.returning, u.users)}`);
  lines.push(
    `Success: ${t.ok} (${pct(t.ok, all)}) · filter ${t.blocked} · limit/region ${t.limit + t.region} · errors ${t.error + t.bad_input}`,
  );
  lines.push(`Time: median ${esc(fmtP(percentile(lat.all, 0.5)))} · P95 ${esc(fmtP(p95))}`);
  lines.push(`Cost ≈ <b>${esc(money(today.cost))}</b>${t.ok ? ` (${esc(money(today.cost / t.ok))} per success)` : ""}${delta(today.cost, before.cost)}`);

  if (today.byService.length) {
    lines.push("");
    lines.push("<b>By service</b>");
    for (const s of today.byService) {
      const n = total(s.c);
      lines.push(`• ${esc(s.service)}: ${n} · ok ${pct(s.c.ok, n)}${s.c.fb ? ` · fallback ${s.c.fb}` : ""} · ${esc(money(s.cost))}`);
    }
  }
  if (today.byTool.length) {
    lines.push("");
    lines.push("<b>Top tools</b>");
    for (const r of today.byTool.slice(0, 6)) {
      const n = total(r.c);
      lines.push(`• ${esc(TOOL_LABEL[r.tool] ?? r.tool)}: ${n} · ok ${pct(r.c.ok, n)}${r.c.blocked ? ` · filter ${r.c.blocked}` : ""}`);
    }
  }
  const reasons = failureReasons([days[1]]);
  if (reasons.length) {
    lines.push("");
    lines.push("<b>Why requests failed</b>");
    for (const r of reasons.slice(0, 5)) {
      lines.push(`• ${esc(TOOL_LABEL[r.tool] ?? r.tool)}: ${esc(reasonText(r.reason))}, ${r.n}`);
    }
  }
  if (today.byCountry.length) {
    lines.push("");
    lines.push(
      "<b>Top countries</b>: " +
        today.byCountry
          .slice(0, 5)
          .map((c) => `${c.country === "XX" ? "unknown" : c.country} ${total(c.c)}`)
          .join(" · "),
    );
  }

  const lowBalance = Number(process.env.REPORT_LOW_BALANCE) || 5;
  const balLines: string[] = [];
  const alerts = alertsFor(today, p95, allPrev);
  for (const b of balances) {
    if (b.status === "ok") {
      const spend = b.dailyBurn ?? perDay(b.service);
      const left = daysLeft(b.balance, spend);
      balLines.push(`• ${esc(b.service)}: $${(b.balance ?? 0).toFixed(2)}${left !== null ? ` · ${esc(fmtDays(left))}` : ""}`);
      if ((b.balance ?? 0) < lowBalance || (left !== null && left < 7)) {
        alerts.push(`Low balance: ${b.service} $${(b.balance ?? 0).toFixed(2)}${left !== null ? ` (${fmtDays(left)})` : ""} — top up`);
      }
    } else if (b.status === "error") {
      balLines.push(`• ${esc(b.service)}: error (${esc(b.note ?? "")})`);
    } else if (b.service === "Meta") {
      balLines.push(`• Meta: postpaid · ≈${esc(money(perDay("Meta") * 30))} per 30 days at the current rate`);
    }
  }
  if (balLines.length) {
    lines.push("");
    lines.push("<b>Balances</b>");
    lines.push(...balLines);
  }
  lines.push("");
  lines.push(alerts.length ? `<b>Alerts</b>\n${alerts.map((a) => `• ${esc(a)}`).join("\n")}` : "No alerts.");
  lines.push("");
  // Link with the admin key from env (never hard-coded in the repo); the chat is private.
  const key = process.env.ADMIN_STATS_KEY;
  lines.push(
    key
      ? `<a href="https://textphoto.app/admin/stats?key=${encodeURIComponent(key)}&amp;days=7">Full report (7 days)</a>`
      : "Full report: textphoto.app/admin/stats",
  );
  return lines.join("\n");
}

export async function sendTelegram(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error("TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID are not set");
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
  });
  if (!res.ok) throw new Error(`Telegram ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
