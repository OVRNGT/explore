# 🖌️ Wall Visualizer

Snap a photo of your wall, describe the DIY project — paint, board & batten, shelves, wallpaper, whatever — and get an AI-generated, photorealistic preview of the finished result **before you buy a single supply**.

![Wall Visualizer showing a before/after paint preview with a comparison slider](screenshot.png)

## How it works

1. **📷 Your wall** — take a photo right from your phone's browser (or upload / drag & drop one).
2. **📋 Your DIY plan** — pick a project type, a paint color, finish, which walls, and add free-form details ("board & batten up ¾ of the wall, oak shelf above…").
3. **✨ The reveal** — the app sends your photo + a carefully structured prompt to Google's **Gemini image model** ("Nano Banana"), which edits your actual photo: same room, same angle, same lighting — new wall. Compare with a before/after slider, refine it ("make the green darker"), roll variations, and save or share the result.

Everything is a single static page — no build step, no backend, no accounts. Your photo goes **only** to Google's Gemini API, your API key lives **only** in your browser's localStorage, and photos are downscaled + re-encoded before upload (which also strips EXIF metadata like GPS location).

## Quick start

### 1. Get a (free) Google AI Studio key

Grab one at **[aistudio.google.com/apikey](https://aistudio.google.com/apikey)** — takes about two minutes with a Google account. The free tier includes a daily allowance of image generations; on the paid tier a preview costs roughly **$0.04 per image** with the default model.

### 2. Serve the app

Any static file server works. From this folder:

```bash
python3 -m http.server 8000
# or: npx serve .
```

Then open <http://localhost:8000>.

**To use it from your phone** (where the camera is), either:

- **GitHub Pages** (nicest): in your fork, Settings → Pages → deploy from branch, then open `https://<you>.github.io/<repo>/diy-wall-visualizer/` on your phone, or
- serve it on your computer and open your computer's LAN IP from your phone on the same Wi-Fi.

### 3. Add your key & go

Open the app → ⚙ Settings → paste your key → Save. Take a photo of your wall, describe the project, hit **✨ Show me my new wall**.

## Features

- 13 project types with tuned prompts: paint, accent wall, board & batten, wainscoting, shiplap, wallpaper, exposed brick, limewash, floating shelves, gallery wall, tile, mural, or fully custom.
- 12 curated designer-ish paint colors + a full custom color picker, plus paint finishes (matte → gloss).
- "Main wall only" vs "all visible walls", and a "keep my furniture exactly where it is" guard.
- Before/after **comparison slider**, version history, one-tap **variations**, and iterative **refinement** ("thinner battens", "darker green").
- Save to camera roll / share sheet on mobile.
- Model picker: `gemini-2.5-flash-image` (fast, default) or `gemini-3-pro-image-preview` (higher fidelity), with automatic fallback if one isn't available on your key.
- Installable as a home-screen app (web manifest included). Works in light & dark mode.

## Privacy & accuracy notes

- The photo is uploaded to Google's Generative Language API to render the preview; nothing is sent anywhere else, and there is no server component to this app at all.
- Your API key is stored in `localStorage` on your device. Don't paste it into shared/public computers, and consider [restricting the key](https://cloud.google.com/docs/authentication/api-keys#securing) if you deploy this publicly.
- Previews are a **visualization, not a promise** — treat paint colors as directional and always sample a real swatch on your wall before committing.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Google rejected the API key" | Re-copy the key from AI Studio; make sure it has the Generative Language API enabled. |
| "Rate or quota limit reached" | Free-tier daily image allowance ran out — wait, or enable billing on the key. |
| Model replied with text instead of an image | Usually a safety refusal or an over-complicated ask — simplify the details and retry. |
| Photo won't load | Use a JPG/PNG/WebP; screenshots of HEIC files work if the photo itself won't. |

## Tech

Vanilla HTML/CSS/JS in three files (`index.html`, `styles.css`, `app.js`) — no dependencies, no build. The Gemini call is a single `fetch` to `models/<model>:generateContent` with the photo inline and `responseModalities: ["TEXT", "IMAGE"]`. Swapping in a different image-editing provider means reimplementing one function (`callGemini`).
