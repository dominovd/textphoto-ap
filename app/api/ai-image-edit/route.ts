import { NextResponse } from "next/server";
import { noteTopic, withUsage } from "@/lib/usage";
import { promptTopic } from "@/lib/prompt-topic";
import { publicErrorResponse } from "@/lib/api-error";
import { validateImage } from "@/lib/ai";
import { closestAspect, editImageWithPrompt } from "@/lib/fal";
import { checkImageGenRateLimit, getClientIp } from "@/lib/ratelimit";
import { editRegionBlocked, REGION_BLOCKED_MESSAGE } from "@/lib/geo";

export const runtime = "nodejs";
export const maxDuration = 90; // EDIT_DEADLINE_MS in lib/fal.ts must stay below this

const MAX_PROMPT = 500;
const TWO_PHOTOS =
  "The first image is the main subject. The second image is the scene. Put the subject from the first image into the second image, keep the scene, its light and camera angle as they are, and do not copy the background of the first image.";
const ALLOWED_ASPECT: ReadonlyArray<"1:1" | "16:9" | "9:16" | "4:3" | "3:4"> = [
  "1:1",
  "16:9",
  "9:16",
  "4:3",
  "3:4",
];

export const POST = withUsage("ai-image-edit", async function POST(req: Request) {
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
    const prompt = String(form.get("prompt") || "")
      .trim()
      .slice(0, MAX_PROMPT);
    const aspectRaw = String(form.get("aspectRatio") || "").trim();
    const aspectRatio = ALLOWED_ASPECT.find((a) => a === aspectRaw);

    validateImage(file);
    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt is required (describe the edit you want)" },
        { status: 400 },
      );
    }

    noteTopic(form.get("background") ? "own_background" : promptTopic(prompt));

    // Optional second photo: the scene to put the subject into.
    const extra = form.get("background");
    const background = extra instanceof File && extra.size > 0 ? extra : undefined;
    if (background) validateImage(background);

    const start = Date.now();
    const { resultUrl, provider } = await editImageWithPrompt(
      file,
      background ? `${TWO_PHOTOS} ${prompt}` : prompt,
      aspectRatio ?? (background ? await closestAspect(background) : undefined),
      background,
    );
    const ms = Date.now() - start;
    // One line per paid generation: count providers with a log search for "[gen]".
    console.log(`[gen] tool=ai-image-edit provider=${provider} ms=${ms}`);

    return NextResponse.json({
      url: resultUrl,
      provider,
      ms,
      remaining: limit.remaining,
    });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("/api/ai-image-edit error:", err);
    return publicErrorResponse(err);
  }
});
