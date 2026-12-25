import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
  // Legacy path redirects — `permanent: true` sends a 301 so search engines and
  // backlinks consolidate signals onto the canonical URL.
  async redirects() {
    return [
      {
        source: "/privacy-policy",
        destination: "/privacy",
        permanent: true,
      },
      {
        source: "/terms-of-service",
        destination: "/terms",
        permanent: true,
      },
      {
        source: "/tos",
        destination: "/terms",
        permanent: true,
      },
      // Removed low-traffic tools and empty categories (2026-12-25).
      { source: "/captions/:path*", destination: "/", permanent: true },
      { source: "/captions", destination: "/", permanent: true },
      { source: "/ocr/handwriting-to-text", destination: "/ocr/image-to-text", permanent: true },
      { source: "/ocr/translate-from-photo", destination: "/ocr/image-to-text", permanent: true },
      { source: "/effects/:slug(fire|bubble|cursive|glitch|gold)", destination: "/effects/neon", permanent: true },
      { source: "/alt-text/:path*", destination: "/ocr/image-to-text", permanent: true },
      { source: "/alt-text", destination: "/ocr/image-to-text", permanent: true },
      { source: "/text-art/fire-text-generator", destination: "/text-art/ai-text-effect?style=realistic-fire", permanent: true },
      { source: "/text-art/neon-sign-generator", destination: "/text-art/ai-text-effect?style=neon-sign", permanent: true },
      { source: "/text-art/3d-text-generator", destination: "/text-art/ai-text-effect?style=3d-gold", permanent: true },
      { source: "/text-art/youtube-thumbnail-text", destination: "/text-art/ai-text-effect?style=youtube-thumbnail", permanent: true },
      { source: "/text-art/logo-text-generator", destination: "/text-art/ai-text-effect?style=minimalist-logo", permanent: true },
      { source: "/text-art/discord-banner-text", destination: "/text-art/ai-text-effect?style=gaming-banner", permanent: true },
      { source: "/text-art/twitch-panel-text", destination: "/text-art/ai-text-effect?style=twitch-panel", permanent: true },
      { source: "/pet/renaissance-pet-portrait", destination: "/pet/ai-pet-portrait-generator?style=renaissance-painting", permanent: true },
      { source: "/pet/cat-mafia-portrait", destination: "/pet/ai-pet-portrait-generator?style=mafia-boss", permanent: true },
      { source: "/pet/dog-astronaut-portrait", destination: "/pet/ai-pet-portrait-generator?style=astronaut", permanent: true },
      { source: "/pet/ai-pet-gym-portrait", destination: "/pet/ai-pet-portrait-generator?style=gym-athlete", permanent: true },
      { source: "/memes/:path*", destination: "/", permanent: true },
      { source: "/memes", destination: "/", permanent: true },
      { source: "/:hub(prompts|utilities|games|stickers|identify|names)/:path*", destination: "/", permanent: true },
      { source: "/:hub(prompts|utilities|games|stickers|identify|names)", destination: "/", permanent: true },
    ];
  },
};

export default nextConfig;
