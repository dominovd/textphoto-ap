import { tools } from "@/lib/tools";

export type Category = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  gradient: string; // tailwind gradient classes
  count: number;
  /** Helps choose between the tools of the category. */
  note?: string;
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
    name: "Text on photos",
    description: "Add a caption to a photo, bend words into a curve or make a glowing neon sign.",
    icon: "✨",
    gradient: "from-orange-500 to-red-500",
    note: "Start with Add Text to Photo for captions, prices and memes. Curved Text opens with bent letters on a transparent canvas, which suits logos and badges. Neon Text makes one glowing word. All three run on your device: nothing is uploaded and there is no limit.",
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
    name: "Photo editing",
    description: "Edit with words, remove a background, upscale, colorize or turn a photo into a cartoon.",
    icon: "🖼️",
    gradient: "from-purple-500 to-fuchsia-500",
    note: "Start with the AI Photo Editor when you want a new scene or a change you can describe. Use Background Remover for a transparent cut-out, Photo Upscaler for a small file, Photo Colorizer for black and white, and Photo to Cartoon for a drawn look. The editor and Photo to Cartoon share a limit with Pet Portraits and AI Text Effects. The other three share theirs with Image to Text.",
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
