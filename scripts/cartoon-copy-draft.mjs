/** Rewrites the Photo to Cartoon copy for the new model (2026-12-29) -> outputs/tools/_cartoon.json. Needs DEEPSEEK_API_KEY. */
import fs from "node:fs";
const KEY = process.env.DEEPSEEK_API_KEY;
if (!KEY) throw new Error("DEEPSEEK_API_KEY not set");
const read = (p) => fs.readFileSync(p, "utf8");
const page = JSON.parse(read("content/tool-copy.json"))["photo-to-cartoon"];
const user = `# Facts\n${read("docs/content/facts.md")}\n\n# Rules\n${read("docs/content/tool-copy-rules.md")}\n\n# Current page (written for an older model that made small painted pictures)\n${JSON.stringify(page, null, 1)}

# Task
Rewrite the page for the current tool. Return JSON with exactly the same shape and keys, 3 steps, 4 limitations, 4 use cases, 4 tips, 8 FAQ.
- The key is "photo to cartoon". Use it 6 to 9 times in total, twice in heroSubtitle + answer. "cartoon converter" and "cartoon yourself" 1-2 times each.
- Remove everything that is no longer true: 1024 px, about 8 seconds, GPU server, "crop to one face", group photos come out badly.
- limitations: one style only; whole picture is redrawn so details can change (extra doorstep example); not available everywhere; five attempts a day, failed runs are returned up to 3 times a day.
- FAQ: free (3 an hour and 5 a day, shared with AI Photo Editor, Pet Portraits and AI Text Effects, keep "more": "limits"), what happens to my photo (Meta or, as a backup, fal.ai; result link about 6 hours), selfie, anime style, group photo, does text on a product survive, phone, which model (Muse Image by Meta, backup Seedream v4 by ByteDance on fal.ai).
- Model and provider names only in the FAQ. No em dash. US spelling. Short plain sentences, no marketing words.
- Also add "demo": {"intro": "1-2 sentences", "portrait": "1 sentence", "dog": "1 sentence", "group": "1 sentence", "house": "1 sentence", "candle": "1 sentence", "outro": "1 sentence"} with captions for the five test pictures.`;
const r = await fetch("https://api.deepseek.com/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
  body: JSON.stringify({ model: "deepseek-chat", temperature: 0.5, max_tokens: 6000, response_format: { type: "json_object" },
    messages: [{ role: "system", content: "You write English website copy. A practitioner explaining to a friend. Every claim must follow from the facts." }, { role: "user", content: user }] }),
});
if (!r.ok) throw new Error(`${r.status}`);
const out = JSON.parse((await r.json()).choices[0].message.content);
fs.writeFileSync("outputs/tools/_cartoon.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
