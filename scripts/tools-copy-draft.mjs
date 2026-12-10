/**
 * Draft copy for every tool page with DeepSeek (rewrite 2026-12-10).
 *
 * For each tool in docs/content/briefs-tools.json sends DeepSeek:
 *   - docs/content/facts.md and docs/content/tool-copy-rules.md
 *   - the tool's current entry from lib/tools.ts and rich content (if any)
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
const TOOLS_SRC = read("lib/tools.ts");
const RICH_SRC = read("lib/rich-content.ts");

/** Text of the `{ ... }` object literal that contains `slug: "<slug>"`. */
function toolBlock(slug) {
  const at = TOOLS_SRC.indexOf(`slug: "${slug}"`);
  if (at < 0) return "";
  const start = TOOLS_SRC.lastIndexOf("\n  {", at);
  let depth = 0;
  for (let i = start + 1; i < TOOLS_SRC.length; i++) {
    if (TOOLS_SRC[i] === "{") depth++;
    if (TOOLS_SRC[i] === "}" && --depth === 0) return TOOLS_SRC.slice(start + 1, i + 1);
  }
  return "";
}

/** Rich content const for a slug, via the RICH_CONTENT registry. */
function richBlock(slug) {
  const m = RICH_SRC.match(new RegExp(`"${slug}":\\s*([A-Za-z0-9_]+)`));
  if (!m) return "";
  const start = RICH_SRC.indexOf(`const ${m[1]}: RichContent`);
  const end = RICH_SRC.indexOf("\n};", start);
  return start >= 0 ? RICH_SRC.slice(start, end + 3) : "";
}

const SHAPE_AI = {
  name: "page name = H1 = title start; starts with 'Free AI ', contains the exact key",
  shortDescription: "meta description, 140-155 chars, key once",
  heroSubtitle: "1-2 sentences under H1, max 35 words, key once",
  answer: "45-60 words under the tool: what it does, free or not and the limits, account or not, what happens to the file",
  longDescription: "2-3 sentences, used where there is no rich content",
  howItWorks: { title: "H2 with the key, e.g. 'How to ...'", steps: "3 items {title, description}; description 1-2 sentences" },
  whyUse: { title: "H2", features: "6 items {title, description}; description 1-2 sentences" },
  useCases: { title: "H2", items: "5-8 items {title, description, examplePrompt?}; examplePrompt only for prompt-based tools" },
  proTips: { title: "H2", tips: "6 strings, each starts with a **bold** lead of 2-4 words" },
  cta: { headline: "max 8 words", subline: "1 sentence", buttonLabel: "2-3 words" },
  faq: "8-10 items {q, a}; a 2-4 sentences; 3-5 questions contain the key or a variant",
};
const SHAPE_CSS = {
  name: "page name = H1; contains the exact key; no 'AI'",
  shortDescription: "meta description, 140-155 chars, key once",
  heroSubtitle: "1-2 sentences under H1, max 30 words, key once",
  answer: "45-60 words under the tool: what it does, free, no account, runs in the browser",
  longDescription: "3-4 sentences, the 'How the ... works' paragraph",
  faq: "6-8 items {q, a}; a 2-4 sentences; 2-4 questions contain the key or a variant",
};

const SYSTEM = `You write English website copy for TextPhoto (textphoto.app), free AI tools for photos and text.
You get the product facts, the copy rules, the keyword brief for ONE tool page, the page's current copy and the tool's source code.
Rewrite all copy for that page. Return JSON with exactly the keys of the requested shape, plus "removedClaims": a list of claims in the current copy that the facts or code do not support (empty list if none).

Hard rules:
- Every claim must follow from the facts or the source code. If the current copy says something the code does not do, drop it. Never invent features, numbers, reviews, user counts or privacy promises. Things under "Not available" must not be implied.
- Follow the copy rules: exact key placement, density, headings with the key, FAQ with the key.
- Style: a practitioner explaining to a friend. Short sentences. Concrete. No marketing words (seamless, leverage, powerful, robust, unlock, effortless, elevate, stunning, magic). No em dash or en dash: use a comma, colon or period. No emoji.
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

async function draft(slug) {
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
    `# Current entry (lib/tools.ts)\n${toolBlock(slug)}`,
    richBlock(slug) ? `# Current rich content\n${richBlock(slug)}` : "",
    `# Source code\n${sources}`,
  ].join("\n\n");

  const out = await ask(user);
  const text = JSON.stringify(out).toLowerCase();
  const words = text.split(/\s+/).length;
  const hits = count(text, b.key.toLowerCase());
  fs.writeFileSync(path.join(OUT, `${slug}.json`), JSON.stringify(out, null, 2));
  return `${slug}: ~${words} words, "${b.key}" x${hits} (${((hits / words) * 1000).toFixed(1)}/1000), removed claims: ${(out.removedClaims || []).length}`;
}

const OUT = path.join(ROOT, "outputs/tools");
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const slugs = Object.keys(BRIEFS).filter((s) => !only.length || only.includes(s));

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
