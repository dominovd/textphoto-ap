# HUB: textphoto

Карточка: ~/Documents/Projects_md/v2/projects/textphoto.md
Правила хаба: ~/Documents/Projects_md/v2/00-README.md

## Наверх

Решения, результаты с цифрами, события (деплой, структурная правка, перевод, расходы). Формат: `- YYYY-MM-DD [тип] суть, цифры`. Типы: задача, гипотеза, результат, событие, метрика, идея, доход, расход, решение. Разобранные записи помечаются `✓`.

- 2026-12-10 [задача] ТЗ на редизайн готово: https://claude.ai/artifact/N2vcfXrBNAzhtSZrciCEJT (ссылка также в docs/redesign-brief.md). Визуал делает Денис, первый этап: выбор направления A/B и базовые компоненты.
- 2026-12-10 [результат] Структура трафика 90 дн (Vercel): ~1.2k визитёров/мес с авг, 86% без реферера, Google 280, chatgpt.com 185, Bing 31. AI Image Editor 2669 визитёров (70% сайта), Instagram Caption 661, главная 601, остальные тулы <110. GSC 90 дн: 291 клик, из них 162 по бренду textphoto; небрендовый Google ~40 кликов/мес, большинство тулов на позициях 13-40. 6 пустых категорий (prompts, utilities, games, stickers, identify, names) в sitemap. Монетизации нет.
- 2026-12-10 [событие] Баланс fal.ai кончился в конце авг 2026 → все image-тулы (Image Editor, Pet, Text Effect, upscale, bg-remove) отдавали 500 ~3 мес. Replicate-фоллбэк тоже мёртв (404: нужны хеши версий). Image Editor — самая посещаемая страница (869 визитёров/30 дн).
- 2026-12-10 [расход] fal.ai за всё время $10.02: nano-banana/edit 186 шт $7.40, nano-banana 40 шт $1.59, upscaler $0.55, seedream $0.45, rembg $0.03. Пополнено +$10.
- 2026-12-10 [результат] Сравнение edit: Nano Banana vs Seedream v4 (6 кейсов). Seedream провалил 2/6 (оставил ТВ на новом фоне; не перекрасил листву в скетче), медленнее (15.2 с vs 13.2 с), дешевле ($0.03 vs $0.0398, экономия ~$6–9/мес).
- 2026-12-10 [решение] Edit остаётся на Nano Banana, Seedream — автофоллбэк. Переключение через env IMAGE_EDIT_MODEL=seedream без правки кода.
- 2026-12-10 [эксперимент] /effects/neon → «Neon Font Generator»: добавлен выбор из 8 неоновых шрифтов (Google Fonts, OFL, через next/font, грузятся только при выборе), title/description/FAQ под запрос «neon font generator». Всё по-прежнему CSS в браузере, $0. Метрика: показы/клики по «neon font generator» в GSC через 4–6 недель.
- 2026-12-10 [решение] Cartoon переносится на GPU: AnimeGANv2 Face Portrait v2 (bryandlee, MIT, ~8 МБ), Replicate — запасной. Ошибки API больше не показывают сырой текст провайдера («Forbidden», «User is locked»): lib/api-error.ts отдаёт понятное сообщение (503/504/422), детали только в логах.
- 2026-12-10 [результат] GPU-воркер включён в проде (GPU_WORKER_ENABLED=1): bg-remove, upscale, colorize идут через Vast, fal для них не тратится. Время на сайте 600×343: bg-remove ~2–3.5 с (первый холодный 9 с), upscale ~3 с, colorize ~2.5–3 с. Проверка под нагрузкой (условие 7) вместе с mictoo и vocalremover: пик VRAM на всех троих 7.25 ГБ из 16 (mictoo ≤4.2 ГБ, stems ≤1.5 ГБ, textphoto ≤2.9 ГБ), ошибок нет, mictoo/stems не перезапускались. Диск: venv 203 МБ + модели 763 МБ, свободно 28 ГБ.
- 2026-12-10 [решение] GPU-воркер textphoto на Vast — третий воркер по схеме mictoo (supervisor + Upstash BRPOP 25 с). Условия: секреты только в /vps-worker/textphoto.env с префиксом TEXTPHOTO_ (не /etc/environment — сломает mictoo), своя БД Upstash, VRAM ≤0.35, тайлы, одна задача, чужие файлы не трогать. Хранилище временных файлов — Cloudflare R2 через presigned URL (на воркере нет ключей хранилища), lifecycle 1 день. Код: gpu-worker/, lib/gpu-queue.ts, lib/r2.ts; включение флагом GPU_WORKER_ENABLED.
- 2026-12-10 [идея] Перенести утилиты (bg-remove, upscale, colorize, cartoon; ~3–5 GB VRAM) на Vast.ai RTX A4000, где уже крутятся mictoo и vocalremover (приоритет). Edit-модель (Qwen-Image-Edit) в 11 GB свободной VRAM влезает только с offload — пока не переносим.

## Из хаба

Правила из `lessons/srabotalo.md`, которые подходят этому проекту.

| Правило | Из lessons | Статус | Результат |
|---|---|---|---|
