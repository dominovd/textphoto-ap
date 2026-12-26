/** Drafts for the demo blocks on tool pages → outputs/tools/_cutout.json. Needs DEEPSEEK_API_KEY. */
import fs from "node:fs";
const seen = `Facts (do not add anything else). Background remover, three sample pictures, one run each, the edge shown zoomed in on white and on near black:
- hair of a woman in front of a beige wall: thin strands are kept. On white it looks clean. On black there is a pale halo around the hair and single strands look gray, because they are half transparent and still carry the wall color.
- golden retriever, ear and chest fur: on white good. On black the tips of the ear show a few pale ragged spots, the rest of the fur is fine.
- olive branch with thin leaves and olives: every leaf and stem survived, edges are crisp on both, on black there is a hairline light outline.
Advice: check the cut-out on the color you will really use. For a dark design, shoot against a darker wall.`;
const shape = { title: "H2, contains 'background remover'", intro: "1-2 sentences", hair: "1-2 sentences", fur: "1-2 sentences", leaves: "1 sentence", outro: "1-2 sentences" };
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
fs.writeFileSync("outputs/tools/_cutout.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
