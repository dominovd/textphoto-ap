import { NextResponse } from "next/server";
import { withUsage } from "@/lib/usage";
import { publicErrorResponse } from "@/lib/api-error";
import { validateImage } from "@/lib/ai";
import { upscale } from "@/lib/fal";
import { checkRateLimit, getClientIp } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60;

export const POST = withUsage("upscale", async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = await checkRateLimit(ip, "upscale");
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
    validateImage(file);

    const scaleRaw = form.get("scale");
    const scale: 2 | 4 = scaleRaw === "4" ? 4 : 2;

    const start = Date.now();
    const { resultUrl, provider } = await upscale(file, scale);
    const ms = Date.now() - start;

    return NextResponse.json({
      url: resultUrl,
      provider,
      scale,
      ms,
      remaining: limit.remaining,
    });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("/api/upscale error:", err);
    return publicErrorResponse(err);
  }
});
