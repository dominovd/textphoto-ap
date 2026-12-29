import { tools } from "@/lib/tools";
import { singleToolHref } from "@/lib/categories";

/**
 * Short labels for categories in the header, homepage and footer.
 * Only categories that have at least one tool are shown. A category with a
 * single tool links straight to that tool (its hub redirects there anyway).
 */
const LABELS: Record<string, string> = {
  enhance: "Photo editing",
  pet: "Pet portraits",
  ocr: "Image to text",
  effects: "Text on photos",
  "text-art": "AI text art",
};

const withTools = new Set(tools.map((t) => t.category));

export const NAV_CATEGORIES = Object.entries(LABELS)
  .filter(([slug]) => withTools.has(slug))
  .map(([slug, label]) => ({ slug, label, href: singleToolHref(slug) ?? `/${slug}` }));
