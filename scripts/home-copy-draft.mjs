/**
 * Draft homepage copy with DeepSeek (redesign 2026-12-10).
 *
 * Reads docs/content/facts.md and docs/content/home-keyword-brief.md, asks
 * DeepSeek for every text block of the new homepage and writes the draft to
 * outputs/home-copy-draft.json. Nothing in the site changes: the draft is
 * reviewed and edited by hand into lib/home-copy.ts.
 *
 *   node scripts/home-copy-draft.mjs
 *
 * Needs DEEPSEEK_API_KEY in the environment, in .env.local here, or in
 * ../Research/mictoo/.env.local (api.deepseek.com is reachable from the Mac only).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function keyFrom(file) {
  if (!fs.existsSync(file)) return "";
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*DEEPSEEK_API_KEY\s*=\s*"?([^"\s]+)"?/);
    if (m) return m[1];
  }
  return "";
}
const KEY =
  process.env.DEEPSEEK_API_KEY ||
  keyFrom(path.join(ROOT, ".env.local")) ||
  keyFrom(path.join(ROOT, "../Research/mictoo/.env.local")) ||
  keyFrom(path.join(ROOT, "../Research/mictoo/.env"));
if (!KEY) {
  console.error("DEEPSEEK_API_KEY not found");
  process.exit(1);
}
const MODEL = process.env.DEEPSEEK_MODEL || "deepseek-chat";

const FACTS = fs.readFileSync(path.join(ROOT, "docs/content/facts.md"), "utf8");
const BRIEF = fs.readFileSync(path.join(ROOT, "docs/content/home-keyword-brief.md"), "utf8");

const SHAPE = {
  metaTitle: "50-60 chars, starts with the keyword",
  metaDescription: "140-155 chars",
  eyebrow: "2-4 words, uppercase label above H1",
  h1: "contains the exact keyword, max 8 words",
  subtitle: "1-2 sentences, max 30 words, mentions the AI photo editor",
  answer: "45-60 words, see brief",
  heroPrompt: "the example prompt shown under the hero before/after image, 4-7 words, e.g. Give it a sunlit studio background",
  possibilities: {
    title: "H2", subtitle: "1 sentence",
    cards: "3 items {title, text}: change backgrounds; remove unwanted objects; restyle a photo. text max 18 words",
    link: "link text to the editor, uses the anchor AI photo editor",
  },
  pet: { title: "H2, gift tone", subtitle: "1 sentence", cta: "button, 3-4 words" },
  tools: {
    title: "H2", subtitle: "1 sentence",
    cards: "6 items {slug, desc}: ai-image-editor, instagram-caption-generator, image-to-text, ai-text-effect, alt-text-generator, background-remover; desc max 6 words",
    categoriesTitle: "H3 above category links",
  },
  steps: { title: "H2", items: "3 items {title, text}: upload, describe, download; text max 10 words" },
  faq: { title: "H2", items: "5 items {q, a}; a 2-4 sentences; cover: what the tools do, no account, free limits, pet portrait as a gift, what happens to my photo" },
  cta: { title: "H2, max 7 words", button: "2-3 words" },
};

const SYSTEM = `You write English website copy for TextPhoto (textphoto.app), free AI tools for photos and text.
You get the product facts, the keyword brief for the homepage and the list of text blocks.
Return JSON with exactly the keys of the block list, filled with final copy.

Hard rules:
- Every claim must follow from the facts. Never invent features, numbers, reviews or user counts. Things under "Not available" must not be implied.
- Follow the keyword brief: exact phrase placement, density, headings, FAQ.
- Style: a practitioner explaining to a friend. Short sentences. Concrete. No marketing words (seamless, leverage, powerful, robust, unlock, effortless, elevate, stunning). No em dash or en dash: use a comma, colon or period.
- Keywords lowercase inside sentences, Title Case allowed only in headings. A keyword must never make a sentence awkward.`;

const user = `# Facts\n${FACTS}\n\n# Keyword brief\n${BRIEF}\n\n# Blocks (keys and requirements)\n${JSON.stringify(SHAPE, null, 2)}`;

const r = await fetch("https://api.deepseek.com/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
  body: JSON.stringify({
    model: MODEL,
    temperature: 0.4,
    max_tokens: 6000,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: user },
    ],
  }),
});
if (!r.ok) {
  console.error("HTTP", r.status, (await r.text()).slice(0, 300));
  process.exit(1);
}
const j = await r.json();
const draft = JSON.parse(j.choices[0].message.content);
const out = path.join(ROOT, "outputs");
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "home-copy-draft.json"), JSON.stringify(draft, null, 2));

const text = JSON.stringify(draft).toLowerCase();
const words = text.split(/\s+/).length;
const hits = text.split("ai photo tools").length - 1;
console.log(`saved outputs/home-copy-draft.json · ~${words} words · "ai photo tools" x${hits}`);
