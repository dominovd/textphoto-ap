/** Drafts for the demo blocks on tool pages → outputs/tools/_colorizer.json. Needs DEEPSEEK_API_KEY. */
import fs from "node:fs";
const seen = `Facts (do not add anything else). Photo colorizer test: we took color pictures, removed the color, ran the tool once, and compared with the original colors.
- portrait of a woman: skin and brown hair came back close to the original. The cream sweater came back pale lavender, the beige wall came back gray.
- white house with pink flowers over a blue door: the sky and stone look right. The pink flowers came back as plain green leaves, the blue door came back almost black.
- family of three from a black and white picture, no color original exists: skin and flowers look natural, all three got blue clothes. Nobody can tell if that is right.
Lesson: natural things (skin, sky, leaves) are safe, painted or dyed things are a guess.`;
const shape = { title: "H2, contains 'photo colorizer' or 'colorize'", intro: "1-2 sentences", portrait: "1-2 sentences", house: "1-2 sentences", family: "1-2 sentences", outro: "1-2 sentences" };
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
fs.writeFileSync("outputs/tools/_colorizer.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
