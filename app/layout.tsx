import type { Metadata } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";

// Self-hosted (app/fonts, OFL): next/font/google fails builds at random when
// Google returns extensionless font URLs (vercel/next.js#99114).
const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

const jakarta = localFont({
  src: [
    { path: "./fonts/plus-jakarta-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/plus-jakarta-sans-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = localFont({
  src: "./fonts/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://textphoto.app"),
  title: {
    default: "TextPhoto: free AI tools for photos and text",
    template: "%s · TextPhoto",
  },
  description:
    "Free AI tools for photo and text: photo editor, background remover, upscaler, pet portraits, OCR and text effects. No sign up.",
  keywords: [
    "ai photo editor",
    "background remover",
    "image to text",
    "photo to text",
    "ocr online",
    "text effects",
  ],
  authors: [{ name: "TextPhoto" }],
  applicationName: "TextPhoto",
  openGraph: {
    type: "website",
    siteName: "TextPhoto",
    title: "TextPhoto: free AI tools for photos and text",
    description:
      "Photo editor, background remover, pet portraits, OCR and text effects. All free, all in one place.",
    url: "https://textphoto.app",
  },
  twitter: {
    card: "summary_large_image",
    title: "TextPhoto: free AI tools for photos and text",
    description: "Photo editor, background remover, pet portraits, OCR and text effects.",
  },
  robots: { index: true, follow: true },
  verification: {
    google: "HmZYUvA2DWyceT0J_oS7jP8MjyXMij8Kf_lew1qXId4",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jakarta.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <head>
        {/* Google AdSense */}
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8760387849932146"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full flex flex-col bg-paper text-stone-900">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        {/* Plausible analytics (privacy-respecting, no cookies) */}
        <Script
          defer
          data-domain="textphoto.app"
          src="https://plausible.io/js/script.js"
          strategy="afterInteractive"
        />
        {/* Vercel Web Analytics */}
        <Analytics />
      </body>
    </html>
  );
}
