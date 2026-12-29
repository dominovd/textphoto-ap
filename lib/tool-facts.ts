/**
 * The facts table under each tool: one place for price, formats, time, limits
 * and file handling, so the page copy does not repeat them.
 * Limits: lib/ratelimit.ts. Times: /admin/stats, December 2026.
 * No provider or model names here (they are in the FAQ, Privacy and About).
 */
export type ToolFact = { label: string; text: string; link?: { href: string; label: string } };

/** AI Photo Editor, Pet Portraits, AI Text Effects, Photo to Cartoon: the same words in the form and in the table. */
export const IMAGEGEN_TIME = "Usually 10 to 30 seconds";
export const IMAGEGEN_LIMIT = "3 an hour, 5 a day";
export const IMAGEGEN_NOTE = `${IMAGEGEN_TIME} · ${IMAGEGEN_LIMIT}`;

const LIMITS = { href: "/about#limits", label: "How limits work" };
const PRIVACY = { href: "/privacy", label: "Privacy" };
const PHOTO = "One JPG, PNG or WebP, up to 10 MB";

const provider: ToolFact = {
  label: "Your file",
  text: "Goes to an outside AI provider. The result link works for about 6 hours.",
  link: PRIVACY,
};
const gpu: ToolFact = {
  label: "Your file",
  text: "Processed on our GPU server or by a backup AI provider. Temporary copies are normally deleted within 48 hours.",
  link: PRIVACY,
};
const three: ToolFact = {
  label: "Limit",
  text: "3 runs an hour. Together with three other tools: 7 an hour, 10 a day.",
  link: LIMITS,
};
const one = (others: string): ToolFact => ({
  label: "Limit",
  text: `${IMAGEGEN_LIMIT}, shared with ${others}.`,
  link: LIMITS,
});
const price: ToolFact = { label: "Price", text: "Free, no account" };
const row = (label: string, text: string): ToolFact => ({ label, text });

export const TOOL_FACTS: Record<string, ToolFact[]> = {
  "ai-image-editor": [
    row("Input", `${PHOTO}, an optional background photo and a request of up to 500 characters`),
    row("Result", "PNG without a watermark"),
    row("Time", IMAGEGEN_TIME),
    price,
    one("Pet Portraits, AI Text Effects and Photo to Cartoon"),
    provider,
  ],
  "ai-pet-portrait-generator": [
    row("Input", `${PHOTO}, plus an optional note of up to 200 characters`),
    row("Result", "PNG without a watermark"),
    row("Time", IMAGEGEN_TIME),
    price,
    one("the AI Photo Editor, AI Text Effects and Photo to Cartoon"),
    provider,
  ],
  "ai-text-effect": [
    row("Input", "Up to 32 characters and one of 13 styles"),
    row("Result", "PNG without a watermark, 16:9 or square"),
    row("Time", IMAGEGEN_TIME),
    price,
    one("the AI Photo Editor, Pet Portraits and Photo to Cartoon"),
    { ...provider, label: "Your text" },
  ],
  "background-remover": [
    row("Input", PHOTO),
    row("Result", "Transparent PNG without a watermark"),
    row("Time", "About 6 seconds"),
    price,
    three,
    gpu,
  ],
  "photo-upscaler": [
    row("Input", PHOTO),
    row("Result", "2x or 4x larger PNG, up to 4096 px on the long side"),
    row("Time", "About 10 seconds"),
    price,
    three,
    gpu,
  ],
  "photo-colorizer": [
    row("Input", PHOTO),
    row("Result", "Color PNG without a watermark"),
    row("Time", "About 6 seconds"),
    price,
    three,
    gpu,
  ],
  "photo-to-cartoon": [
    row("Input", PHOTO),
    row("Result", "PNG drawing without a watermark"),
    row("Time", IMAGEGEN_TIME),
    price,
    one("the AI Photo Editor, Pet Portraits and AI Text Effects"),
    provider,
  ],
  "image-to-text": [
    row("Input", PHOTO),
    row("Result", "Plain text to copy"),
    row("Time", "About 6 seconds"),
    price,
    three,
    {
      label: "Your file",
      text: "Goes to an outside AI provider. We do not save it. Cover personal details you do not need.",
      link: PRIVACY,
    },
  ],
  "add-text-to-photo": [
    row("Input", "One JPG, PNG or WebP, up to 25 MB, or a plain background"),
    row("Result", "PNG or JPG at the photo's own size, up to 16 megapixels, no watermark"),
    row("Time", "Instant preview"),
    price,
    row("Limit", "None"),
    row("Your file", "Stays on your device, nothing is uploaded"),
  ],
  "curved-text-generator": [
    row("Input", "Your words, plus a photo if you want one (up to 25 MB)"),
    row("Result", "Transparent PNG, or PNG and JPG with a background, no watermark"),
    row("Time", "Instant preview"),
    price,
    row("Limit", "None"),
    row("Your file", "Stays on your device, nothing is uploaded"),
  ],
  neon: [
    row("Input", "Up to 32 characters"),
    row("Result", "PNG at 2x size, transparent if you choose"),
    row("Time", "Instant preview"),
    price,
    row("Limit", "None"),
    row("Your text", "Stays on your device"),
  ],
};
