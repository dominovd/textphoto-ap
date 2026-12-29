import { getTextFont } from "@/lib/text-fonts";

/**
 * Text layers on a canvas, shared by Add Text to Photo and Curved Text
 * Generator. Runs in the browser only, nothing is uploaded.
 *
 * Units: the picture is always 1000 units wide, whatever its pixel size, so
 * the preview and the full-size export come from the same numbers.
 */

export const DOC_W = 1000;

export type Shape = "straight" | "arc" | "circle" | "wave";

export type TextLayer = {
  id: string;
  text: string;
  font: string;
  size: number;
  /** Center of the text, 0..1 of the picture. */
  x: number;
  y: number;
  /** Degrees. */
  rotation: number;
  color: string;
  opacity: number;
  uppercase: boolean;
  align: "left" | "center" | "right";
  spacing: number;
  lineHeight: number;
  outline: number;
  outlineColor: string;
  shadow: number;
  shadowColor: string;
  /** Colored label behind straight text. */
  box: boolean;
  boxColor: string;
  shape: Shape;
  /** arc: -100..100 (100 = full circle). wave: 0..100 height. */
  bend: number;
  /** circle: diameter in units. */
  diameter: number;
  /** circle: letters spread over the whole circle. */
  spread: boolean;
  /** circle: text runs along the bottom, letters upright. */
  bottom: boolean;
};

export const DEFAULT_LAYER: Omit<TextLayer, "id"> = {
  text: "Your text",
  font: "montserrat",
  size: 90,
  x: 0.5,
  y: 0.5,
  rotation: 0,
  color: "#ffffff",
  opacity: 1,
  uppercase: false,
  align: "center",
  spacing: 0,
  lineHeight: 1.15,
  outline: 0,
  outlineColor: "#111111",
  shadow: 0,
  shadowColor: "#000000",
  box: false,
  boxColor: "#111111",
  shape: "straight",
  bend: 40,
  diameter: 600,
  spread: false,
  bottom: false,
};

type Glyph = { ch: string; x: number; y: number; angle: number; w: number };
/** Positions are relative to the center of `box`. */
type Layout = { font: string; glyphs: Glyph[]; w: number; h: number; asc: number; desc: number };

type Ctx = CanvasRenderingContext2D;

let measureCtx: Ctx | null = null;
function measurer(): Ctx {
  measureCtx ??= document.createElement("canvas").getContext("2d")!;
  return measureCtx;
}

/** A canvas keeps the fallback font it measured with, so start over once the real font has loaded. */
export function resetMeasure(): void {
  measureCtx = null;
}

/** Splits by what people see as one letter, so accents and emoji stay whole. */
function splitLetters(s: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s)].map((x) => x.segment);
  }
  return [...s];
}

/** Centers of the letters along a line. Widths come from prefixes, which keeps kerning. */
function lineLetters(ctx: Ctx, line: string, spacing: number) {
  const letters = splitLetters(line);
  const out: { ch: string; s: number; w: number }[] = [];
  let prefix = "";
  let before = 0;
  letters.forEach((ch, i) => {
    prefix += ch;
    const after = ctx.measureText(prefix).width;
    const w = after - before;
    out.push({ ch, s: before + i * spacing + w / 2, w });
    before = after;
  });
  return { letters: out, width: before + Math.max(0, letters.length - 1) * spacing };
}

/** byLetter: one glyph per letter even on a straight line (the SVG export needs that). */
export function layoutText(l: TextLayer, byLetter = false): Layout {
  const ctx = measurer();
  const f = getTextFont(l.font);
  const font = `${f.weight} ${l.size}px ${f.family}`;
  ctx.font = font;
  ctx.textAlign = "left";
  const m = ctx.measureText("Hg");
  const asc = m.actualBoundingBoxAscent;
  const desc = m.actualBoundingBoxDescent;
  const text = l.uppercase ? l.text.toUpperCase() : l.text;
  const lines = text.split("\n").map((t) => lineLetters(ctx, t, l.spacing));
  const widest = Math.max(1, ...lines.map((x) => x.width));
  const step = l.size * l.lineHeight;
  const glyphs: Glyph[] = [];

  if (l.shape === "straight" || (l.shape !== "circle" && l.bend === 0)) {
    lines.forEach((line, i) => {
      const left = l.align === "left" ? -widest / 2 : l.align === "right" ? widest / 2 - line.width : -line.width / 2;
      // Without extra spacing the whole line is one piece: joined scripts and ligatures stay intact.
      if (l.spacing === 0 && !byLetter) {
        if (line.letters.length) {
          glyphs.push({ ch: text.split("\n")[i], x: left + line.width / 2, y: i * step, angle: 0, w: line.width });
        }
      } else line.letters.forEach((g) => glyphs.push({ ch: g.ch, x: left + g.s, y: i * step, angle: 0, w: g.w }));
    });
  } else if (l.shape === "wave") {
    const amp = (l.bend / 100) * l.size * 1.2;
    const len = Math.max(l.size * 4, widest / 1.5);
    lines.forEach((line, i) => {
      // Step along the curve so letters keep their distance on the slopes.
      let x = -line.width / 2;
      let done = 0;
      line.letters.forEach((g) => {
        for (; done < g.s; done += 1) x += Math.cos(Math.atan(((amp * 2 * Math.PI) / len) * Math.cos((2 * Math.PI * x) / len)));
        const slope = ((amp * 2 * Math.PI) / len) * Math.cos((2 * Math.PI * x) / len);
        glyphs.push({ ch: g.ch, x, y: i * step + amp * Math.sin((2 * Math.PI * x) / len), angle: Math.atan(slope), w: g.w });
      });
    });
  } else {
    // Arc and circle: baseline on a circle. A negative radius turns the arc into a smile.
    let r: number;
    if (l.shape === "arc") r = widest / ((l.bend / 100) * 2 * Math.PI);
    else {
      r = Math.max(l.diameter / 2, (widest * 1.02) / (2 * Math.PI));
      if (l.bottom) r = -r;
    }
    lines.forEach((line, i) => {
      let rl = r - i * step;
      // Inner lines of a tight arc would cross the center: keep a small radius.
      if (r > 0) rl = Math.max(rl, line.width / (2 * Math.PI), l.size * 0.3);
      const n = line.letters.length;
      const extra = l.shape === "circle" && l.spread && n > 1 ? Math.max(0, (2 * Math.PI * Math.abs(rl) - line.width - l.spacing) / n) : 0;
      const width = line.width + extra * (n - 1);
      line.letters.forEach((g, k) => {
        const a = (g.s + extra * k - width / 2) / rl;
        glyphs.push({ ch: g.ch, x: rl * Math.sin(a), y: r - rl * Math.cos(a), angle: a, w: g.w });
      });
    });
  }

  // Bounds of the rotated letter boxes, then everything is centered on them.
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const g of glyphs) {
    const c = Math.cos(g.angle);
    const s = Math.sin(g.angle);
    for (const [px, py] of [[-g.w / 2, -asc], [g.w / 2, -asc], [-g.w / 2, desc], [g.w / 2, desc]]) {
      const X = g.x + px * c - py * s;
      const Y = g.y + px * s + py * c;
      x0 = Math.min(x0, X); x1 = Math.max(x1, X);
      y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
    }
  }
  if (!glyphs.length) return { font, glyphs, w: l.size, h: l.size, asc, desc };
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return {
    font,
    glyphs: glyphs.map((g) => ({ ...g, x: g.x - cx, y: g.y - cy })),
    w: x1 - x0,
    h: y1 - y0,
    asc,
    desc,
  };
}

/** Label padding around straight text, in units. */
const boxPad = (l: TextLayer) => ({ x: l.size * 0.35, y: l.size * 0.24 });
export const hasBox = (l: TextLayer) => l.box && l.shape === "straight";

/** Size of the selection frame: text plus outline or label. */
export function frameSize(l: TextLayer): { w: number; h: number } {
  const { w, h } = layoutText(l);
  if (hasBox(l)) return { w: w + 2 * boxPad(l).x, h: h + 2 * boxPad(l).y };
  const pad = l.outline + l.size * 0.08;
  return { w: w + 2 * pad, h: h + 2 * pad };
}

function drawLayer(target: Ctx, l: TextLayer, docH: number, scale: number) {
  if (!l.text.trim()) return;
  const lay = layoutText(l);
  // The layer is drawn on its own canvas first: shadow and opacity then apply
  // to the text as a whole, not letter by letter.
  const tmp = document.createElement("canvas");
  tmp.width = target.canvas.width;
  tmp.height = target.canvas.height;
  const ctx = tmp.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.translate(l.x * DOC_W, l.y * docH);
  ctx.rotate((l.rotation * Math.PI) / 180);

  if (hasBox(l)) {
    const f = frameSize(l);
    ctx.fillStyle = l.boxColor;
    ctx.beginPath();
    ctx.roundRect(-f.w / 2, -f.h / 2, f.w, f.h, l.size * 0.14);
    ctx.fill();
  }

  ctx.font = lay.font;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  const each = (draw: (g: Glyph) => void) => {
    for (const g of lay.glyphs) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      draw(g);
      ctx.restore();
    }
  };
  // All outlines first, so an outline never covers the letter next to it.
  if (l.outline > 0) {
    ctx.strokeStyle = l.outlineColor;
    ctx.lineWidth = l.outline * 2;
    each((g) => ctx.strokeText(g.ch, 0, 0));
  }
  ctx.fillStyle = l.color;
  each((g) => ctx.fillText(g.ch, 0, 0));

  target.save();
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.globalAlpha = l.opacity;
  if (l.shadow > 0) {
    // Canvas shadows ignore the transform: sizes are in real pixels.
    const d = (l.shadow / 100) * l.size * scale;
    target.shadowColor = l.shadowColor;
    target.shadowBlur = d * 0.35;
    target.shadowOffsetX = d * 0.18;
    target.shadowOffsetY = d * 0.18;
  }
  target.drawImage(tmp, 0, 0);
  target.restore();
  // Safari keeps canvas memory until the size is reset.
  tmp.width = tmp.height = 0;
}

export type Doc = {
  /** Height divided by width. */
  ratio: number;
  photo: CanvasImageSource | null;
  /** null = transparent. Used when there is no photo. */
  background: string | null;
  layers: TextLayer[];
};

export function drawDoc(canvas: HTMLCanvasElement, doc: Doc, width: number, opts: { fill?: string } = {}) {
  const height = Math.max(1, Math.round(width * doc.ratio));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const fill = doc.photo ? opts.fill : (doc.background ?? opts.fill);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, width, height);
  }
  if (doc.photo) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(doc.photo, 0, 0, width, height);
  }
  for (const l of doc.layers) drawLayer(ctx, l, DOC_W * doc.ratio, width / DOC_W);
}

/** iPhones refuse canvases over 16.7 million pixels, so the export stays under that. */
const MAX_PIXELS = 16_000_000;

export function exportWidth(naturalWidth: number, ratio: number): number {
  return Math.floor(Math.min(naturalWidth, Math.sqrt(MAX_PIXELS / ratio)));
}

/** Cuts empty transparent space around the text, leaving a small margin. */
function trim(src: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = src;
  const data = src.getContext("2d")!.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] === 0) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return src;
  const m = Math.round(w * 0.01);
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m);
  x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(src, -x0, -y0);
  return out;
}

export async function exportDoc(doc: Doc, width: number, type: "png" | "jpg", crop: boolean): Promise<Blob> {
  let canvas = document.createElement("canvas");
  drawDoc(canvas, doc, width, { fill: type === "jpg" ? "#ffffff" : undefined });
  if (crop && type === "png") canvas = trim(canvas);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Export failed"))),
      type === "png" ? "image/png" : "image/jpeg",
      0.92,
    ),
  );
}
