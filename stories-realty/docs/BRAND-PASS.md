# Brand pass (from STORIES Brand Book, Chapter 01: Logo Variations)

Source: the client's brand book PDF (8 pages; the pages are images). Its rules are summarised below.

## Brand facts
- **Colours:**
  - Navy `#12233F`
  - Gold `#C9A24B` (REALTY on light)
  - Champagne `#E8C88A` (wordmark on navy)
  - Ivory background (about `#F7F6F2`)
- **Typography seen in the book** (identified visually; the PDF embeds no font names):
  - Display headings: a high-contrast didone serif (Playfair Display style, e.g. "The Signature", "Six lockups, one system").
  - Labels and eyebrows: Montserrat, uppercase, wide tracking (e.g. "STORIES BRAND BOOK · CHAPTER 01", "A · MASTER ARTWORK").
  - Body: a neutral grotesk (Roboto style).
- **Lockups** (cut from the book into `assets/img/brand/`, transparent PNG/WebP):
  - `stories-horizontal-compact-{light,dark}` (+ `-480.webp`): website header and slide headers. The book names Horizontal Primary for website headers; Compact is the version under 280px wide.
  - `stories-horizontal-light`, `stories-stacked-light`, `stories-stacked-compact-light`, `stories-stacked-dark`, `stories-wordmark-light`.
  - `stories-inline-light` (+ `-480.webp`): footers and tight strips.
  - `compass-star-720.webp`: the mark on its own.
  - `favicon-16/32.png`, `apple-touch-icon.png`, `icon-192/512.png`: the star on a Navy tile with 22% corner radius (book rule: favicon always on the Navy tile).
- **Minimum screen sizes:**
  - Stacked primary 220px
  - Stacked compact 120px
  - Horizontal primary 280px
  - Horizontal compact 160px
  - Inline 140px
  - Star 24px
- **Clear space:** 1x, where x is the cap height of the S in STORIES, on every side.
- **Misuse rules (binding):**
  - Never retype the wordmark (it is artwork, not a font).
  - Never rotate, recolour, outline, stretch, add effects (no glows, bevels, extra shadows, gradients or outlines), or place on busy grounds.
  - Full colour must not go on beige, sand or mid-tones: use Navy one-colour or reversed there.
  - Keep 1x clear space.
- **Colourway by background:**
  - Full colour light (Navy STORIES, Gold REALTY) on white and ivory.
  - Full colour dark (Champagne wordmark) on Navy.

## Changes to make on the site
1. **Header:**
   - Use the logo artwork, not typed text.
     - Light header: `stories-horizontal-compact-light-480.webp`.
     - Dark-band header over the hero: `stories-horizontal-compact-dark-480.webp`.
   - Display at about 160–200px wide on desktop and at least 160px (book minimum) on phones, with width and height attributes, and alt "STORIES Realty".
   - Remove the typed "STORIES Realty" brand text and the separate star img in the header.
2. **Footer:**
   - Use `stories-inline-light` or the stacked lockup (dark colourway on navy footer: `stories-stacked-dark` or `stories-horizontal-compact-dark`).
   - Remove the giant typed "STORIES" sign-off wordmark (it retypes the wordmark). Replace it with the actual artwork at large size, or drop the sign-off.
3. **Hero:**
   - The star watermark must NOT rotate (remove the spin animation). Keep it static.
   - Allowed: a subtle scroll parallax (translate only) and opacity.
   - Use `compass-star-720.webp` as the watermark image.
   - Check that no glow or drop-shadow filters are applied to any logo or star anywhere.
4. **Favicon and icons:**
   - Replace the favicon links with the new tiles: `favicon-32.png`, `favicon-16.png`, `apple-touch-icon.png`, and a `manifest`-free `<link rel="icon" sizes="192x192">`.
   - Set the OG image to a navy card with the stacked dark lockup if `share.jpg` is generated.
5. **Typography (site-wide, via tokens):**
   - Display and headings: **Playfair Display**, self-hosted from npm `@fontsource/playfair-display`, latin, woff2. Weights 400/500 normal plus 400 italic if used; preload the heading weight. It replaces Anek Latin for headings and Cormorant in the hero, so the brand has one display serif. Keep the hero's gold italic "legacy." in Playfair italic.
   - Labels, eyebrows, buttons and small caps: **Montserrat** (`@fontsource/montserrat`, 500/600), uppercase with tracking around 0.18–0.3em where the design uses caps labels. Keep sizes ≥ 13px.
   - Body: **Roboto** (`@fontsource/roboto`, 400/500), replacing Figtree.
   - The ₹ glyph: check it renders in Roboto (it does in Roboto's latin-ext/"currency" coverage; include the subset that has U+20B9 or fall back cleanly).
   - Remove the unused Anek, Figtree and Cormorant files and @font-face rules, and update ATTRIBUTIONS.md (OFL/Apache licences).
   - Keep the font budget: at most 5 font files on first load.
6. **Palette alignment:**
   - Make sure the site tokens for navy, gold and champagne equal the brand values (`#12233F`, `#C9A24B`, `#E8C88A`).
   - Wherever the v2 "champagne" token differs, move it to the brand value and re-check contrast (AA).
7. **Tests:**
   - Update the cases that assert the fonts, header brand text, footer sign-off or hero spin.
   - Add BRAND-01 to BRAND-05:
     - BRAND-01: the header logo is an img with alt and no typed wordmark.
     - BRAND-02: the hero star does not rotate (computed `animation-name` none and transform without rotation after 2s).
     - BRAND-03: the favicon links resolve.
     - BRAND-04: no filter, drop-shadow or glow on logo or star images.
     - BRAND-05: `document.fonts.check` for Playfair Display, Montserrat and Roboto.
