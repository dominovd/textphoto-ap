import { NextResponse } from "next/server";
import { withUsage } from "@/lib/usage";
import { publicErrorResponse } from "@/lib/api-error";
import { validateImage } from "@/lib/ai";
import { removeBackground } from "@/lib/fal";
import { checkRateLimit, getClientIp } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60; // bg removal can take 2-30 sec depending on tier

export const POST = withUsage("bg-remove", async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = await checkRateLimit(ip, "bg-remove");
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

    const start = Date.now();
    const { resultUrl, provider } = await removeBackground(file);
    const ms = Date.now() - start;

    return NextResponse.json({
      url: resultUrl,
      provider,
      ms,
      remaining: limit.remaining,
    });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("/api/bg-remove error:", err);
    return publicErrorResponse(err);
  }
});
