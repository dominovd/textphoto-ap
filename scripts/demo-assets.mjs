/**
 * Raw material for the unique demos on tool pages (2026-12-26). Run on the Mac:
 *
 *   node scripts/demo-assets.mjs
 *
 * 1. Pet Portraits: one dog in all 12 styles, Muse Image, same prompts as the site (12 x $0.01)
 * 2. Neon: two dark backgrounds to put the neon PNG on (2 x $0.01)
 * 3. Image to Text: three photos through textphoto.app/api/ocr
 * 4. Photo Upscaler: one small photo at 2x and 4x through textphoto.app/api/upscale
 *
 * 5. Pet Portraits: the astronaut again, the prompt no longer asks for a NASA suit (2 candidates)
 * 6. AI Photo Editor: site examples again on Muse (2 candidates) and vague vs clear prompts
 * 7. AI Text Effects: all 13 styles with their default word, plus a spelling test
 *    Parts 5 to 7: 29 x $0.01
 *
 * Writes to outputs/demos/ only, nothing on the site changes. Finished files
 * are skipped, so the script can be run again after an error.
 * Needs META_MODEL_API_KEY in .env.local and the two source files
 * pet-source.jpg and upscale-source.jpg in outputs/demos/.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "outputs/demos");
const META = process.env.META_BASE || "https://api.meta.ai";
const SITE = process.env.SITE_BASE || "https://textphoto.app";
fs.mkdirSync(OUT, { recursive: true });

const env = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
const KEY = env.match(/^META_MODEL_API_KEY\s*=\s*"?([^"\s]+)"?/gm)?.pop()?.replace(/^[^=]*=\s*"?|"$/g, "");
if (!KEY) {
  console.error("META_MODEL_API_KEY не найден в .env.local");
  process.exit(1);
}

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
      const msg = String(e?.message ?? e).slice(0, 220);
      console.warn(`! ${file} попытка ${i}: ${msg}`);
      if (e?.fatal || i === 3) break;
      await sleep(4000 * i);
    }
  }
  failed++;
}

async function check(res) {
  if (res.ok) return res;
  const err = new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  // Wrong key, refused prompt, rate limit: trying again right away is pointless.
  err.fatal = [400, 401, 403, 429].includes(res.status);
  throw err;
}

async function metaImage(res) {
  const item = (await (await check(res)).json()).data?.[0];
  if (item?.b64_json) return Buffer.from(item.b64_json, "base64");
  if (item?.url) return Buffer.from(await (await check(await fetch(item.url))).arrayBuffer());
  throw new Error("Meta не вернула картинку");
}

// ---- 1. Pet portraits -------------------------------------------------------
const src = fs.readFileSync(path.join(ROOT, "lib/pet-portrait-styles.ts"), "utf8");
const styles = [...src.matchAll(/\bid:\s*"([^"]+)"[\s\S]*?promptTemplate:\s*("(?:[^"\\]|\\.)*")/g)].map((m) => [m[1], JSON.parse(m[2])]);
if (styles.length !== 12) throw new Error(`ожидалось 12 стилей, найдено ${styles.length}`);
const dog = fs.readFileSync(at("pet-source.jpg")); // public/home/hero-before.webp as JPEG

/** One Muse edit, the same request the site sends for "Auto" image shape. */
const edit = (file, photo, prompt) => () =>
  job(file, async () => {
    const form = new FormData();
    form.append("model", "muse-image-1.0");
    form.append("prompt", prompt);
    form.append("n", "1");
    form.append("image", new Blob([photo], { type: "image/jpeg" }), "photo.jpg");
    return metaImage(
      await fetch(`${META}/v1/images/edits`, { method: "POST", headers: { Authorization: `Bearer ${KEY}` }, body: form, signal: AbortSignal.timeout(120_000) }),
    );
  });

const generate = (file, prompt, size) => () =>
  job(file, async () =>
    metaImage(
      await fetch(`${META}/v1/images/generations`, {
        method: "POST",
        headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "muse-image-1.0", prompt, n: 1, size }),
        signal: AbortSignal.timeout(120_000),
      }),
    ),
  );

const jobs = styles.filter(([id]) => id !== "astronaut").map(([id, prompt]) => edit(`pet-${id}.img`, dog, prompt));

// ---- 5. Astronaut without logos ------------------------------------------------
const astronaut = styles.find(([id]) => id === "astronaut")[1];
if (/NASA/.test(astronaut)) throw new Error("в промпте астронавта всё ещё NASA");
for (const n of [1, 2]) jobs.push(edit(`pet-astronaut-v2-${n}.img`, dog, astronaut));

// ---- 2. Backgrounds for the neon demo ----------------------------------------
const BACKGROUNDS = {
  "neon-bg-cafe": "Photo of an empty dark brick wall inside a small cafe at night, a wooden counter with two stools at the bottom, dim warm light from the side, large free space on the wall in the center. No people, no signs, no text, no letters.",
  "neon-bg-desk": "Photo of a streaming desk at night, a dark plain wall behind a monitor with a black screen, a keyboard and a small plant, soft purple light, large free space on the wall above the desk. No people, no signs, no text, no letters.",
};
for (const [name, prompt] of Object.entries(BACKGROUNDS)) jobs.push(generate(`${name}.img`, prompt, "1536x1152"));

// ---- 6. AI Photo Editor ----------------------------------------------------------
const photo = (name) => fs.readFileSync(at(`${name}-source.jpg`));
const EDITS = [
  // [file, source, prompt, candidates]
  ["edit-vase-clear", photo("edit-vase"), "Give it a sunlit studio background. Keep the vase, branch, table, camera, scale, position and framing identical.", 2],
  ["edit-sweater-clear", photo("edit-sweater"), "Change the sweater to forest green. Preserve the person, face, pose and background.", 2],
  ["edit-bin-clear", photo("edit-bin"), "Remove the trash bin on the left. Keep the bench, park and exact composition unchanged.", 2],
  ["edit-hero", dog, "Give it a sunlit studio background. Keep the dog completely unchanged, with the exact same size, position, pose and fur. Preserve the camera framing and the floor. Change only the background wall.", 2],
  // Vague requests: one attempt each, whatever comes out is the example.
  ["edit-sweater-vague", photo("edit-sweater"), "Make it look better.", 1],
  ["edit-bin-vague", photo("edit-bin"), "Clean up this photo.", 1],
];
for (const [name, img, prompt, tries] of EDITS) for (let n = 1; n <= tries; n++) jobs.push(edit(`${name}-${n}.img`, img, prompt));

// ---- 7. AI Text Effects ------------------------------------------------------------
const fx = fs.readFileSync(path.join(ROOT, "lib/text-effect-styles.ts"), "utf8");
const suffix = fx.match(/` (The only readable text[^`]*)`/)?.[1];
const effects = [...fx.matchAll(/\bid:\s*"([^"]+)"[\s\S]*?defaultText:\s*"([^"]+)"[\s\S]*?promptTemplate:\s*("(?:[^"\\]|\\.)*")[\s\S]*?aspectRatio:\s*"([^"]+)"/g)].map((m) => ({
  id: m[1], word: m[2], template: JSON.parse(m[3]), size: m[4] === "1:1" ? "1024x1024" : "1536x864",
}));
if (effects.length !== 13 || !suffix) throw new Error(`эффекты: найдено ${effects.length} из 13`);
const effectPrompt = (e, word) => `${e.template.replaceAll("{TEXT}", word)} ${suffix.replaceAll("${cleaned}", word)}`;
for (const e of effects) jobs.push(generate(`fx-${e.id}.img`, effectPrompt(e, e.word), e.size));
const neon = effects.find((e) => e.id === "neon-sign");
for (const [k, word] of Object.entries({ medium: "SATURDAY", long: "CONGRATULATIONS", phrase: "OPEN ALL NIGHT LONG" })) {
  jobs.push(generate(`spell-${k}.img`, effectPrompt(neon, word), neon.size));
}

console.log("Картинки (Meta), по 3 одновременно:");
await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) await jobs.shift()(); }));

// ---- 3. Image to Text, through the live tool -----------------------------------
console.log("Image to Text (textphoto.app):");
for (const [name, file] of [["receipt", "before"], ["page", "case-2"], ["menu", "case-3"]]) {
  await job(`ocr-${name}.json`, async () => {
    const form = new FormData();
    form.append("image", new Blob([fs.readFileSync(path.join(ROOT, `public/tools/image-to-text/${file}.webp`))], { type: "image/webp" }), `${file}.webp`);
    form.append("language", "auto-detect");
    const res = await check(await fetch(`${SITE}/api/ocr`, { method: "POST", body: form, signal: AbortSignal.timeout(60_000) }));
    const { text } = await res.json();
    if (!text) throw new Error("пустой текст");
    return JSON.stringify({ source: `${file}.webp`, text }, null, 2);
  });
}

// ---- 4. Upscaler, through the live tool ----------------------------------------
console.log("Photo Upscaler (textphoto.app):");
const small = fs.readFileSync(at("upscale-source.jpg")); // the same photo at 480 x 360
for (const scale of [2, 4]) {
  await job(`upscale-${scale}x.img`, async () => {
    const form = new FormData();
    form.append("image", new Blob([small], { type: "image/jpeg" }), "dog-480x360.jpg");
    form.append("scale", String(scale));
    const res = await check(await fetch(`${SITE}/api/upscale`, { method: "POST", body: form, signal: AbortSignal.timeout(90_000) }));
    const { url } = await res.json();
    return Buffer.from(await (await check(await fetch(url))).arrayBuffer());
  });
}

console.log(failed ? `\nНе получилось: ${failed}. Запусти команду ещё раз, готовые файлы пропустятся.` : "\nГотово: всё лежит в outputs/demos");
process.exit(failed ? 1 : 0);
