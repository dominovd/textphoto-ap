/**
 * Homepage copy (redesign 2026-12-10).
 *
 * Draft: DeepSeek (scripts/home-copy-draft.mjs), edited by hand.
 * Keyword and placement rules: docs/content/home-keyword-brief.md.
 * Every claim must match docs/content/facts.md.
 * Exact phrase: "AI photo tools". "AI photo editor" belongs to
 * /enhance/ai-image-editor, so here it only appears as a link to that page.
 */

export const HOME_COPY = {
  metaTitle: "AI Photo Tools: Free Photo Editor, Pet Portraits, Captions",
  metaDescription:
    "Free AI photo tools in your browser. Edit a photo with words, make pet portraits, captions, alt text and text effects. No account, no signup, PNG downloads.",

  eyebrow: "Your everyday photo studio",
  h1: "Free AI photo tools. Your photo, reimagined.",
  subtitle:
    "Describe an edit in plain words and get a new image. Start with the AI photo editor, or make a pet portrait, captions and text from a photo.",
  heroPrompt: "Give it a sunlit studio background",
  answer:
    "TextPhoto is a set of free AI photo tools that work in your browser. Upload a photo or type a prompt, then download the result as a PNG with no watermark. No account, no signup. AI image tools give up to 3 results a day and 1 an hour. Photos for them go to the model provider for processing.",

  possibilities: {
    title: "What these AI tools for photos can do",
    subtitle: "You type what you want, and the model changes the picture.",
    cards: [
      {
        title: "Change backgrounds",
        text: "Swap a messy room for a clean studio backdrop or a sunlit street.",
      },
      {
        title: "Remove unwanted objects",
        text: "Describe the thing you want gone, and it disappears from the frame.",
      },
      {
        title: "Restyle your photos",
        text: "Turn a portrait into a pencil sketch, change a color or add sunglasses.",
      },
    ],
    link: "Open the AI photo editor",
  },

  pet: {
    title: "Your pet. A portrait worth keeping.",
    subtitle:
      "One photo, 12 styles from Renaissance painting to astronaut. The model keeps your pet's face, breed and fur color.",
    cta: "Create a pet portrait",
  },

  tools: {
    title: "More free online photo tools",
    subtitle: "Every tool on the list works without signup.",
    cards: [
      { slug: "ai-image-editor", desc: "Edit a photo with words" },
      { slug: "instagram-caption-generator", desc: "Write captions for your post" },
      { slug: "image-to-text", desc: "Pull text out of a photo" },
      { slug: "ai-text-effect", desc: "Neon, gold and fire text as images" },
      { slug: "alt-text-generator", desc: "Describe an image for screen readers" },
      { slug: "background-remover", desc: "Cut the subject from the background" },
    ],
    categoriesTitle: "Browse all AI photo tools by category",
  },

  steps: {
    title: "How our AI photo tools work",
    items: [
      { title: "Upload a photo", text: "Pick a JPG, PNG or WebP up to 10 MB." },
      { title: "Describe your idea", text: "Type the edit in plain words, or pick a preset." },
      { title: "Download the result", text: "Get a PNG with no watermark in seconds." },
    ],
  },

  faq: {
    title: "Questions about these AI photo tools",
    items: [
      {
        q: "What can I do with these AI photo tools?",
        a: "Edit a photo by describing the change, make a pet portrait in 12 styles, write captions and alt text, pull text out of an image and make text effects. Each tool has its own page with the details.",
      },
      {
        q: "Do I need an account?",
        a: "No. Every tool works in the browser with no account and no signup. There is no paid plan yet, so nothing is locked behind a login.",
      },
      {
        q: "Are the AI photo tools free, and what are the limits?",
        a: "Yes, they are free. AI image tools allow up to 3 results a day and 1 an hour per person. Caption, OCR, alt text and similar tools allow 3 runs an hour per tool and 10 a day in total. CSS text effects have no limit.",
      },
      {
        q: "Can I make a pet portrait as a gift?",
        a: "Yes. Upload one pet photo, pick a style such as Renaissance painting or astronaut, and download the PNG. There is no printing or shipping yet, so you print it yourself.",
      },
      {
        q: "What happens to my photo after I upload it?",
        a: "Photos for the AI image tools are sent to the model provider, fal.ai, for processing. Background removal, upscaling and colorizing run on our own server, where files are deleted after 1 day. Shared links live 90 days and carry a small textphoto.app watermark.",
      },
    ],
  },

  cta: { title: "Make something from your next photo.", button: "Edit a photo" },
};
