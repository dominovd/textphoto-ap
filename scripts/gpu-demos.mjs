/**
 * New examples for Background Remover and Photo to Cartoon (audit 2026-12-26).
 *
 *   node scripts/gpu-demos.mjs
 *
 * Six runs through the live site, on our own GPU: 3 cut-outs and 3 cartoons.
 * That is within the public limits (3 an hour per tool, 7 an hour together),
 * so do not use these tools right before. Results go to outputs/gpu/ only,
 * finished files are skipped.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "outputs/gpu");
const SITE = process.env.SITE_BASE || "https://textphoto.app";
fs.mkdirSync(OUT, { recursive: true });

const T = "public/tools/";
const JOBS = [
  ["bg-remove", "cut-portrait", T + "background-remover/case-2-before.webp"],
  ["bg-remove", "cut-dog", T + "background-remover/case-3-before.webp"],
  ["bg-remove", "cut-branch", T + "background-remover/before.webp"],
  ["cartoon", "toon-dog", T + "background-remover/case-3-before.webp"],
  ["cartoon", "toon-family", T + "photo-colorizer/case-3-after.webp"],
  ["cartoon", "toon-mug", T + "ai-image-editor/product-mug.webp"],
];
let failed = 0;
for (const [api, name, src] of JOBS) {
  const file = path.join(OUT, `${name}.img`);
  if (fs.existsSync(file)) { console.log(`= ${name} уже есть`); continue; }
  const t0 = Date.now();
  try {
    const form = new FormData();
    form.append("image", new Blob([fs.readFileSync(path.join(ROOT, src))], { type: "image/webp" }), path.basename(src));
    const res = await fetch(`${SITE}/api/${api}`, { method: "POST", body: form, signal: AbortSignal.timeout(120_000) });
    const body = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status} ${body.error ?? ""}`);
    const img = await fetch(body.url);
    if (!img.ok) throw new Error(`картинка не скачалась: HTTP ${img.status}`);
    fs.writeFileSync(file, Buffer.from(await img.arrayBuffer()));
    console.log(`+ ${name} ${((Date.now() - t0) / 1000).toFixed(1)} с, ${body.provider}`);
  } catch (e) {
    failed++;
    console.warn(`! ${name}: ${e.message}`);
  }
}
console.log(failed ? `\nНе получилось: ${failed}. Если это лимит, запусти команду ещё раз через час.` : "\nГотово: всё лежит в outputs/gpu");
process.exit(failed ? 1 : 0);
