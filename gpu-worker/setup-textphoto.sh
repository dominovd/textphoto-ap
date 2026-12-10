#!/bin/bash
# One-time install of the textphoto GPU worker on the shared Vast.ai box.
#
# Touches ONLY textphoto files:
#   /vps-worker/venv-textphoto/        (own venv, system torch reused)
#   /vps-worker/models-textphoto/      (weights + HF cache)
#   /vps-worker/textphoto_worker.py, run-textphoto.sh
#   /etc/supervisor/conf.d/textphoto-worker.conf
# Never touches worker.py, stems_worker.py, .env, venv, venv-stems,
# /etc/environment or other supervisor programs.
#
# Run from the folder that contains this script:  bash setup-textphoto.sh
set -euo pipefail

SRC="$(cd "$(dirname "$0")" && pwd)"
DST=/vps-worker
VENV=$DST/venv-textphoto
MODELS=$DST/models-textphoto

echo "== disk before =="; df -h / | tail -1

# 1. Files
install -m 644 "$SRC/textphoto_worker.py" "$DST/textphoto_worker.py"
install -m 755 "$SRC/run-textphoto.sh" "$DST/run-textphoto.sh"
install -m 644 "$SRC/requirements-textphoto.txt" "$DST/requirements-textphoto.txt"
mkdir -p "$MODELS"

if [ ! -f "$DST/textphoto.env" ]; then
  install -m 600 "$SRC/textphoto.env.example" "$DST/textphoto.env"
  echo "!! Created $DST/textphoto.env from the example — fill in the Upstash values, then re-run."
  exit 1
fi
chmod 600 "$DST/textphoto.env"

# 2. venv — reuse the image's torch (saves ~4 GB) via --system-site-packages
BASE_PY=$(command -v python3)
[ -x /venv/main/bin/python ] && BASE_PY=/venv/main/bin/python
if [ ! -d "$VENV" ]; then
  "$BASE_PY" -m venv --system-site-packages "$VENV"
fi
if ! "$VENV/bin/python" -c "import torch, torchvision; assert torch.cuda.is_available()" 2>/dev/null; then
  echo "== torch not usable from base image, installing cu128 wheels =="
  "$VENV/bin/pip" install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cu128
fi
"$VENV/bin/pip" install --no-cache-dir -r "$DST/requirements-textphoto.txt"

# 3. Weights
dl() {
  if [ -f "$MODELS/$1" ]; then return 0; fi
  curl -fL --retry 3 -o "$MODELS/$1.part" "$2" && mv "$MODELS/$1.part" "$MODELS/$1"
}
dl RealESRGAN_x4plus.pth https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth
dl RealESRGAN_x2plus.pth https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.1/RealESRGAN_x2plus.pth
# DDColor is optional: if this URL fails, colorize simply stays off (site keeps its fallback).
dl ddcolor_paper_tiny.pth https://huggingface.co/piddnad/DDColor-models/resolve/main/ddcolor_paper_tiny.pth \
  || { rm -f "$MODELS/ddcolor_paper_tiny.pth.part"; echo "WARN: DDColor weights not downloaded — colorize disabled"; }
# AnimeGANv2 Face Portrait v2 (bryandlee/animegan2-pytorch, MIT), ~8 MB. Optional like DDColor.
dl animegan2_face_paint_512_v2.pt https://github.com/bryandlee/animegan2-pytorch/raw/main/weights/face_paint_512_v2.pt \
  || { rm -f "$MODELS/animegan2_face_paint_512_v2.pt.part"; echo "WARN: AnimeGAN weights not downloaded — cartoon disabled"; }

# BiRefNet into our own HF cache (first job would otherwise download ~900 MB)
# Same cache_dir as textphoto_worker.py, otherwise the weights get stored twice.
HF_HOME=$MODELS/hf MODELS_HF=$MODELS/hf "$VENV/bin/python" - <<'EOF'
import os
from transformers import AutoModelForImageSegmentation
AutoModelForImageSegmentation.from_pretrained(
    "ZhengPeng7/BiRefNet", trust_remote_code=True, cache_dir=os.environ["MODELS_HF"]
)
print("BiRefNet cached")
EOF
rm -rf "$MODELS/hf/hub/models--ZhengPeng7--BiRefNet"  # old duplicate location

# 4. Clean only OUR leftovers. No `pip cache purge` / /tmp/pip-* cleanup:
# those are root's shared caches used by the mictoo venvs too (rule 6).
# Our installs already use --no-cache-dir, so they add nothing there.
rm -f "$MODELS"/*.part 2>/dev/null || true

# 5. Supervisor — add ONLY our program
install -m 644 "$SRC/textphoto-worker.conf" /etc/supervisor/conf.d/textphoto-worker.conf
supervisorctl reread
# `supervisorctl add` exits 0 even when the program already exists, so branch explicitly.
if supervisorctl avail | grep -q '^textphoto-worker .*in use'; then
  supervisorctl restart textphoto-worker
else
  supervisorctl add textphoto-worker
fi

echo "== sizes =="; du -sh "$VENV" "$MODELS"
echo "== disk after =="; df -h / | tail -1
echo "Logs: tail -f $DST/textphoto.log"
