import type { Metadata } from "next";
import Script from "next/script";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://textphoto.app"),
  title: {
    default: "TextPhoto — Free AI tools for photo + text",
    template: "%s · TextPhoto",
  },
  description:
    "Free AI tools for photo and text: caption generators, OCR, text effects, meme makers, alt-text. No sign up.",
  keywords: [
    "ai caption generator",
    "image to text",
    "photo to text",
    "ocr online",
    "text effects",
    "alt text generator",
    "meme generator",
  ],
  authors: [{ name: "TextPhoto" }],
  applicationName: "TextPhoto",
  openGraph: {
    type: "website",
    siteName: "TextPhoto",
    title: "TextPhoto — Free AI tools for photo + text",
    description:
      "Captions, OCR, text effects, meme makers, alt-text — all free, all in one place.",
    url: "https://textphoto.app",
  },
  twitter: {
    card: "summary_large_image",
    title: "TextPhoto — Free AI tools for photo + text",
    description: "Captions, OCR, text effects, meme makers, alt-text.",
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
