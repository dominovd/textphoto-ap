import { NextResponse } from "next/server";
import { REGION_BLOCKED_MESSAGE } from "./geo";

/**
 * Turn an internal error (provider message, stack, "Forbidden", "User is locked",
 * Redis/R2 details…) into a short message that is safe and useful to show users.
 * The full error must be logged by the caller BEFORE calling this.
 */
export function publicErrorResponse(err: unknown): NextResponse {
  const raw = err instanceof Error ? err.message : String(err ?? "");

  if (/nsfw|safety|content.?polic|flagged|inappropriate/i.test(raw)) {
    return NextResponse.json(
      {
        error:
          "This image was blocked by our safety filter. Please try a different photo.",
        code: "content_blocked",
      },
      { status: 422 },
    );
  }

  if (/region unavailable/i.test(raw)) {
    return NextResponse.json(
      { error: REGION_BLOCKED_MESSAGE, code: "region_unavailable" },
      { status: 451 },
    );
  }

  if (/unsupported image/i.test(raw)) {
    return NextResponse.json(
      {
        error:
          "We couldn't read this image. Please upload a JPG, PNG or WebP photo (up to 10 MB).",
        code: "image_unsupported",
      },
      { status: 422 },
    );
  }

  if (/time.?out|timed out|ETIMEDOUT|aborted/i.test(raw)) {
    return NextResponse.json(
      {
        error:
          "This took too long to process. Please try again — a smaller image usually helps.",
        code: "timeout",
      },
      { status: 504 },
    );
  }

  return NextResponse.json(
    {
      error:
        "Our AI service is temporarily unavailable. Please try again in a minute.",
      code: "service_unavailable",
    },
    { status: 503 },
  );
}
