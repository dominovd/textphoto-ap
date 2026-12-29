import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCategory, singleToolHref } from "@/lib/categories";
import {
  getTool,
  tools,
} from "@/lib/tools";
import OCRTool from "@/components/tools/OCRTool";
import TextEffectTool from "@/components/tools/TextEffectTool";
import BgRemoveTool from "@/components/tools/BgRemoveTool";
import UpscaleTool from "@/components/tools/UpscaleTool";
import ImageProcessTool, {
  COLORIZE_CONFIG,
  CARTOON_CONFIG,
} from "@/components/tools/ImageProcessTool";
import AiTextEffectTool from "@/components/tools/AiTextEffectTool";
import { TEXT_EFFECT_STYLES } from "@/lib/text-effect-styles";
import PetPortraitTool from "@/components/tools/PetPortraitTool";
import { PET_PORTRAIT_STYLES } from "@/lib/pet-portrait-styles";
import TextOnPhotoTool from "@/components/tools/TextOnPhotoTool";
import AiImageEditorTool from "@/components/tools/AiImageEditorTool";
import RichToolContent from "@/components/RichToolContent";
import { getRichContent } from "@/lib/rich-content";
import { RELATED_TOOLS } from "@/lib/related-tools";
import ToolShowcase from "@/components/ToolShowcase";
import ToolDemo, { DEMO_REPLACES_EXAMPLES } from "@/components/ToolDemo";
import ToolFacts from "@/components/ToolFacts";
import ToolExamples from "@/components/ToolExamples";
import { getToolMedia } from "@/lib/tool-media";
import { NAV_CATEGORIES } from "@/lib/nav";
import { ToolIcon, getToolIconColors } from "@/lib/tool-icons";

export function generateStaticParams() {
  return tools.map((t) => ({ category: t.category, tool: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; tool: string }>;
}): Promise<Metadata> {
  const { category, tool } = await params;
  const t = getTool(category, tool);
  if (!t) return { title: "Not found" };
  // The brand comes from the title template in app/layout.tsx.
  const title = ["text-effect", "text-on-photo", "curved-text"].includes(t.component ?? "") ? `${t.name}: Free, No Signup` : t.name;
  return {
    title,
    description: t.shortDescription,
    alternates: {
      canonical: `https://textphoto.app/${t.category}/${t.slug}`,
    },
    openGraph: {
      title: t.name,
      description: t.shortDescription,
      url: `https://textphoto.app/${t.category}/${t.slug}`,
    },
  };
}

function renderTool(componentKey: string | null, slug: string) {
  switch (componentKey) {
    case "ocr":
      return <OCRTool />;
    case "text-effect":
      return <TextEffectTool slug={slug} />;
    case "bg-remove":
      return <BgRemoveTool />;
    case "upscale":
      return <UpscaleTool />;
    case "colorize":
      return <ImageProcessTool config={COLORIZE_CONFIG} />;
    case "cartoon":
      return <ImageProcessTool config={CARTOON_CONFIG} />;
    case "ai-text-effect": {
      // Use-case landing pages: lookup style whose seoSlug matches the tool slug.
      // Falls back to undefined for the generic /text-art/ai-text-effect page.
      const presetStyle = TEXT_EFFECT_STYLES.find((s) => s.seoSlug === slug);
      return <AiTextEffectTool defaultStyleId={presetStyle?.id} />;
    }
    case "pet-portrait": {
      // Use-case landing pages: lookup pet style whose seoSlug matches the tool slug.
      const presetStyle = PET_PORTRAIT_STYLES.find((s) => s.seoSlug === slug);
      return <PetPortraitTool defaultStyleId={presetStyle?.id} />;
    }
    case "ai-image-edit":
      return <AiImageEditorTool />;
    case "text-on-photo":
      return <TextOnPhotoTool mode="photo" />;
    case "curved-text":
      return <TextOnPhotoTool mode="curve" />;
    default:
      return (
        <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center bg-white">
          <p className="text-slate-700 font-medium mb-2">
            This tool is on our roadmap
          </p>
          <p className="text-slate-500 text-sm">
            We&apos;re shipping it soon. In the meantime, try our launched
            tools below.
          </p>
        </div>
      );
  }
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ category: string; tool: string }>;
}) {
  const { category, tool } = await params;
  const t = getTool(category, tool);
  if (!t) notFound();

  const cat = getCategory(category);
  const hubIsTool = singleToolHref(category) !== null;
  const related = (RELATED_TOOLS[t.slug] ?? []).flatMap(([slug, reason]) => {
    const tool = tools.find((x) => x.slug === slug);
    return tool ? [{ tool, reason }] : [];
  });
  const media = getToolMedia(t.slug);
  const richContent = getRichContent(t.slug);
  // Tools that take a photo through a file input (examples load into it).
  const takesPhoto = ![null, "text-effect", "ai-text-effect", "ai-image-edit", "text-on-photo", "curved-text"].includes(t.component);

  // JSON-LD: BreadcrumbList + SoftwareApplication + FAQPage
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://textphoto.app/" },
          ...(hubIsTool
            ? []
            : [
                {
                  "@type": "ListItem",
                  position: 2,
                  name: cat?.name ?? t.category,
                  item: `https://textphoto.app/${t.category}`,
                },
              ]),
          {
            "@type": "ListItem",
            position: hubIsTool ? 2 : 3,
            name: t.name,
            item: `https://textphoto.app/${t.category}/${t.slug}`,
          },
        ],
      },
      {
        "@type": "SoftwareApplication",
        name: t.name,
        description: t.shortDescription,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        url: `https://textphoto.app/${t.category}/${t.slug}`,
      },
      {
        "@type": "FAQPage",
        mainEntity: t.faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6">
        <Link href="/" className="hover:text-brand-600">
          Home
        </Link>
        {!hubIsTool && (
          <>
            <span>/</span>
            <Link href={`/${t.category}`} className="hover:text-brand-600">
              {NAV_CATEGORIES.find((c) => c.slug === t.category)?.label ?? cat?.name ?? t.category}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-slate-900">{t.label}</span>
      </nav>

      <div className="flex flex-col lg:flex-row items-start gap-4 mb-8">
        <div className="flex-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mb-3">{t.name}</h1>
          <p className="text-stone-600 text-[16px] sm:text-[17px] max-w-2xl">
            {t.heroSubtitle ?? t.shortDescription}
          </p>
        </div>
      </div>

      {/* Actual tool — id is the anchor target for the CTA button at the bottom */}
      <div id="tool-top" className="mb-12 scroll-mt-20">
        {renderTool(t.component, t.slug)}
        {takesPhoto && media?.examples?.length ? <ToolExamples examples={media.examples} /> : null}
      </div>

      <ToolFacts slug={t.slug} />

      {/* Answer paragraph: what you get and what makes this tool different (45-60 words) */}
      {t.answer && (
        <p className="mb-12 max-w-3xl text-[15px] leading-relaxed text-stone-600">{t.answer}</p>
      )}

      <nav aria-label="On this page" className="mb-10 flex flex-wrap gap-2">
        {[
          ["#examples", "Examples"],
          ["#guide", "How to use and limits"],
          ["#faq", "FAQ"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="flex min-h-11 items-center rounded-full border border-stone-300 bg-white px-4 text-[14px] font-medium text-stone-800 hover:border-brand-400">
            {label}
          </a>
        ))}
      </nav>

      <div id="examples" className="scroll-mt-20">
      <ToolDemo slug={t.slug} />

      {media && !DEMO_REPLACES_EXAMPLES.has(t.slug) && (
        <ToolShowcase media={media} toolName={t.name} hideMain={t.component === "ai-image-edit"} />
      )}
      <a href="#tool-top" className="inline-flex min-h-11 items-center rounded-xl border border-stone-300 bg-white px-4 text-[15px] font-medium text-stone-800 hover:border-brand-400">
        ↑ Back to the tool
      </a>
      </div>

      <div id="guide" className="scroll-mt-20">{richContent && <RichToolContent content={richContent} />}</div>

      {/* FAQ */}
      <section id="faq" className="mt-16 max-w-3xl mx-auto scroll-mt-20">
        <h2 className="mb-8 text-center text-2xl font-bold sm:text-3xl">
          {richContent?.faqTitle ?? "Frequently asked questions"}
        </h2>
        <div className="space-y-3">
          {t.faq.map((f, i) => (
            <details
              key={i}
              className="group rounded-2xl border border-slate-200 bg-white hover:border-slate-300 transition open:border-brand-300 open:shadow-sm"
            >
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-4 p-5">
                <span className="font-medium text-slate-900 text-sm sm:text-base">
                  {f.q}
                </span>
                <span className="shrink-0 w-7 h-7 rounded-full bg-slate-100 group-open:bg-brand-100 flex items-center justify-center transition">
                  <svg
                    className="w-4 h-4 text-slate-500 group-open:text-brand-700 group-open:rotate-45 transition-transform duration-200"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
              </summary>
              <div className="px-5 pb-5 text-sm text-slate-600 leading-relaxed">
                {f.a}
                {f.more === "limits" && (
                  <>
                    {" "}
                    <Link href="/about#limits" className="text-brand-700 underline underline-offset-2">
                      How the limits work
                    </Link>
                  </>
                )}
              </div>
            </details>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">
          Something else? Email{" "}
          <a href="mailto:info@textphoto.app" className="text-brand-600 hover:underline">
            info@textphoto.app
          </a>
          .
        </p>
      </section>

      {/* Next task: hand-picked in lib/related-tools.ts */}
      <section className="mx-auto mt-16 max-w-3xl">
        {related.length > 0 && (
          <>
            <h2 className="mb-6 text-center text-2xl font-bold sm:text-3xl">What to do next</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {related.map(({ tool: r, reason }) => {
                const colors = getToolIconColors(r.category);
                return (
                  <Link
                    key={r.slug}
                    href={`/${r.category}/${r.slug}`}
                    className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-brand-300 hover:shadow-md"
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[20px] ${colors.bg} ${colors.fg}`}
                    >
                      <ToolIcon slug={r.slug} />
                    </span>
                    <span>
                      <span className="block font-semibold group-hover:text-brand-700">{r.label}</span>
                      <span className="block text-sm leading-relaxed text-slate-500">{reason}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </>
        )}
        <p className="mt-6 text-center">
          <Link href="/search" className="text-sm font-semibold text-brand-700 hover:underline">
            See all {tools.length} tools
          </Link>
        </p>
      </section>
    </div>
  );
}
