# OVRNGT — Back to School (Shopify page)

A bright, school-themed landing page for the **OVRNGT Back to School** drop.
Everything is self-contained in [`index.html`](index.html) — inline CSS, inline
JS, emoji artwork, no image files or build step required. Open the file in any
browser to preview it.

## What's on the page

- Scrolling announcement bar (sale / free shipping / promo code)
- Sticky header with fridge-magnet style OVRNGT logo and nav
- Notebook-paper hero with giant multicolor headline, floating school doodles,
  a "40% OFF" sticker, and a live **countdown timer**
- Ruler divider + chalk-strip marquee
- "Shop by Class" category cards (sticker/washi-tape style)
- "Top of the Class" featured product grid with grades and sale badges
- Chalkboard "Syllabus" perks section (shipping, student discount, returns)
- Cut-out coupon with a **copy-code button** (`SCHOOLED20`)
- "Join the Honor Roll" email signup
- Full footer

Responsive down to small phones, keyboard-accessible, and honors
`prefers-reduced-motion`.

## Adding it to Shopify

**Option A — paste into a Page (quickest):**

1. Shopify admin → **Online Store → Pages → Add page**.
2. Title the page `OVRNGT Back to School`.
3. In the content editor click the **`<>` (Show HTML)** button.
4. Copy everything between `<body>` and `</body>` in `index.html`
   (the `<style>` block, the markup, and the `<script>` block) and paste it in.
5. Save — and avoid switching back to the rich-text view afterwards, since the
   visual editor can strip `<style>`/`<script>` tags.

> Tip: hide the theme's own header/footer on this page (or remove the
> `.site-header` / `.site-footer` blocks from the paste) if your theme already
> renders them.

**Option B — custom template (cleanest):**

1. **Online Store → Themes → Edit code → Templates → Add a new template** →
   type *page*, name it `back-to-school`.
2. Add a **Custom Liquid** section (or paste the body content into the
   template) with the same content as Option A.
3. Assign the template to the page under **Pages → OVRNGT Back to School →
   Theme template**.

## Things to customize

| What | Where |
| --- | --- |
| Sale end date for the countdown | `data-deadline="2026-09-07T23:59:59"` on the `.countdown` element |
| Discount code | The `.coupon__code` element (`SCHOOLED20`) and the announcement bar copy |
| Product/collection links | `href="/collections/..."` and `href="/products/..."` throughout |
| Colors | CSS custom properties at the top of the `<style>` block (`--yellow`, `--red`, `--blue`, …) |
| Fonts | Google Fonts `@import` (Luckiest Guy + Nunito); falls back to system fonts if removed |

The email form is front-end only — to collect real signups, replace it with
Shopify's newsletter form (`{% form 'customer' %} … {% endform %}`) or your
email app's embed, keeping the same classes for styling.
