# TextPhoto product facts for copy (checked against code, 2026-12-10)

Access
- Every tool works in the browser with no account and no signup. There is no paid plan yet.

AI image tools: AI Image Editor, AI Pet Portrait Generator, AI Text Effect Generator (and its use-case pages)
- Up to 3 generations a day and 1 an hour per person (per IP), shared across these tools (lib/ratelimit.ts defaults).
- Photo upload up to 10 MB (lib/ai.ts validateImage). JPG, PNG and WebP work.
- Image Editor: upload a photo, describe the edit in plain words, get the edited image in about 8-20 seconds. Prompt presets: change background, studio white background, color swap, remove object, add sunglasses, make it a sketch. Output aspect ratio: Auto, 1:1, 16:9, 9:16, 4:3, 3:4. Before/after slider on the result.
- Model: Google Nano Banana (Gemini 2.5 Flash Image), Seedream v4 as automatic fallback.
- Pet Portrait Generator: one pet photo, 12 styles (Renaissance painting, astronaut, medieval knight, mafia boss, chef, doctor, superhero, samurai, business CEO, rockstar, wizard, gym athlete) or a custom prompt. The model keeps the pet's face, breed and fur color.
- Results download as PNG with no watermark.

Other tools (captions, Instagram bio, OCR, handwriting, photo translator, alt text, meme, background remover, upscaler, colorizer, photo to cartoon)
- Up to 3 runs an hour per tool, 7 an hour and 10 a day across these tools per person.
- Background remover, upscaler, colorizer and photo to cartoon run on our own GPU server.
- CSS text effects (neon, fire, bubble, cursive, glitch, gold) run in the browser with no limit.

Text tools and photos
- Caption, Instagram bio, OCR, handwriting, photo translator, alt text and meme tools send the photo or text to an AI model through OpenRouter (Claude Haiku, Gemini Flash or GPT-4o mini depending on the tool) and return text you can copy.
- CSS text effects download as PNG from the browser.

Sharing
- "Share" creates a public link /s/<id> with a small textphoto.app watermark on the image. Shared links live 90 days.

Files
- Photos for AI image tools are sent to the model provider (fal.ai) for processing. GPU tools use temporary storage deleted after 1 day.
- Do not promise "deleted within 24 hours" for every tool, "never used for training", "we auto-compress" or "unlimited": the code does not support these claims.

Not available (never imply): accounts, saved history, paid credits or plans, batch processing, API, mobile app (the site works in a phone browser), printing or shipping of portraits, video editing, real reviews or user counts.
