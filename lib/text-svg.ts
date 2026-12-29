import { DOC_W, frameSize, hasBox, layoutText, type Doc, type TextLayer } from "@/lib/text-engine";

/**
 * SVG export of the text editor. Letters become vector shapes, so the file
 * looks the same in every program and needs no font. Positions come from the
 * same layout as the preview; shapes from public/font-outlines
 * (scripts/gen-font-outlines.py). No photo: only text, labels and a plain
 * background.
 */

/** Per letter: advance and path, 1000 units per em. */
type Outlines = Record<string, [number, string]>;

const cache = new Map<string, Promise<Outlines>>();
function loadOutlines(font: string): Promise<Outlines> {
  let p = cache.get(font);
  if (!p) {
    p = fetch(`/font-outlines/${font}.json`).then((r) => {
      if (!r.ok) throw new Error(`Font outlines: ${r.status}`);
      return r.json() as Promise<Outlines>;
    });
    p.catch(() => cache.delete(font));
    cache.set(font, p);
  }
  return p;
}

const lettersOf = (l: TextLayer) => (l.text.trim() ? layoutText(l, true).glyphs : []);

/** Letters the export cannot draw (other alphabets, emoji). */
export async function missingLetters(layers: TextLayer[]): Promise<string[]> {
  const out = new Set<string>();
  for (const l of layers) {
    const set = await loadOutlines(l.font);
    for (const g of lettersOf(l)) if (!set[g.ch.normalize("NFC")]) out.add(g.ch);
  }
  return [...out];
}

const n = (v: number) => String(Math.round(v * 100) / 100);

/** Writes the final coordinates into the path: cutting programs often ignore transforms on single shapes. */
function placePath(d: string, at: (x: number, y: number) => [number, number]): string {
  let out = "";
  let x = 0;
  let y = 0;
  const put = (px: number, py: number) => at(px, py).map(n).join(" ");
  for (const [, cmd, args] of d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    if (cmd === "Z") {
      out += "Z";
      continue;
    }
    const v = (args.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (cmd === "H" || cmd === "V") {
      for (const c of v) {
        if (cmd === "H") x = c;
        else y = c;
        out += `L${put(x, y)}`;
      }
      continue;
    }
    const pts: string[] = [];
    for (let i = 0; i + 1 < v.length; i += 2) {
      x = v[i];
      y = v[i + 1];
      pts.push(put(x, y));
    }
    out += cmd + pts.join(" ");
  }
  return out;
}

async function layerSvg(l: TextLayer, docH: number, id: string): Promise<{ defs: string; body: string }> {
  const set = await loadOutlines(l.font);
  const turn = (l.rotation * Math.PI) / 180;
  const [tc, ts] = [Math.cos(turn), Math.sin(turn)];
  const [cx, cy] = [l.x * DOC_W, l.y * docH];
  const place = (x: number, y: number): [number, number] => [cx + x * tc - y * ts, cy + x * ts + y * tc];

  const k = l.size / 1000;
  const letters = lettersOf(l)
    .map((g) => {
      const [advance, d] = set[g.ch.normalize("NFC")] ?? [0, ""];
      if (!d) return "";
      const [c, s] = [Math.cos(g.angle), Math.sin(g.angle)];
      return placePath(d, (px, py) => {
        const x = (px - advance / 2) * k;
        const y = py * k;
        return place(g.x + x * c - y * s, g.y + x * s + y * c);
      });
    })
    .filter(Boolean)
    .map((d) => `<path d="${d}"/>`)
    .join("");

  let body = "";
  if (hasBox(l)) {
    const f = frameSize(l);
    body += `<rect x="${n(cx - f.w / 2)}" y="${n(cy - f.h / 2)}" width="${n(f.w)}" height="${n(f.h)}" rx="${n(l.size * 0.14)}" fill="${l.boxColor}"${l.rotation ? ` transform="rotate(${l.rotation} ${n(cx)} ${n(cy)})"` : ""}/>`;
  }
  if (l.outline > 0) {
    body += `<g fill="${l.outlineColor}" stroke="${l.outlineColor}" stroke-width="${n(l.outline * 2)}" stroke-linejoin="round">${letters}</g>`;
  }
  body += `<g fill="${l.color}">${letters}</g>`;

  let defs = "";
  if (l.shadow > 0) {
    const d = (l.shadow / 100) * l.size;
    defs = `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="${n(d * 0.18)}" dy="${n(d * 0.18)}" stdDeviation="${n(d * 0.175)}" flood-color="${l.shadowColor}"/></filter>`;
    body = `<g filter="url(#${id})">${body}</g>`;
  }
  if (l.opacity < 1) body = `<g opacity="${n(l.opacity)}">${body}</g>`;
  return { defs, body };
}

/** Area taken by all texts, with room for shadows. */
function textArea(layers: TextLayer[], docH: number) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const l of layers) {
    const f = frameSize(l);
    const a = (l.rotation * Math.PI) / 180;
    const w = (Math.abs(f.w * Math.cos(a)) + Math.abs(f.h * Math.sin(a))) / 2;
    const h = (Math.abs(f.w * Math.sin(a)) + Math.abs(f.h * Math.cos(a))) / 2;
    const shade = (l.shadow / 100) * l.size * 0.55;
    x0 = Math.min(x0, l.x * DOC_W - w);
    y0 = Math.min(y0, l.y * docH - h);
    x1 = Math.max(x1, l.x * DOC_W + w + shade);
    y1 = Math.max(y1, l.y * docH + h + shade);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export async function exportSvg(doc: Doc, width: number, crop: boolean): Promise<Blob> {
  const docH = DOC_W * doc.ratio;
  const layers = doc.layers.filter((l) => l.text.trim());
  const area = crop ? textArea(layers, docH) : { x: 0, y: 0, w: DOC_W, h: docH };
  const parts = await Promise.all(layers.map((l, i) => layerSvg(l, docH, `shadow${i + 1}`)));
  const defs = parts.map((p) => p.defs).join("");
  const scale = width / DOC_W;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(area.w * scale)}" height="${n(area.h * scale)}" viewBox="${[area.x, area.y, area.w, area.h].map(n).join(" ")}">` +
    (defs ? `<defs>${defs}</defs>` : "") +
    (doc.background ? `<rect width="${DOC_W}" height="${n(docH)}" fill="${doc.background}"/>` : "") +
    parts.map((p) => p.body).join("") +
    "</svg>\n";
  return new Blob([svg], { type: "image/svg+xml" });
}
