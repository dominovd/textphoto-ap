import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { aggregate, lastDays, loadDays, total, type Counts } from "@/lib/usage-stats";

/**
 * Private usage dashboard: /admin/stats?key=<ADMIN_STATS_KEY>&days=7&model=muse
 * Data: lib/usage.ts (daily Redis hashes, UTC days). Without ADMIN_STATS_KEY
 * set in Vercel, or with a wrong key, the page is a plain 404.
 */

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Tool stats",
  robots: { index: false, follow: false },
};

const PERIODS = [
  { days: 1, label: "Сегодня" },
  { days: 7, label: "7 дней" },
  { days: 30, label: "30 дней" },
  { days: 90, label: "90 дней" },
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
  { key: "ok", label: "Успешно", color: "#0aac23" },
  { key: "blocked", label: "Фильтр", color: "#f18a59" },
  { key: "bad_input", label: "Неверный ввод", color: "#fbb315" },
  { key: "limit", label: "Лимит", color: "#b4b4b4" },
  { key: "region", label: "Регион", color: "#d9d9d9" },
  { key: "error", label: "Ошибка", color: "#dc3c3d" },
];

const fmt = (n: number) => n.toLocaleString("ru-RU");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const money = (n: number) => (n === 0 ? "$0" : n < 0.01 ? "<$0.01" : `$${n.toFixed(2)}`);

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ [k: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const key = typeof sp.key === "string" ? sp.key : "";
  if (!process.env.ADMIN_STATS_KEY || key !== process.env.ADMIN_STATS_KEY) notFound();

  const days = PERIODS.some((p) => String(p.days) === sp.days) ? Number(sp.days) : 7;
  const model = typeof sp.model === "string" && sp.model ? sp.model : undefined;

  const agg = aggregate(await loadDays(lastDays(days)), model);
  const t = agg.totals;
  const all = total(t);
  const href = (q: { days?: number; model?: string | null }) => {
    const p = new URLSearchParams({ key });
    p.set("days", String(q.days ?? days));
    const m = q.model === undefined ? model : q.model;
    if (m) p.set("model", m);
    return `/admin/stats?${p}`;
  };
  const maxDay = Math.max(1, ...agg.byDay.map((d) => total(d.c)));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 text-stone-900">
      <h1 className="font-display text-[28px] font-bold">Статистика инструментов</h1>
      <p className="mt-1 text-[14px] text-stone-500">
        Дни по UTC. Данные собираются с момента деплоя сбора статистики. Расходы — оценка по прайсу моделей.
      </p>

      {/* Filters: one row above the charts */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Link
            key={p.days}
            href={href({ days: p.days })}
            className={`rounded-full border px-3 py-1.5 text-[14px] ${p.days === days ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 hover:border-stone-500"}`}
          >
            {p.label}
          </Link>
        ))}
        <span className="mx-2 h-5 w-px bg-stone-300" aria-hidden="true" />
        <span className="text-[14px] text-stone-500">Модель:</span>
        <Link
          href={href({ model: null })}
          className={`rounded-full border px-3 py-1.5 text-[14px] ${!model ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 hover:border-stone-500"}`}
        >
          Все
        </Link>
        {agg.providers.map((p) => (
          <Link
            key={p}
            href={href({ model: p })}
            className={`rounded-full border px-3 py-1.5 font-mono text-[13px] ${p === model ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 hover:border-stone-500"}`}
          >
            {p}
          </Link>
        ))}
      </div>

      {/* KPI tiles */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Tile label="Запросов" value={fmt(all)} />
        <Tile label="Успешно" value={fmt(t.ok)} note={pct(t.ok, all)} />
        <Tile label="Фильтр безопасности" value={fmt(t.blocked)} note={pct(t.blocked, all)} />
        <Tile label="Лимит / регион" value={fmt(t.limit + t.region)} note={pct(t.limit + t.region, all)} />
        <Tile label="Ошибки" value={fmt(t.error + t.bad_input)} note={`серверных: ${fmt(t.error)}`} />
        <Tile label="Расходы ≈" value={money(agg.cost)} note={t.ok ? `${money(agg.cost / t.ok)} / успех` : undefined} />
      </div>

      {/* Daily stacked bars */}
      <section className="mt-8 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">По дням</h2>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-stone-600">
          {SEGMENTS.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
              {s.label}
            </span>
          ))}
        </div>
        {all === 0 ? (
          <p className="mt-6 text-[14px] text-stone-500">За этот период данных пока нет.</p>
        ) : (
          <div className="mt-4 flex h-48 items-end gap-[2px] border-b border-stone-300" role="img" aria-label="Запросы по дням, по статусам">
            {agg.byDay.map((d) => {
              const n = total(d.c);
              const tip = `${d.date}: ${fmt(n)} — ` + SEGMENTS.filter((s) => d.c[s.key]).map((s) => `${s.label} ${fmt(d.c[s.key])}`).join(", ");
              return (
                <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end" title={tip}>
                  <div className="flex flex-col-reverse gap-[2px] overflow-hidden rounded-t-[4px]" style={{ height: `${(n / maxDay) * 100}%` }}>
                    {SEGMENTS.map((s) =>
                      d.c[s.key] ? (
                        <div key={s.key} style={{ flexGrow: d.c[s.key], background: s.color, minHeight: 2 }} />
                      ) : null,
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
          <summary className="cursor-pointer text-[14px] text-stone-600">Таблица по дням</summary>
          <StatusTable rows={agg.byDay.slice().reverse().map((d) => ({ name: d.date, c: d.c }))} first="День" />
        </details>
      </section>

      <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">По инструментам</h2>
        <StatusTable rows={agg.byTool.map((r) => ({ name: TOOL_LABEL[r.tool] ?? r.tool, c: r.c, cost: r.cost }))} first="Инструмент" />
      </section>

      <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-[16px] font-semibold">По моделям</h2>
        <StatusTable
          rows={agg.byProvider.map((r) => ({ name: r.provider, c: r.c, cost: r.cost, mono: true, href: href({ model: r.provider }) }))}
          first="Модель / сервис"
        />
        <p className="mt-3 text-[13px] text-stone-500">
          «Фолбэк» — успешные ответы, которым понадобилась запасная модель. «none» — запрос отклонён до вызова модели (лимит, регион, неверный ввод).
        </p>
      </section>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <p className="text-[13px] text-stone-500">{label}</p>
      <p className="mt-1 font-display text-[24px] font-bold tabular-nums">{value}</p>
      {note && <p className="text-[13px] text-stone-500 tabular-nums">{note}</p>}
    </div>
  );
}

function StatusTable({
  rows,
  first,
}: {
  rows: { name: string; c: Counts; cost?: number; mono?: boolean; href?: string }[];
  first: string;
}) {
  if (!rows.length) return <p className="mt-3 text-[14px] text-stone-500">Нет данных.</p>;
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-[14px] tabular-nums">
        <thead className="border-b border-stone-200 text-[12px] uppercase tracking-wide text-stone-500">
          <tr>
            <th className="py-2 pr-3 font-medium">{first}</th>
            <th className="py-2 pr-3 text-right font-medium">Всего</th>
            <th className="py-2 pr-3 text-right font-medium">Успешно</th>
            <th className="py-2 pr-3 text-right font-medium">Успех %</th>
            <th className="py-2 pr-3 text-right font-medium">Фильтр</th>
            <th className="py-2 pr-3 text-right font-medium">Лимит</th>
            <th className="py-2 pr-3 text-right font-medium">Регион</th>
            <th className="py-2 pr-3 text-right font-medium">Неверный ввод</th>
            <th className="py-2 pr-3 text-right font-medium">Ошибки</th>
            <th className="py-2 pr-3 text-right font-medium">Фолбэк</th>
            <th className="py-2 pr-3 text-right font-medium">Ср. время</th>
            {rows.some((r) => r.cost !== undefined) && <th className="py-2 text-right font-medium">≈ $</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const n = total(r.c);
            return (
              <tr key={r.name} className="border-b border-stone-100 last:border-0">
                <td className={`py-2 pr-3 ${r.mono ? "font-mono text-[13px]" : ""}`}>
                  {r.href ? <Link href={r.href} className="underline decoration-stone-300 hover:decoration-stone-600">{r.name}</Link> : r.name}
                </td>
                <td className="py-2 pr-3 text-right">{fmt(n)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.ok)}</td>
                <td className="py-2 pr-3 text-right">{pct(r.c.ok, n)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.blocked)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.limit)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.region)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.bad_input)}</td>
                <td className={`py-2 pr-3 text-right ${r.c.error ? "font-semibold text-[#b42318]" : ""}`}>{fmt(r.c.error)}</td>
                <td className="py-2 pr-3 text-right">{fmt(r.c.fb)}</td>
                <td className="py-2 pr-3 text-right">{r.c.ok ? `${(r.c.ms / r.c.ok / 1000).toFixed(1)} с` : "—"}</td>
                {r.cost !== undefined && <td className="py-2 text-right">{money(r.cost)}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
