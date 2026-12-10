import {
  Audiowide,
  Monoton,
  Neonderthaw,
  Pacifico,
  Sacramento,
  Tilt_Neon,
  Vibur,
} from "next/font/google";

// Neon-style Google Fonts for the Neon Font Generator. Self-hosted by
// next/font (same origin → html-to-image can embed them in the PNG export).
// preload:false — files download only when a font is actually picked.

const tiltNeon = Tilt_Neon({ subsets: ["latin"], display: "swap", preload: false });
const vibur = Vibur({ weight: "400", subsets: ["latin"], display: "swap", preload: false });
const neonderthaw = Neonderthaw({ weight: "400", subsets: ["latin"], display: "swap", preload: false });
const sacramento = Sacramento({ weight: "400", subsets: ["latin"], display: "swap", preload: false });
const pacifico = Pacifico({ weight: "400", subsets: ["latin"], display: "swap", preload: false });
const monoton = Monoton({ weight: "400", subsets: ["latin"], display: "swap", preload: false });
const audiowide = Audiowide({ weight: "400", subsets: ["latin"], display: "swap", preload: false });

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
