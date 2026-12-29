import { NextResponse } from "next/server";
import { withUsage } from "@/lib/usage";
import { publicErrorResponse } from "@/lib/api-error";
import { validateImage } from "@/lib/ai";
import { cartoonize } from "@/lib/fal";
import { checkImageGenRateLimit, getClientIp } from "@/lib/ratelimit";
import { editRegionBlocked, REGION_BLOCKED_MESSAGE } from "@/lib/geo";

export const runtime = "nodejs";
export const maxDuration = 90; // EDIT_DEADLINE_MS in lib/fal.ts must stay below this

export const POST = withUsage("cartoon", async function POST(req: Request) {
  // Same region rule as the editor, checked before the limit so nothing is spent.
  if (editRegionBlocked(req)) {
    return NextResponse.json({ error: REGION_BLOCKED_MESSAGE, code: "region_unavailable" }, { status: 451 });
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
    validateImage(file);

    const start = Date.now();
    const { resultUrl, provider } = await cartoonize(file);
    const ms = Date.now() - start;
    console.log(`[gen] tool=cartoon provider=${provider} ms=${ms}`);

    return NextResponse.json({
      url: resultUrl,
      provider,
      ms,
      remaining: limit.remaining,
    });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("/api/cartoon error:", err);
    return publicErrorResponse(err);
  }
});
