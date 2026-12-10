"""
textphoto GPU worker — third worker on the shared Vast.ai box next to
mictoo-worker (Whisper) and stems-worker (vocalremover), which have priority.

Pull model, same as the mictoo workers: the site pushes a job id onto an
Upstash Redis list (textphoto's OWN database), this process BRPOPs it with a
~25 s block, runs it on the GPU and signals completion. No public port.

Storage is Cloudflare R2 via PRESIGNED URLs created by the site: the job
carries a GET url for the input and a PUT url for the result, so this worker
holds no storage credentials at all. Bucket lifecycle deletes tmp files.

Safety rules agreed for the shared GPU (see README.md):
  * secrets come ONLY from /vps-worker/textphoto.env with TEXTPHOTO_* names —
    never /etc/environment, never os.environ of other workers
    (the only secret is the Upstash token);
  * torch.cuda.set_per_process_memory_fraction(0.35) (~5.5 GB of 16 GB);
  * Real-ESRGAN runs tiled; input size is capped;
  * one job at a time, torch.cuda.empty_cache() after every job;
  * idle models are unloaded after IDLE_UNLOAD_SECONDS.

Supported ops (advertised in the heartbeat; the site only routes ops listed):
  bg-remove   BiRefNet (MIT)                       → RGBA PNG
  upscale     Real-ESRGAN x2/x4 (BSD) via spandrel → PNG (tiled)
  colorize    DDColor (Apache-2.0) via spandrel    → PNG   [only if probe passes]
  cartoon     AnimeGANv2 FacePortraitV2 (MIT, bryandlee port) → PNG [only if probe passes]
"""

from __future__ import annotations

import gc
import io
import json
import os
import sys
import threading
import time
import traceback
from pathlib import Path

import requests
from PIL import Image

# -----------------------------------------------------------------------------
# Config — read from our own env file only
# -----------------------------------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
ENV_FILE = Path(os.environ.get("TEXTPHOTO_ENV_FILE", BASE_DIR / "textphoto.env"))
MODELS_DIR = BASE_DIR / "models-textphoto"


def load_env_file(path: Path) -> dict[str, str]:
    """Parse KEY=VALUE lines. Values are NOT exported to os.environ, so nothing
    leaks into child processes or other workers."""
    cfg: dict[str, str] = {}
    if not path.exists():
        sys.exit(f"[textphoto] missing env file {path}")
    for raw in path.read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        cfg[key.strip()] = value.strip().strip('"').strip("'")
    return cfg


CFG = load_env_file(ENV_FILE)


def cfg(name: str, default: str | None = None) -> str:
    value = CFG.get(name, default)
    if value is None:
        sys.exit(f"[textphoto] {name} is not set in {ENV_FILE}")
    return value


REDIS_URL = cfg("TEXTPHOTO_UPSTASH_REDIS_REST_URL").rstrip("/")
REDIS_TOKEN = cfg("TEXTPHOTO_UPSTASH_REDIS_REST_TOKEN")

GPU_MEM_FRACTION = float(cfg("TEXTPHOTO_GPU_MEM_FRACTION", "0.35"))
BLOCK_SECONDS = int(cfg("TEXTPHOTO_BLOCK_SECONDS", "25"))
HEARTBEAT_SECONDS = int(cfg("TEXTPHOTO_HEARTBEAT_SECONDS", "30"))
IDLE_UNLOAD_SECONDS = int(cfg("TEXTPHOTO_IDLE_UNLOAD_SECONDS", "600"))
MAX_INPUT_BYTES = 15 * 1024 * 1024
MAX_UPSCALE_INPUT_SIDE = 2048   # agreed cap for the input's long side
MAX_UPSCALE_OUTPUT_SIDE = 4096  # x4 inputs are pre-shrunk to stay under this
UPSCALE_TILE = 256
UPSCALE_TILE_PAD = 16
BG_REMOVE_SIZE = 1024

# Redis keys — must match lib/gpu-queue.ts on the site
QUEUE_KEY = "tp:gpu:queue"
HEARTBEAT_KEY = "tp:gpu:heartbeat"
JOB_KEY = "tp:gpu:job:{}"
DONE_KEY = "tp:gpu:done:{}"
JOB_TTL_SECONDS = 3600
DONE_TTL_SECONDS = 120

HF_HOME = MODELS_DIR / "hf"
os.environ.setdefault("HF_HOME", str(HF_HOME))  # model cache only, not secrets


def log(msg: str) -> None:
    print(f"{time.strftime('%Y-%m-%d %H:%M:%S')} [textphoto] {msg}", flush=True)


# -----------------------------------------------------------------------------
# Upstash Redis via REST (raw commands, same approach as the mictoo worker)
# -----------------------------------------------------------------------------

_session = requests.Session()
_session.headers.update({"Authorization": f"Bearer {REDIS_TOKEN}"})


def redis(*args: str | int, timeout: float = 10):
    resp = _session.post(REDIS_URL, json=[str(a) for a in args], timeout=timeout)
    resp.raise_for_status()
    data = resp.json()
    if "error" in data:
        raise RuntimeError(f"redis {args[0]}: {data['error']}")
    return data.get("result")


def hgetall(key: str) -> dict[str, str]:
    flat = redis("HGETALL", key) or []
    return dict(zip(flat[0::2], flat[1::2]))


def hset(key: str, **fields: str) -> None:
    args: list[str] = ["HSET", key]
    for k, v in fields.items():
        args += [k, str(v)]
    redis(*args)


# -----------------------------------------------------------------------------
# R2 upload via the presigned PUT url the site put into the job
# -----------------------------------------------------------------------------

def put_presigned(url: str, data: bytes, content_type: str) -> None:
    resp = requests.put(url, data=data, headers={"Content-Type": content_type}, timeout=120)
    resp.raise_for_status()


# -----------------------------------------------------------------------------
# Torch / GPU setup — memory cap BEFORE any model is created
# -----------------------------------------------------------------------------

import torch  # noqa: E402

if not torch.cuda.is_available():
    sys.exit("[textphoto] CUDA not available")
DEVICE = torch.device("cuda:0")
torch.cuda.set_per_process_memory_fraction(GPU_MEM_FRACTION, 0)
torch.backends.cudnn.benchmark = False
log(f"GPU memory fraction capped at {GPU_MEM_FRACTION:.2f}")


# -----------------------------------------------------------------------------
# Lazy model registry with idle unload
# -----------------------------------------------------------------------------

_models: dict[str, object] = {}
_last_used: dict[str, float] = {}


def _touch(name: str) -> None:
    _last_used[name] = time.time()


def unload_idle_models(force: bool = False) -> None:
    now = time.time()
    for name in list(_models):
        if force or now - _last_used.get(name, 0) > IDLE_UNLOAD_SECONDS:
            _models.pop(name, None)
            _last_used.pop(name, None)
            log(f"unloaded model {name}")
    gc.collect()
    torch.cuda.empty_cache()


def get_birefnet():
    if "birefnet" not in _models:
        from transformers import AutoModelForImageSegmentation

        model = AutoModelForImageSegmentation.from_pretrained(
            "ZhengPeng7/BiRefNet", trust_remote_code=True, cache_dir=str(HF_HOME)
        )
        _models["birefnet"] = model.to(DEVICE).half().eval()
        log("loaded BiRefNet")
    _touch("birefnet")
    return _models["birefnet"]


_extra_arches_installed = False


def get_spandrel(name: str, filename: str):
    global _extra_arches_installed
    if name not in _models:
        from spandrel import ModelLoader

        if not _extra_arches_installed:
            try:  # registers DDColor and other non-core architectures
                import spandrel_extra_arches

                spandrel_extra_arches.install()
            except ImportError:
                pass
            _extra_arches_installed = True

        path = MODELS_DIR / filename
        descriptor = ModelLoader().load_from_file(str(path))
        descriptor.to(DEVICE).eval()
        if descriptor.supports_half:
            descriptor.half()
        _models[name] = descriptor
        log(f"loaded {name} ({filename})")
    _touch(name)
    return _models[name]


UPSCALE_WEIGHTS = {2: "RealESRGAN_x2plus.pth", 4: "RealESRGAN_x4plus.pth"}
COLORIZE_WEIGHTS = "ddcolor_paper_tiny.pth"
CARTOON_WEIGHTS = "animegan2_face_paint_512_v2.pt"
CARTOON_MAX_SIDE = 1024


# --- AnimeGANv2 generator (verbatim architecture from bryandlee/animegan2-pytorch,
# MIT). Vendored so nothing is fetched/executed from the network at runtime.
from torch import nn  # noqa: E402
import torch.nn.functional as F  # noqa: E402


class _ConvNormLReLU(nn.Sequential):
    def __init__(self, in_ch, out_ch, kernel_size=3, stride=1, padding=1, groups=1, bias=False):
        super().__init__(
            nn.ReflectionPad2d(padding),
            nn.Conv2d(in_ch, out_ch, kernel_size=kernel_size, stride=stride, padding=0, groups=groups, bias=bias),
            nn.GroupNorm(num_groups=1, num_channels=out_ch, affine=True),
            nn.LeakyReLU(0.2, inplace=True),
        )


class _InvertedResBlock(nn.Module):
    def __init__(self, in_ch, out_ch, expansion_ratio=2):
        super().__init__()
        self.use_res_connect = in_ch == out_ch
        bottleneck = int(round(in_ch * expansion_ratio))
        layers = []
        if expansion_ratio != 1:
            layers.append(_ConvNormLReLU(in_ch, bottleneck, kernel_size=1, padding=0))
        layers.append(_ConvNormLReLU(bottleneck, bottleneck, groups=bottleneck, bias=True))
        layers.append(nn.Conv2d(bottleneck, out_ch, kernel_size=1, padding=0, bias=False))
        layers.append(nn.GroupNorm(num_groups=1, num_channels=out_ch, affine=True))
        self.layers = nn.Sequential(*layers)

    def forward(self, x):
        out = self.layers(x)
        return x + out if self.use_res_connect else out


class AnimeGANGenerator(nn.Module):
    def __init__(self):
        super().__init__()
        self.block_a = nn.Sequential(
            _ConvNormLReLU(3, 32, kernel_size=7, padding=3),
            _ConvNormLReLU(32, 64, stride=2, padding=(0, 1, 0, 1)),
            _ConvNormLReLU(64, 64),
        )
        self.block_b = nn.Sequential(
            _ConvNormLReLU(64, 128, stride=2, padding=(0, 1, 0, 1)),
            _ConvNormLReLU(128, 128),
        )
        self.block_c = nn.Sequential(
            _ConvNormLReLU(128, 128),
            _InvertedResBlock(128, 256, 2),
            _InvertedResBlock(256, 256, 2),
            _InvertedResBlock(256, 256, 2),
            _InvertedResBlock(256, 256, 2),
            _ConvNormLReLU(256, 128),
        )
        self.block_d = nn.Sequential(_ConvNormLReLU(128, 128), _ConvNormLReLU(128, 128))
        self.block_e = nn.Sequential(
            _ConvNormLReLU(128, 64),
            _ConvNormLReLU(64, 64),
            _ConvNormLReLU(64, 32, kernel_size=7, padding=3),
        )
        self.out_layer = nn.Sequential(nn.Conv2d(32, 3, kernel_size=1, stride=1, padding=0, bias=False), nn.Tanh())

    def forward(self, x):
        out = self.block_a(x)
        half_size = out.size()[-2:]
        out = self.block_c(self.block_b(out))
        out = F.interpolate(out, half_size, mode="bilinear", align_corners=True)
        out = self.block_d(out)
        out = F.interpolate(out, x.size()[-2:], mode="bilinear", align_corners=True)
        return self.out_layer(self.block_e(out))


def get_animegan():
    if "animegan" not in _models:
        model = AnimeGANGenerator()
        state = torch.load(str(MODELS_DIR / CARTOON_WEIGHTS), map_location="cpu", weights_only=True)
        model.load_state_dict(state, strict=True)
        _models["animegan"] = model.to(DEVICE).eval()
        log(f"loaded animegan ({CARTOON_WEIGHTS})")
    _touch("animegan")
    return _models["animegan"]


# Optional ops are advertised only after a real load + tiny inference works.
_probed_ok: set[str] = set()


def supported_ops() -> list[str]:
    ops = ["bg-remove"]
    if all((MODELS_DIR / f).exists() for f in UPSCALE_WEIGHTS.values()):
        ops.append("upscale")
    ops += [op for op in ("colorize", "cartoon") if op in _probed_ok]
    return ops


def probe_optional_ops() -> None:
    for op, weights in (("colorize", COLORIZE_WEIGHTS), ("cartoon", CARTOON_WEIGHTS)):
        if not (MODELS_DIR / weights).exists():
            log(f"{op} disabled: weights not found")
            continue
        try:
            OPS[op](Image.new("RGB", (64, 64), (128, 128, 128)), {})
            _probed_ok.add(op)
            log(f"{op} probe OK")
        except Exception as e:
            log(f"{op} disabled: probe failed: {type(e).__name__}: {e}")
        finally:
            unload_idle_models(force=True)


# -----------------------------------------------------------------------------
# Image helpers
# -----------------------------------------------------------------------------

def pil_to_tensor(img: Image.Image, half: bool) -> torch.Tensor:
    import numpy as np

    arr = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    t = torch.from_numpy(arr).permute(2, 0, 1).unsqueeze(0)
    t = t.to(DEVICE)
    return t.half() if half else t


def tensor_to_pil(t: torch.Tensor) -> Image.Image:
    import numpy as np

    arr = t.squeeze(0).clamp(0, 1).permute(1, 2, 0).float().cpu().numpy()
    return Image.fromarray((arr * 255.0).round().astype(np.uint8))


def to_png(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=False)
    return buf.getvalue()


# -----------------------------------------------------------------------------
# Ops
# -----------------------------------------------------------------------------

@torch.inference_mode()
def op_bg_remove(img: Image.Image, _params: dict) -> Image.Image:
    from torchvision import transforms

    model = get_birefnet()
    rgb = img.convert("RGB")
    tf = transforms.Compose([
        transforms.Resize((BG_REMOVE_SIZE, BG_REMOVE_SIZE)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    x = tf(rgb).unsqueeze(0).to(DEVICE).half()
    pred = model(x)[-1].sigmoid().float().cpu()[0].squeeze()
    mask = transforms.ToPILImage()(pred).resize(rgb.size, Image.BILINEAR)
    out = rgb.copy()
    out.putalpha(mask)
    return out


@torch.inference_mode()
def op_upscale(img: Image.Image, params: dict) -> Image.Image:
    scale = 4 if int(params.get("scale", 2)) == 4 else 2
    rgb = img.convert("RGB")

    # Agreed caps: long side <= 2048 in, <= 4096 out.
    max_in = min(MAX_UPSCALE_INPUT_SIDE, MAX_UPSCALE_OUTPUT_SIDE // scale)
    if max(rgb.size) > max_in:
        ratio = max_in / max(rgb.size)
        rgb = rgb.resize((round(rgb.width * ratio), round(rgb.height * ratio)), Image.LANCZOS)

    model = get_spandrel(f"esrgan-x{scale}", UPSCALE_WEIGHTS[scale])
    half = model.supports_half
    x = pil_to_tensor(rgb, half)
    _, _, h, w = x.shape

    # Output is assembled on the CPU so GPU memory stays ~one tile.
    out = torch.zeros((1, 3, h * scale, w * scale), dtype=torch.float32)
    for y0 in range(0, h, UPSCALE_TILE):
        for x0 in range(0, w, UPSCALE_TILE):
            y1, x1 = min(y0 + UPSCALE_TILE, h), min(x0 + UPSCALE_TILE, w)
            py0, px0 = max(y0 - UPSCALE_TILE_PAD, 0), max(x0 - UPSCALE_TILE_PAD, 0)
            py1, px1 = min(y1 + UPSCALE_TILE_PAD, h), min(x1 + UPSCALE_TILE_PAD, w)
            tile = model(x[:, :, py0:py1, px0:px1]).float().cpu()
            oy0, ox0 = (y0 - py0) * scale, (x0 - px0) * scale
            out[:, :, y0 * scale:y1 * scale, x0 * scale:x1 * scale] = tile[
                :, :, oy0:oy0 + (y1 - y0) * scale, ox0:ox0 + (x1 - x0) * scale
            ]
            del tile
    return tensor_to_pil(out)


@torch.inference_mode()
def op_colorize(img: Image.Image, _params: dict) -> Image.Image:
    # DDColor predicts colour at a fixed resolution; we keep the original
    # luminance at full size and only take the predicted chroma.
    model = get_spandrel("ddcolor", COLORIZE_WEIGHTS)
    rgb = img.convert("RGB")
    small = rgb.resize((512, 512), Image.BICUBIC)
    # spandrel's DDColor takes a 1-channel grayscale tensor (1,1,H,W) and returns RGB.
    import numpy as np

    gray = np.asarray(small.convert("L"), dtype=np.float32) / 255.0
    x = torch.from_numpy(gray)[None, None].to(DEVICE)
    if model.supports_half:
        x = x.half()
    out = model(x)
    if out.shape[1] != 3:
        raise RuntimeError(f"unexpected DDColor output shape {tuple(out.shape)}")
    pred = tensor_to_pil(out)
    pred = pred.resize(rgb.size, Image.BICUBIC)

    y_orig = rgb.convert("YCbCr").split()[0]
    _, cb, cr = pred.convert("YCbCr").split()
    return Image.merge("YCbCr", (y_orig, cb, cr)).convert("RGB")


@torch.inference_mode()
def op_cartoon(img: Image.Image, _params: dict) -> Image.Image:
    # AnimeGANv2 runs fully convolutional; cap the long side and keep dims
    # divisible by 4 (two stride-2 stages) so the up-sampling lines up.
    model = get_animegan()
    rgb = img.convert("RGB")
    scale = min(1.0, CARTOON_MAX_SIDE / max(rgb.size))
    w = max(4, int(rgb.width * scale) // 4 * 4)
    h = max(4, int(rgb.height * scale) // 4 * 4)
    if (w, h) != rgb.size:
        rgb = rgb.resize((w, h), Image.LANCZOS)
    x = pil_to_tensor(rgb, half=False) * 2 - 1  # model expects [-1, 1]
    out = model(x)
    return tensor_to_pil(out * 0.5 + 0.5)


OPS = {
    "bg-remove": op_bg_remove,
    "upscale": op_upscale,
    "colorize": op_colorize,
    "cartoon": op_cartoon,
}


# -----------------------------------------------------------------------------
# Heartbeat (separate thread, ~30 s) — the site routes only advertised ops
# -----------------------------------------------------------------------------

_busy = threading.Event()


def heartbeat_loop() -> None:
    while True:
        try:
            payload = json.dumps({
                "ts": int(time.time() * 1000),
                "ops": supported_ops(),
                "busy": _busy.is_set(),
            })
            redis("SET", HEARTBEAT_KEY, payload, "EX", HEARTBEAT_SECONDS * 3)
        except Exception as e:  # never crash on heartbeat
            log(f"heartbeat failed: {e}")
        time.sleep(HEARTBEAT_SECONDS)


# -----------------------------------------------------------------------------
# Job loop — one job at a time
# -----------------------------------------------------------------------------

def finish(job_id: str, **fields: str) -> None:
    hset(JOB_KEY.format(job_id), finished=str(int(time.time() * 1000)), **fields)
    redis("EXPIRE", JOB_KEY.format(job_id), JOB_TTL_SECONDS)
    redis("LPUSH", DONE_KEY.format(job_id), "1")
    redis("EXPIRE", DONE_KEY.format(job_id), DONE_TTL_SECONDS)


def process(job_id: str) -> None:
    job = hgetall(JOB_KEY.format(job_id))
    if not job:
        log(f"job {job_id}: expired, skipping")
        return
    if job.get("status") != "queued":
        # The site gave up waiting and fell back to fal — don't waste GPU time.
        log(f"job {job_id}: status={job.get('status')}, skipping")
        return

    op = job.get("op", "")
    if op not in OPS or op not in supported_ops():
        finish(job_id, status="error", error=f"unsupported op {op}")
        return

    hset(JOB_KEY.format(job_id), status="running", started=str(int(time.time() * 1000)))
    t0 = time.time()
    _busy.set()
    try:
        resp = requests.get(job["input_url"], timeout=60)
        resp.raise_for_status()
        if len(resp.content) > MAX_INPUT_BYTES:
            raise ValueError("input too large")
        img = Image.open(io.BytesIO(resp.content))
        img.load()

        params = json.loads(job.get("params") or "{}")
        out = OPS[op](img, params)
        put_presigned(job["output_put_url"], to_png(out), "image/png")
        finish(job_id, status="done", ms=str(int((time.time() - t0) * 1000)))
        log(f"job {job_id}: {op} done in {time.time() - t0:.1f}s")
    except torch.cuda.OutOfMemoryError:
        unload_idle_models(force=True)
        finish(job_id, status="error", error="gpu out of memory")
        log(f"job {job_id}: OOM — models unloaded, site will fall back")
    except Exception as e:
        finish(job_id, status="error", error=str(e)[:300])
        log(f"job {job_id}: {op} failed: {e}\n{traceback.format_exc()}")
    finally:
        _busy.clear()
        gc.collect()
        torch.cuda.empty_cache()


def main() -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    probe_optional_ops()
    log(f"starting; ops={supported_ops()} block={BLOCK_SECONDS}s")
    threading.Thread(target=heartbeat_loop, daemon=True).start()

    while True:
        try:
            # Blocking pop — ~1 Redis command per 25 s when idle.
            res = redis("BRPOP", QUEUE_KEY, BLOCK_SECONDS, timeout=BLOCK_SECONDS + 10)
            if res:
                process(res[1])
            unload_idle_models()
        except requests.RequestException as e:
            log(f"redis/network error: {e}; retry in 5s")
            time.sleep(5)
        except Exception as e:
            log(f"loop error: {e}\n{traceback.format_exc()}")
            time.sleep(5)


if __name__ == "__main__":
    main()
