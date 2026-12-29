# Self-hosted fonts

All fonts are SIL Open Font License 1.1, taken from Fontsource packages
(@fontsource / @fontsource-variable, v5.3.x), latin subset, woff2.

Why not `next/font/google`: since ~2026-12-07 Google Fonts sometimes returns
extensionless `/l/font?kit=…&…` URLs and the Next.js font loader fails the
build at random (vercel/next.js#99114, no fix yet). Local files never hit
Google at build time. Loaded with `next/font/local` in app/layout.tsx and
lib/neon-fonts.ts.

Fonts for Add Text to Photo and Curved Text Generator (lib/text-fonts.ts, 2026-12-29):
Anton, Bebas Neue, Oswald 600, Montserrat 800, Playfair Display 700, Abril Fatface,
Alfa Slab One, Graduate, Courier Prime 700, Caveat 700, Dancing Script 700, Lobster,
Bangers. public/font-outlines/*.json holds the same letters as vector shapes for the
SVG export (scripts/gen-font-outlines.py, same OFL license). All SIL OFL 1.1 (checked in each Fontsource package).
