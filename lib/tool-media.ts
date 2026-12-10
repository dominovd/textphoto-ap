import MEDIA from "@/content/tool-media.json";

/**
 * Example images for tool pages, built from public/tools/<slug>/ by
 * scripts/gen-tool-media.mjs. Every "after" is a real output of the tool
 * (see prompt.txt in the same folder).
 */

export type MediaPair = { before: string; after: string; prompt?: string; styleId?: string };
export type MediaSingle = { src: string; prompt?: string; styleId?: string };
export type MediaItem = MediaPair | MediaSingle;
export type ToolMedia = { main?: MediaItem; cases?: MediaItem[]; examples?: string[] };

const DATA = MEDIA as Record<string, ToolMedia>;

export function getToolMedia(slug: string): ToolMedia | undefined {
  return DATA[slug];
}

export function isPair(m: MediaItem): m is MediaPair {
  return "before" in m;
}
