# TextPhoto product facts for copy (checked against code and /admin/stats, 2026-12-26)

Site
- 11 tools: Add Text to Photo, Curved Text Generator, AI Photo Editor, Background Remover, Photo Upscaler, Photo Colorizer, Photo to Cartoon, AI Pet Portrait Generator, AI Text Effect Generator, Image to Text, Neon Text Generator.
- Every tool works from a browser page with no account and no signup. There is no paid plan.
- "Works in the browser" must not suggest local processing. Only Neon, Add Text to Photo and Curved Text Generator render on the visitor's device. All other tools send the file or text to a server.

Group A, AI image tools: AI Photo Editor, AI Pet Portrait Generator, AI Text Effect Generator, Photo to Cartoon (since 2026-12-29)
- 3 generations an hour and 5 a day per person, ONE quota shared by these four tools.
- A generation that fails on our side (error, timeout, unreadable photo) is given back, up to 3 times a day per person. A request refused by the safety filter still counts, and so does a finished result the visitor does not like. A second attempt right away is fine, but do not advise endless reruns: there are 5 a day. Advice must help get it right the first time.
- Photos up to 10 MB: JPG, PNG, WebP.
- Provider: Meta (Muse Image). Backup on fal.ai: Seedream v4 for the editor, pet portraits and cartoons, Nano Banana for text effects. Name models and providers only in the FAQ, Privacy and About. Elsewhere write "an outside AI provider".
- Not available in some countries because of the provider's rules (India among them).
- Usually 10 to 30 seconds, sometimes up to 45.
- The provider's safety filter refuses sexual and other disallowed requests.
- Results download as PNG with no watermark. The result link expires after about 6 hours.
- Editor: describe the edit in plain words, up to 500 characters. Presets: change background, studio background, change a color, remove an object, add sunglasses, make a sketch. Image shape: Auto (keeps proportions), 1:1, 16:9, 9:16, 4:3, 3:4. Before/after slider on the result. Optional second photo as the background: the subject is redrawn in that scene, Auto shape follows the background photo, one attempt.
- Pet portraits: one pet photo, 12 styles (gym athlete, mafia boss, chef, astronaut, doctor, medieval knight, Renaissance painting, superhero, samurai, business CEO, rockstar, wizard) plus an optional extra detail in words. The model is asked to keep the pet's face, breed and fur color, but fur markings and facial details may vary.
- Text effects: type up to 32 characters, choose one of 13 styles. Test 2026-12-26: 16 of 16 images spelled correctly on the first attempt (13 styles with 4 to 7 letters, plus 8 letters, 15 letters and a 4-word phrase). Longer text comes out smaller and thinner. The model can still misspell a word.

Group B: Background Remover, Photo Upscaler, Photo Colorizer, Image to Text
- 3 runs an hour for each tool. All four together: 7 an hour and 10 a day per person. A run that fails on our side is given back.
- Files up to 10 MB, one at a time.
- Background Remover, Photo Upscaler, Photo Colorizer run on our own GPU server. Models: BiRefNet (background), Real-ESRGAN (upscaler), DDColor (colorizer). Backups: fal.ai or Replicate (background, upscaler), Replicate (colorizer). Temporary copies are deleted after about 1 day (up to 48 hours). Results download as PNG with no watermark.
- Usual time: background remover about 6 seconds, colorizer about 6, upscaler about 10, image to text about 6.
- Upscaler: 2x or 4x, width and height both multiplied. A 640 x 480 photo becomes 1280 x 960 at 2x and 2560 x 1920 at 4x. Large photos are shrunk first so the longest side of the result stays within 4096 px, so upscaling only helps small photos (under about 2000 px at 2x, about 1000 px at 4x). Shows the original size before you start. Adds plausible detail, cannot recover what was never captured. Blurry or tiny faces may stay soft or look different.
- Colorizer: AI guesses the colors. They are plausible, not historically exact.
- Cartoon: one style (dark even outlines, flat colors, simple shading), no style picker, no anime preset, no prompt field. Test 2026-12-29, five photos, first result each: portrait, dog, family of three, house, product with a label. All five look like a cartoon, faces are recognizable, all three lines on the label are readable. The model redraws the whole picture, so details can change: the house got an extra doorstep, the dog's fur became flat color with a few lines. A 4:3 photo came back at 1824 x 1376 px. Not available in countries blocked by the provider.
- Background remover: transparent PNG. Hair, fur, glass and a background close in color to the subject are the hard cases.
- Image to text: auto-detect or a chosen language. The image is sent to an AI model (Muse Ember by Meta, backup Claude Haiku) through OpenRouter. Returns plain text to copy, not a file. Tables may lose their columns. Reads clear handwriting. Names, dates and totals need checking.

Neon Text Generator
- Rendered on the visitor's device, nothing is uploaded, no limit. 8 fonts, glow colors, background including Transparent. Downloads a PNG at 2x size.

Add Text to Photo and Curved Text Generator (one editor, two pages, since 2026-12-29)
- Runs on the visitor's device: the photo and the text are not uploaded, no limit, no AI. One JPG, PNG or WebP up to 25 MB, or a plain or transparent canvas (square 2000 x 2000, wide 1920 x 1080, story 1080 x 1920). HEIC opens only in browsers that support it (Safari).
- Up to 12 separate texts of up to 300 characters, several lines each. 16 fonts (Latin letters; other alphabets fall back to a device font). Each text: size, any color, outline, shadow, colored label behind straight text, letter spacing, line height, alignment, rotation, opacity, all caps. 6 quick styles: Clean, Meme, Label, Script, Varsity, Comic. Undo and redo.
- Drag to move, corner handle to resize, round handle to rotate, arrow keys to nudge. Snaps to the center lines.
- 5 shapes: Straight, Arch, Smile, Circle, Wave. The Curve slider goes from a slight bend to a full circle. Circle has a diameter, "Spread letters around the circle" and "Run along the bottom". Text for the top and the bottom of a badge = two texts.
- Download: PNG, JPG or SVG. SVG only without a photo: letters are vector shapes (no font needed), Latin letters only, outline = stroke, shadow = filter. A photo keeps its pixel size up to 16 megapixels, larger ones are scaled down. With a transparent canvas the PNG is transparent and can be cropped to the text. No watermark. The new file has no camera or location data from the original.
- Differences between the pages: Add Text to Photo starts with a photo upload. Curved Text Generator starts with an arch of text on a transparent square.
- Not there: own font upload, text on a hand-drawn path, saved projects, editing text that is already in the picture (the AI Photo Editor can remove an object, results vary), text behind a person, photo crop, stickers, batch. Each file is flat: the text cannot be edited after download.

Sharing
- Only the AI Text Effect Generator makes public share links: anyone with the link sees the image with a small textphoto.app watermark, the page works for 90 days. The downloaded PNG has no watermark.
- Pet Portrait "Copy tool link" copies a link to the tool, not to the picture.

Never claim: "deleted within 24 hours" for every tool, "never used for training", "unlimited" (except Neon), accounts, saved history, paid plans, batch processing, API, mobile app, printing or shipping, reviews, user counts.
