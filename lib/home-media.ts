/**
 * Images used on the homepage (redesign 2026-12-10).
 *
 * Every "after" is a real output of the current model (scripts/demo-assets.mjs,
 * 2026-12-26). The edit pairs are the ones on the editor page; candle-*.webp are cropped so the jar lines up. Before/after pairs share size and crop.
 */

export type BeforeAfter = { before: string; after: string; alt: string };

/** Hero before/after (4:3, 1600×1200). */
export const HERO_PAIR: BeforeAfter = {
  before: "/home/hero-before.webp",
  after: "/home/hero-after.webp",
  alt: "Dog photo before and after an AI background change",
};

/** "What you can change" cards (4:3): three for people and places, then three for products. */
export const POSSIBILITY_PAIRS: BeforeAfter[] = [
  {
    before: "/tools/ai-image-editor/before.webp",
    after: "/tools/ai-image-editor/after.webp",
    alt: "Background change",
  },
  {
    before: "/tools/ai-image-editor/case-3-before.webp",
    after: "/tools/ai-image-editor/case-3-after.webp",
    alt: "Object removal",
  },
  {
    before: "/tools/ai-image-editor/case-2-before.webp",
    after: "/tools/ai-image-editor/case-2-after.webp",
    alt: "Clothing color change",
  },
  {
    before: "/home/candle-before.webp",
    after: "/home/candle-after.webp",
    alt: "Candle in a winter promo scene",
  },
  {
    before: "/tools/ai-image-editor/product-sneakers.webp",
    after: "/tools/ai-image-editor/product-sneakers-clean.webp",
    alt: "Clutter removed next to sneakers",
  },
  {
    before: "/tools/ai-image-editor/product-mug.webp",
    after: "/tools/ai-image-editor/product-mug-navy.webp",
    alt: "Mug color change",
  },
];

/**
 * "Or try an example" photos (square, 600×600).
 * Must be same-origin: the editor fetches them into the upload field.
 * The prompt is pre-filled in the editor. `photo` is the full picture when `src` is
 * only a crop, `background` is a second photo for the background option.
 */
type EditorExample = { id: string; label: string; src: string; photo?: string; background?: string; alt: string; prompt: string };

export const EDITOR_EXAMPLES: EditorExample[] = [
  {
    id: "bag",
    label: "Move a bag to a table",
    src: "/home/example-bag.webp",
    photo: "/tools/ai-image-editor/product-bag.webp",
    background: "/tools/ai-image-editor/product-scene.webp",
    alt: "Example product photo of a handbag",
    prompt:
      "Place the handbag on the table in my background photo, standing upright. Keep its shape, color, buckle and strap unchanged. Match the light and add a natural shadow.",
  },
  {
    id: "portrait",
    label: "Studio background",
    src: "/home/example-2.webp",
    alt: "Example portrait photo",
    prompt:
      "Replace the background with a clean light studio backdrop. Keep the person perfectly preserved.",
  },
  {
    id: "house",
    label: "Remove the trash bin",
    src: "/home/example-3.webp",
    alt: "Example photo of a house",
    prompt:
      "Remove the trash bin next to the door, filling the space naturally.",
  },
];

/** Pet block: one framed portrait + two small ones (real pet-portrait outputs, 800×800). */
export const PET_IMAGES = {
  main: { src: "/home/pet-renaissance.webp", alt: "Dog as a Renaissance painting", href: "/pet/ai-pet-portrait-generator?style=renaissance-painting" },
  side: [
    { src: "/home/pet-wizard.webp", alt: "Dog as a wizard", href: "/pet/ai-pet-portrait-generator?style=wizard" },
    { src: "/home/pet-knight.webp", alt: "Dog as a medieval knight", href: "/pet/ai-pet-portrait-generator?style=medieval-knight" },
  ],
};
