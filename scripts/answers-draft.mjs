/**
 * Short copy drafts (2026-12-26): answer paragraphs that differ from tool to
 * tool, now that limits, formats and storage live in the facts table
 * (lib/tool-facts.ts), plus the homepage paragraph and the shared limits text.
 * Writes outputs/tools/_answers.json. Key: see scripts/tools-copy-draft.mjs.
 */
import fs from "node:fs";
const KEY = process.env.DEEPSEEK_API_KEY;
if (!KEY) throw new Error("DEEPSEEK_API_KEY not set");
const read = (p) => fs.readFileSync(p, "utf8");
const copy = JSON.parse(read("content/tool-copy.json"));
const briefs = JSON.parse(read("docs/content/briefs-tools.json"));
const tools = Object.fromEntries(
  Object.entries(copy).map(([k, o]) => [k, { key: briefs[k].key, name: o.name, heroSubtitle: o.heroSubtitle, steps: o.howItWorks.steps, limitations: o.limitations.items, tips: o.proTips.tips }]),
);
const user = `# Facts\n${read("docs/content/facts.md")}\n\n# Rules\n${read("docs/content/tool-copy-rules.md")}\n\n# Pages\n${JSON.stringify(tools, null, 1)}\n
# Task. Return JSON:
{
 "answers": { "<slug>": "45-60 words directly under the tool" },
 "homeAnswer": "45-60 words. TextPhoto is a set of free photo and text tools, no account. The key 'AI photo tools' once. Most tools use AI, Neon Text does not. Do not give a number of tools and do not list limits",
 "homeMeta": "130-155 chars meta description, 'AI photo tools' once, no number of tools",
 "categoryNote": "2-3 sentences for the Photo editing category: which of the five tools to pick for which task. Then one sentence on limits: the editor shares its limit with Pet Portraits and AI Text Effects, the other four share theirs with Image to Text",
 "limits": { "title": "heading, max 5 words", "intro": "1 sentence why there are limits", "groupA": "1-2 sentences, exact numbers", "groupB": "1-2 sentences, exact numbers", "neon": "1 sentence", "returned": "1-2 sentences: when an attempt is given back and when not" }
}
Rules for "answers":
- Each paragraph answers "what is this and what will I get" for that tool only. Start each one differently. No two paragraphs may share a sentence or a sentence pattern.
- The exact key once. Say it is free without an account in a few words, each time worded differently.
- Do NOT mention numbers of runs, hours, days, file formats, megabytes, storage time or where the file is processed: a table right above says that.
- Give one concrete detail that is true only for this tool, and do not repeat the hero subtitle.
- No provider or model names. No em dash. US spelling. Short plain sentences.`;
const r = await fetch("https://api.deepseek.com/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
  body: JSON.stringify({
    model: process.env.DEEPSEEK_MODEL || "deepseek-chat", temperature: 0.6, max_tokens: 8000, response_format: { type: "json_object" },
    messages: [{ role: "system", content: "You write English website copy. A practitioner explaining to a friend. Every claim must follow from the facts. No marketing words." }, { role: "user", content: user }],
  }),
});
if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
const out = JSON.parse((await r.json()).choices[0].message.content);
fs.writeFileSync("outputs/tools/_answers.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
