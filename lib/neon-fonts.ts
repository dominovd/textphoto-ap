import localFont from "next/font/local";

// Neon-style fonts for the Neon Font Generator (OFL, files in app/fonts —
// see app/fonts/README.md for why they are not loaded via next/font/google).
// Same origin → html-to-image can embed them in the PNG export.
// preload:false — files download only when a font is actually picked.
// Options must be literal objects (next/font is compiled statically, no spread).

const tiltNeon = localFont({ src: "../app/fonts/tilt-neon-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const vibur = localFont({ src: "../app/fonts/vibur-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const neonderthaw = localFont({ src: "../app/fonts/neonderthaw-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const sacramento = localFont({ src: "../app/fonts/sacramento-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const pacifico = localFont({ src: "../app/fonts/pacifico-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const monoton = localFont({ src: "../app/fonts/monoton-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const audiowide = localFont({ src: "../app/fonts/audiowide-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });

export type EffectFont = {
  name: string;
  family?: string; // undefined → site default (Inter)
  weight: number;
  sizeScale?: number; // thin script fonts look small at the same px size
  letterSpacing?: string; // scripts need 0 so letters stay connected
};

export const NEON_FONTS: EffectFont[] = [
  { name: "Classic Bold", weight: 800 },
  { name: "Tilt Neon", family: tiltNeon.style.fontFamily, weight: 400 },
  { name: "Neon Tube", family: vibur.style.fontFamily, weight: 400, sizeScale: 1.1 },
  { name: "Neon Script", family: neonderthaw.style.fontFamily, weight: 400, sizeScale: 1.35, letterSpacing: "0" },
  { name: "Signature", family: sacramento.style.fontFamily, weight: 400, sizeScale: 1.3, letterSpacing: "0" },
  { name: "Retro Script", family: pacifico.style.fontFamily, weight: 400, letterSpacing: "0" },
  { name: "80s Lines", family: monoton.style.fontFamily, weight: 400 },
  { name: "Futuristic", family: audiowide.style.fontFamily, weight: 400 },
];
