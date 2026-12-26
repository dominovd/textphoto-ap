import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import { isPair, type MediaItem, type ToolMedia } from "@/lib/tool-media";
import { TEXT_EFFECT_STYLES } from "@/lib/text-effect-styles";

/** Real results of the tool: main before/after plus use-case pairs. */
export default function ToolShowcase({
  media,
  toolName,
  hideMain = false,
}: {
  media: ToolMedia;
  toolName: string;
  /** The tool already shows the main pair in its own panel (AI Photo Editor). */
  hideMain?: boolean;
}) {
  const items: MediaItem[] = [
    ...(media.main && !hideMain ? [media.main] : []),
    ...(media.cases ?? []),
  ];
  if (!items.length) return null;
  const [first, ...rest] = items;

  return (
    <section className="mt-4 mb-16">
      <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mb-2">Examples</h2>
      <p className="text-stone-600 text-[15px] mb-6">
        Real results from the {toolName.replace(/^Free /, "")}, with no retouching.
      </p>
      <div className={rest.length ? "grid gap-6 lg:grid-cols-2" : "max-w-3xl"}>
        <ShowcaseItem item={first} name={toolName} large={rest.length > 0 && rest.length % 2 === 0} />
        {rest.map((m, i) => (
          <ShowcaseItem key={i} item={m} name={toolName} />
        ))}
      </div>
    </section>
  );
}

function caption(item: MediaItem): string | null {
  if (item.prompt && item.prompt.length > 12) return `“${item.prompt.split(". ")[0].replace(/\.$/, "")}”`;
  if (item.styleId && !isPair(item)) {
    const s = TEXT_EFFECT_STYLES.find((x) => x.id === item.styleId);
    if (s) return `Text “TEXTPHOTO”, ${s.name} style`;
  }
  return null;
}

function ShowcaseItem({ item, name, large = false }: { item: MediaItem; name: string; large?: boolean }) {
  const cap = caption(item);
  return (
    <figure className={large ? "lg:col-span-2" : ""}>
      {isPair(item) ? (
        <BeforeAfterSlider
          beforeSrc={item.before}
          afterSrc={item.after}
          beforeLabel="Before"
          afterLabel="After"
          alt={`${name} example`}
          beforeOnLeft
          cover
          transparentAfter={item.after.includes("/background-remover/")}
          className={large ? "aspect-[4/3] lg:aspect-[16/9]" : "aspect-[4/3]"}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.src} alt={`${name} example result`} className="w-full rounded-2xl" loading="lazy" />
      )}
      {cap && <figcaption className="mt-2 text-center text-[14px] italic text-stone-600">{cap}</figcaption>}
    </figure>
  );
}
