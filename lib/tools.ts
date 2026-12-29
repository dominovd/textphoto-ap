import TOOL_COPY from "@/content/tool-copy.json";

export type Tool = {
  slug: string;
  category: string;
  name: string;
  shortDescription: string;
  longDescription: string;
  icon: string;
  searchVolume: number;
  // Component dispatcher key. The dispatcher in app/[category]/[tool]/page.tsx
  // maps these to React components. "text-effect" uses generic
  // components keyed by the tool slug.
  component:
    | "ocr"
    | "text-effect"
    | "bg-remove"
    | "upscale"
    | "colorize"
    | "cartoon"
    | "ai-text-effect"
    | "pet-portrait"
    | "ai-image-edit"
    | "text-on-photo"
    | "curved-text"
    | null;
  /** more: "limits" adds a link to the limits section on the About page. */
  faq: { q: string; a: string; more?: string }[];
  /** Short name for menus and cards, without "Free AI". */
  label?: string;
  /** One line for catalog cards (content/tool-copy.json). */
  cardDescription?: string;
  /** 45-60 word answer paragraph under the tool (content/tool-copy.json). */
  answer?: string;
  /** Subtitle under H1 (content/tool-copy.json). */
  heroSubtitle?: string;
  featured?: boolean;
  // Optional preview image (Vercel Blob URL). Used in FeaturedToolCard's hero
  // area instead of the gradient + emoji. Set for premium tools where we have
  // a real generated example to show off.
  previewImage?: string;
};

const RAW_TOOLS: Tool[] = [

  // === OCR ===
  {
    slug: "image-to-text",
    category: "ocr",
    name: "Free AI Image to Text (OCR)",
    shortDescription:
      "Free AI OCR — extract text from any image: receipts, screenshots, handwriting, scanned docs.",
    longDescription:
      "Drop any image and get the text inside it — instantly. Works on receipts, screenshots, scanned documents, even handwritten notes. Supports 30+ languages.",
    icon: "🔤",
    searchVolume: 22000,
    component: "ocr",
    featured: true,
    faq: [
      {
        q: "What file formats are supported?",
        a: "PNG, JPG, JPEG, WEBP, GIF. Max 10 MB.",
      },
      {
        q: "Does it work with handwriting?",
        a: "Yes — accuracy is best with clear, dark-on-light handwriting.",
      },
      {
        q: "Is my image stored?",
        a: "No. Images are deleted from our servers immediately after processing.",
      },
      {
        q: "Which languages are supported?",
        a: "30+ languages including English, Spanish, French, German, Russian, Chinese, Japanese, Korean, Arabic.",
      },
    ],
  },

  // === EFFECTS (all using generic TextEffectTool via lib/effects.ts) ===
  {
    slug: "neon",
    category: "effects",
    name: "Neon Font Generator",
    shortDescription:
      "Free neon font generator — pick from 8 neon fonts and 6 glow colors, download glowing neon text as PNG. No signup.",
    longDescription:
      "Type your text, choose a neon font — tube letters, neon script, retro 80s lines, futuristic — pick a glow color and download a glowing neon text image. Perfect for posters, Twitch overlays, YouTube thumbnails and social posts. Export as transparent PNG.",
    icon: "💡",
    searchVolume: 9900,
    component: "text-effect",
    featured: true,
    faq: [
      {
        q: "What neon fonts are available?",
        a: "8 fonts: Classic Bold, Tilt Neon, Neon Tube, Neon Script, Signature, Retro Script, 80s Lines and Futuristic. Each one previews your own text before you pick it.",
      },
      {
        q: "Can I change the neon color?",
        a: "Yes — 6 glow colors: cyan, pink, purple, lime, orange and white. Any font works with any color.",
      },
      {
        q: "How do I save my neon text?",
        a: "Click Download as PNG — it exports at 2x resolution. Pick the 'Transparent' background to use the neon text as an overlay in OBS, Canva or video editors.",
      },
      {
        q: "Can I use the neon fonts commercially?",
        a: "Yes. All fonts are free Google Fonts under the SIL Open Font License, and the PNG you download is yours to use in posters, thumbnails, streams and social posts.",
      },
      {
        q: "Is the neon font generator free?",
        a: "Yes — completely free, no signup and no watermark. Everything renders right in your browser.",
      },
    ],
  },

  {
    slug: "add-text-to-photo",
    category: "effects",
    name: "Add Text to Photo",
    shortDescription: "",
    longDescription: "",
    icon: "🔤",
    searchVolume: 5400,
    component: "text-on-photo",
    featured: true,
    faq: [],
  },
  {
    slug: "curved-text-generator",
    category: "effects",
    name: "Curved Text Generator",
    shortDescription: "",
    longDescription: "",
    icon: "🌈",
    searchVolume: 2400,
    component: "curved-text",
    faq: [],
  },

  // === PHOTO ENHANCEMENT (image-to-image via fal.ai + Replicate fallback) ===
  {
    slug: "photo-upscaler",
    category: "enhance",
    name: "Free AI Photo Upscaler",
    shortDescription:
      "Free AI photo upscaler — 2× or 4× without losing quality. Realistic detail, no signup.",
    longDescription:
      "Upload any photo and get back a sharper, higher-resolution version — 2× or 4× larger. Powered by AI super-resolution models that add realistic detail, not just bigger pixels. Great for small product shots, old photos, or screenshots you need to print.",
    icon: "🔍",
    searchVolume: 8100,
    component: "upscale",
    featured: true,
    faq: [
      {
        q: "How big can the output be?",
        a: "4× a 1024×1024 image gives you 4096×4096 — plenty for print or HD display.",
      },
      {
        q: "Is 4× always better than 2×?",
        a: "Not necessarily. 4× takes 3× longer and is overkill if you only need moderate sharpening. 2× is the sweet spot for most cases.",
      },
      {
        q: "Does it work on faces?",
        a: "Yes — the AI is good at preserving facial features. Best results with clear, well-lit input.",
      },
      {
        q: "What's the max file size?",
        a: "10 MB on upload. Output is PNG.",
      },
    ],
  },
  {
    slug: "background-remover",
    category: "enhance",
    name: "Free AI Background Remover",
    shortDescription:
      "Free AI background remover — clean cut-out from any photo in 2 seconds. No signup.",
    longDescription:
      "Drop a photo and get back a transparent PNG with the background removed — clean cut-out edges, even on hair and fur. Powered by an AI model that runs in seconds. Use it for product shots, profile pics, social media, design comps.",
    icon: "✂️",
    searchVolume: 49500,
    component: "bg-remove",
    featured: true,
    faq: [
      {
        q: "Is it really free?",
        a: "Yes — free with a daily limit. No sign up, no credit card.",
      },
      {
        q: "What's the output quality?",
        a: "Transparent PNG, same resolution as your input. Clean edges on most subjects including hair, fur, and complex shapes.",
      },
      {
        q: "What file formats are supported?",
        a: "JPG, PNG, WEBP. Max 10 MB.",
      },
      {
        q: "Is my image stored?",
        a: "No. Images are processed and deleted from our servers immediately.",
      },
      {
        q: "Does it work on people, products, animals?",
        a: "Yes — all of those. Best results when the subject is clearly visible against a contrasting background.",
      },
    ],
  },

  // === ENHANCE — AI Image Editor (Nano Banana Edit, free-form prompt) ===
  {
    slug: "ai-image-editor",
    category: "enhance",
    name: "Free AI Image Editor",
    shortDescription:
      "Free AI image editor — change background, color, or add details with a text prompt. No signup.",
    longDescription:
      "Upload an image, type what you want changed in plain English, and the AI applies the edit. Powered by Google's Nano Banana (Gemini 2.5 Flash Image) — the best model right now for preserving the original subject while transforming everything else. Works for: background changes, color swaps, object removal, adding sunglasses or hats, converting photos to sketches, product mockups, you name it. Free, no signup, output as PNG.",
    icon: "🪄",
    searchVolume: 18100,
    component: "ai-image-edit",
    featured: true,
    previewImage:
      "/tools/ai-image-editor/after.webp",
    faq: [
      {
        q: "How is this different from Photoshop?",
        a: "Photoshop is a manual tool — you click and drag. This is prompt-based — you describe the edit in words and the AI does the heavy lifting in 10-20 seconds. Great for one-off edits where setting up Photoshop layers isn't worth the time.",
      },
      {
        q: "Will it preserve the original photo's quality?",
        a: "Yes — Nano Banana is designed to keep the original subject sharp and only modify what you ask. Resolution stays close to the input.",
      },
      {
        q: "What kinds of edits work best?",
        a: "Background changes, color swaps, object removal, adding small elements (glasses, hats, jewelry), style transfers (sketch, oil painting, anime). Avoid asking for many edits in one prompt — one or two at a time gives the best results.",
      },
      {
        q: "Why is there a usage limit?",
        a: "AI image editing costs us ~$0.04 per call. The 1/hour and 3/day per user cap lets us keep this tool free for everyone.",
      },
      {
        q: "Is my image stored?",
        a: "Your uploaded image is processed and deleted from our servers shortly after the edit. The result is hosted on a CDN for a few hours so you can download it.",
      },
      {
        q: "Can I use the result commercially?",
        a: "Yes — outputs are yours to use anywhere: client work, ecommerce listings, social posts.",
      },
      {
        q: "Tips for the best results?",
        a: "Be specific. 'Change the car to deep emerald green' is better than 'green car'. For complex edits, do them in steps — edit, download, re-upload, edit again.",
      },
    ],
  },

  // === ENHANCE — Colorize + Cartoon (own GPU, Replicate fallback) ===
  {
    slug: "photo-colorizer",
    category: "enhance",
    name: "Free AI Photo Colorizer",
    shortDescription:
      "Colorize black-and-white photos with AI. Free, no signup.",
    longDescription:
      "Upload a black-and-white or faded colour photo and get back a realistic colorized version. Powered by DeOldify — the open-source model behind many commercial colourizers. Takes 30-60 seconds per photo.",
    icon: "🎨",
    searchVolume: 6600,
    component: "colorize",
    faq: [
      {
        q: "What kinds of photos work best?",
        a: "Classic B&W portraits, landscapes, family photos. Old colour photos can also benefit from a refresh.",
      },
      {
        q: "How long does it take?",
        a: "Usually 30-60 seconds per photo.",
      },
      {
        q: "Is the result historically accurate?",
        a: "AI infers plausible colours — it doesn't know the real colours of objects in the original scene. Results are realistic but not guaranteed accurate.",
      },
    ],
  },
  {
    slug: "photo-to-cartoon",
    category: "enhance",
    name: "Free AI Photo to Cartoon Converter",
    shortDescription:
      "Free AI cartoonifier — turn any photo into a cartoon-style illustration. No signup.",
    longDescription:
      "Upload a photo and get back a cartoonified version — clean lines, simplified shapes, illustration style. Works on faces, pets, products, scenes.",
    icon: "🎭",
    searchVolume: 8100,
    component: "cartoon",
    faq: [
      {
        q: "What works best?",
        a: "Clear, well-lit subjects. Faces with good lighting come out great. Busy backgrounds can be tricky.",
      },
      {
        q: "How long does it take?",
        a: "Usually 20-40 seconds per photo.",
      },
    ],
  },

  // === TEXT ART (AI text-to-image — Nano Banana / Ideogram) ===
  {
    slug: "ai-text-effect",
    category: "text-art",
    name: "Free AI Text Effect Generator",
    shortDescription:
      "Free AI text effects — type a word, pick a style, get a cinematic image. Fire, neon, gold, cyberpunk, and more.",
    longDescription:
      "Real AI image generation, not CSS tricks. The model renders your text as part of a full scene — realistic fire flames, glowing neon signs, premium gold logos, cyberpunk holograms. Download as PNG, share on socials. Built on Google's Nano Banana (Gemini 2.5 Flash Image), the best model for rendering specific text inside images.",
    icon: "🎨",
    searchVolume: 4400,
    component: "ai-text-effect",
    featured: true,
    previewImage:
      "/tools/3d-text-generator/after.webp",
    faq: [
      {
        q: "How is this different from your Fire / Neon / Gold CSS tools?",
        a: "CSS tools apply styling to text in real-time, but the result looks flat and graphic. This one generates a real image — flames have depth, neon glows on a real wall, gold reflects on marble. Better for posters, banners, social shares.",
      },
      {
        q: "Why are there usage limits?",
        a: "Every AI image costs us money. To keep the tool free, we cap it at 3 per hour and 5 per day per user.",
      },
      {
        q: "Can I commercially use the outputs?",
        a: "Yes — outputs are yours to use anywhere.",
      },
      {
        q: "What model is it?",
        a: "Google Nano Banana (Gemini 2.5 Flash Image) as primary, Ideogram v3 as fallback.",
      },
    ],
  },

  // --- Use-case landing pages — same backend, pre-selected style, custom SEO ---

  // === PET PORTRAITS (image-to-image via Nano Banana edit) ===
  {
    slug: "ai-pet-portrait-generator",
    category: "pet",
    name: "Free AI Pet Portrait Generator",
    shortDescription:
      "Free AI pet portraits — turn your pet into a knight, astronaut, chef, and 9 more styles. No signup.",
    longDescription:
      "Upload one clear photo of your pet and pick a style — knight in shining armor, astronaut floating in space, mafia boss in a pinstripe suit, chef in a kitchen, Renaissance oil painting. The AI keeps your pet's actual face, breed, and fur color and composes the costume and scene around it. Download as PNG and share. Powered by Google's Nano Banana (Gemini 2.5 Flash Image), the best model for preserving subject identity while editing.",
    icon: "🐾",
    searchVolume: 1300,
    component: "pet-portrait",
    featured: true,
    previewImage:
      "/tools/ai-pet-portrait-generator/style-renaissance-painting.webp",
    faq: [
      {
        q: "Will it actually look like my pet?",
        a: "Yes — Nano Banana preserves the pet's face, breed, fur color, and identifying features. Best results with a clear, well-lit, eye-level photo where the pet's face is fully visible.",
      },
      {
        q: "Is this completely free?",
        a: "Yes. No sign up, no credit card. Limited to 3 portraits per hour and 5 per day to keep the tool free for everyone.",
      },
      {
        q: "Why are there usage limits?",
        a: "Every AI image costs us money. The daily limit lets us share the budget between more people.",
      },
      {
        q: "Can I add my own custom details to the prompt?",
        a: "Yes — there's an optional 'custom details' field where you can add things like 'wearing red sunglasses' or 'on a beach'. Keep it short (under 200 chars) and concrete.",
      },
      {
        q: "What kinds of pets work?",
        a: "Dogs, cats, rabbits, hamsters, parrots, ferrets, lizards — anything with a clear face. Multi-pet group photos are trickier; one pet per photo gives the best results.",
      },
      {
        q: "Is my photo stored?",
        a: "Your uploaded photo is processed and deleted from our servers shortly after generation. The generated image is hosted on a CDN for a few hours so you can download it.",
      },
      {
        q: "Can I use the result commercially?",
        a: "Yes — outputs are yours to use anywhere: prints, mugs, holiday cards, social media, anywhere.",
      },
    ],
  },

  // --- Use-case landing pages — same backend, pre-selected style, custom SEO ---

];

/** Short names for cards, search and links. */
const LABELS: Record<string, string> = {
  "ai-image-editor": "AI Photo Editor",
  "background-remover": "Background Remover",
  "photo-upscaler": "Photo Upscaler",
  "photo-colorizer": "Photo Colorizer",
  "photo-to-cartoon": "Photo to Cartoon",
  "ai-pet-portrait-generator": "Pet Portraits",
  "ai-text-effect": "AI Text Effects",
  "image-to-text": "Image to Text",
  neon: "Neon Text",
  "add-text-to-photo": "Add Text to Photo",
  "curved-text-generator": "Curved Text",
};

/**
 * Page copy lives in content/tool-copy.json (rewrite 2026-12-26: DeepSeek
 * drafts edited by hand, rules in docs/content/tool-copy-rules.md). It
 * overrides the registry's name, descriptions and FAQ for every tool it has.
 */
type ToolCopy = {
  name: string;
  shortDescription: string;
  cardDescription: string;
  heroSubtitle?: string;
  answer?: string;
  faq: { q: string; a: string; more?: string }[];
};
const COPY = TOOL_COPY as unknown as Record<string, ToolCopy>;

export const tools: Tool[] = RAW_TOOLS.map((t) => {
  const c = COPY[t.slug];
  if (!c) return t;
  return {
    ...t,
    name: c.name,
    shortDescription: c.shortDescription,
    heroSubtitle: c.heroSubtitle,
    answer: c.answer,
    cardDescription: c.cardDescription,
    label: LABELS[t.slug] ?? c.name,
    faq: c.faq,
  };
});

export function getTool(category: string, slug: string): Tool | undefined {
  return tools.find((t) => t.category === category && t.slug === slug);
}

export function getToolsInCategory(category: string): Tool[] {
  return tools.filter((t) => t.category === category);
}

export function getFeaturedTools(): Tool[] {
  return tools.filter((t) => t.featured);
}
