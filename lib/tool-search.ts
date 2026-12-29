import type { Tool } from "@/lib/tools";

/** Words people type that are not in the tool names (search audit 2026-12-25). */
const SYNONYMS: Record<string, string> = {
  "ai-image-editor":
    "photo editing edit photos image editor change background replace background studio background remove object erase recolor change color sketch sunglasses retouch prompt",
  "background-remover":
    "remove background remove bg cut out cutout cut-out transparent png isolate subject erase background product photo",
  "photo-upscaler":
    "increase resolution enlarge image enlarger make bigger larger upscale image upscaler enhance quality sharpen 2x 4x hd small photo",
  "photo-colorizer":
    "colorize colourize colorise colour color black and white b&w old photo restore vintage",
  "photo-to-cartoon": "cartoonize cartoonify cartoon yourself drawing illustration avatar anime comic selfie",
  "ai-pet-portrait-generator":
    "dog cat puppy kitten animal pets portrait painting renaissance knight astronaut royal costume gift",
  "image-to-text":
    "extract text copy text ocr scan receipt read screenshot photo to text picture to text handwriting document convert image",
  "ai-text-effect":
    "text art fire text gold text 3d text neon sign logo lettering word art youtube thumbnail discord banner twitch panel letters",
  "add-text-to-photo":
    "add text on photo write on picture put words caption image text editor meme maker quote label font overlay watermark image",
  "curved-text-generator":
    "curve text arc circle round circular bend wave arch letters logo badge transparent png svg vector",
  neon: "neon sign glow glowing text font fonts letters transparent stream overlay",
};

const normalize = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9&]+/g, " ").trim();

/**
 * How well a tool fits the query; 0 = no match. Every word must occur somewhere.
 * An exact phrase in the name, card line or synonyms beats scattered words, so
 * "black and white" puts the colorizer before a page that merely mentions them.
 */
export function searchScore(tool: Tool, categoryName: string, query: string): number {
  const q = normalize(query);
  const words = q.split(" ").filter(Boolean);
  if (!words.length) return 1;
  const name = normalize(`${tool.name} ${tool.label}`);
  const main = normalize(`${tool.cardDescription} ${SYNONYMS[tool.slug] ?? ""}`);
  const all = `${name} ${main} ${normalize(`${tool.shortDescription} ${categoryName}`)}`;
  if (!words.every((w) => all.includes(w))) return 0;
  if (name.includes(q)) return 4;
  if (main.includes(q)) return 3;
  return words.every((w) => `${name} ${main}`.includes(w)) ? 2 : 1;
}
