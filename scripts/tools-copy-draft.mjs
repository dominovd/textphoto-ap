/**
 * Draft copy for every tool page with DeepSeek (shorter pages, 2026-12-26).
 *
 * For each tool in docs/content/briefs-tools.json sends DeepSeek:
 *   - docs/content/facts.md and docs/content/tool-copy-rules.md
 *   - the tool's current entry from content/tool-copy.json
 *   - the tool's component / API route / style files, so claims are
 *     checked against what the code really does
 * and writes the full new copy to outputs/tools/<slug>.json.
 * Nothing in the site changes: drafts are reviewed and edited by hand.
 *
 *   node scripts/tools-copy-draft.mjs                 all tools
 *   node scripts/tools-copy-draft.mjs neon image-to-text
 *
 * Needs DEEPSEEK_API_KEY in the environment, in .env.local here, or in
 * ../Research/mictoo/.env.local (api.deepseek.com is reachable from the Mac only).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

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

const FACTS = read("docs/content/facts.md");
const RULES = read("docs/content/tool-copy-rules.md");
const BRIEFS = JSON.parse(read("docs/content/briefs-tools.json"));
delete BRIEFS._comment;
const CURRENT = JSON.parse(read("content/tool-copy.json"));

const SHAPE_AI = {
  name: "keep the current name unchanged",
  shortDescription: "meta description, 130-155 chars, key once, says what the tool does and one concrete detail",
  cardDescription: "4-9 words for a catalog card, starts with a verb, no 'free', no 'signup'",
  heroSubtitle: "1-2 sentences under H1, max 28 words, key or variant once, says what you get and the main thing to know",
  answer: "45-60 words right under the tool, written so an AI assistant can quote it alone: what it does (key once), free with exact limits and which tools share them, no account, where the file goes",
  howItWorks: { title: "natural 'How to ...' heading with the key or a variant", steps: "3 items {title, description}; description 1-2 short sentences with something the interface does not show" },
  limitations: { title: "natural heading, e.g. 'What to expect'", items: "3-4 items {title, description}: what the tool does badly, may change, or what to check. Concrete." },
  useCases: { title: "H2", items: "4-5 items {title, description, examplePrompt?}; examplePrompt only for tools with a text prompt, ready to paste" },
  proTips: { title: "H2 with the key or a variant", tips: "4 strings, each starts with a **bold** lead of 2-4 words; each helps get a good result on the first run" },
  faqTitle: "H2 for the FAQ with the key, e.g. 'Photo upscaler FAQ'",
  faq: "7-8 items {q, a}, 3-5 questions contain the key or a variant; a 1-3 sentences; first person questions a real visitor asks; include limits (exact numbers and which tools share them) and what happens to the file",
};
const SHAPE_CSS = {
  name: "keep the current name unchanged",
  shortDescription: "meta description, 130-155 chars, key once",
  cardDescription: "4-9 words for a catalog card, starts with a verb, no 'free', no 'signup'",
  heroSubtitle: "1-2 sentences under H1, max 28 words, key or variant once",
  answer: "45-60 words under the tool: what it does (key once), free, no limit, no account, rendered on the visitor's device",
  howItWorks: { title: "natural 'How to ...' heading with the key or a variant", steps: "3 items {title, description}" },
  limitations: { title: "natural heading", items: "2-3 items {title, description}" },
  useCases: { title: "H2", items: "3 items {title, description}" },
  proTips: { title: "H2", tips: "3 strings, each starts with a **bold** lead of 2-4 words" },
  faqTitle: "H2 for the FAQ with the key",
  faq: "6-7 items {q, a}, 3-4 questions with the key or a variant; a 1-3 sentences",
};
const SHAPE_SITE = {
  home: {
    metaTitle: "50-60 chars, starts with 'AI Photo Tools'",
    metaDescription: "130-155 chars, 'AI photo tools' once",
    h1: "max 8 words, contains 'AI photo tools', concrete, no slogan",
    subtitle: "max 30 words: you describe an edit in words, say what to keep. Contains the phrase 'AI photo editor' exactly once. Gives one short example prompt in quotes",
    uploadLabel: "3-6 words above the upload buttons, makes clear the photo opens in the editor",
    terms: "one line: 1 edit an hour, 3 a day, no signup",
    processing: "one sentence: where photos for the editor are sent",
    possibilities: { title: "H2", subtitle: "1 sentence", cards: "3 items {title, text}: change a background / remove an object / change clothing color. text max 16 words" },
    pet: { title: "H2 max 8 words", subtitle: "max 25 words, 12 styles, details may vary" },
    tools: { title: "H2", subtitle: "one sentence with the shared conditions of the catalog" },
    exampleLabels: { dog: "2-5 words, action: put the dog in a park", portrait: "2-5 words: studio background", house: "2-5 words: remove the trash bin" },
    faq: { title: "H2", items: "4 items {q, a}: what can I do, limits (both groups, exact), where do my photos go (all three routes: Meta or fal.ai, our GPU server, OpenRouter), are results watermarked" },
  },
  enhance: { description: "1 sentence for the 'Photo editing' category page: five tools", note: "2-3 sentences that help choose between the five tools by task" },
  related: "one reason, max 12 words, for each pair, as an object keyed 'from>to': background-remover>ai-image-editor (get a new background), background-remover>photo-upscaler, ai-image-editor>background-remover, ai-image-editor>photo-upscaler, ai-pet-portrait-generator>photo-to-cartoon, ai-pet-portrait-generator>ai-image-editor, photo-colorizer>photo-upscaler, photo-colorizer>ai-image-editor, photo-upscaler>background-remover, photo-upscaler>photo-colorizer, photo-to-cartoon>ai-pet-portrait-generator, photo-to-cartoon>ai-image-editor, ai-text-effect>neon (exact spelling), neon>ai-text-effect (letters of fire or gold), image-to-text>background-remover",
};

const SYSTEM = `You write English website copy for TextPhoto (textphoto.app), free AI tools for photos and text.
You get the product facts, the copy rules, the keyword brief for ONE tool page, the page's current copy and the tool's source code.
Rewrite all copy for that page. Shorter is better: limits and file handling appear only in "answer" and in one FAQ item, no block repeats another. Whole page 500-800 words, exact key 8-15 times per 1000 words, never twice in one sentence or in neighboring sentences. Help the visitor get a good result on the first run. Return JSON with exactly the keys of the requested shape, plus "removedClaims": a list of claims in the current copy that the facts or code do not support (empty list if none).

Hard rules:
- Every claim must follow from the facts or the source code. If the current copy says something the code does not do, drop it. Never invent features, numbers, reviews, user counts or privacy promises. Things under "Not available" must not be implied.
- Follow the copy rules: exact key placement, density, headings with the key, FAQ with the key.
- Style: a practitioner explaining to a friend. Short sentences. Concrete. No marketing words (seamless, leverage, powerful, robust, unlock, effortless, elevate, stunning, magic). No em dash or en dash: use a comma, colon or period. No emoji.
- US spelling. Do not repeat 'free', 'no signup', 'PNG' or the limits in more than one block. Do not describe obvious buttons.
- Keywords lowercase inside sentences, Title Case allowed only in headings and the name. A keyword must never make a sentence awkward; use a variant or skip.`;

async function ask(user) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const r = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.4,
        max_tokens: 8000,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: user },
        ],
      }),
    });
    if (r.ok) {
      const j = await r.json();
      try {
        return JSON.parse(j.choices[0].message.content);
      } catch {
        console.warn("  bad JSON, retry", attempt);
      }
    } else console.warn("  HTTP", r.status, (await r.text()).slice(0, 200), "retry", attempt);
    await new Promise((res) => setTimeout(res, 3000 * attempt));
  }
  throw new Error("DeepSeek failed 3 times");
}

const count = (hay, needle) => hay.split(needle).length - 1;

/** Homepage, category and cross-link copy: `node scripts/tools-copy-draft.mjs site`. */
async function draftSite() {
  const out = await ask([
    `# Facts\n${FACTS}`, `# Copy rules\n${RULES}`, `# Homepage keyword rules\n${read("docs/content/home-keyword-brief.md")}`,
    `# Shape to return (this is not a tool page, ignore the tool page structure)\n${JSON.stringify(SHAPE_SITE, null, 2)}`,
    `# Current homepage copy\n${read("lib/home-copy.ts")}`,
  ].join("\n\n"));
  fs.writeFileSync(path.join(OUT, "_site.json"), JSON.stringify(out, null, 2));
  return "site: done";
}

async function draft(slug) {
  if (slug === "site") return draftSite();
  const b = BRIEFS[slug];
  const sources = (b.files || [])
    .filter((f) => fs.existsSync(path.join(ROOT, f)))
    .map((f) => `### ${f}\n${read(f).slice(0, 14000)}`)
    .join("\n\n");
  const user = [
    `# Facts\n${FACTS}`,
    `# Copy rules\n${RULES}`,
    `# Keyword brief\nPage: ${slug}\nExact key: "${b.key}"\nVariants: ${b.variants.join(", ")}` +
      (b.nameOverride ? `\nUse this exact name: ${b.nameOverride}` : ""),
    `# Shape to return\n${JSON.stringify(b.type === "css" ? SHAPE_CSS : SHAPE_AI, null, 2)}`,
    `# Current copy\n${JSON.stringify(CURRENT[slug] ?? {}, null, 1)}`,
    `# Source code\n${sources}`,
  ].join("\n\n");

  const out = await ask(user);
  const { removedClaims: _rc, cardDescription: _cd, shortDescription: _sd, ...body } = out;
  const text = JSON.stringify(body).toLowerCase();
  const words = text.split(/\s+/).length;
  const hits = count(text, b.key.toLowerCase());
  fs.writeFileSync(path.join(OUT, `${slug}.json`), JSON.stringify(out, null, 2));
  return `${slug}: ~${words} words, "${b.key}" x${hits} (${((hits / words) * 1000).toFixed(1)}/1000), removed claims: ${(out.removedClaims || []).length}`;
}

const OUT = path.join(ROOT, "outputs/tools");
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const slugs = [...Object.keys(BRIEFS), "site"].filter((s) => !only.length || only.includes(s));

// 4 at a time
const queue = [...slugs];
const lines = [];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const slug = queue.shift();
      try {
        const line = await draft(slug);
        console.log(line);
        lines.push(line);
      } catch (e) {
        console.error(`${slug}: FAILED ${e.message}`);
      }
    }
  }),
);
fs.writeFileSync(path.join(OUT, "_summary.txt"), lines.sort().join("\n") + "\n");
console.log(`done: ${lines.length}/${slugs.length} in outputs/tools/`);
