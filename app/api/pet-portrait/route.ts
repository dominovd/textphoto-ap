import { NextResponse } from "next/server";
import { withUsage } from "@/lib/usage";
import { publicErrorResponse } from "@/lib/api-error";
import { validateImage } from "@/lib/ai";
import { petPortrait } from "@/lib/fal";
import { checkImageGenRateLimit, getClientIp } from "@/lib/ratelimit";
import { editRegionBlocked, REGION_BLOCKED_MESSAGE } from "@/lib/geo";
import { getPetStyle, buildPetPrompt } from "@/lib/pet-portrait-styles";

export const runtime = "nodejs";
// Nano Banana edit typically 5-15s but cold starts can push it past 30s
export const maxDuration = 90; // EDIT_DEADLINE_MS in lib/fal.ts must stay below this

export const POST = withUsage("pet-portrait", async function POST(req: Request) {
  // Muse mode: no AI editing for India + Meta's Restricted Territories (lib/geo.ts).
  // Checked before the rate limit so a refused request doesn't burn a credit.
  if (editRegionBlocked(req)) {
    return NextResponse.json(
      { error: REGION_BLOCKED_MESSAGE, code: "region_unavailable" },
      { status: 451 },
    );
  }

  const ip = getClientIp(req);
  const limit = await checkImageGenRateLimit(ip);
  if (!limit.ok) {
    return NextResponse.json(
      { error: limit.error, reason: limit.reason },
      {
        status: limit.status,
        headers: { "Retry-After": String(limit.retryAfter) },
      },
    );
  }

  try {
    const form = await req.formData();
    const file = form.get("image") as File | null;
    const styleId = String(form.get("styleId") || "").trim();
    const customNotes = String(form.get("customNotes") || "")
      .trim()
      .slice(0, 200);

    validateImage(file);

    const style = getPetStyle(styleId);
    if (!style) {
      return NextResponse.json(
        { error: "Unknown style" },
        { status: 400 },
      );
    }

    const prompt = buildPetPrompt(style, customNotes);

    const start = Date.now();
    const { resultUrl, provider } = await petPortrait(file, prompt);
    const ms = Date.now() - start;
    // One line per paid generation: count providers with a log search for "[gen]".
    console.log(`[gen] tool=pet-portrait provider=${provider} ms=${ms}`);

    return NextResponse.json({
      url: resultUrl,
      provider,
      style: style.id,
      ms,
      remaining: limit.remaining,
    });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("/api/pet-portrait error:", err);
    return publicErrorResponse(err);
  }
});
