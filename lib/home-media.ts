/**
 * Images used on the homepage (redesign 2026-12-10).
 *
 * Files under /home/ live in public/home/. The ones marked PLACEHOLDER are
 * grey stand-ins: overwrite them with real images of the same name and size.
 * Before/after pairs must share the same size and crop.
 */

const DEMO_BLOB =
  "https://0sbqqt82hdpagq0d.public.blob.vercel-storage.com/editor-demo";
const PET_BLOB =
  "https://0sbqqt82hdpagq0d.public.blob.vercel-storage.com/pet-showcase";

export type BeforeAfter = { before: string; after: string; alt: string };

/** Hero before/after (16:9). Seeded editor demo, replace with /home/hero-*.webp when ready. */
export const HERO_PAIR: BeforeAfter = {
  before: `${DEMO_BLOB}/bg-before.webp`,
  after: `${DEMO_BLOB}/bg-after.webp`,
  alt: "Photo before and after a background change",
};

/** "One photo, many edits" cards (4:3, 1200×900). */
export const POSSIBILITY_PAIRS: BeforeAfter[] = [
  {
    before: `${DEMO_BLOB}/bg-before.webp`,
    after: `${DEMO_BLOB}/bg-after.webp`,
    alt: "Background change",
  },
  {
    // PLACEHOLDER 1200×900
    before: "/home/remove-before.webp",
    after: "/home/remove-after.webp",
    alt: "Object removal",
  },
  {
    // PLACEHOLDER 1200×900
    before: "/home/restyle-before.webp",
    after: "/home/restyle-after.webp",
    alt: "Photo restyle",
  },
];

/**
 * "Or try an example" photos (square, 600×600). PLACEHOLDER files.
 * Must be same-origin: the editor fetches them into the upload field.
 * The prompt is pre-filled in the editor.
 */
export const EDITOR_EXAMPLES = [
  {
    id: "dog",
    src: "/home/example-1.webp",
    alt: "Example photo of a dog",
    prompt:
      "Replace the background with a sunny park with soft bokeh. Keep the dog sharp and untouched.",
  },
  {
    id: "portrait",
    src: "/home/example-2.webp",
    alt: "Example portrait photo",
    prompt:
      "Replace the background with a clean light studio backdrop. Keep the person perfectly preserved.",
  },
  {
    id: "house",
    src: "/home/example-3.webp",
    alt: "Example photo of a house",
    prompt:
      "Remove the most distracting object in the background, filling the space naturally.",
  },
] as const;

export type EditorExampleId = (typeof EDITOR_EXAMPLES)[number]["id"];

/** Pet block: one framed portrait + two small ones (seeded showcase). */
export const PET_IMAGES = {
  main: { src: `${PET_BLOB}/renaissance-painting.webp`, alt: "Dog as a Renaissance painting" },
  side: [
    { src: `${PET_BLOB}/astronaut.webp`, alt: "Dog as an astronaut" },
    { src: `${PET_BLOB}/medieval-knight.webp`, alt: "Dog as a medieval knight" },
  ],
};
