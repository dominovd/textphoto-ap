# textphoto GPU worker (Vast.ai, shared box)

Third worker on the RTX A4000 box next to **mictoo-worker** (Whisper) and
**stems-worker** (vocalremover). Those two have priority. If this worker dies,
the site falls back to fal/Replicate and the mictoo workers never notice.

Ops: `bg-remove` (BiRefNet), `upscale` (Real-ESRGAN x2/x4, tiled), `colorize`
(DDColor) and `cartoon` (AnimeGANv2 Face Portrait v2, MIT) — the last two are
enabled only if their startup probe passes.

## Architecture

```
site (Vercel)                       Upstash (textphoto's OWN db)        worker (Vast)
─────────────                       ───────────────────────────         ─────────────
PUT input → R2 tmp/gpu-in (presigned)
HSET tp:gpu:job:{id} {op, input_url(GET), output_put_url(PUT), status=queued}
LPUSH tp:gpu:queue {id}       ───►                               ◄── BRPOP 25s
BRPOP tp:gpu:done:{id} 20s                                           GET input, run on GPU
                                                                     PUT result → R2 tmp/gpu-out
                              ◄───  LPUSH tp:gpu:done:{id}      ◄──  HSET status=done
return presigned GET (6h)
heartbeat: tp:gpu:heartbeat = {ts, ops, busy}, every 30 s — site routes only advertised ops
```

No public port. The worker has **one** secret (Upstash); R2 access is only via
presigned URLs the site generates per job.

## Rules for this shared box (agreed, do not relax)

1. **Secrets only in `/vps-worker/textphoto.env`** (chmod 600), names prefixed
   `TEXTPHOTO_*`, parsed by `textphoto_worker.py` itself — never exported.
   **Never `/etc/environment`**: mictoo-worker sources it and it overrides its own
   `.env`; same names (`UPSTASH_REDIS_REST_*`, `BLOB_READ_WRITE_TOKEN`) would
   silently switch mictoo to textphoto's Redis/Blob. Vast also regenerates that file.
2. **Dedicated Upstash database for the queue** (not mictoo's, not the site's
   rate-limit DB; site reads `GPU_QUEUE_REDIS_REST_*`, no fallback), jobs via **BRPOP with ~25 s block** (≈3.5K cmds/day idle
   + heartbeat ≈2.9K/day). No 1–2 s polling (that's ~43K/day).
3. **VRAM cap**: `set_per_process_memory_fraction(0.35)` (~5.5 GB); Real-ESRGAN
   tiled (256 px + 16 px pad, output assembled on CPU); upscale input ≤2048 px
   long side and output ≤4096 px; `empty_cache()` after every job; one job at a
   time; models unloaded after 10 min idle; OOM → unload all + error → site fallback.
4. **Priority**: runs concurrently with Whisper, `nice -n 10`. Short image jobs
   only — no batch work through this worker.
5. **Disk**: own venv reuses the image's torch (`--system-site-packages`);
   weights + HF cache in `models-textphoto/`; pip installs with `--no-cache-dir`.
   Check `du -sh` after install (setup prints it).
6. **Don't touch others' files**: `worker.py`, `stems_worker.py`, `.env`, `venv`,
   `venv-stems`, other supervisor confs. Restart only our program:
   `supervisorctl restart textphoto-worker` (never `pkill`). Own log `textphoto.log`.
7. **Verify under load** after install (see below).

## Install

1. Cloudflare R2 (once):
   - bucket, e.g. `textphoto-tmp`;
   - **lifecycle rule**: delete objects with prefix `tmp/` after 1 day;
   - **CORS**: allow `GET` from `https://textphoto.app` (browser downloads the result via fetch);
   - API token with Object Read & Write on this bucket only.
2. Vercel env (Production): `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `GPU_QUEUE_REDIS_REST_URL`, `GPU_QUEUE_REDIS_REST_TOKEN`. Keep `GPU_WORKER_ENABLED` **unset** for now.
3. On the box: copy this folder to e.g. `/root/textphoto-gpu-worker/`, then
   `bash setup-textphoto.sh`. First run creates `/vps-worker/textphoto.env`
   and stops — fill in the two Upstash values of the DEDICATED queue database
   (same as `GPU_QUEUE_REDIS_REST_URL/TOKEN` on Vercel), run again.
4. `tail -f /vps-worker/textphoto.log` → expect `starting; ops=[...]`.
5. Vercel: `GPU_WORKER_ENABLED=1` → redeploy. Rollback = remove the var.

## Verify (rule 7)

While a textphoto upscale x4 is running, start one mictoo transcription and
one vocal-removal job, and watch:

```bash
watch -n1 nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv
supervisorctl status            # all three RUNNING, no restarts
tail -n 50 /vps-worker/worker.log /vps-worker/stems.log /vps-worker/textphoto.log
```

Expect textphoto peak ≲5.5 GB, mictoo/stems jobs finish normally.

## Ops

```bash
supervisorctl status textphoto-worker
supervisorctl restart textphoto-worker
supervisorctl stop textphoto-worker     # site falls back to fal automatically
```
