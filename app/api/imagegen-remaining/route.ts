import { NextResponse } from "next/server";
import { getClientIp, getImageGenRemaining } from "@/lib/ratelimit";
import { editRegionBlocked, textImageRegionBlocked } from "@/lib/geo";

export const dynamic = "force-dynamic";

/** Free AI image generations left for the caller. Reads only, never consumes. */
export async function GET(req: Request) {
  const ip = getClientIp(req);
  // Lets the AI edit tools show the "not in your region" panel up front.
  const regionBlocked = editRegionBlocked(req);
  const textRegionBlocked = textImageRegionBlocked(req);
  try {
    const r = await getImageGenRemaining(ip);
    const base = r ?? { daily: 3, hourly: 1, dailyMax: 3, hourlyMax: 1, nextAt: 0 };
    return NextResponse.json({ ...base, regionBlocked, textRegionBlocked }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("/api/imagegen-remaining error:", err);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
