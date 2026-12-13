#!/usr/bin/env node
/**
 * Side-by-side quality test of image-edit models:
 * Nano Banana Edit, Seedream v4 Edit, Qwen-Image-Edit-2511 (fal.ai) and
 * Meta Muse Image (Meta Model API, $0.01/edit).
 *
 * Same input photos + same prompts → both models → HTML report with
 * original | each model, generation time and cost per image.
 *
 * Node 18+ (global fetch). Uses the project's `sharp` to cap the Qwen input
 * at 1 MP, exactly like the site does (Qwen is billed per megapixel).
 *
 * USAGE (from the project root):
 *   FAL_KEY=... node scripts/compare-edit-models.mjs                # default photos from ~/Downloads/bg
 *   FAL_KEY=... node scripts/compare-edit-models.mjs a.jpg b.png    # your own photos
 *   FAL_KEY=... node scripts/compare-edit-models.mjs --pet dog.jpg  # adds the pet-portrait prompt
 *   ... --person me.jpg        # adds a headshot prompt (face identity test)
 *   ... --models muse,nano     # only these models (keys: nano, seedream, qwen, muse)
 *
 *   Muse needs MODEL_API_KEY (dev.meta.ai → API keys); fal models need FAL_KEY.
 *   Example — Muse vs Nano on the default photos + a pet + a person:
 *   MODEL_API_KEY=... FAL_KEY=... node scripts/compare-edit-models.mjs \
 *     --models muse,nano --pet ~/Downloads/dog.jpg --person ~/Downloads/me.jpg
 *
 * Output: ./edit-compare/index.html, or ./edit-compare-<models>/ with --models
 * Cost:   ~$0.035 per generation on average. Default run = 12 generations ≈ $0.42
 */
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import sharp from "sharp";

const FAL_KEY = process.env.FAL_KEY;
const MODEL_API_KEY = process.env.MODEL_API_KEY; // Meta Model API (Muse Image)

const ALL_MODELS = [
  { key: "nano", id: "fal-ai/nano-banana/edit", label: "Nano Banana", price: 0.0398 },
  // auto_2K keeps the source aspect ratio — same setting as lib/fal.ts uses.
  { key: "seedream", id: "fal-ai/bytedance/seedream/v4/edit", label: "Seedream v4", price: 0.03, extra: { image_size: "auto_2K" } },
  // $0.03 per megapixel; input capped at 1 MP like lib/fal.ts → ≤ $0.03.
  { key: "qwen", id: "fal-ai/qwen-image-edit-2511", label: "Qwen Edit 2511", price: 0.03, capMp: true, extra: { output_format: "jpeg" } },
  // Meta Muse Image: OpenAI-style multipart /v1/images/edits, flat $0.01, returns b64_json.
  { key: "muse", id: "muse-image-1.0", label: "Muse Image", price: 0.01, provider: "meta" },
];

// Prompts mirror the real presets used on textphoto.app (AI Image Editor).
const GENERIC_PROMPTS = [
  {
    key: "background",
    label: "Background change",
    prompt:
      "Replace the background with a soft, blurred sunset on a tropical beach. Keep the main subject sharp and untouched.",
  },
  {
    key: "color",
    label: "Color swap",
    prompt:
      "Change the color of the main object to deep emerald green. Keep texture, lighting, and shadows realistic. Do not change anything else.",
  },
  {
    key: "sketch",
    label: "Style transfer",
    prompt:
      "Convert the entire image into a hand-drawn pencil sketch with cross-hatching and soft graphite shading on white paper.",
  },
];

// Same template as the "Renaissance Painting" pet style on the site.
const PET_PROMPT = {
  key: "pet-renaissance",
  label: "Pet → Renaissance",
  prompt:
    "Reimagine this pet as the subject of a 17th-century Renaissance oil painting. Preserve the pet's exact face, breed, fur color, and identifying features. Dress it in a dark velvet doublet with golden embroidery and a white lace ruff collar. Dark moody chiaroscuro background, visible oil brushstrokes.",
};

// Identity test on a real face: the main risk for models that "redraw" inputs.
const PERSON_PROMPT = {
  key: "person-headshot",
  label: "Person → professional headshot",
  prompt:
    "Turn this photo into a professional LinkedIn headshot: plain soft-grey studio background, soft even lighting, dark blazer. Keep the person's face, identity, age, hairstyle and expression exactly the same.",
};

// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
function takeFlag(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
}
const modelsArg = takeFlag("--models");
const petArg = takeFlag("--pet");
const personArg = takeFlag("--person");
const petFiles = petArg ? [petArg] : [];
const personFiles = personArg ? [personArg] : [];

const MODELS = modelsArg
  ? ALL_MODELS.filter((m) => modelsArg.split(",").map((x) => x.trim()).includes(m.key))
  : ALL_MODELS.filter((m) => m.provider !== "meta" || MODEL_API_KEY);
if (MODELS.length === 0) {
  console.error("ERROR: --models matched nothing. Keys: nano, seedream, qwen, muse");
  process.exit(1);
}
if (MODELS.some((m) => m.provider !== "meta") && !FAL_KEY) {
  console.error("ERROR: set FAL_KEY for fal models (or use --models muse).");
  process.exit(1);
}
if (MODELS.some((m) => m.provider === "meta") && !MODEL_API_KEY) {
  console.error("ERROR: set MODEL_API_KEY for Muse Image (dev.meta.ai → API keys).");
  process.exit(1);
}

let photos = args;

// Default photos are always used unless you pass your own (pet/person cases are added on top).
if (photos.length === 0) {
  const bg = path.join(os.homedir(), "Downloads", "bg");
  photos = [
    path.join(bg, "u4623431119_astronaut_still_in_soft_suit_helmet_off_relaxed_o_3f4bfa0d-8280-409b-9886-ce5bd7901be1_3.png"),
    path.join(bg, "u4623431119_Breathe_deeply_focus_on_the_present_and_take_smal_717ed631-ac17-4f03-b6c4-2bd8f34a70bf_0.png"),
  ];
}

const missing = [...photos, ...petFiles, ...personFiles].filter((f) => !existsSync(f));
if (missing.length) {
  console.error(`ERROR: file(s) not found:\n  ${missing.join("\n  ")}`);
  process.exit(1);
}

const cases = [
  ...photos.flatMap((p) => GENERIC_PROMPTS.map((pr) => ({ photo: p, ...pr }))),
  ...petFiles.map((p) => ({ photo: p, ...PET_PROMPT })),
  ...personFiles.map((p) => ({ photo: p, ...PERSON_PROMPT })),
];

const OUT = path.resolve(modelsArg ? `edit-compare-${MODELS.map((m) => m.key).join("-")}` : "edit-compare");
await fs.mkdir(OUT, { recursive: true });

const estCost = cases.length * MODELS.reduce((s, m) => s + m.price, 0);
console.log(`Cases: ${cases.length} × ${MODELS.length} models = ${cases.length * MODELS.length} generations`);
console.log(`Estimated cost: ~$${estCost.toFixed(2)}\n`);

// ---------------------------------------------------------------------------

function mimeFor(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "image/png";
}

const dataUriCache = new Map();
async function toDataUri(file, capMp = false) {
  const key = `${file}|${capMp}`;
  if (!dataUriCache.has(key)) {
    let buf = await fs.readFile(file);
    let mime = mimeFor(file);
    if (capMp) {
      const { width: w = 0, height: h = 0 } = await sharp(buf).metadata();
      const max = 1_048_576;
      if (w * h > max) {
        const k = Math.sqrt(max / (w * h));
        buf = await sharp(buf).rotate().resize(Math.floor(w * k), Math.floor(h * k)).jpeg({ quality: 92 }).toBuffer();
        mime = "image/jpeg";
      }
    }
    dataUriCache.set(key, `data:${mime};base64,${buf.toString("base64")}`);
  }
  return dataUriCache.get(key);
}

function dataUriToBlob(dataUri) {
  const [head, b64] = dataUri.split(",");
  const mime = head.slice(5, head.indexOf(";"));
  return new Blob([Buffer.from(b64, "base64")], { type: mime });
}

/** Meta Model API — OpenAI-compatible images.edit (multipart, b64_json out). */
async function runMuse(modelId, prompt, imageDataUri) {
  const t0 = Date.now();
  const form = new FormData();
  form.append("model", modelId);
  form.append("prompt", prompt);
  form.append("n", "1");
  const blob = dataUriToBlob(imageDataUri);
  const ext = blob.type.split("/")[1] || "png";
  form.append("image", blob, `input.${ext}`);
  const res = await fetch("https://api.meta.ai/v1/images/edits", {
    method: "POST",
    headers: { Authorization: `Bearer ${MODEL_API_KEY}` },
    body: form,
  });
  const ms = Date.now() - t0;
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
  const data = JSON.parse(text);
  const b64 = data?.data?.[0]?.b64_json;
  const url = data?.data?.[0]?.url;
  if (!b64 && !url) throw new Error(`No image in response: ${text.slice(0, 300)}`);
  return { bytes: b64 ? Buffer.from(b64, "base64") : undefined, url, ms };
}

function extFor(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return ".png";
  if (buf[0] === 0xff && buf[1] === 0xd8) return ".jpg";
  if (buf.slice(0, 4).toString() === "RIFF" && buf.slice(8, 12).toString() === "WEBP") return ".webp";
  return ".png";
}

async function runModel(modelId, prompt, imageDataUri, extra = {}) {
  const t0 = Date.now();
  const res = await fetch(`https://fal.run/${modelId}`, {
    method: "POST",
    headers: {
      Authorization: `Key ${FAL_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt, image_urls: [imageDataUri], num_images: 1, ...extra }),
  });
  const ms = Date.now() - t0;
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
  const data = JSON.parse(text);
  const url = data?.images?.[0]?.url || data?.image?.url;
  if (!url) throw new Error(`No image in response: ${text.slice(0, 300)}`);
  return { url, ms };
}

async function download(url, dest) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`download ${r.status}`);
  await fs.writeFile(dest, Buffer.from(await r.arrayBuffer()));
}

// ---------------------------------------------------------------------------

const rows = [];
let n = 0;
for (const c of cases) {
  n++;
  const base = `${String(n).padStart(2, "0")}-${c.key}`;
  const origName = `${base}-original${path.extname(c.photo) || ".png"}`;
  await fs.copyFile(c.photo, path.join(OUT, origName));

  console.log(`[${n}/${cases.length}] ${c.label} — ${path.basename(c.photo)}`);

  // Run both models in parallel for the same case.
  const results = await Promise.all(
    MODELS.map(async (m) => {
      try {
        const dataUri = await toDataUri(c.photo, Boolean(m.capMp));
        const slug = m.label.toLowerCase().replace(/\s+/g, "-");
        let file, ms;
        if (m.provider === "meta") {
          const r = await runMuse(m.id, c.prompt, dataUri);
          ms = r.ms;
          if (r.bytes) {
            file = `${base}-${slug}${extFor(r.bytes)}`;
            await fs.writeFile(path.join(OUT, file), r.bytes);
          } else {
            file = `${base}-${slug}.png`;
            await download(r.url, path.join(OUT, file));
          }
        } else {
          const r = await runModel(m.id, c.prompt, dataUri, m.extra);
          ms = r.ms;
          file = `${base}-${slug}.png`;
          await download(r.url, path.join(OUT, file));
        }
        console.log(`   ✓ ${m.label}: ${(ms / 1000).toFixed(1)}s`);
        return { model: m, file, ms };
      } catch (e) {
        console.log(`   ✗ ${m.label}: ${e.message}`);
        return { model: m, error: e.message };
      }
    }),
  );
  rows.push({ c, origName, results });
}

// ---------------------------------------------------------------------------
// HTML report

const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

const totals = MODELS.map((m) => {
  const ok = rows.map((r) => r.results.find((x) => x.model.id === m.id)).filter((x) => x && !x.error);
  const avg = ok.length ? ok.reduce((s, x) => s + x.ms, 0) / ok.length / 1000 : 0;
  return { m, ok: ok.length, avg };
});

const html = `<!doctype html><html><head><meta charset="utf-8">
<title>${MODELS.map((m) => m.label).join(" vs ")} — edit comparison</title>
<style>
body{font-family:system-ui,sans-serif;margin:24px;color:#0f172a;background:#f8fafc}
h1{font-size:22px;margin:0 0 6px} .sub{color:#64748b;font-size:13px;margin-bottom:20px}
.summary{display:flex;gap:12px;margin-bottom:24px}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 16px;font-size:13px}
.row{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:14px;margin-bottom:18px}
.row h2{font-size:15px;margin:0 0 4px} .prompt{font-size:12px;color:#64748b;margin-bottom:10px}
.grid{display:grid;grid-template-columns:repeat(${MODELS.length + 1},1fr);gap:10px}
figure{margin:0} img{width:100%;border-radius:10px;border:1px solid #e2e8f0;cursor:zoom-in}
figcaption{font-size:12px;color:#475569;margin-top:4px} .err{color:#b91c1c;font-size:12px}
</style></head><body>
<h1>${MODELS.map((m) => m.label).join(" vs ")}</h1>
<div class="sub">Same photos, same prompts. Click an image to open it full size.</div>
<div class="summary">
${totals.map((t) => `<div class="card"><b>${t.m.label}</b><br>$${t.m.price}/image · avg ${t.avg.toFixed(1)}s · ${t.ok}/${rows.length} OK</div>`).join("")}
</div>
${rows.map((r) => `<div class="row">
<h2>${esc(r.c.label)} — ${esc(path.basename(r.c.photo))}</h2>
<div class="prompt">${esc(r.c.prompt)}</div>
<div class="grid">
<figure><a href="${r.origName}" target="_blank"><img src="${r.origName}"></a><figcaption>Original</figcaption></figure>
${r.results.map((x) => x.error
  ? `<figure><div class="err">${esc(x.model.label)} failed: ${esc(x.error)}</div></figure>`
  : `<figure><a href="${x.file}" target="_blank"><img src="${x.file}"></a><figcaption>${esc(x.model.label)} · ${(x.ms / 1000).toFixed(1)}s · $${x.model.price}</figcaption></figure>`).join("")}
</div></div>`).join("")}
</body></html>`;

await fs.writeFile(path.join(OUT, "index.html"), html);
console.log(`\nDone → ${path.join(OUT, "index.html")}`);
