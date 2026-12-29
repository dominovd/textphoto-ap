import TryLink from "@/components/TryLink";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import DEMOS from "@/content/tool-demos.json";
import { PET_PORTRAIT_STYLES } from "@/lib/pet-portrait-styles";
import { TEXT_EFFECT_STYLES, getStylePreviewUrl } from "@/lib/text-effect-styles";

/**
 * Worked examples that belong to one tool only (content/tool-demos.json).
 * Every result is unedited output of the current tool, see
 * scripts/demo-assets.mjs. Tools without an entry render nothing.
 */
type Item = { src: string; alt: string; title: string; note: string; text?: string };

export default function ToolDemo({ slug }: { slug: string }) {
  switch (slug) {
    case "image-to-text":
      return <OcrDemo />;
    case "photo-upscaler":
      return <ImageRow {...DEMOS["photo-upscaler"]} aspect="aspect-square" />;
    case "neon":
      return <ImageRow {...DEMOS.neon} aspect="aspect-[4/3]" />;
    case "ai-pet-portrait-generator":
      return <PetDemo />;
    case "ai-image-editor":
      return (
        <>
          <EditorDemo />
          <ProductDemo />
          <ImageRow {...DEMOS["ai-image-editor"].ownBackground} aspect="aspect-[4/3]" tryExample />
        </>
      );
    case "photo-colorizer":
      return <RowsDemo {...DEMOS["photo-colorizer"]} />;
    case "photo-to-cartoon":
      return <CartoonDemo />;
    case "background-remover":
      return <RowsDemo {...DEMOS["background-remover"]} />;
    case "ai-text-effect":
      return <TextEffectDemo />;
    case "add-text-to-photo":
    case "curved-text-generator":
      return <TextDemo {...DEMOS[slug]} href={`/effects/${slug}#tool-top`} />;
    default:
      return null;
  }
}

/** Tools whose demo replaces the older "Examples" block. */
export const DEMO_REPLACES_EXAMPLES = new Set(["ai-pet-portrait-generator", "ai-image-editor", "ai-text-effect", "photo-colorizer", "photo-to-cartoon"]);

/** Phones: a row you swipe, so a page with many examples stays short. Wider screens: a grid. */
const ROW =
  "no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0";
const CELL = "w-[82%] shrink-0 snap-start md:w-auto";
const EDITOR = "/enhance/ai-image-editor";
const TRY = "mt-2 inline-block py-1 text-[14px] font-semibold text-brand-700 underline underline-offset-2";

function Head({ title, intro }: { title: string; intro: string }) {
  return (
    <>
      <h2 className="mb-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
      <p className="mb-6 max-w-3xl text-[15px] leading-relaxed text-stone-600">{intro}</p>
    </>
  );
}

function OcrDemo() {
  const d = DEMOS["image-to-text"];
  return (
    <section className="mb-16 mt-4">
      <Head title={d.title} intro={d.intro} />
      <div className="space-y-10">
        {d.items.map((it) => (
          <article key={it.title}>
            <h3 className="mb-3 text-lg font-semibold">{it.title}</h3>
            <div className="grid gap-4 md:grid-cols-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.src} alt={it.alt} loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover" />
              <pre className="flex min-w-0 flex-col justify-center overflow-x-auto whitespace-pre-wrap rounded-2xl bg-slate-900 p-5 font-mono text-[13px] leading-relaxed text-white">
                {it.text}
              </pre>
            </div>
            <p className="mt-3 max-w-3xl text-[14px] leading-relaxed text-stone-600">{it.note}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function ImageRow({ title, intro, items, aspect, outro, tryExample }: { title: string; intro: string; items: Item[]; aspect: string; outro?: string; tryExample?: boolean }) {
  return (
    <section className="mb-16 mt-4">
      <Head title={title} intro={intro} />
      <div className={ROW}>
        {items.map((it) => (
          <figure key={it.title} className={CELL}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.src} alt={it.alt} loading="lazy" className={`${aspect} w-full rounded-2xl object-cover`} />
            <figcaption className="mt-3">
              <span className="block font-semibold text-stone-900">{it.title}</span>
              <span className="mt-0.5 block text-[14px] leading-relaxed text-stone-600">{it.note}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      {outro && <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-stone-600">{outro}</p>}
      {tryExample && (
        <TryLink href={`${EDITOR}?example=bag#tool-top`} detail={{ exampleId: "bag" }} className={TRY}>
          Try it with these two photos
        </TryLink>
      )}
    </section>
  );
}

/** Exports of the text editor. The link loads the same scene (EXAMPLES in TextOnPhotoTool). */
function TextDemo({ title, intro, items, href }: { title: string; intro: string; items: (Item & { id: string })[]; href: string }) {
  return (
    <section className="mb-16 mt-4">
      <Head title={title} intro={intro} />
      <div className={ROW}>
        {items.map((it) => (
          <figure key={it.id} className={CELL}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.src} alt={it.alt} loading="lazy" className="aspect-[4/3] w-full rounded-2xl border border-stone-200 object-cover" />
            <figcaption className="mt-3">
              <span className="block font-semibold text-stone-900">{it.title}</span>
              <span className="mt-0.5 block text-[14px] leading-relaxed text-stone-600">{it.note}</span>
              <TryLink href={href} detail={{ exampleId: it.id }} className={TRY}>
                Open in the editor
              </TryLink>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function PetDemo() {
  const d = DEMOS["ai-pet-portrait-generator"];
  return (
    <section className="mb-16 mt-4">
      <Head title={d.title} intro={d.intro} />
      <figure className="mb-6 max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={d.source.src} alt={d.source.alt} loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover" />
        <figcaption className="mt-2 text-[14px] font-semibold text-stone-900">The picture we started from</figcaption>
      </figure>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {PET_PORTRAIT_STYLES.map((s) => (
          <TryLink key={s.id} href={`/pet/ai-pet-portrait-generator?style=${s.id}#tool-top`} detail={{ styleId: s.id }} className="group block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/tools/ai-pet-portrait-generator/demo-${s.id}.webp`}
              alt={`The same dog in the ${s.name} style`}
              loading="lazy"
              className="aspect-[4/3] w-full rounded-xl object-cover"
            />
            <span className="mt-1.5 block text-[14px] text-stone-700 group-hover:text-brand-700">{s.name}</span>
          </TryLink>
        ))}
      </div>
      <p className="mt-5 max-w-3xl text-[14px] leading-relaxed text-stone-600">{d.outro}</p>
    </section>
  );
}

function EditorDemo() {
  const d = DEMOS["ai-image-editor"];
  return (
    <section className="mb-16 mt-4">
      <Head title={d.title} intro={d.intro} />
      <div className="space-y-10">
        {d.rows.map((r) => (
          <article key={r.title}>
            <h3 className="mb-3 text-lg font-semibold">{r.title}</h3>
            <div className={ROW}>
              <figure className={CELL}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.before} alt={r.beforeAlt} loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover" />
                <figcaption className="mt-3 font-semibold text-stone-900">Original</figcaption>
              </figure>
              {(["vague", "clear"] as const).map((k) => (
                <figure key={k} className={CELL}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r[k].src} alt={`Result of the ${k} prompt`} loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover" />
                  <figcaption className="mt-3">
                    <span className="block font-semibold text-stone-900">{k === "vague" ? "Vague prompt" : "Clear prompt"}</span>
                    <span className="mt-1 block text-[14px] italic leading-relaxed text-stone-700">“{r[k].prompt}”</span>
                    <span className="mt-1 block text-[14px] leading-relaxed text-stone-600">{r[k].note}</span>
                    {k === "clear" && (
                      <TryLink href={`${EDITOR}#tool-top`} detail={{ prompt: r[k].prompt, photo: r.before }} className={TRY}>
                        Try this prompt
                      </TryLink>
                    )}
                  </figcaption>
                </figure>
              ))}
            </div>
          </article>
        ))}
      </div>
      <p className="mt-6 max-w-3xl text-[15px] font-medium leading-relaxed text-stone-900">{d.outro}</p>
    </section>
  );
}

function ProductDemo() {
  const d = DEMOS["ai-image-editor"].products;
  return (
    <section className="mb-16 mt-4">
      <Head title={d.title} intro={d.intro} />
      <div className={ROW}>
        {d.set.map((it) => (
          <figure key={it.title} className={CELL}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.src} alt={it.alt} loading="lazy" className="aspect-[4/3] w-full rounded-2xl border border-stone-200 object-cover" />
            <Caption {...it} photo={d.set[0].src} />
          </figure>
        ))}
      </div>
      <div className={`${ROW} mt-6`}>
        {d.pairs.map((it) => (
          <figure key={it.title} className={`${CELL} min-w-0`}>
            <BeforeAfterSlider
              beforeSrc={it.before}
              afterSrc={it.after}
              beforeLabel="Before"
              afterLabel="After"
              alt={it.alt}
              beforeOnLeft
              cover
              className="aspect-[4/3] rounded-2xl"
            />
            <Caption {...it} photo={it.before} />
          </figure>
        ))}
      </div>
      <p className="mt-6 max-w-3xl text-[15px] font-medium leading-relaxed text-stone-900">{d.outro}</p>
    </section>
  );
}

function Caption({ title, prompt, note, photo }: { title: string; prompt?: string; note: string; photo?: string }) {
  return (
    <figcaption className="mt-3">
      <span className="block font-semibold text-stone-900">{title}</span>
      {prompt && <span className="mt-1 block text-[14px] italic leading-relaxed text-stone-700">“{prompt}”</span>}
      <span className="mt-1 block text-[14px] leading-relaxed text-stone-600">{note}</span>
      {prompt && (
        <TryLink href={`${EDITOR}#tool-top`} detail={{ prompt, photo }} className={TRY}>
          Try this prompt
        </TryLink>
      )}
    </figcaption>
  );
}

function TextEffectDemo() {
  const d = DEMOS["ai-text-effect"];
  return (
    <section className="mb-16 mt-4">
      <Head title={d.title} intro={d.intro} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {TEXT_EFFECT_STYLES.map((s) => (
          <TryLink key={s.id} href={`/text-art/ai-text-effect?style=${s.id}#tool-top`} detail={{ styleId: s.id }} className="group block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getStylePreviewUrl(s.id)}
              alt={`The word ${s.defaultText} in the ${s.name} style`}
              loading="lazy"
              className="aspect-video w-full rounded-xl object-cover"
            />
            <span className="mt-1.5 block text-[14px] text-stone-700 group-hover:text-brand-700">{s.name}</span>
          </TryLink>
        ))}
      </div>
      <h3 className="mb-1 mt-10 text-lg font-semibold">{d.lengthTitle}</h3>
      <p className="mb-4 max-w-3xl text-[15px] leading-relaxed text-stone-600">{d.lengthNote}</p>
      <div className="grid gap-4 md:grid-cols-3">
        {d.lengths.map((it) => (
          <figure key={it.title}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.src} alt={it.alt} loading="lazy" className="aspect-video w-full rounded-xl object-cover" />
            <figcaption className="mt-1.5 text-[14px] text-stone-700">{it.title}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

type Rows = { title: string; intro: string; outro: string; rows: { title: string; note: string; items: { src: string; alt: string; title: string }[] }[] };

/** One row of pictures per test, one note under each row. */
function RowsDemo(d: Rows) {
  return (
    <section className="mb-16 mt-4">
      <Head title={d.title} intro={d.intro} />
      <div className="space-y-10">
        {d.rows.map((r) => (
          <article key={r.title}>
            <h3 className="mb-3 text-lg font-semibold">{r.title}</h3>
            <div className={ROW}>
              {r.items.map((it) => (
                <figure key={it.title} className={CELL}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.src} alt={it.alt} loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover" />
                  <figcaption className="mt-2 text-[14px] font-semibold text-stone-900">{it.title}</figcaption>
                </figure>
              ))}
            </div>
            <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-stone-600">{r.note}</p>
          </article>
        ))}
      </div>
      <p className="mt-6 max-w-3xl text-[15px] font-medium leading-relaxed text-stone-900">{d.outro}</p>
    </section>
  );
}

function CartoonDemo() {
  const d = DEMOS["photo-to-cartoon"];
  return (
    <section className="mb-16 mt-4">
      <Head title={d.title} intro={d.intro} />
      <div className={ROW}>
        {d.pairs.map((it) => (
          <figure key={it.title} className={`${CELL} min-w-0`}>
            <BeforeAfterSlider beforeSrc={it.before} afterSrc={it.after} beforeLabel="Photo" afterLabel="Cartoon" alt={it.alt} beforeOnLeft cover className="aspect-[4/3] rounded-2xl" />
            <Caption title={it.title} note={it.note} />
          </figure>
        ))}
      </div>
      <p className="mt-6 max-w-3xl text-[15px] font-medium leading-relaxed text-stone-900">{d.outro}</p>
    </section>
  );
}
