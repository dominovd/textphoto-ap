/**
 * Tests for the 2026-12-26 decisions. Run on the Mac:
 *
 *   node scripts/product-tests.mjs
 *
 * 1. Image to Text: Muse Ember (Meta API) on the three site samples and on
 *    outputs/demos/handwriting.jpg|png|heic. The same handwriting also goes
 *    through the live tool (Claude Haiku) to compare.
 * 2. Product photos: 4 invented products and one background (5 x $0.01), then
 *    7 edits with 2 candidates each (14 x $0.01). Two edits use a second photo.
 *
 * Writes to outputs/products/ only, nothing on the site changes. Finished files
 * are skipped, so the script can be run again. Needs META_MODEL_API_KEY in .env.local.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "outputs/products");
const META = process.env.META_BASE || "https://api.meta.ai";
const SITE = process.env.SITE_BASE || "https://textphoto.app";
fs.mkdirSync(OUT, { recursive: true });

const env = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
const KEY = env.match(/^META_MODEL_API_KEY\s*=\s*"?([^"\s]+)"?/gm)?.pop()?.replace(/^[^=]*=\s*"?|"$/g, "");
if (!KEY) {
  console.error("META_MODEL_API_KEY не найден в .env.local");
  process.exit(1);
}
const AUTH = { Authorization: `Bearer ${KEY}` };
const at = (f) => path.join(OUT, f);
const done = (f) => fs.existsSync(at(f)) && fs.statSync(at(f)).size > 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;

async function job(file, run) {
  if (done(file)) return console.log(`= ${file} уже есть`);
  for (let i = 1; i <= 3; i++) {
    const t0 = Date.now();
    try {
      const data = await run();
      fs.writeFileSync(at(file), data);
      return console.log(`+ ${file} ${((Date.now() - t0) / 1000).toFixed(1)} с`);
    } catch (e) {
      console.warn(`! ${file} попытка ${i}: ${String(e?.message ?? e).slice(0, 260)}`);
      if (e?.fatal || i === 3) break;
      await sleep(4000 * i);
    }
  }
  failed++;
}
async function check(res) {
  if (res.ok) return res;
  const err = new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 240)}`);
  err.fatal = [400, 401, 403, 404, 429].includes(res.status);
  throw err;
}
async function pool(jobs) {
  await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) await jobs.shift()(); }));
}
// Meta returns WebP, JPEG or PNG: name the type by the first bytes.
const mime = (b) => (b[0] === 0xff ? "image/jpeg" : b[0] === 0x89 ? "image/png" : "image/webp");

// ---- 1. Image to Text ------------------------------------------------------------
const PROMPT = fs.readFileSync(path.join(ROOT, "app/api/ocr/route.ts"), "utf8").match(/const prompt = `([\s\S]*?)\n\$\{language/)?.[1];
if (!PROMPT) throw new Error("не нашёл промпт OCR в app/api/ocr/route.ts");

const images = [["receipt", "before"], ["page", "case-2"], ["menu", "case-3"]].map(([n, f]) => [n, fs.readFileSync(path.join(ROOT, `public/tools/image-to-text/${f}.webp`))]);
const hand = fs.readdirSync(path.join(ROOT, "outputs/demos")).find((f) => /^handwriting\.(jpe?g|png|webp|heic)$/i.test(f));
if (hand) {
  // sips is part of macOS: reads HEIC, applies rotation, keeps the long side at 2000 px.
  execFileSync("sips", ["-s", "format", "jpeg", "-Z", "2000", path.join(ROOT, "outputs/demos", hand), "--out", at("handwriting.jpg")], { stdio: "ignore" });
  images.push(["handwriting", fs.readFileSync(at("handwriting.jpg"))]);
} else console.log("Рукописи пока нет (outputs/demos/handwriting.jpg). Добавь фото и запусти ещё раз.");

console.log("Image to Text, Muse Ember:");
// A second prompt for the note: the current one also returns crossed-out words.
if (hand) images.push(["handwriting-v2", images.at(-1)[1]]);
for (const [name, img] of images) {
  const prompt = name.endsWith("-v2") ? `${PROMPT} Leave out words that are crossed out in the image.` : PROMPT;
  await job(`ocr-ember-${name}.json`, async () => {
    const t0 = Date.now();
    const res = await check(await fetch(`${META}/v1/chat/completions`, {
      method: "POST",
      headers: { ...AUTH, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "muse-ember-1.0",
        max_tokens: 2500,
        reasoning_effort: "minimal", // the default is the maximum
        messages: [{ role: "user", content: [
          { type: "image_url", image_url: { url: `data:${mime(img)};base64,${img.toString("base64")}` } },
          { type: "text", text: prompt },
        ] }],
      }),
      signal: AbortSignal.timeout(60_000),
    }));
    const j = await res.json();
    const text = (j.choices?.[0]?.message?.content || "").trim();
    if (!text) throw new Error(`пустой ответ, usage: ${JSON.stringify(j.usage)}`);
    return JSON.stringify({ model: j.model, ms: Date.now() - t0, usage: j.usage, text }, null, 2);
  });
}
if (hand) {
  await job("ocr-live-handwriting.json", async () => {
    const t0 = Date.now();
    const form = new FormData();
    form.append("image", new Blob([fs.readFileSync(at("handwriting.jpg"))], { type: "image/jpeg" }), "handwriting.jpg");
    form.append("language", "auto-detect");
    const { text } = await (await check(await fetch(`${SITE}/api/ocr`, { method: "POST", body: form, signal: AbortSignal.timeout(60_000) }))).json();
    if (!text) throw new Error("пустой текст");
    return JSON.stringify({ model: "live site", ms: Date.now() - t0, text }, null, 2);
  });
}

// ---- 2. Product photos --------------------------------------------------------------
async function image(res) {
  const item = (await (await check(res)).json()).data?.[0];
  if (item?.b64_json) return Buffer.from(item.b64_json, "base64");
  if (item?.url) return Buffer.from(await (await check(await fetch(item.url))).arrayBuffer());
  throw new Error("Meta не вернула картинку");
}
const generate = (file, prompt) => () =>
  job(file, async () => image(await fetch(`${META}/v1/images/generations`, {
    method: "POST",
    headers: { ...AUTH, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "muse-image-1.0", prompt, n: 1, size: "1536x1152" }),
    signal: AbortSignal.timeout(120_000),
  })));

const edit = (file, sources, prompt) => () => {
  if (!sources.every(done)) { failed++; return console.warn(`! ${file}: нет исходника`); }
  return job(file, async () => {
    const form = new FormData();
    form.append("model", "muse-image-1.0");
    form.append("prompt", prompt);
    form.append("n", "1");
    // Several photos need image[0], image[1]...: Meta rejects "image[]".
    for (const [i, s] of sources.entries()) {
      const b = fs.readFileSync(at(s));
      form.append(sources.length > 1 ? `image[${i}]` : "image", new Blob([b], { type: mime(b) }), s.replace(".img", ".jpg"));
    }
    return image(await fetch(`${META}/v1/images/edits`, { method: "POST", headers: AUTH, body: form, signal: AbortSignal.timeout(120_000) }));
  });
};

const PHONE = "Casual phone photo taken by a small online seller, slightly uneven indoor light, realistic, not a studio shot. No people, no hands.";
console.log("Исходники товаров:");
await pool([
  generate("src-candle.img", `${PHONE} A soy candle in an amber glass jar with a plain cream paper label. The label reads exactly: "CEDAR & SALT", below it "Soy candle", below it "220 g". No other text. It stands on a cluttered kitchen counter with a kettle and a dish towel behind it.`),
  generate("src-mug.img", `${PHONE} One plain white ceramic mug with a matte glaze and a round handle on the right, on a wooden desk. No logo, no text.`),
  generate("src-sneaker.img", `${PHONE} One pair of plain white leather sneakers with gum soles on a living room carpet, with a crumpled plastic bag and a phone charger cable lying next to them. No logo, no text.`),
  generate("src-bag.img", `${PHONE} One tan leather crossbody handbag with a brass buckle, on an unmade bed with a grey blanket. No logo, no text.`),
  generate("src-scene.img", "Photo of an empty round travertine table by a window with sheer curtains, soft morning light from the left, a small olive branch in a vase at the far right edge, large free space in the center of the table. No products, no people, no text."),
]);

const EDITS = [
  ["candle-white", ["src-candle.img"], "Put the candle on a pure white background with a soft shadow under the jar. Keep the jar, the label and every letter on it unchanged."],
  ["candle-promo", ["src-candle.img"], "Make a cozy winter promo photo: the candle on a wooden tray with pine branches and warm string lights behind it. Keep the jar, the label and every letter on it unchanged."],
  ["mug-navy", ["src-mug.img"], "Change the mug color to navy blue. Keep its shape, the handle, the desk and the light unchanged."],
  ["sneaker-clean", ["src-sneaker.img"], "Remove the plastic bag and the charger cable. Keep the sneakers and the carpet unchanged."],
  ["bag-white", ["src-bag.img"], "Put the handbag on a light grey studio background with a soft shadow. Keep the leather, the buckle and the shape unchanged."],
  // Two photos: the product first, the background second.
  ["bag-on-scene", ["src-bag.img", "src-scene.img"], "Place the handbag from the first image on the table from the second image. Keep the handbag exactly as it is: shape, color, buckle and strap. Keep the second image's room, table, light and camera angle. Match the light and add a natural shadow."],
  ["candle-like-scene", ["src-candle.img", "src-scene.img"], "Create a new background for the candle from the first image in the same style as the second image: similar light, materials and mood, but not the same room. Keep the jar, the label and every letter on it unchanged."],
];
console.log("Правки товаров, по 2 варианта:");
await pool(EDITS.flatMap(([name, src, prompt]) => [1, 2].map((n) => edit(`${name}-${n}.img`, src, prompt))));

console.log(failed ? `\nНе получилось: ${failed}. Запусти команду ещё раз, готовые файлы пропустятся.` : "\nГотово: всё лежит в outputs/products");
process.exit(failed ? 1 : 0);
