import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { tools } from "@/lib/tools";
import { ToolIcon } from "@/lib/tool-icons";
import { HOME_COPY as C } from "@/lib/home-copy";
import { HERO_PAIR, PET_IMAGES, POSSIBILITY_PAIRS } from "@/lib/home-media";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import HeroUpload from "@/components/home/HeroUpload";

export const metadata: Metadata = {
  title: { absolute: C.metaTitle },
  description: C.metaDescription,
  alternates: { canonical: "https://textphoto.app/" },
  openGraph: { title: C.metaTitle, description: C.metaDescription, url: "https://textphoto.app" },
};

const EDITOR = "/enhance/ai-image-editor";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://textphoto.app/#organization",
      name: "TextPhoto",
      url: "https://textphoto.app",
      logo: "https://textphoto.app/icon.svg",
      email: "info@textphoto.app",
    },
    {
      "@type": "WebSite",
      "@id": "https://textphoto.app/#website",
      url: "https://textphoto.app",
      name: "TextPhoto",
      description: C.metaDescription,
      publisher: { "@id": "https://textphoto.app/#organization" },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: "https://textphoto.app/search?q={search_term_string}",
        },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: C.faq.items.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 sm:pt-10 lg:pb-14">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10">
          <div>
            <h1 className="font-display text-[32px] font-bold leading-[1.1] tracking-tight text-stone-900 sm:text-5xl">
              {C.h1}
            </h1>
            <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-stone-600 sm:text-[17px]">
              {C.subtitle.split("AI photo editor")[0]}
              <Link href={EDITOR} className="font-medium text-brand-700 underline underline-offset-2">
                AI photo editor
              </Link>
              {C.subtitle.split("AI photo editor")[1]}
            </p>
            <div className="mt-5">
              <HeroUpload />
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-medium">
              {C.otherTasks.map(({ slug, label }) => {
                const t = tools.find((x) => x.slug === slug)!;
                return (
                  <li key={slug}>
                    <Link href={`/${t.category}/${slug}`} className="text-brand-700 hover:underline">
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <p className="mt-5 text-[15px] leading-relaxed text-stone-600">{C.answer}</p>
          </div>

          <figure className="lg:pt-2">
            <BeforeAfterSlider
              beforeSrc={HERO_PAIR.before}
              afterSrc={HERO_PAIR.after}
              beforeLabel="Before"
              afterLabel="After"
              alt={HERO_PAIR.alt}
              beforeOnLeft
              cover
              className="aspect-[4/3] lg:aspect-[5/4]"
            />
            <figcaption className="mt-3 text-center">
              <span className="inline-block rounded-full border border-stone-200 bg-white px-4 py-1.5 text-[14px] italic text-stone-700">
                “{C.heroPrompt}”
              </span>
            </figcaption>
          </figure>
        </div>

      </section>

      {/* Possibilities */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <h2 className="font-display text-[26px] font-bold leading-tight tracking-tight sm:text-4xl">
          {C.possibilities.title}
        </h2>
        <p className="mt-2 text-[16px] text-stone-600">{C.possibilities.subtitle}</p>
        {C.possibilities.groups.map((name, g) => (
          <div key={name} className="mt-7">
            <h3 className="text-[18px] font-semibold text-stone-900">{name}</h3>
            <div className="no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
              {C.possibilities.cards.slice(g * 3, g * 3 + 3).map((card, i) => {
                const pair = POSSIBILITY_PAIRS[g * 3 + i];
                return (
                  <article
                    key={card.title}
                    className="w-[82%] shrink-0 snap-start overflow-hidden rounded-2xl border border-stone-200 bg-white md:w-auto"
                  >
                    <BeforeAfterSlider
                      beforeSrc={pair.before}
                      afterSrc={pair.after}
                      beforeLabel="Before"
                      afterLabel="After"
                      alt={pair.alt}
                      beforeOnLeft
                      cover
                      className="aspect-[4/3] rounded-none"
                    />
                    <div className="p-4">
                      <h4 className="font-display text-[18px] font-bold">{card.title}</h4>
                      <p className="mt-1 text-[15px] leading-relaxed text-stone-600">{card.text}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ))}
        <p className="mt-6 text-center">
          <Link href={EDITOR} className="text-[16px] font-semibold text-brand-700 hover:underline">
            {C.possibilities.link} →
          </Link>
        </p>
      </section>

      {/* Pet portraits */}
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid items-center gap-6 overflow-hidden rounded-3xl bg-pet-50 p-6 sm:p-10 md:grid-cols-2">
          <div>
            <h2 className="font-display text-[28px] font-bold leading-tight tracking-tight sm:text-4xl">
              {C.pet.title}
            </h2>
            <p className="mt-3 max-w-md text-[16px] leading-relaxed text-stone-700">{C.pet.subtitle}</p>
            <Link
              href="/pet/ai-pet-portrait-generator"
              className="mt-6 inline-flex rounded-lg bg-brand-600 px-6 py-3 text-[16px] font-semibold text-white hover:bg-brand-700"
            >
              {C.pet.cta}
            </Link>
          </div>
          <div className="flex items-end justify-center gap-4">
            <Link
              href={PET_IMAGES.main.href}
              className="block w-[62%] max-w-xs rounded-md bg-gradient-to-br from-[#c9a35c] via-[#a77d36] to-[#7a5520] p-2.5 shadow-xl"
            >
              <span className="relative block aspect-[4/5] overflow-hidden rounded-sm">
                <Image
                  src={PET_IMAGES.main.src}
                  alt={PET_IMAGES.main.alt}
                  fill
                  sizes="(min-width: 768px) 320px, 60vw"
                  className="object-cover"
                />
              </span>
            </Link>
            <div className="flex w-[28%] max-w-[140px] flex-col gap-3">
              {PET_IMAGES.side.map((img) => (
                <Link
                  key={img.src}
                  href={img.href}
                  className="relative block aspect-square overflow-hidden rounded-xl border-4 border-white shadow-md"
                >
                  <Image src={img.src} alt={img.alt} fill sizes="140px" className="object-cover" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Tools */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-[26px] font-bold leading-tight tracking-tight sm:text-4xl">
              {C.tools.title}
            </h2>
            <p className="mt-2 text-[16px] text-stone-600">{C.tools.subtitle}</p>
          </div>
          <form action="/search" className="flex w-full items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 sm:w-80">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-stone-400" aria-hidden="true">
              <path d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
            <input
              name="q"
              aria-label="Search tools"
              placeholder="Search photo and text tools"
              className="min-h-11 flex-1 bg-transparent text-[15px] outline-none"
            />
          </form>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {C.tools.order
            .flatMap((s) => tools.filter((t) => t.slug === s))
            .map(({ slug, category, label, cardDescription }) => (
            <Link
              key={slug}
              href={`/${category}/${slug}`}
              className="group flex items-center gap-4 rounded-xl border border-stone-200 bg-white p-4 transition hover:border-brand-300 hover:shadow-sm"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-[22px] text-stone-700">
                <ToolIcon slug={slug} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-stone-900">{label}</span>
                <span className="block text-[14px] text-stone-500">{cardDescription}</span>
              </span>
              <span className="text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-brand-700" aria-hidden="true">
                →
              </span>
            </Link>
          ))}
        </div>

      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <h2 className="font-display text-[26px] font-bold leading-tight tracking-tight sm:text-4xl">
          {C.faq.title}
        </h2>
        <div className="mt-6 space-y-2">
          {C.faq.items.map((f, i) => (
            <details
              key={f.q}
              open={i === 0}
              className="group rounded-xl border border-stone-200 bg-white px-4 open:pb-4"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16px] font-semibold text-stone-900 [&::-webkit-details-marker]:hidden">
                {f.q}
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 transition group-open:rotate-180" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </summary>
              <p className="text-[15px] leading-relaxed text-stone-600">
                {f.a}
                {"more" in f && (
                  <>
                    {" "}
                    <Link href="/about#limits" className="text-brand-700 underline underline-offset-2">
                      How the limits work
                    </Link>
                  </>
                )}
              </p>
            </details>
          ))}
        </div>
      </section>

    </>
  );
}
