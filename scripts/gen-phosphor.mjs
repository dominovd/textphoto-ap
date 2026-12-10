// Rebuilds lib/phosphor-paths.ts from public/brand/icons + icon-map.json.
import fs from "node:fs";
const map = JSON.parse(fs.readFileSync("public/brand/icon-map.json", "utf8"));
const out = {};
for (const [name, file] of Object.entries(map.files)) {
  const s = fs.readFileSync("public/brand/" + file, "utf8");
  out[name] = [...s.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
}
const ts =
  "// Generated from public/brand/icons (Phosphor Icons 2.1.1, regular, MIT).\n// Regenerate: see scripts/gen-phosphor.mjs\n\nexport const PHOSPHOR: Record<string, string[]> = " +
  JSON.stringify(out, null, 2) +
  ";\n\nexport type PhosphorName = keyof typeof PHOSPHOR;\n";
fs.writeFileSync("lib/phosphor-paths.ts", ts);
console.log("icons:", Object.keys(out).length);
