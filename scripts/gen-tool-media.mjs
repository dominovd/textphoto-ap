// Builds content/tool-media.json from the files in public/tools/<slug>/.
// Run after adding or replacing tool images: node scripts/gen-tool-media.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = "public/tools";
const out = {};

let sharp = null;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.warn("sharp not available: duplicate use cases are detected by exact bytes only");
}
async function thumb(file) {
  if (!sharp) return fs.readFileSync(file);
  return sharp(file).resize(16, 12, { fit: "fill" }).grayscale().raw().toBuffer();
}
function same(a, b) {
  if (a.length !== b.length) return false;
  if (!sharp) return a.equals(b);
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
  return d / a.length < 10;
}

function readPrompts(dir) {
  // Map "after" file name -> { prompt, styleId } from prompt.txt
  const p = path.join(dir, "prompt.txt");
  const res = {};
  if (!fs.existsSync(p)) return res;
  for (const block of fs.readFileSync(p, "utf8").split(/\n\s*\n/)) {
    const lines = block.trim().split("\n");
    const m = lines[0]?.match(/(?:→|->)\s*\S*\/([^/\s]+)\s*$/);
    if (!m) continue;
    const entry = {};
    for (const l of lines.slice(1)) {
      const pm = l.match(/^Prompt \/ operation:\s*(.+)$/);
      if (pm) entry.prompt = pm[1].trim();
      const sm = l.match(/^Style ID:\s*(\S+)/);
      if (sm) entry.styleId = sm[1];
    }
    res[m[1]] = entry;
  }
  return res;
}

for (const slug of fs.readdirSync(ROOT).sort()) {
  const dir = path.join(ROOT, slug);
  if (!fs.statSync(dir).isDirectory()) continue;
  const files = new Set(fs.readdirSync(dir));
  const url = (f) => `/tools/${slug}/${f}`;
  const find = (base) => [".webp", ".png", ".jpg"].map((e) => base + e).find((f) => files.has(f));
  const prompts = readPrompts(dir);
  const pairOf = (prefix) => {
    const b = find(prefix + "before");
    const a = find(prefix + "after");
    if (b && a) return { before: url(b), after: url(a), ...(prompts[a] ?? {}) };
    if (a) return { src: url(a), ...(prompts[a] ?? {}) };
    return null;
  };
  const entry = {};
  const main = pairOf("");
  if (main) entry.main = main;
  // Drop use cases whose "before" photo repeats the main pair or an earlier case.
  const seen = [];
  if (main?.before) seen.push(await thumb(path.join("public", main.before)));
  const cases = [];
  for (const i of [1, 2, 3]) {
    const c = pairOf(`case-${i}-`);
    if (!c) continue;
    if (c.before) {
      const t = await thumb(path.join("public", c.before));
      if (seen.some((s) => same(s, t))) continue;
      seen.push(t);
    }
    cases.push(c);
  }
  if (cases.length) entry.cases = cases;
  const examples = [1, 2, 3].map((i) => find(`example-${i}`)).filter(Boolean).map(url);
  if (examples.length) entry.examples = examples;
  if (Object.keys(entry).length) out[slug] = entry;
}

fs.writeFileSync("content/tool-media.json", JSON.stringify(out, null, 2) + "\n");
console.log("tools with media:", Object.keys(out).length);
