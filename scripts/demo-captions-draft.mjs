/** Drafts for the demo blocks on tool pages → outputs/tools/_second.json. Needs DEEPSEEK_API_KEY. */
import fs from "node:fs";
const seen = `Facts (do not add anything else):
A. Image to Text read a real handwritten shopping note in blue pen, photographed on a phone in warm indoor light, lines tilted. Result: every word and number correct (Dec 26, 2 lbs, 14.50 $, 6:30 pm, 25 min). One problem: the name "Anna" was crossed out and "Mike" written next to it, and the tool returned "call Anna Mike". It cannot tell that a word is crossed out.
B. New option in the AI photo editor: add a second photo as the background. The editor puts the object from the first photo into the second photo, matches the light and adds a shadow. Tested with a tan leather handbag shot on a bed and a photo of a stone table by a window, two attempts. In the first the room stayed the same and the bag stood on the table, but the strap was arranged differently and the leather came out a bit darker. In the second the bag was lying down instead. Uses one attempt, like any other edit. The object is redrawn, not cut and pasted.`;
const shape = {
  handwritingNote: "2 sentences for a caption",
  bagNote: "2-3 sentences for a caption",
  faq: { q: "Can I put my product on my own background? (rephrase if needed)", a: "2-3 sentences, how to do it and what may change" },
  optionHint: "under 12 words, hint under the button that adds a background photo",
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
fs.writeFileSync("outputs/tools/_second.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
