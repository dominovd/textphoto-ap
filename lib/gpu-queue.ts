import { randomUUID } from "node:crypto";
import { presignR2, r2Configured } from "./r2";

/**
 * Tier-0 provider: textphoto GPU worker on the shared Vast.ai box
 * (see gpu-worker/README.md). Pull model over textphoto's own Upstash:
 *
 *   site: upload input → R2 (presigned PUT)
 *         HSET job {op, input_url, output_put_url, status=queued}; LPUSH queue
 *         BRPOP done:{id} up to GPU_WAIT_SECONDS
 *   worker: BRPOP queue → process → PUT result to R2 → LPUSH done:{id}
 *
 * Any problem (flag off, no heartbeat, op not advertised, timeout, error)
 * throws, and the caller falls back to fal/Replicate as before.
 *
 * Env: GPU_WORKER_ENABLED=1, GPU_QUEUE_REDIS_REST_URL/TOKEN, R2_* (lib/r2.ts)
 *
 * The queue lives in a DEDICATED Upstash database (GPU_QUEUE_*), separate from
 * the site's rate-limit/share Redis (UPSTASH_*) and from mictoo's database.
 * There is deliberately no fallback to UPSTASH_* — a missing var just keeps
 * the GPU tier off.
 */

const QUEUE_REDIS_URL = () => process.env.GPU_QUEUE_REDIS_REST_URL;
const QUEUE_REDIS_TOKEN = () => process.env.GPU_QUEUE_REDIS_REST_TOKEN;

export type GpuOp = "bg-remove" | "upscale" | "colorize" | "cartoon";

// Keys must match gpu-worker/textphoto_worker.py
const QUEUE_KEY = "tp:gpu:queue";
const HEARTBEAT_KEY = "tp:gpu:heartbeat";
const jobKey = (id: string) => `tp:gpu:job:${id}`;
const doneKey = (id: string) => `tp:gpu:done:${id}`;

const GPU_WAIT_SECONDS = 20; // routes have maxDuration 60 → room for fallback
const HEARTBEAT_MAX_AGE_MS = 90_000;
const RESULT_URL_TTL_SECONDS = 6 * 3600;

export function gpuEnabled(): boolean {
  return (
    process.env.GPU_WORKER_ENABLED === "1" &&
    r2Configured() &&
    Boolean(QUEUE_REDIS_URL() && QUEUE_REDIS_TOKEN())
  );
}

/** Raw Upstash REST command (the JS client has no BRPOP). */
async function redisCmd(
  args: Array<string | number>,
  timeoutMs = 10_000,
): Promise<unknown> {
  const res = await fetch(QUEUE_REDIS_URL()!, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${QUEUE_REDIS_TOKEN()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args.map(String)),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = (await res.json()) as { result?: unknown; error?: string };
  if (!res.ok || data.error) {
    throw new Error(`redis ${args[0]}: ${data.error ?? res.status}`);
  }
  return data.result;
}

async function hgetall(key: string): Promise<Record<string, string>> {
  const flat = ((await redisCmd(["HGETALL", key])) as string[] | null) ?? [];
  const out: Record<string, string> = {};
  for (let i = 0; i + 1 < flat.length; i += 2) out[flat[i]] = flat[i + 1];
  return out;
}

async function workerSupports(op: GpuOp): Promise<boolean> {
  const raw = (await redisCmd(["GET", HEARTBEAT_KEY])) as string | null;
  if (!raw) return false;
  try {
    const hb = JSON.parse(raw) as { ts: number; ops: string[] };
    return Date.now() - hb.ts < HEARTBEAT_MAX_AGE_MS && hb.ops.includes(op);
  } catch {
    return false;
  }
}

function extFor(file: File): string {
  if (file.type === "image/jpeg") return "jpg";
  if (file.type === "image/webp") return "webp";
  return "png";
}

/** Run an op on the GPU worker. Returns a presigned R2 GET url of the result. */
export async function runOnGpu(
  op: GpuOp,
  file: File,
  params: Record<string, unknown> = {},
): Promise<string> {
  if (!gpuEnabled()) throw new Error("gpu disabled");
  if (!(await workerSupports(op))) throw new Error(`gpu worker offline or no ${op}`);

  const id = randomUUID();
  const inKey = `tmp/gpu-in/${id}.${extFor(file)}`;
  const outKey = `tmp/gpu-out/${id}.png`;

  const up = await fetch(presignR2("PUT", inKey, 600), {
    method: "PUT",
    body: Buffer.from(await file.arrayBuffer()),
    headers: { "Content-Type": file.type || "image/png" },
  });
  if (!up.ok) throw new Error(`r2 upload ${up.status}`);

  await redisCmd([
    "HSET", jobKey(id),
    "op", op,
    "status", "queued",
    "params", JSON.stringify(params),
    "input_url", presignR2("GET", inKey, 900),
    "output_put_url", presignR2("PUT", outKey, 900),
    "created", Date.now(),
  ]);
  await redisCmd(["EXPIRE", jobKey(id), 3600]);
  await redisCmd(["LPUSH", QUEUE_KEY, id]);

  const signalled = await redisCmd(
    ["BRPOP", doneKey(id), GPU_WAIT_SECONDS],
    (GPU_WAIT_SECONDS + 10) * 1000,
  );
  const job = await hgetall(jobKey(id));

  if (job.status === "done") {
    return presignR2("GET", outKey, RESULT_URL_TTL_SECONDS);
  }
  if (!signalled && job.status === "queued") {
    // Tell the worker not to bother — we're falling back now.
    await redisCmd(["HSET", jobKey(id), "status", "abandoned"]).catch(() => {});
    throw new Error("gpu timeout (still queued)");
  }
  throw new Error(`gpu ${job.status ?? "unknown"}: ${job.error ?? "no result"}`);
}
