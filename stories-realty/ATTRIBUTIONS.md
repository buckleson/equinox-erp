# Attributions

STORIES Realty is a static site. This file credits the work it builds on. Nothing here is linked at
runtime except the GSAP files and the Lucide, Liquid Glass and html2canvas files in `assets/`.

## Watermelon UI (MIT)

Watermelon Platform Contributors, 2026, https://ui.watermelon.sh (MIT, `tools/watermelon/LICENSE`).
The source is React, Tailwind and Motion. We took layout, measurements and motion values and ported
them to static HTML, CSS and GSAP; no code was copied wholesale, and none of its copy or images are
used. The component files we studied are kept in `tools/watermelon/` (not deployed).

| # | Source (`src/data/contents/`) | Adapted as |
|---|---|---|
| W1 | `blocks/faq/faq-5` | `#faq` grouped layout with a sticky intro column |
| W2 | `blocks/faq/faq-6` | `#faq` question numbering and the plus/minus toggle |
| W3 | `components/accordion/variant-1` | `#faq` native `<details>`, first item open, grid-rows height animation |
| W4 | `blocks/testimonials/testimonials-2` | `.bezel` / `.bezel--navy` double-bezel cards and hover wash |
| W5 | `blocks/testimonials/testimonials-4` | `.marquee` edge fades and pause semantics |
| W6 | `animated-components/fluid-tabs` | `ui.indicator()` shared active pill (filters, tabs, chips) |
| W7 | `animated-components/carousel-slider` | `#cases` viewer swipe thresholds and slide transitions |
| W8 | `animated-components/expandable-profile-card` | `#cases` tile to viewer shared-element expand (GSAP Flip) |
| W9 | `blocks/team/team-1` | `#cases` tile hover choreography |
| W10 | `blocks/stats/stats-4` (`GlowingBorderCard`) | `#services` glow-border tiles |
| W11 | `blocks/feature/feature-2` | `#home` glass stage with overlapping glass cards |
| W12 | `blocks/footer/footer-22` | footer giant wordmark sign-off |
| W13 | `animated-components/scroll-island` | `.progress-ring` and the header progress hairline |
| W14 | `animated-components/step-indicator` | mobile figure step dots |

## Anatomy (MIT)

Copyright (c) 2026 Ryan, https://github.com/wheresryan22/anatomy (MIT, `tools/anatomy/LICENSE`). The SVG kit
(`iso-kit.mjs`, `lathe.mjs`, `tube.mjs`, `audit.mjs`, `iso.css`) is vendored unmodified in
`tools/anatomy/kit/` and is copied into `tools/figures/kit/` by the figures workstream. The two
inline figures, the hero still and the maquettes are built with it at build time. Its method
(craft, motion and verification notes) is in `tools/anatomy/SKILL.md` and `references/`.

## GSAP 3.15.1 (GreenSock standard licence)

Copyright GreenSock. Subject to the terms at https://gsap.com/standard-license. Core, ScrollTrigger,
SplitText, Flip, Observer and DrawSVGPlugin are shipped unmodified, licence banners intact, in
`assets/vendor/` and bundled into `js/vendor.js` by `build.mjs`. All GSAP plugins are free since 3.13.

## Lucide (ISC)

https://lucide.dev, lucide-static v1.47.0. The icons used are extracted from
`tools/lucide/lucide-sprite.svg` into `assets/icons/sprite.svg`. Licence: `assets/icons/LICENSE-lucide.txt`.

## liquid-glass-js (MIT)

Copyright (c) 2025 Armagan Amcalar. The Liquid Glass refraction layer in `assets/vendor/liquid-glass/` (licence file alongside). It is
used on exactly two panels (the hero card and the contact card).

## html2canvas 1.4.1 (MIT)

https://html2canvas.hertzen.com, shipped unmodified as `assets/vendor/html2canvas.min.js`; used only
by the Liquid Glass layer to snapshot the page behind a panel.

## Fonts (SIL Open Font License 1.1)

- Playfair Display (display and headings, the hero headline), Copyright 2017 The Playfair Display Project Authors (github.com/clauseggers/Playfair-Display). Latin subset, 500 normal and 400 italic, from `@fontsource/playfair-display` 5.3.0; licence in `assets/fonts/OFL-PlayfairDisplay.txt`.
- Montserrat (labels, eyebrows, buttons, caps), Copyright 2011 The Montserrat Project Authors (github.com/JulietaUla/Montserrat). Latin subset, the 600 file (serves 500 and 600), from `@fontsource/montserrat` 5.3.0; licence in `assets/fonts/OFL-Montserrat.txt`.
- Roboto (body), Copyright 2011 The Roboto Project Authors (github.com/googlefonts/roboto-classic). Latin subset, 400 and 500, from `@fontsource/roboto` 5.3.0 (published under the SIL OFL 1.1, not Apache 2.0). The rupee sign (U+20B9, from that package's latin-ext subset) is merged into both files with fontTools so the first load stays at five font files; no other glyph was changed; licence in `assets/fonts/OFL-Roboto.txt`.

All five files are self-hosted woff2 subsets in `assets/fonts/`. The OFL permits use, embedding and redistribution
with the copyright notice and licence.

## STORIES brand artwork

The logo lockups, compass star and icon tiles in `assets/img/brand/` are cut from the client's STORIES Brand Book
(Chapter 01) and are the client's property; rules for their use are in `docs/BRAND-PASS.md`.

## 60fps.design

Inspiration only for the micro-interaction curves and timings (V2-PLAN § 3.8). No code or assets.
