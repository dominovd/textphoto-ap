# Self-hosted fonts

All fonts are SIL Open Font License 1.1, taken from Fontsource packages
(@fontsource / @fontsource-variable, v5.3.x), latin subset, woff2.

Why not `next/font/google`: since ~2026-12-07 Google Fonts sometimes returns
extensionless `/l/font?kit=…&…` URLs and the Next.js font loader fails the
build at random (vercel/next.js#99114, no fix yet). Local files never hit
Google at build time. Loaded with `next/font/local` in app/layout.tsx and
lib/neon-fonts.ts.
