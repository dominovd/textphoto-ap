import { fal } from "@fal-ai/client";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { presignR2, r2Configured } from "./r2";
import { noteProvider, noteReason } from "./usage";
import { promptClass } from "./prompt-class";
import { gpuEnabled, runOnGpu, type GpuOp } from "./gpu-queue";

/**
 * Tier 0: our own GPU worker (Vast.ai). Returns null when it's off/offline/
 * failed so the caller continues with the paid providers as before.
 */
async function tryGpu(
  op: GpuOp,
  file: File,
  params: Record<string, unknown> = {},
): Promise<string | null> {
  if (!gpuEnabled()) return null;
  try {
    return await runOnGpu(op, file, params);
  } catch (e) {
    console.warn(`[gpu] ${op} skipped: ${e instanceof Error ? e.message : e}`);
    return null;
  }
}

// =============================================================================
// Image-to-image AI provider — fal.ai primary, Replicate fallback
// =============================================================================
//
// Why fal.ai primary:
//   - Cheapest per-call pricing for popular image-to-image models (~$0.001 for rembg)
//   - Fast cold starts (2-5 sec vs Replicate's 10-30 sec)
//   - Modern SDK with sync `subscribe()` API
//
// Why Replicate fallback:
//   - Wider model catalog and longer track record
//   - Direct HTTP API (no SDK dep needed — just fetch + token)
//   - Resilience if fal.ai has an outage
// =============================================================================

let falConfigured = false;

function ensureFal() {
  if (falConfigured) return;
  if (!process.env.FAL_KEY) {
    throw new Error(
      "FAL_KEY env var is not set. Get one at https://fal.ai/dashboard/keys",
    );
  }
  fal.config({ credentials: process.env.FAL_KEY });
  falConfigured = true;
}

// -----------------------------------------------------------------------------
// Background remove — fal.ai primary
// -----------------------------------------------------------------------------

async function falRemoveBackground(file: File): Promise<string> {
  ensureFal();
  // Upload image to fal storage first — supports larger files than data URLs
  const imageUrl = await fal.storage.upload(file);

  const result = await fal.subscribe("fal-ai/imageutils/rembg", {
    input: { image_url: imageUrl },
    logs: false,
  });

  const data = result.data as { image?: { url: string } } | undefined;
  if (!data?.image?.url) {
    throw new Error("fal.ai returned no image URL");
  }
  return data.image.url;
}

// -----------------------------------------------------------------------------
// Background remove — Replicate fallback
// -----------------------------------------------------------------------------

async function replicateRemoveBackground(file: File): Promise<string> {
  if (!process.env.REPLICATE_API_TOKEN) {
    throw new Error("REPLICATE_API_TOKEN env var is not set");
  }

  // Convert file to base64 data URL for Replicate input
  const buf = Buffer.from(await file.arrayBuffer());
  const mediaType = file.type || "image/png";
  const dataUrl = `data:${mediaType};base64,${buf.toString("base64")}`;

  // Create prediction
  const create = await fetch(
    "https://api.replicate.com/v1/models/851-labs/background-remover/predictions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
        Prefer: "wait", // try to wait inline if possible (up to 60s)
      },
      body: JSON.stringify({
        input: { image: dataUrl, format: "png" },
      }),
    },
  );

  if (!create.ok) {
    const err = await create.text();
    throw new Error(`Replicate create failed: ${create.status} ${err}`);
  }

  let prediction = (await create.json()) as {
    id: string;
    status: string;
    output: string | string[] | null;
    error?: string;
    urls?: { get: string };
  };

  // If not done inline, poll for completion (max ~30s for rembg)
  const deadline = Date.now() + 30_000;
  while (
    (prediction.status === "starting" || prediction.status === "processing") &&
    Date.now() < deadline
  ) {
    await new Promise((r) => setTimeout(r, 1000));
    if (!prediction.urls?.get) break;
    const poll = await fetch(prediction.urls.get, {
      headers: { Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}` },
    });
    prediction = await poll.json();
  }

  if (prediction.status !== "succeeded") {
    throw new Error(
      `Replicate prediction failed: ${prediction.status} ${prediction.error || ""}`,
    );
  }

  const output = prediction.output;
  if (typeof output === "string") return output;
  if (Array.isArray(output) && output[0]) return output[0];
  throw new Error("Replicate returned no output URL");
}

// -----------------------------------------------------------------------------
// Upscale — fal.ai primary (clarity-upscaler) + Replicate fallback (real-esrgan)
// -----------------------------------------------------------------------------

async function falUpscale(file: File, scale: 2 | 4): Promise<string> {
  ensureFal();
  const imageUrl = await fal.storage.upload(file);
  const result = await fal.subscribe("fal-ai/clarity-upscaler", {
    input: { image_url: imageUrl, upscale_factor: scale },
    logs: false,
  });
  const data = result.data as { image?: { url: string } } | undefined;
  if (!data?.image?.url) throw new Error("fal.ai returned no image URL");
  return data.image.url;
}

async function replicateUpscale(file: File, scale: 2 | 4): Promise<string> {
  if (!process.env.REPLICATE_API_TOKEN) {
    throw new Error("REPLICATE_API_TOKEN env var is not set");
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const mediaType = file.type || "image/png";
  const dataUrl = `data:${mediaType};base64,${buf.toString("base64")}`;

  const create = await fetch(
    "https://api.replicate.com/v1/models/nightmareai/real-esrgan/predictions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
        Prefer: "wait",
      },
      body: JSON.stringify({
        input: { image: dataUrl, scale, face_enhance: false },
      }),
    },
  );
  if (!create.ok) {
    throw new Error(`Replicate create failed: ${create.status} ${await create.text()}`);
  }
  let prediction = (await create.json()) as {
    status: string;
    output: string | string[] | null;
    error?: string;
    urls?: { get: string };
  };
  const deadline = Date.now() + 60_000;
  while (
    (prediction.status === "starting" || prediction.status === "processing") &&
    Date.now() < deadline
  ) {
    await new Promise((r) => setTimeout(r, 1500));
    if (!prediction.urls?.get) break;
    const poll = await fetch(prediction.urls.get, {
      headers: { Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}` },
    });
    prediction = await poll.json();
  }
  if (prediction.status !== "succeeded") {
    throw new Error(`Replicate prediction failed: ${prediction.status} ${prediction.error || ""}`);
  }
  const output = prediction.output;
  if (typeof output === "string") return output;
  if (Array.isArray(output) && output[0]) return output[0];
  throw new Error("Replicate returned no output URL");
}

// -----------------------------------------------------------------------------
// Public API — 2-tier with automatic fallback
// -----------------------------------------------------------------------------

export async function removeBackground(file: File): Promise<{
  resultUrl: string;
  provider: "gpu" | "fal" | "replicate";
}> {
  // Tier 0: own GPU worker
  const gpuUrl = await tryGpu("bg-remove", file);
  if (gpuUrl) return { resultUrl: gpuUrl, provider: "gpu" };

  // Tier 1: fal.ai
  try {
    const url = await falRemoveBackground(file);
    return { resultUrl: url, provider: "fal" };
  } catch (err1) {
    const msg1 = err1 instanceof Error ? err1.message : String(err1);
    console.warn(`[fal] tier1 failed: ${msg1}`);
    // Tier 2: Replicate
    try {
      console.log("[fal] tier2 retry → Replicate");
      const url = await replicateRemoveBackground(file);
      return { resultUrl: url, provider: "replicate" };
    } catch (err2) {
      const msg2 = err2 instanceof Error ? err2.message : String(err2);
      console.error(`[fal] all tiers failed. tier2 error: ${msg2}`);
      throw err1;
    }
  }
}

export async function upscale(
  file: File,
  scale: 2 | 4 = 2,
): Promise<{ resultUrl: string; provider: "gpu" | "fal" | "replicate" }> {
  const gpuUrl = await tryGpu("upscale", file, { scale });
  if (gpuUrl) return { resultUrl: gpuUrl, provider: "gpu" };

  try {
    const url = await falUpscale(file, scale);
    return { resultUrl: url, provider: "fal" };
  } catch (err1) {
    const msg1 = err1 instanceof Error ? err1.message : String(err1);
    console.warn(`[fal] upscale tier1 failed: ${msg1}`);
    try {
      console.log("[fal] upscale tier2 retry → Replicate");
      const url = await replicateUpscale(file, scale);
      return { resultUrl: url, provider: "replicate" };
    } catch (err2) {
      console.error(`[fal] upscale all tiers failed:`, err2);
      throw err1;
    }
  }
}

// -----------------------------------------------------------------------------
// Generic Replicate prediction runner (for tools without fal.ai alternative)
// -----------------------------------------------------------------------------

async function runReplicate(
  modelPath: string, // e.g. "arielreplicate/deoldify_image"
  input: Record<string, unknown>,
  timeoutMs = 60_000,
): Promise<string> {
  if (!process.env.REPLICATE_API_TOKEN) {
    throw new Error("REPLICATE_API_TOKEN env var is not set");
  }
  const create = await fetch(
    `https://api.replicate.com/v1/models/${modelPath}/predictions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
        Prefer: "wait",
      },
      body: JSON.stringify({ input }),
    },
  );
  if (!create.ok) {
    throw new Error(
      `Replicate create failed: ${create.status} ${await create.text()}`,
    );
  }
  let prediction = (await create.json()) as {
    status: string;
    output: string | string[] | null;
    error?: string;
    urls?: { get: string };
  };
  const deadline = Date.now() + timeoutMs;
  while (
    (prediction.status === "starting" || prediction.status === "processing") &&
    Date.now() < deadline
  ) {
    await new Promise((r) => setTimeout(r, 1500));
    if (!prediction.urls?.get) break;
    const poll = await fetch(prediction.urls.get, {
      headers: { Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}` },
    });
    prediction = await poll.json();
  }
  if (prediction.status !== "succeeded") {
    throw new Error(
      `Replicate prediction failed: ${prediction.status} ${prediction.error || ""}`,
    );
  }
  const output = prediction.output;
  if (typeof output === "string") return output;
  if (Array.isArray(output) && output[0]) return output[0];
  throw new Error("Replicate returned no output URL");
}

async function fileToDataUrl(file: File): Promise<string> {
  const buf = Buffer.from(await file.arrayBuffer());
  const mediaType = file.type || "image/png";
  return `data:${mediaType};base64,${buf.toString("base64")}`;
}

// -----------------------------------------------------------------------------
// AI text-to-image — Nano Banana primary (Google Gemini 2.5 Flash Image)
// -----------------------------------------------------------------------------
// Nano Banana is the best-in-class for rendering specific text inside images.
// Fallback to Ideogram v3 (also strong text) on errors.

type AspectRatio = "1:1" | "16:9" | "9:16" | "4:3" | "3:4";

async function falNanoBanana(
  prompt: string,
  aspectRatio: AspectRatio,
): Promise<string> {
  ensureFal();
  const result = await fal.subscribe("fal-ai/nano-banana", {
    input: {
      prompt,
      aspect_ratio: aspectRatio,
      num_images: 1,
    },
    logs: false,
  });
  const data = result.data as
    | { images?: Array<{ url: string }>; image?: { url: string } }
    | undefined;
  const url = data?.images?.[0]?.url || data?.image?.url;
  if (!url) throw new Error("Nano Banana returned no image");
  return url;
}

// Ideogram v3 uses a string enum for image_size, not aspect_ratio
type IdeogramImageSize =
  | "square_hd"
  | "square"
  | "portrait_4_3"
  | "portrait_16_9"
  | "landscape_4_3"
  | "landscape_16_9";

function aspectToIdeogramSize(ar: AspectRatio): IdeogramImageSize {
  switch (ar) {
    case "16:9":
      return "landscape_16_9";
    case "9:16":
      return "portrait_16_9";
    case "4:3":
      return "landscape_4_3";
    case "3:4":
      return "portrait_4_3";
    case "1:1":
    default:
      return "square_hd";
  }
}

async function falIdeogram(
  prompt: string,
  aspectRatio: AspectRatio,
): Promise<string> {
  ensureFal();
  const result = await fal.subscribe("fal-ai/ideogram/v3", {
    input: {
      prompt,
      image_size: aspectToIdeogramSize(aspectRatio),
      rendering_speed: "BALANCED",
    },
    logs: false,
  });
  const data = result.data as
    | { images?: Array<{ url: string }>; image?: { url: string } }
    | undefined;
  const url = data?.images?.[0]?.url || data?.image?.url;
  if (!url) throw new Error("Ideogram returned no image");
  return url;
}

/** Meta Muse Image text-to-image ($0.01). Helpers (MetaApiError, storeGenerated) are below. */
async function metaMuseGenerate(prompt: string, aspectRatio: AspectRatio): Promise<string> {
  const t0 = Date.now();
  try {
    return await metaMuseGenerateOnce(prompt, aspectRatio);
  } catch (err) {
    if (!shouldRetryMuse(err, t0)) throw err;
    console.warn(`[muse] text image retry after: ${describeFalError(err)}`);
    await new Promise((r) => setTimeout(r, 400));
    return metaMuseGenerateOnce(prompt, aspectRatio);
  }
}

async function metaMuseGenerateOnce(prompt: string, aspectRatio: AspectRatio): Promise<string> {
  const key = process.env.META_MODEL_API_KEY || process.env.MODEL_API_KEY;
  if (!key) throw new Error("META_MODEL_API_KEY is not set");
  const res = await fetch("https://api.meta.ai/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "muse-image-1.0", prompt, n: 1, size: MUSE_SIZE[aspectRatio] }),
    signal: AbortSignal.timeout(MUSE_TIMEOUT_MS),
  });
  const text = await res.text();
  if (!res.ok) throw new MetaApiError(res.status, text);
  const data = JSON.parse(text) as { data?: Array<{ b64_json?: string; url?: string }> };
  const item = data.data?.[0];
  if (item?.b64_json) return storeGenerated(Buffer.from(item.b64_json, "base64"));
  if (item?.url) return item.url;
  throw new Error("Muse Image returned no image");
}

export type TextImageProvider = "muse" | "nano-banana" | "ideogram";

/**
 * AI text effects. TEXT_IMAGE_MODEL=muse → Muse Image ($0.01) with Nano Banana
 * as fallback; otherwise Nano Banana → Ideogram v3 as before.
 * Geo limits for Muse → lib/geo.ts (textImageRegionBlocked).
 */
export async function aiTextImage(
  prompt: string,
  aspectRatio: AspectRatio = "16:9",
): Promise<{ resultUrl: string; provider: TextImageProvider }> {
  if (process.env.TEXT_IMAGE_MODEL === "muse") {
    const startedAt = Date.now();
    try {
      noteProvider("muse");
      return { resultUrl: await metaMuseGenerate(prompt, aspectRatio), provider: "muse" };
    } catch (err1) {
      const inputErr = inputErrorFrom(err1);
      if (inputErr) {
        console.warn(`[muse] text image rejected, no fallback: ${describeFalError(err1)}`);
        if (/content policy/.test(inputErr.message)) noteReason(promptClass(prompt));
        throw inputErr;
      }
      console.warn(`[muse] text image failed: ${describeFalError(err1)} → retry nano-banana`);
      try {
        noteProvider("nano-banana");
        const resultUrl = await withDeadline(
          falNanoBanana(prompt, aspectRatio),
          EDIT_DEADLINE_MS - (Date.now() - startedAt),
        );
        return { resultUrl, provider: "nano-banana" };
      } catch (err2) {
        console.error(`[fal] aiTextImage fallback failed: ${describeFalError(err2)}`);
        throw err1;
      }
    }
  }
  // Tier 1: Nano Banana (best text rendering, ~$0.039/img)
  try {
    const url = await falNanoBanana(prompt, aspectRatio);
    return { resultUrl: url, provider: "nano-banana" };
  } catch (err1) {
    const msg1 = err1 instanceof Error ? err1.message : String(err1);
    console.warn(`[fal] nano-banana failed: ${msg1}`);
    // Tier 2: Ideogram v3
    try {
      console.log("[fal] tier2 retry → Ideogram v3");
      const url = await falIdeogram(prompt, aspectRatio);
      return { resultUrl: url, provider: "ideogram" };
    } catch (err2) {
      console.error("[fal] aiTextImage all tiers failed:", err2);
      throw err1;
    }
  }
}

// -----------------------------------------------------------------------------
// AI Pet Portrait — image-to-image via Nano Banana Edit
// -----------------------------------------------------------------------------
// Nano Banana (Gemini 2.5 Flash Image) supports image editing with reference
// images via the /edit endpoint. The pet's identity (breed, color, face) is
// preserved while the costume/scene from the prompt is composed around it.
//
// Endpoint: fal-ai/nano-banana/edit
// Input: { prompt, image_urls: string[], num_images?: 1 }
// Output: { images: [{ url }] }

async function falNanoBananaEdit(
  prompt: string,
  imageUrls: string[],
  aspectRatio?: AspectRatio,
): Promise<string> {
  ensureFal();
  // Only pass aspect_ratio when explicitly requested — Nano Banana preserves
  // source dimensions by default, which is usually what users want for edits.
  const input = {
    prompt,
    image_urls: imageUrls,
    num_images: 1,
    ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
  };
  const result = await fal.subscribe("fal-ai/nano-banana/edit", {
    input,
    logs: false,
  });
  const data = result.data as
    | { images?: Array<{ url: string }>; image?: { url: string } }
    | undefined;
  const url = data?.images?.[0]?.url || data?.image?.url;
  if (!url) throw new Error("Nano Banana Edit returned no image");
  return url;
}

// -----------------------------------------------------------------------------
// Seedream v4 Edit (ByteDance) — $0.03/image vs $0.0398 for Nano Banana.
// `auto_2K` keeps the source aspect ratio at ~2K resolution.
// -----------------------------------------------------------------------------

async function falSeedreamEdit(
  prompt: string,
  imageUrls: string[],
  aspectRatio?: AspectRatio,
): Promise<string> {
  ensureFal();
  const result = await fal.subscribe("fal-ai/bytedance/seedream/v4/edit", {
    input: {
      prompt,
      image_urls: imageUrls,
      num_images: 1,
      image_size: aspectRatio ? aspectToIdeogramSize(aspectRatio) : "auto_2K",
    },
    logs: false,
  });
  const data = result.data as
    | { images?: Array<{ url: string }>; image?: { url: string } }
    | undefined;
  const url = data?.images?.[0]?.url || data?.image?.url;
  if (!url) throw new Error("Seedream Edit returned no image");
  return url;
}

// -----------------------------------------------------------------------------
// Qwen-Image-Edit-2511 (Alibaba, Apache-2.0) — $0.03 per megapixel on fal.
// Output keeps the input size, so the input is capped at ~1 MP first:
// cost ≤ $0.03 per edit, usually ~$0.02–0.03 (vs flat $0.0398 Nano Banana).
// Same open weights can later move to our own GPU without changing the API.
// -----------------------------------------------------------------------------

const QWEN_MAX_PIXELS = 1_048_576; // 1 MP

/** Downscale to ≤1 MP (keeps aspect, applies EXIF rotation). Small images pass through. */
async function capToOneMegapixel(file: File): Promise<Blob> {
  const input = Buffer.from(await file.arrayBuffer());
  const meta = await sharp(input).metadata();
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (!w || !h || w * h <= QWEN_MAX_PIXELS) return file;
  const k = Math.sqrt(QWEN_MAX_PIXELS / (w * h));
  const out = await sharp(input)
    .rotate()
    .resize(Math.floor(w * k), Math.floor(h * k))
    .jpeg({ quality: 92 })
    .toBuffer();
  return new Blob([new Uint8Array(out)], { type: "image/jpeg" });
}

async function falQwenEdit(
  prompt: string,
  imageUrls: string[],
  aspectRatio?: AspectRatio,
): Promise<string> {
  ensureFal();
  const result = await fal.subscribe("fal-ai/qwen-image-edit-2511", {
    input: {
      prompt,
      image_urls: imageUrls,
      num_images: 1,
      output_format: "jpeg",
      ...(aspectRatio ? { image_size: aspectToIdeogramSize(aspectRatio) } : {}),
    },
    logs: false,
  });
  const data = result.data as
    | { images?: Array<{ url: string }>; image?: { url: string } }
    | undefined;
  const url = data?.images?.[0]?.url || data?.image?.url;
  if (!url) throw new Error("Qwen Edit returned no image");
  return url;
}

// -----------------------------------------------------------------------------
// fal 422 details. fal puts the reason in err.body.detail[] ({type, loc, msg,
// categories}); err.message is only "Unprocessable Entity", which hid the cause
// in logs and made users see "service unavailable" for blocked or broken input.
// -----------------------------------------------------------------------------

type FalDetail = { type?: string; msg?: string; loc?: unknown; categories?: unknown };

function falDetails(err: unknown): FalDetail[] {
  const detail = (err as { body?: { detail?: unknown } } | null)?.body?.detail;
  return Array.isArray(detail) ? (detail as FalDetail[]) : [];
}

function describeFalError(err: unknown): string {
  if (err instanceof MetaApiError) return err.message;
  const msg = err instanceof Error ? err.message : String(err);
  const details = falDetails(err).map((d) => ({
    type: d.type,
    loc: d.loc,
    msg: typeof d.msg === "string" ? d.msg.slice(0, 160) : undefined,
    categories: d.categories,
  }));
  return details.length ? `${msg} ${JSON.stringify(details)}` : msg;
}

/** Same input fails on every model, so the fallback would only add latency. */
const INPUT_ERROR_TYPES = new Set([
  "content_policy_violation",
  "image_load_error",
  "unsupported_image_format",
  "image_too_large",
  "image_too_small",
  "file_too_large",
]);

/**
 * Re-throw a non-retryable input error with a message that
 * publicErrorResponse() maps to a clear user-facing 422.
 */
function inputErrorFrom(err: unknown): Error | null {
  if (err instanceof MetaApiError) {
    // Only a safety refusal skips the fallback; any other Meta error (unknown
    // size value, outage, timeout…) falls through to the next model.
    if (/safety|content.?policy|moderat|inappropriate/i.test(err.detail)) {
      return new Error("content policy: blocked by provider safety filter");
    }
    return null;
  }
  const types = falDetails(err).map((d) => d.type ?? "");
  if (types.includes("content_policy_violation")) {
    return new Error("content policy: blocked by provider safety filter");
  }
  const t = types.find((x) => INPUT_ERROR_TYPES.has(x));
  return t ? new Error(`unsupported image: ${t}`) : null;
}

// -----------------------------------------------------------------------------
// Meta Muse Image (muse-image-1.0) — flat $0.01 per edit, Meta Model API.
// OpenAI-compatible multipart /v1/images/edits, returns b64_json, which we put
// into R2 tmp/ (lifecycle 1 day) and hand out as a presigned GET (6h).
// Test 2026-12-13: 8/8 OK vs Nano Banana, face and pet identity kept, avg 16.6s
// (max 40.5s). Geo limits (India + Restricted Territories) → lib/geo.ts.
// Env: META_MODEL_API_KEY (or MODEL_API_KEY).
// -----------------------------------------------------------------------------

const MUSE_TIMEOUT_MS = 38_000; // leaves room for one fallback within maxDuration 60

const MUSE_SIZE: Record<AspectRatio, string> = {
  "1:1": "1024x1024",
  "16:9": "1536x864",
  "9:16": "864x1536",
  "4:3": "1536x1152",
  "3:4": "1152x1536",
};

/** Error shape for Meta failures, read by inputErrorFrom(). */
class MetaApiError extends Error {
  constructor(
    public status: number,
    public detail: string,
  ) {
    super(`Meta ${status}: ${detail.slice(0, 300)}`);
  }
}

function imageExt(buf: Buffer): { ext: string; type: string } {
  if (buf[0] === 0x89 && buf[1] === 0x50) return { ext: "png", type: "image/png" };
  if (buf[0] === 0xff && buf[1] === 0xd8) return { ext: "jpg", type: "image/jpeg" };
  if (buf.subarray(8, 12).toString() === "WEBP") return { ext: "webp", type: "image/webp" };
  return { ext: "png", type: "image/png" };
}

/** Store a generated image and return a URL the browser can show and download. */
async function storeGenerated(buf: Buffer): Promise<string> {
  const { ext, type } = imageExt(buf);
  if (!r2Configured()) return `data:${type};base64,${buf.toString("base64")}`;
  const key = `tmp/edit-out/${randomUUID()}.${ext}`;
  const put = await fetch(presignR2("PUT", key, 300), {
    method: "PUT",
    headers: { "content-type": type },
    body: new Uint8Array(buf),
  });
  if (!put.ok) throw new Error(`R2 put failed: ${put.status}`);
  return presignR2("GET", key, 6 * 3600);
}

/**
 * Prod 2026-12-13: Meta sometimes answers 404 model_not_found for a key that
 * works a minute later (3 of ~5 edits). One quick retry is far cheaper than a
 * $0.03 Seedream fallback. The retry also drops `size`, in case that value
 * is what Meta rejects for edits.
 */
function shouldRetryMuse(err: unknown, startedAt: number): boolean {
  return (
    err instanceof MetaApiError &&
    (err.status === 404 || err.status === 429 || err.status >= 500) &&
    Date.now() - startedAt < 12_000
  );
}

async function metaMuseEdit(
  files: File[],
  prompt: string,
  aspectRatio?: AspectRatio,
): Promise<string> {
  const t0 = Date.now();
  try {
    return await metaMuseEditOnce(files, prompt, aspectRatio);
  } catch (err) {
    if (!shouldRetryMuse(err, t0)) throw err;
    console.warn(`[muse] edit retry after: ${describeFalError(err)}`);
    await new Promise((r) => setTimeout(r, 400));
    return metaMuseEditOnce(files, prompt, undefined);
  }
}

async function metaMuseEditOnce(
  files: File[],
  prompt: string,
  aspectRatio?: AspectRatio,
): Promise<string> {
  const key = process.env.META_MODEL_API_KEY || process.env.MODEL_API_KEY;
  if (!key) throw new Error("META_MODEL_API_KEY is not set");
  const form = new FormData();
  form.append("model", "muse-image-1.0");
  form.append("prompt", prompt);
  form.append("n", "1");
  if (aspectRatio) form.append("size", MUSE_SIZE[aspectRatio]);
  // One photo goes as "image"; several need image[0], image[1]... ("image[]" is a 400).
  files.forEach((f, i) => form.append(files.length > 1 ? `image[${i}]` : "image", f, f.name || "input.png"));

  const res = await fetch("https://api.meta.ai/v1/images/edits", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(MUSE_TIMEOUT_MS),
  });
  const text = await res.text();
  if (!res.ok) throw new MetaApiError(res.status, text);
  const data = JSON.parse(text) as { data?: Array<{ b64_json?: string; url?: string }> };
  const item = data.data?.[0];
  if (item?.b64_json) return storeGenerated(Buffer.from(item.b64_json, "base64"));
  if (item?.url) return item.url;
  throw new Error("Muse Image returned no image");
}

export type EditProvider = "nano-banana-edit" | "seedream-edit" | "qwen-edit" | "muse-edit";

/**
 * Primary edit model is chosen by env IMAGE_EDIT_MODEL ("nano-banana" default,
 * or "seedream"). The other model is the automatic fallback, so switching
 * or rolling back needs only an env change + redeploy, no code edit.
 */
function editModelOrder(): EditProvider[] {
  switch (process.env.IMAGE_EDIT_MODEL) {
    case "seedream":
      return ["seedream-edit", "nano-banana-edit"];
    case "qwen":
      return ["qwen-edit", "nano-banana-edit"];
    case "muse":
      return ["muse-edit", "seedream-edit"];
    default:
      return ["nano-banana-edit", "seedream-edit"];
  }
}

async function runEditModel(
  provider: EditProvider,
  prompt: string,
  files: File[],
  falUrls: () => Promise<string[]>,
  aspectRatio?: AspectRatio,
): Promise<string> {
  noteProvider(provider);
  switch (provider) {
    case "muse-edit":
      return metaMuseEdit(files, prompt, aspectRatio);
    case "seedream-edit":
      return falSeedreamEdit(prompt, await falUrls(), aspectRatio);
    case "qwen-edit":
      return falQwenEdit(prompt, await falUrls(), aspectRatio);
    default:
      return falNanoBananaEdit(prompt, await falUrls(), aspectRatio);
  }
}

/**
 * Stop waiting before Vercel kills the function (maxDuration 90 s on the image
 * routes): a killed function can neither answer nor give the attempt back.
 */
const EDIT_DEADLINE_MS = 80_000;

function withDeadline<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("backup model timed out")), Math.max(1000, ms));
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

/**
 * Generic image-to-image edit: take any user photo + free-form prompt,
 * return transformed image URL. Primary model per IMAGE_EDIT_MODEL,
 * with the other fal model as fallback.
 *
 * Used by:
 *   - /api/pet-portrait (pet style preset + photo)
 *   - /api/ai-image-edit (free-form prompt + photo)
 */
export async function editImageWithPrompt(
  file: File,
  prompt: string,
  aspectRatio?: AspectRatio,
  /** Second photo: the scene to put the subject into. */
  background?: File,
): Promise<{ resultUrl: string; provider: EditProvider }> {
  const [primary, fallback] = editModelOrder();
  const startedAt = Date.now();
  const files = background ? [file, background] : [file];
  // fal models need the photo on fal.storage; upload lazily (Muse takes the file directly).
  let falUrlsPromise: Promise<string[]> | null = null;
  const falUrls = () => {
    if (!falUrlsPromise) {
      ensureFal();
      falUrlsPromise = Promise.all(
        // Qwen bills per megapixel, so cap the input at 1 MP when it is primary.
        files.map(async (f) => fal.storage.upload(primary === "qwen-edit" ? await capToOneMegapixel(f) : f)),
      );
    }
    return falUrlsPromise;
  };

  try {
    const resultUrl = await runEditModel(primary, prompt, files, falUrls, aspectRatio);
    return { resultUrl, provider: primary };
  } catch (err1) {
    const inputErr = inputErrorFrom(err1);
    if (inputErr) {
      console.warn(`[fal] ${primary} rejected input, no fallback: ${describeFalError(err1)}`);
      if (/content policy/.test(inputErr.message)) noteReason(promptClass(prompt));
      throw inputErr;
    }
    console.warn(`[fal] ${primary} failed: ${describeFalError(err1)} → retry ${fallback}`);
    try {
      const resultUrl = await withDeadline(
        runEditModel(fallback, prompt, files, falUrls, aspectRatio),
        EDIT_DEADLINE_MS - (Date.now() - startedAt),
      );
      return { resultUrl, provider: fallback };
    } catch (err2) {
      console.error(`[fal] edit all tiers failed: ${describeFalError(err2)}`);
      const inputErr2 = inputErrorFrom(err2);
      if (inputErr2 && /content policy/.test(inputErr2.message)) noteReason(promptClass(prompt));
      throw inputErr2 ?? err1;
    }
  }
}

const RATIOS: [AspectRatio, number][] = [["1:1", 1], ["16:9", 16 / 9], ["9:16", 9 / 16], ["4:3", 4 / 3], ["3:4", 3 / 4]];

/** The supported shape closest to a photo, so the result keeps the look of the scene. */
export async function closestAspect(file: File): Promise<AspectRatio | undefined> {
  try {
    const m = await sharp(Buffer.from(await file.arrayBuffer())).metadata();
    if (!m.width || !m.height) return undefined;
    const turned = (m.orientation ?? 1) >= 5; // EXIF: the camera was held sideways
    const ratio = turned ? m.height / m.width : m.width / m.height;
    const off = (r: number) => Math.abs(Math.log(r / ratio));
    return RATIOS.reduce((a, b) => (off(b[1]) < off(a[1]) ? b : a))[0];
  } catch {
    return undefined;
  }
}

/** Backwards-compatible alias kept so /api/pet-portrait keeps working. */
export const petPortrait = editImageWithPrompt;

// -----------------------------------------------------------------------------
// Colorize black-and-white photos — Replicate only (arielreplicate/deoldify)
// -----------------------------------------------------------------------------

export async function colorize(
  file: File,
): Promise<{ resultUrl: string; provider: "gpu" | "replicate" }> {
  const gpuUrl = await tryGpu("colorize", file);
  if (gpuUrl) return { resultUrl: gpuUrl, provider: "gpu" };

  const dataUrl = await fileToDataUrl(file);
  const url = await runReplicate(
    "arielreplicate/deoldify_image",
    { input_image: dataUrl, render_factor: 35 },
    90_000,
  );
  return { resultUrl: url, provider: "replicate" };
}

// -----------------------------------------------------------------------------
// Cartoonify photos: Muse Image since 2026-12-29, same route as the editor.
// AnimeGANv2 on our GPU looked like an oil painting, bent faces in a group
// photo and lost the text on a label (outputs/cartoon, 5 photos).
// -----------------------------------------------------------------------------

const CARTOON_PROMPT =
  "Redraw this photo as a clean modern cartoon illustration: bold even outlines, flat colors, simple two-tone shading, no photo texture and no paint strokes. Keep every person, animal and object, the faces, poses, clothes, colors and the composition. Keep any text exactly as written.";

export function cartoonize(file: File): Promise<{ resultUrl: string; provider: EditProvider }> {
  return editImageWithPrompt(file, CARTOON_PROMPT);
}
