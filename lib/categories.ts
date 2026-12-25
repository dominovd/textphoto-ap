import { tools } from "@/lib/tools";

export type Category = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  gradient: string; // tailwind gradient classes
  count: number;
};

const RAW_CATEGORIES: Omit<Category, "count">[] = [
  {
    slug: "ocr",
    name: "OCR / Photo to Text",
    description: "Image to text (OCR)",
    icon: "🔠",
    gradient: "from-cyan-500 to-blue-600",
  },
  {
    slug: "effects",
    name: "CSS text effects",
    description: "Neon font generator, CSS only",
    icon: "✨",
    gradient: "from-orange-500 to-red-500",
  },
  {
    slug: "text-art",
    name: "AI text art",
    description: "Type a word, get a cinematic image",
    icon: "🎨",
    gradient: "from-fuchsia-500 to-amber-500",
  },
  {
    slug: "pet",
    name: "AI pet portraits",
    description: "Turn a photo of your pet into a portrait",
    icon: "🐾",
    gradient: "from-amber-500 to-orange-600",
  },
  {
    slug: "enhance",
    name: "Photo enhancement",
    description: "AI photo editor, background remover, upscaler, colorizer, photo to cartoon",
    icon: "🖼️",
    gradient: "from-purple-500 to-fuchsia-500",
  },
];

/** Count comes from the tool registry so a hub never claims tools it does not have. */
export const categories: Category[] = RAW_CATEGORIES.map((c) => ({
  ...c,
  count: tools.filter((t) => t.category === c.slug).length,
})).filter((c) => c.count > 0);

/** Hubs with one tool redirect to that tool and stay out of the sitemap. */
export function singleToolHref(slug: string): string | null {
  const inCat = tools.filter((t) => t.category === slug);
  return inCat.length === 1 ? `/${slug}/${inCat[0].slug}` : null;
}

export function getCategory(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}
