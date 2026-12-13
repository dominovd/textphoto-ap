/**
 * Where Meta's Muse Image may be used (Meta Model API Geographic Use Policy,
 * last updated 2026-10-12): Muse Image is barred from India (§2.2), and no
 * Meta model may be offered to end users in the Restricted Territories (§3).
 *
 * When Muse is the primary edit model (IMAGE_EDIT_MODEL=muse), visitors from
 * these places don't get the AI editor at all (owner's decision: they bring
 * little or no ad revenue and the fallback models cost 3–4× more).
 *
 * Country comes from Vercel's `x-vercel-ip-country` (ISO 3166-1 alpha-2) and
 * region from `x-vercel-ip-country-region` (ISO 3166-2 subdivision, no prefix).
 */

const MUSE_BLOCKED_COUNTRIES = new Set([
  "IN", // Muse Image specifically (§2.2)
  // Restricted Territories (§3)
  "AF", "BY", "KH", "CN", "HK", "MO", "CU", "ER", "ET", "HT", "IR", "IQ",
  "LY", "MM", "NI", "KP", "PK", "RU", "SO", "SY", "VE", "EH",
]);

// Crimea (UA-43), Sevastopol (UA-40), Donetsk (UA-14), Luhansk (UA-09)
const MUSE_BLOCKED_UA_REGIONS = new Set(["43", "40", "14", "09"]);

export function visitorCountry(req: Request): { country: string; region: string } {
  return {
    country: (req.headers.get("x-vercel-ip-country") || "").toUpperCase(),
    region: (req.headers.get("x-vercel-ip-country-region") || "").toUpperCase(),
  };
}

export function museAllowedFor(req: Request): boolean {
  const { country, region } = visitorCountry(req);
  if (!country) return true; // local dev / unknown — Vercel always sets it in prod
  if (MUSE_BLOCKED_COUNTRIES.has(country)) return false;
  if (country === "UA" && MUSE_BLOCKED_UA_REGIONS.has(region)) return false;
  return true;
}

/** True when the AI edit tools must be refused for this visitor (Muse mode only). */
export function editRegionBlocked(req: Request): boolean {
  return process.env.IMAGE_EDIT_MODEL === "muse" && !museAllowedFor(req);
}

/** Same rule for the AI text effect tools when they run on Muse (TEXT_IMAGE_MODEL=muse). */
export function textImageRegionBlocked(req: Request): boolean {
  return process.env.TEXT_IMAGE_MODEL === "muse" && !museAllowedFor(req);
}

export const TEXT_REGION_BLOCKED_MESSAGE =
  "AI text effects aren't available in your region yet. Try our free neon and fire text instead.";

export const REGION_BLOCKED_MESSAGE =
  "AI photo editing isn't available in your region yet. Try our free text effects and photo tools instead.";
