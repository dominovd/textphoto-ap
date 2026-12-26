import Link from "next/link";
import { TOOL_FACTS } from "@/lib/tool-facts";

/** Compact conditions of a tool: input, result, time, price, limit, file handling. */
export default function ToolFacts({ slug }: { slug: string }) {
  const facts = TOOL_FACTS[slug];
  if (!facts) return null;
  return (
    <dl className="-mt-6 mb-8 grid gap-x-8 gap-y-4 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
      {facts.map((f) => (
        <div key={f.label}>
          <dt className="text-[13px] font-semibold text-stone-900">{f.label}</dt>
          <dd className="mt-0.5 text-[14px] leading-snug text-stone-600">
            {f.text}
            {f.link && (
              <>
                {" "}
                <Link href={f.link.href} className="whitespace-nowrap text-brand-700 underline underline-offset-2">
                  {f.link.label}
                </Link>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
