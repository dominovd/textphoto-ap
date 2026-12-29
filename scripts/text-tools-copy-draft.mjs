/** Drafts the copy of Add Text to Photo and Curved Text Generator -> outputs/tools/_text-tools.json. Needs DEEPSEEK_API_KEY. */
import fs from "node:fs";
const KEY = process.env.DEEPSEEK_API_KEY;
if (!KEY) throw new Error("DEEPSEEK_API_KEY not set");
const read = (p) => fs.readFileSync(p, "utf8");
const shape = JSON.parse(read("content/tool-copy.json")).neon;
const briefs = JSON.parse(read("docs/content/briefs-tools.json"));
const focus = {
  "add-text-to-photo": "Focus: captions, prices, dates, quotes and memes on the visitor's own photo. Readability on busy photos. Do not explain curves beyond one mention.",
  "curved-text-generator": "Focus: bending words into an arch, smile, circle or wave for logos, badges, stickers and shirts. Transparent PNG. Top and bottom text of a round badge. Do not explain photo captions beyond one mention.",
};
const out = {};
await Promise.all(Object.keys(focus).map(async (slug) => {
  const { key, variants } = briefs[slug];
  const user = `# Facts\n${read("docs/content/facts.md")}\n\n# Rules\n${read("docs/content/tool-copy-rules.md")}\n\n# Shape (JSON of another page, do not copy its phrases)\n${JSON.stringify(shape, null, 1)}

# Task
Write the page for "${slug}". Return JSON with exactly the same keys: 3 steps, 4 limitations, 4 use cases, 4 tips, 8 FAQ.
- Exact key: "${key}", 8 to 12 times in total, twice in heroSubtitle + answer. Variants: ${variants.join(", ")}, 1-3 times each, only where they read naturally.
- "answer": 45 to 60 words. "shortDescription": 120 to 155 characters.
- ${focus[slug]}
- FAQ must include: is it free, is the photo or text uploaded, phone, fonts and commercial use, transparent PNG, quality of the download, one limitation people ask about.
- Only what the facts say. No em dash or en dash. US spelling. Short plain sentences, no marketing words, no emoji.`;
  const r = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ model: "deepseek-flash", temperature: 0.5, max_tokens: 20000, response_format: { type: "json_object" },
      messages: [{ role: "system", content: "You write English website copy. A practitioner explaining to a friend. Every claim must follow from the facts." }, { role: "user", content: user }] }),
  });
  if (!r.ok) throw new Error(`${r.status}`);
  out[slug] = JSON.parse((await r.json()).choices[0].message.content);
}));
fs.writeFileSync("outputs/tools/_text-tools.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
