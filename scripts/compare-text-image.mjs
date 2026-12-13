#!/usr/bin/env node
/**
 * AI text effect test: same style prompts (lib/text-effect-styles.ts) →
 * Nano Banana (fal) vs Meta Muse Image → HTML report with the requested text
 * next to each image, to check spelling, style and speed.
 *
 * USAGE (project root, Node 22.6+):
 *   MODEL_API_KEY=... FAL_KEY=... node --experimental-strip-types scripts/compare-text-image.mjs
 *   ... --models muse                 # only Muse (keys: nano, muse)
 *   ... --text "Happy Birthday"       # same text for every style (default: each style's sample text)
 *   ... --styles neon-sign,3d-gold    # only these style ids
 *
 * Output: ./text-compare/index.html. Cost: 13 styles × ($0.039 + $0.01) ≈ $0.64.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { TEXT_EFFECT_STYLES, buildPrompt } from "../lib/text-effect-styles.ts";

const FAL_KEY = process.env.FAL_KEY;
const MODEL_API_KEY = process.env.MODEL_API_KEY || process.env.META_MODEL_API_KEY;

const args = process.argv.slice(2);
function flag(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const only = (flag("--models") || "nano,muse").split(",").map((s) => s.trim());
const fixedText = flag("--text");
const styleFilter = flag("--styles")?.split(",").map((s) => s.trim());

const MUSE_SIZE = { "1:1": "1024x1024", "16:9": "1536x864", "9:16": "864x1536", "4:3": "1536x1152", "3:4": "1152x1536" };

const MODELS = [
  {
    key: "nano",
    label: "Nano Banana",
    price: 0.039,
    async run(prompt, ar) {
      const res = await fetch("https://fal.run/fal-ai/nano-banana", {
        method: "POST",
        headers: { Authorization: `Key ${FAL_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, aspect_ratio: ar, num_images: 1 }),
      });
      const text = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
      const url = JSON.parse(text)?.images?.[0]?.url;
      if (!url) throw new Error("no image");
      const img = await fetch(url);
      return Buffer.from(await img.arrayBuffer());
    },
  },
  {
    key: "muse",
    label: "Muse Image",
    price: 0.01,
    async run(prompt, ar) {
      const res = await fetch("https://api.meta.ai/v1/images/generations", {
        method: "POST",
        headers: { Authorization: `Bearer ${MODEL_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "muse-image-1.0", prompt, n: 1, size: MUSE_SIZE[ar] }),
      });
      const text = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
      const item = JSON.parse(text)?.data?.[0];
      if (item?.b64_json) return Buffer.from(item.b64_json, "base64");
      if (item?.url) return Buffer.from(await (await fetch(item.url)).arrayBuffer());
      throw new Error("no image");
    },
  },
].filter((m) => only.includes(m.key));

if (!MODELS.length) {
  console.error("ERROR: --models matched nothing (keys: nano, muse)");
  process.exit(1);
}
if (MODELS.some((m) => m.key === "nano") && !FAL_KEY) {
  console.error("ERROR: set FAL_KEY (or use --models muse)");
  process.exit(1);
}
if (MODELS.some((m) => m.key === "muse") && !MODEL_API_KEY) {
  console.error("ERROR: set MODEL_API_KEY (Meta Model API key)");
  process.exit(1);
}

function ext(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return ".png";
  if (buf[0] === 0xff && buf[1] === 0xd8) return ".jpg";
  if (buf.subarray(8, 12).toString() === "WEBP") return ".webp";
  return ".png";
}

const styles = TEXT_EFFECT_STYLES.filter((s) => !styleFilter || styleFilter.includes(s.id));
const OUT = path.resolve("text-compare");
await fs.mkdir(OUT, { recursive: true });
console.log(`Styles: ${styles.length} × ${MODELS.length} models ≈ $${(styles.length * MODELS.reduce((a, m) => a + m.price, 0)).toFixed(2)}\n`);

const rows = [];
for (const [i, s] of styles.entries()) {
  const text = fixedText || s.defaultText;
  const prompt = buildPrompt(s, text);
  const ar = s.aspectRatio || "16:9";
  console.log(`[${i + 1}/${styles.length}] ${s.id} — "${text}"`);
  const results = await Promise.all(
    MODELS.map(async (m) => {
      const t0 = Date.now();
      try {
        const buf = await m.run(prompt, ar);
        const ms = Date.now() - t0;
        const file = `${String(i + 1).padStart(2, "0")}-${s.id}-${m.key}${ext(buf)}`;
        await fs.writeFile(path.join(OUT, file), buf);
        console.log(`   ✓ ${m.label}: ${(ms / 1000).toFixed(1)}s`);
        return { m, file, ms };
      } catch (e) {
        console.log(`   ✗ ${m.label}: ${e.message}`);
        return { m, error: e.message };
      }
    }),
  );
  rows.push({ s, text, results });
}

const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const totals = MODELS.map((m) => {
  const ok = rows.map((r) => r.results.find((x) => x.m.key === m.key)).filter((x) => x && !x.error);
  const avg = ok.length ? ok.reduce((a, x) => a + x.ms, 0) / ok.length / 1000 : 0;
  return `<div class="card"><b>${m.label}</b><br>$${m.price}/image · avg ${avg.toFixed(1)}s · ${ok.length}/${rows.length} OK</div>`;
});
const html = `<!doctype html><html><head><meta charset="utf-8"><title>AI text effects — ${MODELS.map((m) => m.label).join(" vs ")}</title>
<style>body{font-family:system-ui,sans-serif;margin:24px;background:#f8fafc;color:#0f172a}.summary{display:flex;gap:12px;margin:12px 0 24px}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 16px;font-size:13px}
.row{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:14px;margin-bottom:18px}
.row h2{font-size:15px;margin:0 0 8px}.want{font-size:20px;font-weight:700;margin-bottom:10px}
.grid{display:grid;grid-template-columns:repeat(${MODELS.length},1fr);gap:10px}img{width:100%;border-radius:10px;border:1px solid #e2e8f0}
figcaption{font-size:12px;color:#475569;margin-top:4px}.err{color:#b91c1c;font-size:12px}</style></head><body>
<h1>AI text effects: ${MODELS.map((m) => m.label).join(" vs ")}</h1>
<div class="summary">${totals.join("")}</div>
${rows.map((r) => `<div class="row"><h2>${esc(r.s.name)} (${esc(r.s.id)})</h2><div class="want">Text: “${esc(r.text)}”</div><div class="grid">
${r.results.map((x) => x.error ? `<figure><div class="err">${esc(x.m.label)} failed: ${esc(x.error)}</div></figure>` : `<figure><a href="${x.file}" target="_blank"><img src="${x.file}"></a><figcaption>${esc(x.m.label)} · ${(x.ms / 1000).toFixed(1)}s</figcaption></figure>`).join("")}
</div></div>`).join("")}
</body></html>`;
await fs.writeFile(path.join(OUT, "index.html"), html);
console.log(`\nDone → ${path.join(OUT, "index.html")}`);
