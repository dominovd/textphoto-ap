/**
 * Generate the "after" images for homepage and tool-page examples through
 * our own API routes, so every example is a genuine tool output.
 *
 * Reads every public/home/prompt.txt and public/tools/<slug>/prompt.txt entry
 * whose Status is PENDING, calls the matching route on BASE_URL and saves the
 * candidates to review/<path-of-target>.v<N>.webp (nothing in public/ is
 * overwritten). review/index.html shows each source next to its candidates.
 *
 *   BASE_URL=http://localhost:3000 node scripts/generate-examples.mjs [--tries 2] [--only ai-image-editor,home]
 *
 * Run against a local dev server with the production env and rate limits off:
 *   vercel env pull .env.development.local
 *   UPSTASH_REDIS_REST_URL= UPSTASH_REDIS_REST_TOKEN= npm run dev
 *
 * Entries are processed one at a time (the AI image routes are slow and the
 * GPU worker runs one job at a time).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : def;
};
const TRIES = Number(opt("tries", "2"));
const ONLY = (opt("only", "") || "").split(",").filter(Boolean);
// --kind fal: AI image routes (edit, pet, text effects), need FAL_KEY
// --kind gpu: colorize / upscale / cartoon / bg-remove, need the GPU worker
const KIND = opt("kind", "");
const OUT = path.join(ROOT, "review");

// Pet style previews: the prompt files point at sources/dog.webp, which is
// not in the repo. The pet generator's own before.webp is the same kind of shot.
const DOG_FALLBACK = "public/tools/ai-pet-portrait-generator/before.webp";

// ---------------------------------------------------------------------------
// Parse prompt.txt files
// ---------------------------------------------------------------------------

function promptFiles() {
  const files = [path.join(ROOT, "public/home/prompt.txt")];
  const toolsDir = path.join(ROOT, "public/tools");
  for (const slug of fs.readdirSync(toolsDir)) {
    const f = path.join(toolsDir, slug, "prompt.txt");
    if (fs.existsSync(f)) files.push(f);
  }
  return files.filter(fs.existsSync);
}

/** Split a prompt.txt into blocks separated by blank lines. */
function parse(file) {
  const scope = file.includes("/public/home/") ? "home" : path.basename(path.dirname(file));
  return fs
    .readFileSync(file, "utf8")
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.trim().split("\n");
      const m = lines[0]?.match(/^(.+?)\s*(?:→|->)\s*(\S+)\s*$/);
      if (!m) return null;
      const field = (re) => lines.find((l) => re.test(l))?.replace(re, "").trim() || "";
      const status = field(/^Status:\s*/);
      // Home entries keep the prompt on the second line without a label.
      const prompt =
        field(/^Prompt \/ operation:\s*/) ||
        (lines[1] && !/^[A-Z][a-z]+( ID)?:/.test(lines[1]) ? lines[1].trim() : "");
      return {
        scope,
        source: m[1].trim(),
        target: m[2].trim(),
        styleId: field(/^Style ID:\s*/),
        prompt,
        status,
      };
    })
    .filter((e) => e && /PENDING/i.test(e.status));
}

// ---------------------------------------------------------------------------
// Route per entry
// ---------------------------------------------------------------------------

const PET_SCOPES = new Set([
  "ai-pet-portrait-generator",
  "renaissance-pet-portrait",
  "cat-mafia-portrait",
  "dog-astronaut-portrait",
  "ai-pet-gym-portrait",
]);

function plan(e) {
  if (e.source === "TEXTPHOTO" || /^[A-Z0-9 ]+$/.test(e.source)) {
    return { kind: "text", route: "/api/ai-text-image", tries: 1 };
  }
  if (e.scope === "home" && /pet-(main|side)/.test(e.target)) {
    return { kind: "copy" }; // frame/resize of a style preview, not a generation
  }
  if (e.styleId || PET_SCOPES.has(e.scope)) {
    // Style previews: one try each; before/after pairs: TRIES candidates.
    return { kind: "pet", route: "/api/pet-portrait", tries: /style-[a-z-]+\.webp$/.test(e.target) ? 1 : TRIES };
  }
  if (/^colorize$/i.test(e.prompt)) return { kind: "gpu", route: "/api/colorize", tries: 1 };
  if (/^upscale$/i.test(e.prompt)) return { kind: "gpu", route: "/api/upscale", tries: 1, extra: { scale: "4" } };
  if (/^cartoon$/i.test(e.prompt)) return { kind: "gpu", route: "/api/cartoon", tries: 1 };
  if (/^bg-remove$/i.test(e.prompt)) return { kind: "gpu", route: "/api/bg-remove", tries: 1 };
  if (e.prompt) return { kind: "edit", route: "/api/ai-image-edit", tries: TRIES };
  return { kind: "skip" };
}

function resolveSource(src) {
  if (src.startsWith("sources/")) return path.join(ROOT, DOG_FALLBACK);
  return path.join(ROOT, src);
}

/** Aspect ratio string the edit route accepts, closest to the source image. */
function aspectFor(w, h) {
  const options = { "1:1": 1, "16:9": 16 / 9, "9:16": 9 / 16, "4:3": 4 / 3, "3:4": 3 / 4 };
  let best = "1:1";
  for (const [k, v] of Object.entries(options)) {
    if (Math.abs(v - w / h) < Math.abs(options[best] - w / h)) best = k;
  }
  return best;
}

async function fetchResult(url) {
  if (url.startsWith("data:")) return Buffer.from(url.split(",")[1], "base64");
  const r = await fetch(url.startsWith("http") ? url : BASE + url);
  if (!r.ok) throw new Error(`download ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

async function call(e, p) {
  let res;
  if (p.kind === "text") {
    res = await fetch(BASE + p.route, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: e.source, styleId: e.styleId }),
    });
  } else {
    const srcPath = resolveSource(e.source);
    const buf = fs.readFileSync(srcPath);
    const form = new FormData();
    form.append("image", new Blob([buf], { type: "image/webp" }), path.basename(srcPath));
    if (p.kind === "edit") {
      const meta = await sharp(buf).metadata();
      form.append("prompt", e.prompt);
      form.append("aspectRatio", aspectFor(meta.width, meta.height));
    }
    if (p.kind === "pet") form.append("styleId", e.styleId);
    for (const [k, v] of Object.entries(p.extra || {})) form.append(k, v);
    res = await fetch(BASE + p.route, { method: "POST", body: form });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${res.status} ${data.error || ""}`.trim());
  return { buf: await fetchResult(data.url), provider: data.provider || "", ms: data.ms || 0 };
}

/** Save a candidate: same size as the source for before/after pairs, WebP or PNG (alpha). */
async function save(e, p, buf, n) {
  const ext = path.extname(e.target).toLowerCase() === ".png" ? ".png" : ".webp";
  const rel = e.target.replace(/\.(webp|png)$/i, `.v${n}${ext}`);
  const out = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  let img = sharp(buf);
  if (p.kind !== "text") {
    const src = await sharp(fs.readFileSync(resolveSource(e.source))).metadata();
    // Styles previews are square 800×800 per the image brief.
    const square = /style-[a-z-]+\.webp$/.test(e.target);
    img = square
      ? img.resize(800, 800, { fit: "cover", position: "attention" })
      : img.resize(src.width, src.height, { fit: "cover" });
  }
  img = ext === ".png" ? img.png() : img.webp({ quality: 82 });
  await img.toFile(out);
  return rel;
}

// ---------------------------------------------------------------------------

// Preflight: warn early when nothing answers. For a local dev server this is
// fatal (it is simply not running); for a remote site only a warning.
try {
  await fetch(BASE + "/api/imagegen-remaining", { signal: AbortSignal.timeout(30000) });
} catch (err) {
  const why = err?.cause?.code || err?.cause?.message || err?.message || String(err);
  if (/localhost|127\.0\.0\.1/.test(BASE)) {
    console.error(`Nothing answers at ${BASE} (${why}). Start the dev server first: npm run dev`);
    process.exit(1);
  }
  console.warn(`warning: ${BASE} did not answer the check (${why}), trying anyway`);
}

const entries = promptFiles()
  .flatMap(parse)
  .filter((e) => !ONLY.length || ONLY.includes(e.scope));
console.log(`${entries.length} pending entries, BASE_URL=${BASE}`);
fs.mkdirSync(OUT, { recursive: true });

const MANIFEST = path.join(OUT, "manifest.json");
const previous = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : [];
const manifest = [];
for (const e of entries) {
  const p = plan(e);
  if (KIND === "gpu" && p.kind !== "gpu") continue;
  if (KIND === "fal" && !["edit", "pet", "text"].includes(p.kind)) continue;
  if (p.kind === "skip" || p.kind === "copy") {
    console.log(`skip  ${e.target} (${p.kind === "copy" ? "made from a style preview after review" : "no operation"})`);
    continue;
  }
  // Already generated in an earlier run: keep it, unless --force.
  const stem = e.target.replace(/\.(webp|png)$/i, "");
  const done = fs.existsSync(path.join(OUT, path.dirname(e.target))) &&
    fs.readdirSync(path.join(OUT, path.dirname(e.target))).some((f) => f.startsWith(path.basename(stem) + ".v"));
  if (done && !argv.includes("--force")) {
    console.log(`have  ${e.target} (in review/, --force to redo)`);
    continue;
  }
  const row = { ...e, route: p.route, candidates: [] };
  // Stop early when the server says the AI provider is down for everything.
  if (manifest.length >= 3 && manifest.slice(-3).every((r) => r.candidates.every((c) => /^503/.test(c.error || "")))) {
    console.error("3 entries in a row got 503: the server cannot reach the AI provider. Check FAL_KEY and restart the dev server.");
    break;
  }
  for (let n = 1; n <= p.tries; n++) {
    try {
      const r = await call(e, p);
      const rel = await save(e, p, r.buf, n);
      row.candidates.push({ file: rel, provider: r.provider, ms: r.ms });
      console.log(`ok    ${rel}  ${r.provider} ${(r.ms / 1000).toFixed(1)}s`);
    } catch (err) {
      const why = err?.cause?.code ? `${err.message} (${err.cause.code})` : err.message || String(err);
      row.candidates.push({ error: why });
      console.log(`FAIL  ${e.target} #${n}: ${why}`);
    }
  }
  manifest.push(row);
  const merged = [...previous.filter((r) => !manifest.some((m) => m.target === r.target)), ...manifest];
  fs.writeFileSync(MANIFEST, JSON.stringify(merged, null, 2));
}

// Contact sheet (all runs so far)
const all = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : manifest;
const rows = all
  .map((r) => {
    const src = r.source === "TEXTPHOTO" || r.kind === "text" ? "" : `<img src="../${r.source.startsWith("sources/") ? DOG_FALLBACK : r.source}">`;
    const cands = r.candidates
      .map((c) => (c.file ? `<figure><img src="${c.file}"><figcaption>${c.file}<br>${c.provider}</figcaption></figure>` : `<p class="err">${c.error}</p>`))
      .join("");
    return `<section><h3>${r.target}</h3><p>${r.prompt || r.styleId || ""}</p><div>${src}${cands}</div></section>`;
  })
  .join("\n");
fs.writeFileSync(
  path.join(OUT, "index.html"),
  `<!doctype html><meta charset="utf-8"><title>Examples review</title><style>body{font:14px system-ui;margin:24px}section{margin-bottom:32px}div{display:flex;gap:12px;flex-wrap:wrap}img{width:360px;border:1px solid #ddd}figure{margin:0}.err{color:#b00}</style>${rows}`,
);
const ok = manifest.reduce((s, r) => s + r.candidates.filter((c) => c.file).length, 0);
console.log(`done: ${ok} images in review/, open review/index.html`);
