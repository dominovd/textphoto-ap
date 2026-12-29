import { Icon } from "@/components/Icon";

/**
 * Tool, vibe and upload icons. Phosphor regular, mapping from
 * public/brand/icon-map.json. Render from a parent that sets the color.
 */

export const TOOL_ICONS: Record<string, string> = {
  "ai-image-editor": "MagicWand",
  "background-remover": "Scissors",
  "photo-upscaler": "ArrowsOut",
  "photo-colorizer": "Palette",
  "photo-to-cartoon": "SmileyWink",
  "instagram-caption-generator": "InstagramLogo",
  "tiktok-caption-generator": "TiktokLogo",
  "ai-photo-caption-generator": "ChatCircleText",
  "instagram-bio-generator": "IdentificationCard",
  "image-to-text": "Scan",
  "handwriting-to-text": "PenNib",
  "translate-from-photo": "Translate",
  "alt-text-generator": "Eye",
  "ai-meme-generator": "SmileyMeh",
  "ai-text-effect": "Sparkle",
  "fire-text-generator": "Fire",
  "neon-sign-generator": "Lightbulb",
  "3d-text-generator": "Cube",
  "youtube-thumbnail-text": "YoutubeLogo",
  "discord-banner-text": "DiscordLogo",
  "twitch-panel-text": "TwitchLogo",
  "logo-text-generator": "Signature",
  "ai-pet-portrait-generator": "PawPrint",
  "renaissance-pet-portrait": "FrameCorners",
  "cat-mafia-portrait": "Cat",
  "dog-astronaut-portrait": "Rocket",
  "ai-pet-gym-portrait": "Barbell",
  neon: "LightbulbFilament",
  "add-text-to-photo": "TextAa",
  "curved-text-generator": "Rainbow",
  fire: "Flame",
  bubble: "CirclesThree",
  cursive: "PenNib",
  glitch: "Pulse",
  gold: "Crown",
};

export function ToolIcon({ slug, className }: { slug: string; className?: string }) {
  return <Icon name={TOOL_ICONS[slug] ?? "Sparkle"} className={className} />;
}

// Per-category colours (pastel backdrop + accent foreground).
const CATEGORY_COLORS: Record<string, { bg: string; fg: string }> = {
  captions: { bg: "bg-pink-50", fg: "text-pink-600" },
  ocr: { bg: "bg-cyan-50", fg: "text-cyan-700" },
  effects: { bg: "bg-orange-50", fg: "text-orange-600" },
  "text-art": { bg: "bg-fuchsia-50", fg: "text-fuchsia-600" },
  memes: { bg: "bg-amber-50", fg: "text-amber-700" },
  pet: { bg: "bg-orange-50", fg: "text-orange-700" },
  "alt-text": { bg: "bg-emerald-50", fg: "text-emerald-700" },
  enhance: { bg: "bg-brand-50", fg: "text-brand-700" },
  prompts: { bg: "bg-indigo-50", fg: "text-indigo-700" },
  utilities: { bg: "bg-slate-100", fg: "text-slate-700" },
  games: { bg: "bg-lime-50", fg: "text-lime-700" },
  stickers: { bg: "bg-rose-50", fg: "text-rose-700" },
  identify: { bg: "bg-blue-50", fg: "text-blue-700" },
  names: { bg: "bg-rose-50", fg: "text-rose-700" },
};

export function getToolIconColors(categorySlug: string): { bg: string; fg: string } {
  return CATEGORY_COLORS[categorySlug] || { bg: "bg-slate-100", fg: "text-slate-700" };
}

/** Vibe id → icon name. Used by caption / bio / meme pickers. */
export const VIBE_ICONS: Record<string, string> = {
  aesthetic: "Flower",
  funny: "Smiley",
  romantic: "Heart",
  savage: "Fire",
  professional: "Briefcase",
  inspirational: "Sun",
  edgy: "Lightning",
  cute: "Star",
  mixed: "Shuffle",
  relatable: "UsersThree",
  wholesome: "HandHeart",
  gen_z: "DeviceMobile",
};

export function VibeIcon({ id, className }: { id: string; className?: string }) {
  return <Icon name={VIBE_ICONS[id] ?? "Sparkle"} size="1.1em" className={className} />;
}

export function UploadIcon({ className }: { className?: string }) {
  return <Icon name="UploadSimple" size="1.6em" className={className} />;
}

/** Brand square with the upload icon. Use inside drop zones. */
export function UploadAffordance() {
  return (
    <div className="mx-auto mb-3 w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center">
      <UploadIcon />
    </div>
  );
}
