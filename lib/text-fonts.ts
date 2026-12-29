import localFont from "next/font/local";

// Fonts of the text editor (Add Text to Photo, Curved Text Generator). All OFL,
// see app/fonts/README.md. preload:false: a file downloads only when it is used.
// Options must be literal objects (next/font is compiled statically).

const inter = localFont({ src: "../app/fonts/inter-latin-wght-normal.woff2", weight: "100 900", display: "swap", preload: false });
const anton = localFont({ src: "../app/fonts/anton-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const bebas = localFont({ src: "../app/fonts/bebas-neue-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const oswald = localFont({ src: "../app/fonts/oswald-latin-600-normal.woff2", weight: "600", display: "swap", preload: false });
const montserrat = localFont({ src: "../app/fonts/montserrat-latin-800-normal.woff2", weight: "800", display: "swap", preload: false });
const playfair = localFont({ src: "../app/fonts/playfair-display-latin-700-normal.woff2", weight: "700", display: "swap", preload: false });
const abril = localFont({ src: "../app/fonts/abril-fatface-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const alfa = localFont({ src: "../app/fonts/alfa-slab-one-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const graduate = localFont({ src: "../app/fonts/graduate-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const courier = localFont({ src: "../app/fonts/courier-prime-latin-700-normal.woff2", weight: "700", display: "swap", preload: false });
const caveat = localFont({ src: "../app/fonts/caveat-latin-700-normal.woff2", weight: "700", display: "swap", preload: false });
const dancing = localFont({ src: "../app/fonts/dancing-script-latin-700-normal.woff2", weight: "700", display: "swap", preload: false });
const pacifico = localFont({ src: "../app/fonts/pacifico-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const lobster = localFont({ src: "../app/fonts/lobster-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const bangers = localFont({ src: "../app/fonts/bangers-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const monoton = localFont({ src: "../app/fonts/monoton-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });

export type TextFont = { id: string; name: string; family: string; weight: number };

export const TEXT_FONTS: TextFont[] = [
  { id: "inter", name: "Inter", family: inter.style.fontFamily, weight: 700 },
  { id: "anton", name: "Anton", family: anton.style.fontFamily, weight: 400 },
  { id: "bebas", name: "Bebas Neue", family: bebas.style.fontFamily, weight: 400 },
  { id: "oswald", name: "Oswald", family: oswald.style.fontFamily, weight: 600 },
  { id: "montserrat", name: "Montserrat", family: montserrat.style.fontFamily, weight: 800 },
  { id: "playfair", name: "Playfair Display", family: playfair.style.fontFamily, weight: 700 },
  { id: "abril", name: "Abril Fatface", family: abril.style.fontFamily, weight: 400 },
  { id: "alfa", name: "Alfa Slab One", family: alfa.style.fontFamily, weight: 400 },
  { id: "graduate", name: "Graduate", family: graduate.style.fontFamily, weight: 400 },
  { id: "courier", name: "Courier Prime", family: courier.style.fontFamily, weight: 700 },
  { id: "caveat", name: "Caveat", family: caveat.style.fontFamily, weight: 700 },
  { id: "dancing", name: "Dancing Script", family: dancing.style.fontFamily, weight: 700 },
  { id: "pacifico", name: "Pacifico", family: pacifico.style.fontFamily, weight: 400 },
  { id: "lobster", name: "Lobster", family: lobster.style.fontFamily, weight: 400 },
  { id: "bangers", name: "Bangers", family: bangers.style.fontFamily, weight: 400 },
  { id: "monoton", name: "Monoton", family: monoton.style.fontFamily, weight: 400 },
];

export function getTextFont(id: string): TextFont {
  return TEXT_FONTS.find((f) => f.id === id) ?? TEXT_FONTS[0];
}

/** Canvas does not wait for web fonts, so load them before drawing. */
export async function loadTextFonts(ids: string[]): Promise<void> {
  await Promise.all(
    [...new Set(ids)].map((id) => {
      const f = getTextFont(id);
      // Only the font itself: next/font adds a fallback based on Arial, and on
      // devices without Arial that one fails and ends the wait too early.
      return document.fonts.load(`${f.weight} 40px ${f.family.split(",")[0]}`).catch(() => []);
    }),
  );
  // A canvas sees a new font only after the page has drawn a frame with it.
  if (document.visibilityState === "visible") {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }
}
