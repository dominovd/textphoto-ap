/** Drafts for the demo blocks on four tool pages → outputs/tools/_demos.json. Needs DEEPSEEK_API_KEY. */
import fs from "node:fs";
const seen = `What the images really show (do not add anything else):
image-to-text, 3 photos run once through the live tool, output unedited:
- receipt: printed cafe receipt, 10 text lines. Every word and number correct, prices stayed on the same line as the items (spaces, not a table). Only the length of the dashed line differs.
- page: typed page with a title and 4 sentences. All words and punctuation correct. Font and centering are gone.
- menu: Spanish menu, language on auto-detect. Accents (MENÚ, DÍA, Café) and euro signs correct.
photo-upscaler: the same crop of a dog's face. Original 480 x 360, 2x = 960 x 720, 4x = 1920 x 1440. Original: eyes and fur are blurry. 2x: clear edges around eyes and nose, fur strands visible. 4x: reflections in the eyes and sharper fur, but skin on the forehead looks smoother than real fur, the detail is invented.
ai-pet-portrait-generator: one ordinary photo of a sitting golden retriever, 12 results, first attempt each, no retouching, no extra note. The face, tongue and fur color stay recognizable in all 12. The model decided the pose. Text on the diplomas behind the doctor and patches on the space suit are invented by the model.
neon: real transparent PNGs from the tool placed over pictures in an image editor. Cafe wall: "Open Late", Neon Script, pink, reads clearly on dark brick. Streaming desk: "LIVE NOW", Neon Tube, cyan. Light wall with a vase: "Olive Bar", pink, the glow almost disappears. The two dark backgrounds were made with AI.`;
const shape = {
  "image-to-text": { title: "H2, contains 'image to text'", intro: "1-2 sentences", receipt: "1-2 sentences", page: "1-2", menu: "1-2" },
  "photo-upscaler": { title: "H2, contains 'upscaler' or 'upscale'", intro: "1-2 sentences", original: "1 sentence", x2: "1 sentence", x4: "1-2 sentences" },
  "ai-pet-portrait-generator": { title: "H2, contains 'pet portrait'", intro: "2 sentences", outro: "1-2 sentences: what to check" },
  neon: { title: "H2, contains 'neon'", intro: "1-2 sentences", cafe: "1 sentence", desk: "1 sentence", light: "1-2 sentences" },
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
fs.writeFileSync("outputs/tools/_demos.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
