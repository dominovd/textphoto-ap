import type { RichContent } from "@/lib/rich-content";

/** Steps, limitations, use cases and tips under the examples of a tool page. */
export default function RichToolContent({ content }: { content: RichContent }) {
  return (
    <div className="mt-16 space-y-16">
      <HowItWorksSection data={content.howItWorks} />
      <LimitationsSection data={content.limitations} />
      <UseCasesSection data={content.useCases} />
      <ProTipsSection data={content.proTips} />
    </div>
  );
}

// -----------------------------------------------------------------------------

function HowItWorksSection({
  data,
}: {
  data: RichContent["howItWorks"];
}) {
  return (
    <section>
      <SectionHeader title={data.title} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {data.steps.map((step, i) => (
          <div
            key={i}
            className="relative bg-white rounded-2xl border border-slate-200 p-6"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 font-display text-[15px] font-bold text-brand-700">
              {String(i + 1).padStart(2, "0")}
            </div>
            <h3 className="font-semibold text-lg mb-2">{step.title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {step.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

// -----------------------------------------------------------------------------

function LimitationsSection({ data }: { data: RichContent["limitations"] }) {
  return (
    <section>
      <SectionHeader title={data.title} />
      <dl className="mx-auto max-w-3xl divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-6">
        {data.items.map((it) => (
          <div key={it.title} className="py-4 sm:grid sm:grid-cols-[200px_1fr] sm:gap-6">
            <dt className="font-semibold text-slate-900">{it.title}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-slate-600 sm:mt-0.5">{it.description}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// -----------------------------------------------------------------------------

function UseCasesSection({
  data,
}: {
  data: RichContent["useCases"];
}) {
  return (
    <section>
      <SectionHeader title={data.title} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {data.items.map((u, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-slate-200 p-6"
          >
            <div className="flex items-start gap-3 mb-2">
              <div className="shrink-0 w-7 h-7 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center text-xs font-bold">
                {i + 1}
              </div>
              <h3 className="font-semibold flex-1">{u.title}</h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-3 pl-10">
              {u.description}
            </p>
            {u.examplePrompt && (
              <div className="ml-10 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 font-mono leading-relaxed">
                {u.examplePrompt}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// -----------------------------------------------------------------------------

/**
 * Renders the pro-tips list. Supports inline **bold** segments by splitting
 * each tip on the `**…**` markers without pulling in a markdown library.
 */
function ProTipsSection({
  data,
}: {
  data: RichContent["proTips"];
}) {
  return (
    <section>
      <SectionHeader title={data.title} />
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
        <ul className="space-y-4">
          {data.tips.map((tip, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="shrink-0 w-6 h-6 mt-0.5 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-[11px] font-bold">
                {i + 1}
              </span>
              <p className="text-sm text-slate-700 leading-relaxed">
                {renderInlineBold(tip)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function renderInlineBold(text: string): React.ReactNode[] {
  // Split on **…**; even-indexed parts are plain text, odd-indexed are bold.
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-slate-900">
        {part}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

// -----------------------------------------------------------------------------

function SectionHeader({ title }: { title: string }) {
  return (
    <h2 className="mx-auto mb-8 max-w-3xl text-center text-2xl font-bold sm:text-3xl">{title}</h2>
  );
}
