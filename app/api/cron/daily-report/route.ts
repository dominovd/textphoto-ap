import { buildDailyReport, sendTelegram } from "@/lib/report";

/**
 * Daily Telegram report (vercel.json cron, 06:00 UTC = 09:00 Kyiv) for the
 * previous UTC day.
 *
 * Auth: Vercel Cron sends `Authorization: Bearer $CRON_SECRET`.
 * Manual run: /api/cron/daily-report?key=<ADMIN_STATS_KEY>[&date=YYYY-MM-DD][&dry=1]
 *   dry=1 returns the text without sending it.
 * Env: CRON_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, optional REPORT_COST_ALERT ($, default 5).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const cronOk = !!process.env.CRON_SECRET && req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
  const keyOk = !!process.env.ADMIN_STATS_KEY && url.searchParams.get("key") === process.env.ADMIN_STATS_KEY;
  if (!cronOk && !keyOk) return new Response("Unauthorized", { status: 401 });

  const qDate = url.searchParams.get("date");
  const date =
    qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate)
      ? qDate
      : new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  try {
    const text = await buildDailyReport(date);
    if (url.searchParams.get("dry") === "1") {
      return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    await sendTelegram(text);
    return Response.json({ ok: true, date });
  } catch (err) {
    console.error("[report] failed:", err);
    return Response.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
