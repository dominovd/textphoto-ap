# HUB: textphoto

Карточка: ~/Documents/Projects_md/v2/projects/textphoto.md
Правила хаба: ~/Documents/Projects_md/v2/00-README.md

## Наверх

Решения, результаты с цифрами, события (деплой, структурная правка, перевод, расходы). Формат: `- YYYY-MM-DD [тип] суть, цифры`. Типы: задача, гипотеза, результат, событие, метрика, идея, доход, расход, решение. Разобранные записи помечаются `✓`.

- 2026-12-10 [событие] Баланс fal.ai кончился в конце авг 2026 → все image-тулы (Image Editor, Pet, Text Effect, upscale, bg-remove) отдавали 500 ~3 мес. Replicate-фоллбэк тоже мёртв (404: нужны хеши версий). Image Editor — самая посещаемая страница (869 визитёров/30 дн).
- 2026-12-10 [расход] fal.ai за всё время $10.02: nano-banana/edit 186 шт $7.40, nano-banana 40 шт $1.59, upscaler $0.55, seedream $0.45, rembg $0.03. Пополнено +$10.
- 2026-12-10 [результат] Сравнение edit: Nano Banana vs Seedream v4 (6 кейсов). Seedream провалил 2/6 (оставил ТВ на новом фоне; не перекрасил листву в скетче), медленнее (15.2 с vs 13.2 с), дешевле ($0.03 vs $0.0398, экономия ~$6–9/мес).
- 2026-12-10 [решение] Edit остаётся на Nano Banana, Seedream — автофоллбэк. Переключение через env IMAGE_EDIT_MODEL=seedream без правки кода.
- 2026-12-10 [решение] GPU-воркер textphoto на Vast — третий воркер по схеме mictoo (supervisor + Upstash BRPOP 25 с). Условия: секреты только в /vps-worker/textphoto.env с префиксом TEXTPHOTO_ (не /etc/environment — сломает mictoo), своя БД Upstash, VRAM ≤0.35, тайлы, одна задача, чужие файлы не трогать. Хранилище временных файлов — Cloudflare R2 через presigned URL (на воркере нет ключей хранилища), lifecycle 1 день. Код: gpu-worker/, lib/gpu-queue.ts, lib/r2.ts; включение флагом GPU_WORKER_ENABLED.
- 2026-12-10 [идея] Перенести утилиты (bg-remove, upscale, colorize, cartoon; ~3–5 GB VRAM) на Vast.ai RTX A4000, где уже крутятся mictoo и vocalremover (приоритет). Edit-модель (Qwen-Image-Edit) в 11 GB свободной VRAM влезает только с offload — пока не переносим.

## Из хаба

Правила из `lessons/srabotalo.md`, которые подходят этому проекту.

| Правило | Из lessons | Статус | Результат |
|---|---|---|---|
