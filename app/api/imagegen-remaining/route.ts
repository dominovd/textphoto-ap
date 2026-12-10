import { NextResponse } from "next/server";
import { getClientIp, getImageGenRemaining } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** Free AI image generations left for the caller. Reads only, never consumes. */
export async function GET(req: Request) {
  const ip = getClientIp(req);
  try {
    const r = await getImageGenRemaining(ip);
    return NextResponse.json(r ?? { daily: 3, hourly: 1, dailyMax: 3, hourlyMax: 1, nextAt: 0 }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("/api/imagegen-remaining error:", err);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
