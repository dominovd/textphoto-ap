import { Icon } from "@/components/Icon";

/** Category icons (Phosphor regular), mapping from public/brand/icon-map.json. */
export const CATEGORY_ICONS: Record<string, string> = {
  enhance: "ImageSquare",
  pet: "PawPrint",
  captions: "ChatText",
  ocr: "Scan",
  effects: "TextAa",
  "text-art": "Sparkle",
  memes: "Smiley",
  "alt-text": "Eye",
};

export function CategoryIcon({ slug, className }: { slug: string; className?: string }) {
  return <Icon name={CATEGORY_ICONS[slug] ?? "Sparkle"} className={className} />;
}
