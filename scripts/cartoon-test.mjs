/**
 * Photo to Cartoon: one style, five different photos (2026-12-29).
 *
 *   node scripts/cartoon-test.mjs
 *
 * 1. The current tool through the live site: group, house, candle with a label.
 *    The portrait and the dog were done earlier. Free, own GPU, 3 runs = the
 *    hourly limit of the tool.
 * 2. The same five photos on Muse Image, to decide which model the tool should
 *    use (5 x $0.01). Needs META_MODEL_API_KEY in .env.local.
 *
 * Results go to outputs/cartoon/ only, finished files are skipped.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "outputs/cartoon");
const SITE = process.env.SITE_BASE || "https://textphoto.app";
const META = process.env.META_BASE || "https://api.meta.ai";
fs.mkdirSync(OUT, { recursive: true });
const KEY = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8").match(/^META_MODEL_API_KEY\s*=\s*"?([^"\s]+)"?/m)?.[1];

const PHOTOS = {
  portrait: "photo-to-cartoon/before.webp",
  dog: "background-remover/case-3-before.webp",
  group: "photo-colorizer/case-3-after.webp",
  house: "photo-colorizer/demo-house-color.webp",
  candle: "ai-image-editor/product-candle.webp",
};
const PROMPT =
  "Redraw this photo as a clean modern cartoon illustration: bold even outlines, flat colors, simple two-tone shading, no photo texture and no paint strokes. Keep every person, animal and object, the faces, poses, clothes, colors and the composition. Keep any text exactly as written.";

let failed = 0;
async function job(name, run) {
  const file = path.join(OUT, `${name}.img`);
  if (fs.existsSync(file)) return console.log(`= ${name} уже есть`);
  const t0 = Date.now();
  try {
    fs.writeFileSync(file, await run());
    console.log(`+ ${name} ${((Date.now() - t0) / 1000).toFixed(1)} с`);
  } catch (e) {
    failed++;
    console.warn(`! ${name}: ${String(e.message).slice(0, 240)}`);
  }
}
const photo = (n) => new Blob([fs.readFileSync(path.join(ROOT, "public/tools", PHOTOS[n]))], { type: "image/webp" });
async function download(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`картинка не скачалась: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

console.log("Нынешний инструмент (сайт):");
for (const n of ["group", "house", "candle"]) {
  await job(`now-${n}`, async () => {
    const form = new FormData();
    form.append("image", photo(n), `${n}.webp`);
    const res = await fetch(`${SITE}/api/cartoon`, { method: "POST", body: form, signal: AbortSignal.timeout(120_000) });
    const body = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status} ${body.error ?? ""}`);
    return download(body.url);
  });
}

console.log("Muse Image:");
if (!KEY) {
  failed++;
  console.warn("! META_MODEL_API_KEY не найден в .env.local");
} else {
  await Promise.all(Object.keys(PHOTOS).map((n) => job(`muse-${n}`, async () => {
    const form = new FormData();
    form.append("model", "muse-image-1.0");
    form.append("prompt", PROMPT);
    form.append("n", "1");
    form.append("image", photo(n), `${n}.webp`);
    const res = await fetch(`${META}/v1/images/edits`, { method: "POST", headers: { Authorization: `Bearer ${KEY}` }, body: form, signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${await res.text()}`);
    const item = (await res.json()).data?.[0];
    if (item?.b64_json) return Buffer.from(item.b64_json, "base64");
    if (item?.url) return download(item.url);
    throw new Error("Meta не вернула картинку");
  })));
}
console.log(failed ? `\nНе получилось: ${failed}. Если это лимит сайта, запусти ещё раз через час.` : "\nГотово: всё лежит в outputs/cartoon");
process.exit(failed ? 1 : 0);
