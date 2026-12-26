/** Drafts for the demo blocks on tool pages → outputs/tools/_products.json. Needs DEEPSEEK_API_KEY. */
import fs from "node:fs";
const seen = `What the images really show (do not add anything else). AI photo editor, product photos of invented products, the first result for each request:
- soy candle in an amber jar with the label "CEDAR & SALT, Soy candle, 220 g", shot on a messy kitchen counter. Request 1: pure white background with a soft shadow. Result: clean white background, every letter on the label is the same, but the jar came out a bit larger in the frame. The white is not exactly 255 everywhere, some marketplaces check for that. Request 2: winter promo with pine branches and warm string lights. Result: a new scene, the label is unchanged.
- white mug on a desk. Request: navy blue. Result: only the mug changed, the desk and the tape next to it match.
- white sneakers on a carpet with a plastic bag and a cable. Request: remove both. Result: both are gone, the carpet fills the gap.
- tan leather handbag on an unmade bed. Request: light grey studio background. Result: same buckle and strap, new background.
A small test. Check labels, logos and small details before you publish a listing.`;
const shape = {
  editorBlock: { title: "H2, contains 'product photo'", intro: "2 sentences", candleWhite: "1-2 sentences", candlePromo: "1 sentence", mug: "1 sentence", sneakers: "1 sentence", bag: "1 sentence", outro: "1-2 sentences" },
  homepage: { groupPeople: "2-4 word label for edits of people, rooms and places", groupProducts: "2-3 word label", promo: { title: "2-4 words", text: "1 sentence" }, cleanup: { title: "2-4 words", text: "1 sentence" }, color: { title: "2-4 words", text: "1 sentence" } },
};
const r = await fetch("https://api.deepseek.com/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
  body: JSON.stringify({
    model: "deepseek-chat", temperature: 0.5, max_tokens: 3000, response_format: { type: "json_object" },
    messages: [
      { role: "system", content: "You write English captions for example blocks on tool pages. A practitioner showing results to a friend. Short plain sentences, concrete, no marketing words, no em dash, US spelling, no model or company names. Say what works and what does not." },
      { role: "user", content: `${seen}\n\nReturn JSON in this shape:\n${JSON.stringify(shape, null, 1)}` },
    ],
  }),
});
if (!r.ok) throw new Error(`${r.status}`);
const out = JSON.parse((await r.json()).choices[0].message.content);
fs.writeFileSync("outputs/tools/_products.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
