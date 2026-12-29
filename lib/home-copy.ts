/**
 * Homepage copy (2026-12-26).
 *
 * Draft: DeepSeek (scripts/tools-copy-draft.mjs site), edited by hand.
 * Keyword and placement rules: docs/content/home-keyword-brief.md.
 * Every claim must match docs/content/facts.md.
 * Exact phrase: "AI photo tools". "AI photo editor" belongs to
 * /enhance/ai-image-editor, so here it only appears as a link to that page.
 */

export const HOME_COPY = {
  metaTitle: "AI Photo Tools: Edit, Upscale, Colorize and Cut Out",
  metaDescription:
    "Free AI photo tools with no signup: edit a photo with words, remove a background, upscale, colorize, make a pet portrait or copy text from an image.",

  h1: "Free AI photo tools. Edit a photo with words.",
  subtitle:
    "Tell the AI photo editor what to change and what to keep. Try \"Make the sweater dark green. Keep the face and background unchanged.\"",
  heroPrompt: "Give it a sunlit studio background",
  uploadLabel: "Choose a photo for the editor",
  uploadTerms: ["3 edits an hour, 5 a day", "No signup", "PNG without a watermark"],
  uploadProcessing: "Photos go to an outside AI provider for processing.",
  otherTasks: [
    { slug: "background-remover", label: "Remove a background" },
    { slug: "ai-pet-portrait-generator", label: "Create a pet portrait" },
    { slug: "image-to-text", label: "Extract text" },
  ],
  answer:
    "TextPhoto is a set of free photo and text tools for quick, single tasks. Edit a picture, cut out a subject, enlarge a small file, add color to an old photo or turn a receipt into text. Most of them are AI photo tools. Add Text to Photo, Curved Text and Neon Text work without AI, right on your device. You do not need an account for any of them.",

  possibilities: {
    title: "What you can change in a photo",
    subtitle: "Six edits made with the AI photo editor, one request each.",
    groups: ["People and places", "Product photos"],
    cards: [
      { title: "Change a background", text: "Swap a messy room for a studio backdrop or a sunlit street." },
      { title: "Remove an object", text: "Name the thing you want gone and what should stay in its place." },
      { title: "Change clothing color", text: "Recolor a sweater and keep the face and pose as they are." },
      { title: "Make a promo scene", text: "Move a product from the kitchen counter to a holiday setting." },
      { title: "Clean up the frame", text: "Take out bags, cables and other clutter around the product." },
      { title: "Show another color", text: "Recolor the item and leave the table and the light alone." },
    ],
    link: "Open the AI photo editor",
  },

  pet: {
    title: "One pet photo, 12 portrait styles",
    subtitle:
      "From wizard to Renaissance painting. The model aims to keep your pet's face, breed and fur color, but small markings may vary.",
    cta: "Create a pet portrait",
  },

  tools: {
    title: "All photo and text tools",
    subtitle: "Pick a tool by task. None of them needs an account.",
    /** Card order: most used first (/admin/stats, December 2026). */
    order: [
      "ai-image-editor",
      "background-remover",
      "image-to-text",
      "photo-colorizer",
      "photo-upscaler",
      "add-text-to-photo",
      "ai-text-effect",
      "ai-pet-portrait-generator",
      "photo-to-cartoon",
      "curved-text-generator",
      "neon",
    ],
  },

  faq: {
    title: "AI photo tools FAQ",
    items: [
      {
        q: "Are these AI photo tools free?",
        a: "Yes, and there is no paid plan. Each AI tool has a limit per person, because every run costs us money. Add Text to Photo, Curved Text and Neon Text are the exception: they work on your device and have no limit.",
      },
      {
        q: "How do the limits work?",
        a: "AI Photo Editor, Pet Portraits, AI Text Effects and Photo to Cartoon share 3 generations an hour and 5 a day. The other AI tools allow 3 runs an hour each, with a shared limit of 7 an hour and 10 a day. If a run fails on our side, you get it back, up to 3 times a day.",
        more: "limits",
      },
      {
        q: "Where do my photos go?",
        a: "Photos for the editor, pet portraits and cartoons go to Meta or, as a backup, fal.ai. Background removal, upscaling and colorizing run on our GPU server, with fal.ai or Replicate as a backup, and temporary copies are normally deleted within 48 hours. Image to Text sends the picture to a Meta model through OpenRouter, with an Anthropic model as a backup. The About page lists the models.",
      },
      {
        q: "Do the AI photo tools add a watermark?",
        a: "No. Downloads have no watermark. Only a public link you create in AI Text Effects shows the image with a small textphoto.app mark, and that link works for 90 days.",
      },
    ],
  },
};
