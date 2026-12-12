# HUB: textphoto

Карточка: ~/Documents/Projects_md/v2/projects/textphoto.md
Правила хаба: ~/Documents/Projects_md/v2/00-README.md

## Наверх

- 2026-12-12 [событие] Прод: большая часть запросов AI Image Editor падает. Nano Banana edit → 422, затем Seedream → 422, пользователю уходит «service unavailable» (503). За 12.12 до 15:00 UTC в логах 11 полных отказов и 5 спасённых Seedream. Причина не видна: в лог шёл только «Unprocessable Entity». Гипотеза: content_policy_violation (обе модели блокируют один и тот же запрос).
- 2026-12-12 [задача] Не задеплоено: lib/fal.ts пишет в лог тип 422 из err.body.detail (type/loc/categories). Для content_policy и битых картинок fallback не вызывается, пользователь получает понятный 422 (lib/api-error.ts). Добавлен провайдер Qwen-Image-Edit-2511 (fal, $0.03/МП, вход ужимается до 1 МП → ≤$0.03), включается IMAGE_EDIT_MODEL=qwen, Nano Banana остаётся запасным. scripts/compare-edit-models.mjs сравнивает 3 модели. tsc ок.
- 2026-12-12 [решение] Qwen на свой GPU пока не переносим: на общей A4000 лимит textphoto 5.5 ГБ, а Qwen Edit нужно ≥12–20 ГБ. Vast Serverless при ~1 запросе в час почти всегда стартует холодно (загрузка 20+ ГБ модели дольше maxDuration 60 с). Возврат к вопросу при ≥300 правок/день. Перенос утилит в браузер не нужен: bg-remove/upscale/colorize/cartoon уже на своём GPU, OCR/alt-text на Gemini Flash стоят ~$0.0003 за вызов.
- 2026-12-10 [событие] Подготовлен частичный пакет ассетов по ТЗ: 21 синтетический исходник, 68 официальных иконок Phosphor Regular, SVG-бренд и состояния, favicon/PNG-иконки, OG-шаблон и OG главной; настоящие API-результаты редактора и GPU. Публичные лимиты остановили генерации: 57 выходных файлов и точный hero-слайдер остаются незавершёнными; нужен рабочий env TextPhoto. Файлы ассетов скопированы в public/ и app/icon.svg, существующие заменённые файлы сохранены в резервной копии в Codex. Деплоя нет.

Решения, результаты с цифрами, события (деплой, структурная правка, перевод, расходы). Формат: `- YYYY-MM-DD [тип] суть, цифры`. Типы: задача, гипотеза, результат, событие, метрика, идея, доход, расход, решение. Разобранные записи помечаются `✓`.

- 2026-12-10 [событие] Ветка redesign-home, коммит e84bb09: на главной и 10 страницах тулов настоящие результаты тулов (до/после, выровнены, без ретуши), блок Examples и «Try an example» на страницах тулов, 12 превью pet-стилей, 8 текстовых эффектов; иконки Phosphor вместо эмодзи, новый логотип, apple-icon, OG главной и генерируемые OG тулов. Не запушено.
- 2026-12-10 [событие] Ветка redesign-home, коммит 3daf92e: тексты 33 тулов переписаны (DeepSeek + правка, ключ 8-12 на 1000 слов, убрано 141 неподтверждённое утверждение), страница AI Photo Editor по макету, исправлен лимит (часовой отказ больше не списывает дневную попытку). ТЗ на картинки и иконки: https://claude.ai/artifact/LVYfWQsT2RSjih4QE99zSP
- 2026-12-10 [событие] Редизайн главной в ветке redesign-home (коммит c404da8): новый визуал по ТЗ, загрузка в hero передаёт фото в Image Editor, ключ главной «AI photo tools» (ai photo editor остаётся за страницей редактора), тексты DeepSeek + правка. Заглушки картинок в public/home/. Не запушено, не на проде.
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
