---
name: verify
description: Verify the DIY Wall Visualizer app (diy-wall-visualizer/) end-to-end in a headless browser with the Gemini API mocked.
---

# Verifying diy-wall-visualizer

Static app, no build step. Surface is the browser GUI; the only external
dependency is the Gemini `generateContent` endpoint, which must be mocked
(no API key in CI/sessions).

## Recipe that works

1. Serve the folder: `python3 -m http.server 8123 -d diy-wall-visualizer --bind 127.0.0.1` (background).
2. Playwright drive with the pre-installed browser:
   `npm i playwright` in a scratch dir, then
   `chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })`.
3. Mock the API at the context level:
   `context.route(/generativelanguage\.googleapis\.com/, ...)` and fulfill with
   `{ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: <b64> } }] } }] }`.
   Generate fixture "room" images by drawing on a canvas in `about:blank`
   (two colorways: one to upload as the photo, one as the mock response).
4. Drive: `setInputFiles('#fileInput', fixture)` → save key via ⚙ dialog →
   `#generateBtn` → assert `#resultCard`, request shape (URL model name,
   `x-goog-api-key` header, prompt text, inline JPEG), slider `--pos`,
   refine (source must be the previous *result*), variation (source is the
   *original* photo), history strip, download event, error modes
   (400 bad key / 429 / text-only response / 404→model fallback).

## Gotchas

- `<dialog>`'s `close` event fires as a queued task — poll/waitFor after
  clicking Save, don't assert instantly.
- Mocked HTTP error responses (400/404/429) produce
  "Failed to load resource" console errors; filter by
  `msg.location().url` before failing on console noise.
- App state is in-memory (results reset on reload); the API key persists in
  localStorage across pages of the same context — handy for the mobile pass.
