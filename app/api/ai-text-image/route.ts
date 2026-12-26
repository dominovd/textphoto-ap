import { NextResponse } from "next/server";
import { withUsage } from "@/lib/usage";
import { publicErrorResponse } from "@/lib/api-error";
import { aiTextImage } from "@/lib/fal";
import { checkImageGenRateLimit, getClientIp } from "@/lib/ratelimit";
import { textImageRegionBlocked, TEXT_REGION_BLOCKED_MESSAGE } from "@/lib/geo";
import { getStyle, buildPrompt } from "@/lib/text-effect-styles";

export const runtime = "nodejs";
export const maxDuration = 90; // EDIT_DEADLINE_MS in lib/fal.ts must stay below this

export const POST = withUsage("ai-text-image", async function POST(req: Request) {
  // Muse mode: no AI text effects for India + Meta's Restricted Territories (lib/geo.ts).
  if (textImageRegionBlocked(req)) {
    return NextResponse.json(
      { error: TEXT_REGION_BLOCKED_MESSAGE, code: "region_unavailable" },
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
    const body = await req.json().catch(() => ({}));
    const text = String(body.text || "").trim().slice(0, 32);
    const styleId = String(body.styleId || "");

    if (!text) {
      return NextResponse.json(
        { error: "Text is required" },
        { status: 400 },
      );
    }
    const style = getStyle(styleId);
    if (!style) {
      return NextResponse.json(
        { error: "Unknown style" },
        { status: 400 },
      );
    }

    const prompt = buildPrompt(style, text);

    const start = Date.now();
    const { resultUrl, provider } = await aiTextImage(
      prompt,
      style.aspectRatio || "16:9",
    );
    const ms = Date.now() - start;
    // One line per paid generation: count providers with a log search for "[gen]".
    console.log(`[gen] tool=ai-text-image provider=${provider} ms=${ms}`);

    return NextResponse.json({
      url: resultUrl,
      provider,
      style: style.id,
      text,
      ms,
      remaining: limit.remaining,
    });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("/api/ai-text-image error:", err);
    return publicErrorResponse(err);
  }
});
