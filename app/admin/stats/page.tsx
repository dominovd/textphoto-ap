import type { Metadata } from "next";
import Link from "next/link";
import { daysLeft, fetchBalances, fmtDays } from "@/lib/balances";
import { notFound } from "next/navigation";
import {
  aggregate,
  countryName,
  editTopics, failureReasons,
  fmtP,
  lastDays,
  latencyHistograms,
  loadDays,
  loadUsers,
  percentile,
  reasonText,
  total,
  type Counts,
} from "@/lib/usage-stats";

/**
 * Private usage dashboard:
 *   /admin/stats?key=<ADMIN_STATS_KEY>&days=7&service=fal&model=seedream-edit&country=US
 * Data: lib/usage.ts (daily Redis hashes, UTC days). Without ADMIN_STATS_KEY
 * set in Vercel, or with a wrong key, the page is a plain 404.
 */

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Tool stats",
  robots: { index: false, follow: false },
};

const PERIODS = [
  { days: 1, label: "Today" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];

const TOOL_LABEL: Record<string, string> = {
  "ai-image-edit": "AI Image Editor",
  "pet-portrait": "Pet Portrait",
  "ai-text-image": "AI Text Effects",
  "bg-remove": "Background Remover",
  upscale: "Photo Upscaler",
  colorize: "Photo Colorizer",
  cartoon: "Photo to Cartoon",
  caption: "Captions",
  "instagram-bio": "Instagram Bio",
  meme: "Meme Generator",
  ocr: "Image to Text",
  handwriting: "Handwriting to Text",
  "translate-from-photo": "Translate from Photo",
  "alt-text": "Alt Text",
};

// Status colors (dataviz reference status palette); always shown with a label.
const SEGMENTS: { key: keyof Counts; label: string; color: string }[] = [
  { key: "ok", label: "Success", color: "#0aac23" },
  { key: "blocked", label: "Safety filter", color: "#f18a59" },
  { key: "bad_input", label: "Bad input", color: "#fbb315" },
  { key: "limit", label: "Rate limit", color: "#b4b4b4" },
  { key: "region", label: "Region", color: "#d9d9d9" },
  { key: "error", label: "Error", color: "#dc3c3d" },
];

const fmt = (n: number) => n.toLocaleString("en-US");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const money = (n: number) => (n === 0 ? "$0" : n < 0.01 ? "<$0.01" : `$${n.toFixed(2)}`);

const chip = (active: boolean, mono = false) =>
  `rounded-full border px-3 py-1.5 ${mono ? "font-mono text-[13px]" : "text-[14px]"} ${
    active ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 hover:border-stone-500"
  }`;

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ [k: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  const key = str(sp.key) ?? "";
  if (!process.env.ADMIN_STATS_KEY || key !== process.env.ADMIN_STATS_KEY) notFound();

  const days = PERIODS.some((p) => String(p.days) === sp.days) ? Number(sp.days) : 7;
  const service = str(sp.service);
  const model = str(sp.model);
  const country = str(sp.country);

  const dates = lastDays(days);
  const burnDates = lastDays(7);
  const [loaded, users, balances, burnDays] = await Promise.all([
    loadDays(dates),
    loadUsers(dates, Object.keys(TOOL_LABEL)),
    fetchBalances(),
    loadDays(burnDates),
  ]);
  // Spend per service per day over the last 7 days (our estimate) → "days left".
  const burn = aggregate(burnDays);
  const perDay = (svc: string) => (burn.byService.find((s) => s.service === svc)?.cost ?? 0) / 7;
  const agg = aggregate(loaded, { service, provider: model, country });
  const reasons = failureReasons(loaded, { service, provider: model });
  const topics = editTopics(loaded);
  const topicOk = topics.reduce((a, t) => a + t.ok, 0);
  // Latency histograms honour service/model, not country (kept per tool|provider).
  const lat = latencyHistograms(loaded, { service, provider: model });
  const p95 = (h?: number[]) => fmtP(h ? percentile(h, 0.95) : null);
  const userSum = users?.byDay.reduce((a, d) => a + d.users, 0) ?? 0;
  const returningSum = users?.byDay.reduce((a, d) => a + d.returning, 0) ?? 0;
  const maxUsers = Math.max(1, ...(users?.byDay.map((d) => d.users) ?? [0]));
  // Filter options always come from the whole period, not from the filtered view.
  const options = aggregate(loaded);
  const models = options.providers.filter((p) => !service || p.service === service);

  const t = agg.totals;
  const all = total(t);
  const href = (q: { days?: number; service?: string | null; model?: string | null; country?: string | null }) => {
    const p = new URLSearchParams({ key });
    p.set("days", String(q.days ?? days));
    const s = q.service === undefined ? service : q.service;
    const m = q.model === undefined ? model : q.model;
    const c = q.country === undefined ? country : q.country;
    if (s) p.set("service", s);
    if (m) p.set("model", m);
    if (c) p.set("country", c);
    return `/admin/stats?${p}`;
  };
  const maxDay = Math.max(1, ...agg.byDay.map((d) => total(d.c)));
  const filterNote = [service, model, country && countryName(country)].filter(Boolean).join(" · ");
  // Top countries as chips; the full list is in the "By country" table (rows are links).
  const topCountries = options.countries.slice(0, 12);
  if (country && !topCountries.includes(country)) topCountries.push(country);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 text-stone-900">
      <h1 className="font-display text-[28px] font-bold">Tool usage</h1>
      <p className="mt-1 text-[14px] text-stone-500">
        UTC days. Collected since the stats deploy. Cost is an estimate from model list prices.
      </p>

      {/* Filters: one block above the charts */}
      <div className="mt-5 space-y-3">
        <FilterRow label="Period">
          {PERIODS.map((p) => (
            <Link key={p.days} href={href({ days: p.days })} className={chip(p.days === days)}>
              {p.label}
            </Link>
          ))}
        </FilterRow>
        <FilterRow label="Service">
          <Link href={href({ service: null, model: null })} className={chip(!service)}>
            All
          </Link>
          {options.services.map((s) => (
            <Link key={s} href={href({ service: s, model: null })} className={chip(s === service)}>
              {s}
            </Link>
          ))}
        </FilterRow>
        <FilterRow label="Model">
          <Link href={href({ model: null })} className={chip(!model)}>
            All{service ? ` ${service}` : ""}
          </Link>
          {models.map((p) => (
            <Link key={p.provider} href={href({ model: p.provider })} className={chip(p.provider === model, true)}>
              {p.provider}
            </Link>
          ))}
        </FilterRow>
        <FilterRow label="Country">
          <Link href={href({ country: null })} className={chip(!country)}>
            All
          </Link>
          {topCountries.map((c) => (
            <Link key={c} href={href({ country: c })} className={chip(c === country)} title={countryName(c)}>
              {c === "XX" ? "Unknown" : c}
            </Link>
          ))}
        </FilterRow>
      </div>

      {/* Balances */}
      <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {balances.map((b) => {
          const spend = b.dailyBurn ?? perDay(b.service);
          const left = daysLeft(b.balance, spend);
          const low = b.status === "ok" && ((b.balance ?? 0) < 5 || (left !== null && left < 7));
          return (
            <div key={b.service} className={`rounded-2xl border bg-white p-4 ${low ? "border-[#dc3c3d]" : "border-stone-200"}`}>
              <p className="text-[13px] text-stone-500">{b.service} balance</p>
              <p className="mt-1 font-display text-[22px] font-bold tabular-nums">
                {b.status === "ok" ? `$${(b.balance ?? 0).toFixed(2)}` : "—"}
              </p>
              <p className="break-words text-[13px] text-stone-500">
                {b.status === "ok"
                  ? left !== null
                    ? `${low ? "Low · " : ""}${fmtDays(left)} at ${money(spend)}/day`
                    : "no spend in the last 7 days"
                  : b.status === "not_configured"
                    ? `not configured${b.note ? ` (${b.note})` : ""}`
                    : b.status === "no_api"
                      ? `${b.note}${b.service === "Meta" ? ` · ≈${money(perDay("Meta") * 30)}/30d` : ""}`
                      : `error: ${b.note}`}
              </p>
            </div>
          );
        })}
      </section>

      {/* KPI tiles */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <Tile label="Requests" value={fmt(all)} note={filterNote || undefined} />
        <Tile label="Unique users ≈" value={users ? fmt(users.periodUsers) : "—"} note="all tools, whole period" />
        <Tile label="Returning ≈" value={pct(returningSum, userSum)} note="seen in the prior 7 days" />
        <Tile label="Success" value={fmt(t.ok)} note={pct(t.ok, all)} />
        <Tile label="Safety filter" value={fmt(t.blocked)} note={pct(t.blocked, all)} />
        <Tile label="Rate limit / region" value={fmt(t.limit + t.region)} note={pct(t.limit + t.region, all)} />
        <Tile label="Errors" value={fmt(t.error + t.bad_input)} note={`server: ${fmt(t.error)}`} />
        <Tile label="Median time" value={fmtP(percentile(lat.all, 0.5))} note="successful calls" />
        <Tile label="P95 time" value={fmtP(percentile(lat.all, 0.95))} note="route limit is 60 s" />
        <Tile label="Cost ≈" value={money(agg.cost)} note={t.ok ? `${money(agg.cost / t.ok)} per success` : undefined} />
      </div>

      {/* Users by day: new vs returning (categorical slots 1–2) */}
      <section className="mt-8 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">Users by day</h2>
        <p className="mt-1 text-[13px] text-stone-500">
          Unique visitors who used any tool (hashed IP, HyperLogLog ≈1% error). Not affected by the service, model and country filters.
        </p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-stone-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "#257de0" }} aria-hidden="true" />
            New
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "#f47230" }} aria-hidden="true" />
            Returning (seen in the 7 days before)
          </span>
        </div>
        {!users || userSum === 0 ? (
          <p className="mt-6 text-[14px] text-stone-500">No user data for this period yet.</p>
        ) : (
          <div className="mt-4 flex h-36 items-end gap-[2px] border-b border-stone-300" role="img" aria-label="Users per day, new and returning">
            {users.byDay.map((d) => (
              <div
                key={d.date}
                className="flex h-full flex-1 flex-col justify-end"
                title={`${d.date}: ${fmt(d.users)} users — new ${fmt(d.users - d.returning)}, returning ${fmt(d.returning)}`}
              >
                <div className="flex flex-col-reverse gap-[2px] overflow-hidden rounded-t-[4px]" style={{ height: `${(d.users / maxUsers) * 100}%` }}>
                  {d.users - d.returning > 0 && <div style={{ flexGrow: d.users - d.returning, background: "#257de0", minHeight: 2 }} />}
                  {d.returning > 0 && <div style={{ flexGrow: d.returning, background: "#f47230", minHeight: 2 }} />}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Daily stacked bars */}
      <section className="mt-8 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">By day</h2>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-stone-600">
          {SEGMENTS.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
              {s.label}
            </span>
          ))}
        </div>
        {all === 0 ? (
          <p className="mt-6 text-[14px] text-stone-500">No data for this period yet.</p>
        ) : (
          <div className="mt-4 flex h-48 items-end gap-[2px] border-b border-stone-300" role="img" aria-label="Requests per day by status">
            {agg.byDay.map((d) => {
              const n = total(d.c);
              const tip =
                `${d.date}: ${fmt(n)} — ` +
                SEGMENTS.filter((s) => d.c[s.key]).map((s) => `${s.label} ${fmt(d.c[s.key])}`).join(", ");
              return (
                <div key={d.date} className="flex h-full flex-1 flex-col justify-end" title={tip}>
                  <div className="flex flex-col-reverse gap-[2px] overflow-hidden rounded-t-[4px]" style={{ height: `${(n / maxDay) * 100}%` }}>
                    {SEGMENTS.map((s) =>
                      d.c[s.key] ? <div key={s.key} style={{ flexGrow: d.c[s.key], background: s.color, minHeight: 2 }} /> : null,
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {all > 0 && (
          <div className="mt-1 flex justify-between text-[12px] text-stone-500">
            <span>{agg.byDay[0]?.date}</span>
            <span>{agg.byDay[agg.byDay.length - 1]?.date}</span>
          </div>
        )}
        <details className="mt-4">
          <summary className="cursor-pointer text-[14px] text-stone-600">Table by day</summary>
          <StatusTable rows={agg.byDay.slice().reverse().map((d) => ({ name: d.date, c: d.c }))} first="Day" />
        </details>
      </section>

      <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">Why requests failed</h2>
        <p className="mt-1 text-[13px] text-stone-500">
          Collected since 2026-12-26. Prompts are never stored, only whether they contain sexual words.
          {country ? " Not split by country." : ""}
        </p>
        {reasons.length ? (
          <table className="mt-3 w-full max-w-3xl text-left text-[14px] tabular-nums">
            <thead className="text-[13px] text-stone-500">
              <tr>
                <th className="py-2 pr-3 font-medium">Reason</th>
                <th className="py-2 pr-3 font-medium">Tool</th>
                <th className="py-2 pr-3 font-medium">Model</th>
                <th className="py-2 text-right font-medium">Requests</th>
              </tr>
            </thead>
            <tbody>
              {reasons.map((r) => (
                <tr key={`${r.tool}|${r.provider}|${r.reason}`} className="border-t border-stone-100">
                  <td className="py-2 pr-3">{reasonText(r.reason)}</td>
                  <td className="py-2 pr-3">{TOOL_LABEL[r.tool] ?? r.tool}</td>
                  <td className="py-2 pr-3 font-mono text-[13px]">{r.provider}</td>
                  <td className="py-2 text-right">{fmt(r.n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-3 text-[14px] text-stone-500">No failures recorded in this period.</p>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">What people edit (AI Photo Editor)</h2>
        <p className="mt-1 text-[13px] text-stone-500">
          Collected since 2026-12-26, whole period, filters do not apply. Guessed from words in the request, the text is
          not stored. Requests like &quot;change the background&quot; count as unclear, so the product share is a minimum.
        </p>
        {topics.length ? (
          <table className="mt-3 w-full max-w-xl text-left text-[14px] tabular-nums">
            <thead className="text-[13px] text-stone-500">
              <tr>
                <th className="py-2 pr-3 font-medium">Topic</th>
                <th className="py-2 pr-3 text-right font-medium">Edits</th>
                <th className="py-2 pr-3 text-right font-medium">Share</th>
                <th className="py-2 pr-3 text-right font-medium">Blocked</th>
                <th className="py-2 text-right font-medium">Failed</th>
              </tr>
            </thead>
            <tbody>
              {topics.map((t) => (
                <tr key={t.topic} className="border-t border-stone-100">
                  <td className="py-2 pr-3 capitalize">{t.topic.replace("_", " ")}</td>
                  <td className="py-2 pr-3 text-right">{fmt(t.ok)}</td>
                  <td className="py-2 pr-3 text-right">{topicOk ? `${Math.round((t.ok / topicOk) * 100)}%` : "0%"}</td>
                  <td className="py-2 pr-3 text-right">{fmt(t.blocked)}</td>
                  <td className="py-2 text-right">{fmt(t.failed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-3 text-[14px] text-stone-500">Nothing recorded in this period.</p>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">By service</h2>
        <StatusTable
          rows={agg.byService.map((r) => ({ name: r.service, c: r.c, cost: r.cost, p95: p95(lat.service.get(r.service)), href: href({ service: r.service, model: null }) }))}
          first="Service"
        />
      </section>

      <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">By country</h2>
        <StatusTable
          rows={agg.byCountry.map((r) => ({
            name: countryName(r.country),
            sub: r.country === "XX" ? undefined : r.country,
            c: r.c,
            cost: r.cost,
            href: href({ country: r.country }),
          }))}
          first="Country"
          limit={25}
        />
      </section>

      <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">By tool</h2>
        <StatusTable
          rows={agg.byTool.map((r) => ({
            name: TOOL_LABEL[r.tool] ?? r.tool,
            c: r.c,
            cost: r.cost,
            p95: p95(lat.tool.get(r.tool)),
            users: users?.byTool.get(r.tool),
          }))}
          first="Tool"
        />
      </section>

      <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">By model</h2>
        <StatusTable
          rows={agg.byProvider.map((r) => ({
            name: r.provider,
            sub: r.service,
            c: r.c,
            cost: r.cost,
            p95: p95(lat.provider.get(r.provider)),
            mono: true,
            href: href({ service: r.service, model: r.provider }),
          }))}
          first="Model"
        />
        <p className="mt-3 text-[13px] text-stone-500">
          P95 = 95% of successful calls finished under this time (from latency buckets; country filter not applied). Region = visitor blocked by Muse geo rules (lib/geo.ts). “Fallback” = successful calls that needed a backup model. “none” (service Rejected) = the request was refused before any
          model was called (rate limit, region, bad input).
        </p>
      </section>
    </div>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-16 shrink-0 text-[13px] font-medium uppercase tracking-wide text-stone-500">{label}</span>
      {children}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <p className="text-[13px] text-stone-500">{label}</p>
      <p className="mt-1 font-display text-[24px] font-bold tabular-nums">{value}</p>
      {note && <p className="truncate text-[13px] text-stone-500 tabular-nums">{note}</p>}
    </div>
  );
}

function StatusTable({
  rows: allRows,
  first,
  limit,
}: {
  rows: { name: string; sub?: string; c: Counts; cost?: number; p95?: string; users?: number; mono?: boolean; href?: string }[];
  first: string;
  limit?: number;
}) {
  if (!allRows.length) return <p className="mt-3 text-[14px] text-stone-500">No data.</p>;
  const rows = limit ? allRows.slice(0, limit) : allRows;
  const hidden = allRows.length - rows.length;
  const hasP95 = rows.some((r) => r.p95 !== undefined);
  const hasUsers = rows.some((r) => r.users !== undefined);
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[860px] text-left text-[14px] tabular-nums">
        <thead className="border-b border-stone-200 text-[12px] uppercase tracking-wide text-stone-500">
          <tr>
            <th className="py-2 pr-3 font-medium">{first}</th>
            {hasUsers && <th className="py-2 pr-3 text-right font-medium">Users ≈</th>}
            <th className="py-2 pr-3 text-right font-medium">Total</th>
            <th className="py-2 pr-3 text-right font-medium">Success</th>
            <th className="py-2 pr-3 text-right font-medium">Success %</th>
            <th className="py-2 pr-3 text-right font-medium">Filter</th>
            <th className="py-2 pr-3 text-right font-medium">Limit</th>
            <th className="py-2 pr-3 text-right font-medium">Region</th>
            <th className="py-2 pr-3 text-right font-medium">Bad input</th>
            <th className="py-2 pr-3 text-right font-medium">Errors</th>
            <th className="py-2 pr-3 text-right font-medium">Fallback</th>
            <th className="py-2 pr-3 text-right font-medium">Avg time</th>
            {hasP95 && <th className="py-2 pr-3 text-right font-medium">P95</th>}
            {rows.some((r) => r.cost !== undefined) && <th className="py-2 text-right font-medium">≈ $</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const n = total(r.c);
            return (
              <tr key={r.name} className="border-b border-stone-100 last:border-0">
                <td className={`py-2 pr-3 ${r.mono ? "font-mono text-[13px]" : ""}`}>
                  {r.href ? (
                    <Link href={r.href} className="underline decoration-stone-300 hover:decoration-stone-600">
                      {r.name}
                    </Link>
                  ) : (
                    r.name
                  )}
                  {r.sub && <span className="ml-2 font-sans text-[12px] text-stone-400">{r.sub}</span>}
                </td>
                {hasUsers && <td className="py-2 pr-3 text-right">{r.users === undefined ? "—" : fmt(r.users)}</td>}
                <td className="py-2 pr-3 text-right">{fmt(n)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.ok)}</td>
                <td className="py-2 pr-3 text-right">{pct(r.c.ok, n)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.blocked)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.limit)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.region)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.bad_input)}</td>
                <td className={`py-2 pr-3 text-right ${r.c.error ? "font-semibold text-[#b42318]" : ""}`}>{fmt(r.c.error)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.fb)}</td>
                <td className="py-2 pr-3 text-right">{r.c.ok ? `${(r.c.ms / r.c.ok / 1000).toFixed(1)} s` : "—"}</td>
                {hasP95 && <td className="py-2 pr-3 text-right">{r.p95 ?? "—"}</td>}
                {r.cost !== undefined && <td className="py-2 text-right">{money(r.cost)}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      {hidden > 0 && <p className="mt-2 text-[13px] text-stone-500">+{hidden} more with fewer requests</p>}
    </div>
  );
}
