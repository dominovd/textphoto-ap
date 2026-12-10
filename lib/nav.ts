import { tools } from "@/lib/tools";

/**
 * Short labels for categories in the header, homepage and footer.
 * Only categories that have at least one tool are shown, so empty
 * "coming soon" categories never appear in navigation.
 */
const LABELS: Record<string, string> = {
  enhance: "Photo editing",
  pet: "Pet portraits",
  captions: "Captions",
  ocr: "OCR & image to text",
  effects: "Text effects",
  "text-art": "AI text art",
  memes: "Memes",
  "alt-text": "Alt text & SEO",
};

const withTools = new Set(tools.map((t) => t.category));

export const NAV_CATEGORIES = Object.entries(LABELS)
  .filter(([slug]) => withTools.has(slug))
  .map(([slug, label]) => ({ slug, label }));
