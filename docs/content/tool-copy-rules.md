# Тексты страниц тулов textphoto.app: требования (2026-12-10)

Методика mictoo (docs/content-entities: keyword-rules.md, CHANGES.md, facts.md), перенесённая на textphoto. Факты: docs/content/facts.md, ключи: docs/content/briefs-tools.json. Структура страницы: память проекта «textphoto-tool-page-structure» (hero, тул, how it works, why use, use cases, pro tips, CTA, FAQ, related).

## Ключ страницы

Одна точная фраза и 3-5 вариантов из briefs-tools.json. Пары CSS и AI эффектов разведены по ключам, чтобы не конкурировали: effects/neon «neon text generator» и text-art/neon-sign-generator «neon sign generator», effects/fire «fire text effect» и text-art/fire-text-generator «fire text generator».

## Плотность и распределение

- Точная фраза 8-15 раз на 1000 слов основного текста, не выше 20. Варианты ещё 5-10 на 1000.
- Title и name: ключ целиком, name начинается с «Free AI» (у CSS-эффектов без «AI»).
- Первые 120 слов (H1, подзаголовок, строки под ним): 2 вхождения.
- H2/H3: 3-5 заголовков с ключом или вариантом: how it works («How to …»), why use, use cases, FAQ, CTA.
- FAQ: 8-10 вопросов, 3-5 с ключом, формулировки как запросы («Is this … free?», «Can I … on my phone?»).
- Не больше одного вхождения в предложении, без повтора в соседних предложениях.
- Абзац-ответ 45-60 слов под тулом: что делает, бесплатно ли и с какими лимитами, нужен ли вход, что с файлом.

## Что проверять по фактам (content-entities)

Каждое утверждение текста сверяется с кодом тула и facts.md. Типовые расхождения в старых текстах:
- «Photos are deleted within 24 hours», «never used for training», «auto-compress»: в коде этого нет.
- Нарушенные лимиты («unlimited», «no limits») у AI-тулов.
- Функции, которых нет (печать, аккаунт, история, пакетная обработка, API).

## Стиль

Практик объясняет коллеге. Короткие предложения, конкретика. Без маркетинговых слов (seamless, powerful, robust, unlock, effortless, elevate, stunning). Без длинного и среднего тире. Без эмодзи. Без выдуманных отзывов, чисел пользователей и цифр, которых нет в фактах.
