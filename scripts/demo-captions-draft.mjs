/** Drafts for the demo blocks on tool pages → outputs/tools/_demos2.json. Needs DEEPSEEK_API_KEY. */
import fs from "node:fs";
const seen = `What the images really show (do not add anything else):
ai-image-editor, "vague request vs clear request", two sample pictures, one try each for the vague ones:
- portrait of a woman in a cream sweater. Vague: "Make it look better." Result: the sweater stayed cream, the model only added soft window light on the wall and warmer light on the face. Clear: "Change the sweater to forest green. Preserve the person, face, pose and background." Result: green sweater, same knit, same face and pose.
- park bench with a trash bin on the left. Vague: "Clean up this photo." Result: the bin is still there, the model smoothed the gravel path and flattened the patches of sunlight. Clear: "Remove the trash bin on the left. Keep the bench, park and exact composition unchanged." Result: the bin is gone, grass fills the gap, the rest matches.
ai-text-effect: 13 styles, each made once with its default word of 4 to 7 letters. Then the Neon Sign style with SATURDAY, CONGRATULATIONS and OPEN ALL NIGHT LONG, once each. All 16 images are spelled correctly and none has extra words. The longer the text, the thinner and smaller the letters. A small test, it does not mean every run is correct.`;
const shape = {
  "ai-image-editor": { title: "H2, contains 'AI photo editor' or 'prompt'", intro: "1-2 sentences", sweaterVague: "1 sentence", sweaterClear: "1 sentence", binVague: "1 sentence", binClear: "1 sentence", outro: "1-2 sentences: the rule to take away" },
  "ai-text-effect": { title: "H2, contains 'text effect'", intro: "1-2 sentences", lengthTitle: "H3", lengthNote: "2 sentences" },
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
fs.writeFileSync("outputs/tools/_demos2.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
