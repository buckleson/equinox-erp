# V4 audit: mobile hero gap, mandate figure, and phone speed

Scope: `index.html`, `cases.html`, `gallery.html` at commit `4765b50`, built with `node build.mjs` and served by a
Pages-like gzip server (the one in `tests/lighthouse.mjs`). The browser was Playwright Chromium 157 with Android emulation
(`isMobile`, `hasTouch`, Pixel UA) for widths under 1280. `#nri` is excluded because another developer is replacing it.

Scratch root (screenshots, JSON, scripts): `/tmp/claude-0/-home-user-equinox-erp/73f70644-23b2-562b-acce-3bf68999749f/scratchpad/v4/`.
In the rest of this file, `$V4` means that path.

- Section screenshots: `$V4/shots/<page>/<WxH>/<nn>-<section>-{top|mid|end}.png`, plus `99-bottom.png` and `full.png`.
  They cover 3 pages and 10 viewports: 320x568, 360x800, 390x844, 412x915, 768x1024, 1024x768, 844x390, 1280x800,
  1440x900 and 1920x1080.
- Contact sheets: `$V4/shots/sheets/*.png`.
- Automated walk: results in `$V4/walk-all-index_cases_gallery.json`, summary in `$V4/walk-summary.txt`.
- Performance runs: `$V4/perf-{index,cases}-base-cpu4.json` and `$V4/ab-index*.json`.
- Scripts: `$V4/scripts/` (`walk.mjs`, `perf.mjs`, `ab.mjs`, `idle.mjs`, `trace.mjs`, `m2.mjs`, `desk.mjs`).

---

## 1. Root causes of the client complaints

### 1.1 Complaint 1: empty navy hero, with the headline starting about 55 % down the screen

**Not reproducible with a real 360-px layout viewport.** At 360x800 (Android emulation) the tagline top is at 88 px
(11 %) and the h1 top at 154 px (19 %). The hero is 1,248 px tall (1.56 screens), so the content is taller than the
screen and `justify-content: flex-end` has no effect. Screenshot: `$V4/shots/repro-hero-360.png`.

**Reproduced exactly when the layout viewport is about 980x2178 CSS px.** That is Chrome Android with "Desktop site"
turned on, or an in-app WebView that ignores `<meta name="viewport">`: the page lays out at 980 px and is scaled to the
360-px screen, so `100svh` becomes about 2,178 CSS px. In that mode the tagline starts at 1,234/2,178 px, which is
**57 %** of the screen. Screenshot: `$V4/shots/hyp-desktopsite-hero.png`.

The cause in the code is in `css/sections/hero.css`, `.hero`:

```css
display: flex; flex-direction: column; justify-content: flex-end;   /* content pinned to the bottom */
min-height: 100svh;                                                 /* height follows the viewport, no upper bound */
```

Any viewport taller than the hero content leaves an empty band above the copy, and that band grows with the viewport
height. Measured: 0 at 360x800, 339 px at 1920x1080 (`$V4/shots/index/1920x1080/01-home-top.png`), and 1,234 px at
980x2178. The star watermark (`.hero__star`, `top: 50%`) sits in the middle of that band, which is why the client sees
"only the star". `.hero__sky` is positioned from the bottom, so the skyline stays with the content and does not help
fill the gap.

### 1.2 Complaint 2: the Fig 2 "Anatomy of a mandate" plate is narrow and tall, with the steps beside it

The screenshot matches the **≥ 48rem diptych** in `css/figure.css` (`@media (min-width: 48rem)`), not the phone layout.
Steps can only sit to the right of the plate when the layout viewport is at least 768 px wide. The same 980x2178 run
reproduces every detail. Screenshot: `$V4/shots/hyp-desktopsite-mandate.png`. Plate rect: 54,80, 425x2074 CSS px
(156 px wide on screen). Step pitch: 1,220 px (`--step-min-h-wide: 56svh`).

A real **768x1024 portrait tablet** shows the same fault in a milder form. Plate: 332x920. Step pitch: 573 px.
Screenshot: `$V4/shots/sheets/t768.png`, which is the client's picture on a real device class.

Causes (all owned by WS-A):

| # | Where | What it does |
|---|---|---|
| M1 | `css/figure.css` `@media (min-width:48rem) .story__stage { grid-column: 1/7; height: calc(100svh - var(--header-h) - 2*var(--space-lg)); }` (1/8 at 64rem) | The width comes from the columns and the height from the viewport, with no aspect cap. On portrait or tall viewports the plate is 2.8x (768x1024) to 4.9x (980x2178) taller than it is wide. |
| M2 | `css/figure.css` `.story__step { min-height: var(--step-min-h-wide, 56svh) }`, 62svh at 64rem, tokens in `css/sections/mandate.css` | The step spacing grows with the viewport height: 573 px at 768x1024 and 1,220 px at 980x2178. Each step holds about 150 px of text, so 400 to 1,000 px of empty space sits between steps. |
| M3 | `css/figure.css` `.figure-plate { display: grid; place-items: center }`, overridden to `.bezel.figure-plate { display: block }` without resetting `justify-items` | Chromium 157 applies `justify-items: center` to block-level children (block-layout alignment). `.bezel__inner`, the white card, therefore shrinks to the width of the SVG, which is sized by height (`.iso-svg { height:100%; width:auto }`). Card width at 320x568: **149 px** in a 272-px plate. At 360x800: 256 of 312 px; at 390x844: 276 of 342 px. This is the "narrow card with a small drawing" even on phones. Setting `justify-items: normal` restores 258 px at 320 (tested). |
| M4 | `.progress-ring` (bottom-left of the plate, `--p` 0..100) | It reads as a **loading spinner** at every width. At 320x568 it overlaps the readout ("St◯ of 6, Salesforce") and the dots overlap "Fig 2" (`$V4/shots/sheets/p320b.png`). |
| M5 | `.motion-ok .mandate .story__step .story__num { opacity: .4 }` plus `.motion-ok .story__step { transform: translateY(8px) }` for idle steps | Step 00 is "greyed out" until the 78 %/62 % trigger line passes it. Before the first sync every step is idle. |
| M6 | Phones: `.story__stage { position: sticky; top: calc(var(--header-h) + var(--space-xs)) }` with no mask above | Step cards scrolling under the stage show through the `--space-xs` strip between the header and the plate (`$V4/shots/sheets/i360-a.png`, 2nd frame, "00" above the plate). In 844x390 landscape the dock covers the bottom 40 % of the 416-px plate. |

Recommended answer to the client: check ⋮ → "Desktop site" in Chrome. We still harden the layout so it holds in that
mode, on portrait tablets and on any tall viewport (WS-A, WS-B).

### 1.3 Complaint 3: "a little slow"

The causes are measured in § 3. In order of perceived impact:

1. Tap latency on the case filters: **350 to 490 ms INP** at 4x CPU.
2. Continuous CPU burn while the mandate figure or the gold ticker is on screen: **33 %** and **21 %** of the main
   thread at 4x CPU while the user is idle.
3. GSAP-driven style recalculation while scrolling.
4. 294 KB of images on home, of which 150 KB is a watermark shown at 8 % opacity.

---

## 2. Issue list (prioritised)

P1 = visible defect the client will notice; P2 = polish or robustness; P3 = minor. "All phones" means 320 to 412.
Paths are under `$V4/shots/`.

### 2.1 Home (`index.html`)

| ID | P | Section / viewports | Issue | Evidence |
|---|---|---|---|---|
| I-01 | P1 | `#home`: tall viewports (1920x1080, desktop-site 980x2178) | Empty navy band above the copy, from `flex-end` plus an unbounded `min-height:100svh` (§ 1.1) | `hyp-desktopsite-hero.png`, `index/1920x1080/01-home-top.png` |
| I-02 | P1 | `#mandate`: 768x1024 and any ≥48rem portrait viewport | Tall narrow plate, small drawing, 400 to 1,000 px empty gaps between steps (M1, M2) | `sheets/t768.png`, `hyp-desktopsite-mandate.png` |
| I-03 | P1 | `#mandate`: all phones | Card shrink-wrapped to the drawing: 149 px wide at 320 (M3). Ring looks like a spinner and overlaps the readout at 320 (M4). Dots overlap "Fig 2" at 320 | `sheets/p320b.png`, `index/320x568/05-mandate-mid.png` |
| I-04 | P2 | `#mandate`: phones | Captions show through above the sticky stage (M6). Step 00 dimmed before first sync (M5) | `index/360x800/05-mandate-mid.png` |
| I-05 | P2 | `#mandate`: 844x390 | The ≥48rem diptych in a 390-px-high window: plate 365x416 (taller than the viewport), bottom under the dock | `index/844x390/05-mandate-mid.png` |
| I-06 | P1 | `#alliances`: all phones | Brand wordmarks break mid-word in the 3-column wall: "TONINO LAMBOR GHINI", "RADISSO N", "CYGNE T", "BEST WESTER N", "Internat ional". "Fractionals" touches its cell edge at 360 | `sheets/i360-c.png` (frames 3 and 4) |
| I-07 | P2 | All sections: all phones | The WhatsApp FAB permanently covers the right 64 px of content above the dock: capital amounts ("₹120 (", "₹30 C"), mandate step text, the home cases CTA arrow, the footer credits line | `sheets/i360-c.png`, `sheets/i360-d.png`, `sheets/cases-360.png` |
| I-08 | P2 | `#cases` (home block): phones | Maquette images are clipped by the info card and the tile edge. The parallax offset shows a hard cut, e.g. Earth Aroma and Cradle of Life | `sheets/cases-360.png` (frames 4 and 5) |
| I-09 | P2 | `#about`: phones | Founder portrait slot is a 300-px navy box with a small star, a placeholder that reads as an empty box. Keep it until the photo arrives, but cap its height on phones (about 200 px) | `sheets/i360-b.png` (frames 2 and 3) |
| I-10 | P2 | 844x390 landscape, all pages | Header (56 px) plus dock (about 64 px) take 31 % of a 390-px-high screen. The hero lead and the plate sit under the dock | `index/844x390/01-home-top.png` |
| I-11 | P3 | Section ends: all widths | Last items of a section stay at opacity 0 while they sit in the bottom 15 % reveal margin (`motion.inView` `-15%`), e.g. `#about` wordmarks "DLF" and "Lamborghini" and the `#services` chips. They do reveal on further scroll, so this is not a stuck state. Checked: nothing at the page bottom stays hidden | `walk-summary.txt` |
| I-12 | P3 | Header pill, ≥64rem | While `#mandate` is in view the pill highlights "About" (mandate has no nav item) | `sheets/mand-desk.png` |
| I-13 | P3 | `.ticker`: phones | The marquee's first item is clipped by the pause button ("/ YEAR, 2023 TO 2025 ₹10(") | `sheets/i360-b.png` (frame 2) |

No horizontal overflow on any page or viewport (`scrollWidth === innerWidth` everywhere). No text under 13 px. No
broken images. No console errors. Nothing in the footer is covered by the dock or FAB at the maximum scroll position.

### 2.2 Cases (`cases.html`) and gallery (`gallery.html`)

| ID | P | Viewports | Issue | Evidence |
|---|---|---|---|---|
| C-01 | P1 | All, touch | Filter taps take **352 to 488 ms** (INP "poor") at 4x CPU: `Flip.getState` over 19 tiles, the re-layout, then a synchronous `motion.refresh()` (`js/sections/cases.js` `apply()`) | § 3.3 |
| C-02 | P2 | Phones | "Legacy client" tiles (Elements, Olympia, Artha & Axiom) are tall cards whose top 60 % is an empty gradient | `sheets/cases-360.png` (frame 3) |
| C-03 | P3 | All | Watermark titles are cropped at the tile edge ("Geethanjal", "Lamborghini", "Swasya"). This is intended as decoration, but it reads as a bug on the narrowest tiles; consider clipping at a word boundary or scaling down | `sheets/misc2.png` |
| C-04 | P2 | Phones | FAB covers the right edge of tiles and the "Work with us" end CTA (same as I-07) | `sheets/cases-360.png` |
| G-01 | P3 | All | Gallery: same as C-03 and C-04; no other findings | `gallery/*` |

---

## 3. Performance findings

Setup: 360x800, DPR 2, Android UA. Network: 562.5 ms RTT, 1.47 Mbps down, 675 kbps up (Lighthouse "Slow 4G",
DevTools method). CPU throttle 4x. Scroll was driven by `Input.synthesizeScrollGesture`, 600 px per gesture at
1,200 px/s, through the whole page. Headless touch gestures do not scroll at all (a harness limit, also true on a blank
page), so wheel gestures were used. Compositor scrolling on a real phone is smoother than this, but scrub-linked work and
tap latency are the same.

### 3.1 Load

| | Home | Cases |
|---|---|---|
| FCP / LCP (element) | 1.87 s / 1.87 s (`.hero__lead`) | 1.69 s / 1.69 s |
| Long tasks during load (>50 ms) | 230, 138, 58, 54, 73, 54 ms → TBT ≈ 307 ms | 170, 88, 79, 52 ms → TBT ≈ 189 ms |
| Long-task content | Style and layout of a 2,218-element DOM, image decode, `ScrollTrigger._refreshAll` on `load` | Layout (107 ms) and paint |
| Bytes (gzip) | 535 KB: images 294, fonts 106, JS 83.5, CSS 27.5, HTML 24.4 | 293 KB: images 105, fonts 84.5, JS 76.3 |
| Largest files | `compass-star-720.webp` **147 KB** (8 %-opacity watermark; SEO-PLAN 6.7 targeted ≤ 40 KB), `vendor-home.js` 50 KB, footer logo `…-dark-480.webp` **43 KB**, `compass-star-256.webp` 31 KB, 5 fonts at 18 to 23 KB each | `vendor-cases.js` 57 KB, footer logo 43 KB |

Also loaded on phones but not needed there: `SplitText.min.js` (why.js) and `js/core/liquid.js`, which bails out. No
external origins; there is nothing to preconnect.

### 3.2 Scroll (home, full page 21.7k px, about 22 s)

Baseline, uncontended run: 991 frames; **12 frames > 50 ms, 2 > 100 ms (max 150 ms)**; p95 frame 33 ms (30 fps);
4 long tasks during scroll (max 82 ms). During the scroll the main thread was busy for 12.3 s of 21.7 s (57 %):

| Work | Time |
|---|---|
| Style recalculation | 1.9 s (2,655 recalcs) |
| Layout | 0.8 s (767 layouts, forced by GSAP/ScrollTrigger reads) |
| Paint | 2.3 s |
| Layerize | 2.1 s |
| Script | 0.9 s (GSAP ticker `zl`; `motion.inView` boot callbacks at `home.js:85`) |

A run made while other jobs shared the CPU (closer to a busy phone) gave 50 frames > 50 ms and 22 long tasks of up to
138 ms. Cases scrolls cleanly: 0 frames > 50 ms, no long tasks.

What runs on scroll on home:

| Item | Count on home (360) |
|---|---|
| ScrollTriggers | 107 at boot (the ADR-017 budget is ≤ 50), 25 left after the one-shot reveals have fired |
| Scrubbed timelines | 4 (hero star and skyline, about, alliances, why) |
| `onUpdate` handlers | 2 (mandate progress ring, cases maquette parallax) |
| Pins | 0 |
| Smooth-scroll library (Lenis or ScrollSmoother) | none |
| Window scroll listener | 1 (`figure.js` `onScroll`, debounced at 160 ms) |
| Elements with `backdrop-filter` | 29 (`hero__card, case__plate, capital__ledger, corridor__tag, ally, contact__direct, dock, sheet, viewer__close`) |
| Infinite CSS loops | 4 marquee rows, plus 4 `iso-flow` conduits while the mandate figure is lit |
| Hero star canvas | 1 (static, painted once) |
| SVG nodes | 453 (mandate figure, inlined lazily) |
| Split heading lines | 283 |
| `will-change` | 0 |

**Idle cost while the user is not scrolling** (4x CPU, main-thread ms per second; baseline noise is 20 to 110):

| In view | ms/s | Cause |
|---|---|---|
| `#mandate` | **328** | `iso-flow`: an infinite `stroke-dashoffset` CSS animation on 4 conduits. It cannot be composited, so it repaints every frame |
| `.ticker` | **209** | Gold ticker marquee: a 5,100-px row under a `mask-image` |
| `#testimonials` | 106 | Marquee |

**A/B tests while scrolling** (`$V4/ab-index*.json`; CSS injected; values are base → variant):

| Variant | Paint | Layerize | Frames > 50 ms | Long tasks |
|---|---|---|---|---|
| `content-visibility:auto` on below-fold sections | 2.3 → **0.9 s** | 2.1 → 1.07 s | 25 → 11 | 5 → 1 |
| Marquees off | — | −0.4 s | — | — |
| `backdrop-filter` off | no measurable change while scrolling (the cost is in sheet open; see § 3.3) | | | |
| Reduced motion (no GSAP work at all) | — | — | 1 | 0 (script 0.1 s, style 0.09 s), so the GSAP reveals, scrubs and figure are the scroll cost |

### 3.3 Interactions (Event Timing, worst event duration, 4x CPU)

| Interaction | Duration |
|---|---|
| Home dock "Services" (anchor jump) | 56 to 80 ms |
| Home dock "More" (sheet open) | **208 to 272 ms** |
| Home FAQ open | 40 to 80 ms |
| Cases filter Signature / Results / All | **352 / 360 / 392 ms** (488 ms max) |
| Cases dock "More" | 88 to 120 ms |

### 3.4 Top causes of perceived slowness and fixes (expected wins at 4x CPU)

| # | Cause | Fix | Expected win |
|---|---|---|---|
| F1 | Case filter INP 350 to 490 ms | On `mob` and touch: no Flip (toggle `hidden`, then 150 ms opacity on the newly shown tiles); everywhere: `Flip.getState` on the tiles that change only; move `motion.refresh()` to `requestIdleCallback` (`timeout: 300`) | INP **< 150 ms** (−250 ms or more) |
| F2 | Mandate `iso-flow` repaints 328 ms/s | On `mob`, static dashes (no `data-flow` animation). On desktop, run it for 2 iterations after each step change (`animation-iteration-count: 2`, restarted by `data-flow` toggling) instead of `infinite` | −30 % main-thread time while the figure is in view; also battery |
| F3 | Ticker marquee 209 ms/s | On touch (`(hover: none)`): no `mask-image` (fade with two gradient pseudo-elements instead, or none) and a slower `--marquee-dur`. Pause after one loop until the next user scroll is optional (YAGNI) | −15 to 20 % main-thread time on the first screen |
| F4 | 107 ScrollTriggers at boot, GSAP style recalcs | Batch rises with `ScrollTrigger.batch` (planned in SEO-PLAN 6.2, not done); on `mob`, drop the 4 scrubs (hero star and skyline parallax, about, alliances, why: decoration only); kill the `figure.js` window scroll listener (ScrollTrigger already calls `onToggle`) | ST ≤ 50 at boot; scroll style + layout −40 %; frames > 50 ms ≤ 5 |
| F5 | Paint and layerize while scrolling | `content-visibility:auto; contain-intrinsic-size:auto 1000px` on `#team`, `#faq`, `#contact` and the footer **only**, the sections below the last scrub or step trigger, so no ScrollTrigger start moves. This narrows ADR-011, which rejected page-wide use; record it as an ADR amendment | Paint about −30 % on home (full-page cv measured −60 %) |
| F6 | Sheet open 208 to 272 ms | On `mob`, the sheet and its scrim use a solid `--color-paper` or navy `-a92` tint instead of `backdrop-filter: blur()`; the dock keeps its blur | Sheet INP < 120 ms |
| F7 | Image weight | Re-encode `compass-star-720.webp` at 576 px, quality 50, target ≤ 40 KB (it shows at 8 % opacity); `stories-horizontal-compact-dark-480.webp` target ≤ 15 KB; `compass-star-256.webp` target ≤ 12 KB | −160 KB on home (−54 % of image bytes), about −0.9 s of Slow 4G transfer that competes with fonts and JS |
| F8 | Phone-only dead weight | Do not inject `liquid.js` when `!env.desk()`; load SplitText on demand only on `desk` (why.js line reveal is CSS on `mob`) | −1 request, about −4 KB JS on phones |

Not recommended: a smooth-scroll library (none present; ADR-017 bans it), scrubs on touch, or pinning. Do not preconnect
anything: the site has no external origins.

---

## 4. Fix plan: three Sonnet workstreams, no overlapping files

Common rules: HANDOFF §§ 4 to 7 apply. Run `node build.mjs && node build.mjs --check`. Nobody touches
`src/partials/nri.html`, `css/sections/nri.css` or `js/sections/nri.js`. A change needed in another stream's file goes
in the final report as a request. YAGNI: no new libraries, tokens only where a value is shared, no redesign.

### WS-A: Mandate figure and sticky stories

**Owns:** `css/figure.css`, `css/sections/mandate.css`, `css/sections/model.css`, `js/core/figure.js`,
`js/sections/mandate.js`, `js/sections/model.js`, `src/partials/mandate.html`, `src/partials/model.html`,
`src/partials/figures/**`, `tools/figures/**`.

1. **Phone layout (under 48rem)**
   - 1.1 Fix M3: `.bezel.figure-plate { justify-items: stretch; }` (or `display:block` plus `place-items: normal`). The
     card fills the plate width, and the SVG is `width:100%; height:auto; max-height:100%`.
   - 1.2 Compact sticky stage: `height: auto; aspect-ratio: 640/560; max-height: min(44svh, 22rem)`. Cover the
     `--space-xs` strip above the stage with the stage's ground (a `box-shadow` of `0 calc(-1 * var(--space-xs)) 0 var(--story-ground)`
     or `top: var(--header-h)` plus `padding-top`).
   - 1.3 Remove the progress ring on phones (`display:none` under 48rem); the dots already show progress. Move the dots
     below the "Fig 2" label row so they do not collide at 320.
   - 1.4 Short phones (`max-height: 40rem`) and landscape phones: no sticky stage. The figure is a plain block above the
     steps and the steps are a plain list (same as `html:not(.motion-ok)`).
2. **Diptych (≥ 48rem)**
   - 2.1 Use the diptych only when the window is landscape-ish: `@media (min-width: 64rem), (min-width: 48rem) and (min-aspect-ratio: 4/5)`.
     Portrait tablets (768x1024) get the phone layout from step 1.
   - 2.2 Cap the stage: `height: min(calc(100svh - var(--header-h) - 2 * var(--space-lg)), 46rem)` plus `aspect-ratio`
     guard `max-height: calc(var(--stage-w) * 1.15)`. If a container query is simpler, use `container-type: inline-size`
     on `.story__stage` and `max-height: 115cqi`.
   - 2.3 Steps: `min-height: min(56svh, 30rem)` (62svh at 64rem becomes `min(62svh, 34rem)`). The trigger lines stay at
     0.62 and 0.78.
3. **States**
   - 3.1 Idle step dimming (M5) only after the first `mirror()`. Before that, show step 0 at full strength.
   - 3.2 Fix F2: no `data-flow` on `mob`; on desktop, `iso-flow` runs 2 iterations per step change.
   - 3.3 Remove the window `scroll` listener in `figure.js` (`onToggle` plus the refresh `sync` cover it).
4. Check `#model` (it shares `figure.css`) at the same viewports. Nothing in it may regress.

**Acceptance:** V4-MAND-01 to -07 and V4-PERF-03 pass. MAND-02/03/04/05 and FIG-01..05 still pass (MAND-03's
stage-top tolerance applies to the new top). Screenshots at 320, 360, 768x1024, 844x390, 1440 and 980x2178 attached to
the report.

### WS-B: Hero, chrome, FAB, marquee and images

**Owns:** `css/sections/hero.css`, `js/sections/hero.js`, `src/partials/hero.html`, `css/chrome.css`,
`js/chrome/nav.js`, `src/partials/{header,dock,sheet}.html`, `css/sections/fab.css`, `js/sections/fab.js`,
`src/partials/shared/fab.html`, `css/components.css` (marquee block only), `js/core/ui.js`, `assets/img/brand/*`
(re-encodes only), `css/sections/about.css` (portrait cap).

1. **Hero (I-01)**
   - 1.1 `.hero { justify-content: center; min-height: min(100svh, 56rem); }`. Under 48rem use
     `justify-content: flex-start`: the content is taller than the screen anyway, so the copy starts under the header.
   - 1.2 Position the star from the top of the copy (`top: 15%`), not from the vertical centre of the section.
   - 1.3 Keep `svh`; no `vh` (HANDOFF rule).
2. **FAB (I-07, C-04)**
   - Under 64rem, hide the FAB (`data-hidden`, opacity and transform) while the user scrolls down. Show it again on
     scroll up or after 1.2 s idle. Use one `ScrollTrigger.create({ onUpdate: self => self.direction })`, not a scroll
     listener. Keep the existing `#contact` hide.
3. **Sheet (F6)**: under 64rem, no `backdrop-filter` on `.sheet` and its scrim; use a solid tint.
4. **Landscape (I-10)**: at `(orientation: landscape) and (max-height: 30rem)`, a compact dock (icons only, 48 px) and a
   header that hides on scroll down. Reuse the direction state from 2.
5. **Marquee (F3, I-13)**: under `(hover: none)`, no `mask-image` on `.marquee[data-running]`. Give the ticker its
   pause button its own background so it never overlaps item text.
6. **Images (F7)**: re-encode `compass-star-720.webp` (≤ 40 KB), `stories-horizontal-compact-dark-480.webp`
   (≤ 15 KB) and `compass-star-256.webp` (≤ 12 KB) with `cwebp`. Keep file names and dimensions so no markup changes.
7. **About portrait (I-09)**: under 48rem, `max-height: 14rem` on the placeholder frame. A real photo still uses the slot.
8. **Nav (I-12)**: map `#mandate` to no pill (clear `aria-current`) rather than "About".

**Acceptance:** V4-HERO-01 to -04, V4-FAB-01, V4-PERF-02, -05 and -06, V4-RESP-02 pass. HERO-* and FAB-* still pass.

### WS-C: Boot and motion budget, cases, alliances and tests

**Owns:** `js/main.js`, `js/core/motion.js`, `js/core/env.js`, `js/sections/{cases,about,alliances,why,services,testimonials}.js`,
`css/sections/{cases,gallery,alliances,team,faq,contact}.css`, `css/layout.css`, `tests/site.spec.mjs`,
`tests/TEST-CASES.md`, `docs/ADR.md` (ADR-011 amendment).

1. **Filters (F1, C-01)**: in `cases.js` `apply()`, no Flip on `mob` or under `(hover: none)`; elsewhere, Flip only the
   tiles whose visibility changes. Defer `motion.refresh()` to idle (300 ms timeout).
2. **ScrollTrigger budget (F4)**
   - 2.1 Make `motion.rise` use `ScrollTrigger.batch` (one trigger per group).
   - 2.2 Do not create the about, alliances and why scrubs on `mob` (the hero scrub is WS-B, `hero.js`).
   - 2.3 Boot count ≤ 50 at 360 and at 1440.
3. **Phone dead weight (F8)**: `main.js` loads `liquid.js` only when `env.desk()`; `why.js` loads SplitText only on `desk`.
4. **content-visibility (F5)**: in `layout.css`, apply it to `#team`, `#faq`, `#contact` and the footer, with
   `contain-intrinsic-size: auto 1000px`. Amend ADR-011 with the reason and the measured win. Verify that liquid glass on
   the contact card still mounts on desktop (html2canvas snapshot).
5. **Alliances wall (I-06)**: on phones, 2 columns for the long wordmarks, or `hyphens: none; overflow-wrap: normal;
   word-break: keep-all` with a font-size clamp so a single word never splits. "Fractionals" must fit its cell at 320.
6. **Cases tiles (I-08, C-02)**: clip the maquette inside the plate (`overflow: clip` on the visual and the parallax
   amount halved on `mob`); legacy-client tiles get `min-height: auto` on phones so there is no empty upper 60 %.
7. **Tests**: add the cases in § 5 to `tests/site.spec.mjs` and `tests/TEST-CASES.md`. Tag each case with its part
   (`mandate`, `hero`, `fab`, `cases-page`, …) so `--section` works. Add the 980x2178 desktop-site emulation helper
   (`open({ width: 980, height: 2178, deviceScaleFactor: 360/980, mobile: false, touch: true })`).

**Acceptance:** V4-CASE-01, V4-ALLY-01, V4-PERF-01 and -04, V4-RESP-01 and -03 pass. All existing tests pass or are
updated in the same commit with the reason (e.g. PERF-09 DOM count, MSCROLL-05).

Order: WS-A, WS-B and WS-C run in parallel. WS-C writes the tests first against the current build, so they fail. WS-A
and WS-B then make them pass. Integration runs `node tests/site.spec.mjs` and `node tests/lighthouse.mjs --form=mobile`.

---

## 5. New and changed test cases (`tests/site.spec.mjs`, `tests/TEST-CASES.md`)

Mobile emulation means `{ mobile: true, touch: true }` and DPR 1 unless stated. "Desktop-site" means a 980x2178 layout
with touch and no mobile viewport.

| ID | Viewports | Assertion (measurable) | Edge cases |
|---|---|---|---|
| V4-HERO-01 | 320x568, 360x800, 390x844, 412x915 | `.hero__title` top ≤ **45 %** of `innerHeight` and `.hero__tagline` top ≤ `header-h + 48 px`, after `data-ready`. Today: 19 % at 360 (pass) | `html.enter` still set; reduced motion; JS off |
| V4-HERO-02 | 768x1024, 1280x800, 1920x1080, 2560x1440, desktop-site 980x2178 | Empty band from `#home` top + header to the tagline top ≤ **25 %** of the hero height; hero height ≤ 56rem + header when the content is shorter. Today: 57 % at 980x2178 (fail) | Landscape 844x390 (`min-height: 0` path) |
| V4-HERO-03 | 360, 1440 | The star `.hero__star` box intersects the copy's vertical span (it is not alone in an empty band) | |
| V4-HERO-04 | 360 | No regression of HERO-LCP-01: the LCP element is still `.hero__title` or `.hero__lead` | Slow 4G |
| V4-MAND-01 | 320x568, 360x800, 390x844, 412x915, 768x1024 | `.bezel__inner` width ≥ **90 %** of `.story` content width; `.iso-svg` width ≥ 85 % of the card. Today: 55 % at 320, 82 % at 360 (fail) | Before the lazy SVG swap (img) and after it |
| V4-MAND-02 | Same | Steps stacked: every `.story__step` left within 2 px of the stage left; no step to the right of the stage | 768x1024 must take the phone layout |
| V4-MAND-03 | Phones and 768x1024 | For consecutive steps, (top of n+1's `.story__num`) − (bottom of n's `p`) ≤ **240 px**. Today: about 430 px at 768x1024 (fail) | Last step's bottom padding is excluded |
| V4-MAND-04 | All 10 viewports and desktop-site | Stage height ≤ 1.25 × stage width, and stage height ≤ `innerHeight − header − dock`. Today: 2.8x at 768x1024 and 4.9x at 980x2178 (fail) | 844x390: stage not sticky |
| V4-MAND-05 | 320 to 412 | `.progress-ring` not rendered (`display:none`) under 48rem; the readout, dots and "Fig 2" label boxes do not intersect | 320x568 |
| V4-MAND-06 | 360 | While scrolling the steps (25 % viewport increments), no `.story__step` pixel is visible between the header bottom and the stage top (each step rect clipped by the stage's ground) | Fast fling: scroll 2 viewports at once |
| V4-MAND-07 | 360 | Before the first step change, step 0's `.story__num` opacity is 1 | Load with `#mandate` hash |
| V4-PERF-01 | 360 at 4x CPU and Slow 4G, home | Full-page scroll (wheel gestures, 1,200 px/s): no long task > **100 ms**, frames > 50 ms ≤ **5**, main-thread busy ≤ 45 % of scroll time | Repeat 2x and take the better run (noise); skip under `--no-perf` |
| V4-PERF-02 | 360, home | Idle 4 s with `.ticker` in view: ≤ **120 ms/s** main-thread (`Performance.getMetrics` TaskDuration delta) at 4x | Marquee paused by the toggle → ≤ 60 |
| V4-PERF-03 | 360, home | Idle 4 s with `#mandate` steps in view: ≤ **120 ms/s**; no running `iso-flow` animation under 48rem | Desktop: `iso-flow` iteration count is finite |
| V4-PERF-04 | 360 at 4x, cases.html | Tap each filter: Event Timing max duration ≤ **200 ms** (target 150); the tile count text updates | Rapid double tap; reduced motion |
| V4-PERF-05 | 360 at 4x, home | Dock "More": sheet open event ≤ **150 ms**; no `backdrop-filter` on `.sheet` under 64rem | Escape closes; focus returns |
| V4-PERF-06 | 360, home | Image bytes before scroll ≤ **120 KB**, `compass-star-720.webp` ≤ 40 KB, all `assets/img/brand/*.webp` used on the page ≤ 40 KB each | DPR 2 and 3 |
| V4-PERF-07 | 360 and 1440, home | `ScrollTrigger.getAll().length` ≤ **50** after `data-ready`; 0 scrubbed triggers on `mob`; no `liquid.js` request on `mob` | Resize from 1440 to 360 (matchMedia revert) |
| V4-FAB-01 | 360 | After scrolling down 2 viewports the FAB is hidden (opacity 0 or translated off-screen); after 1.5 s idle or a scroll up it is visible and tappable | Inside `#contact`: stays hidden; reduced motion: no transform, opacity only |
| V4-CASE-01 | 360 (home block and cases.html) | Every `.case__maquette` rect is inside its `.case__visual` rect (±1 px) at rest; legacy tiles have no vertical empty band > 120 px | Filtered state |
| V4-ALLY-01 | 320, 360, 390 | Each `#alliances .wordmark` and offer label renders each word on one line (no line breaks inside a word: compare `Range` client-rect counts per word); no text box wider than its cell | Font fallback (fonts blocked) |
| V4-RESP-01 | All 10 viewports, 3 pages | `scrollWidth === innerWidth`; no visible text under 13 px; no image with `naturalWidth 0` in view (the walk in `$V4/scripts/walk.mjs`, kept as a test) | Desktop-site |
| V4-RESP-02 | 844x390 | Header plus dock ≤ 25 % of `innerHeight` once scrolled; the hero lead is not under the dock at the top | 667x375 |
| V4-RESP-03 | All viewports | After a full scroll-through, at the final scroll position, no text element in the viewport has effective opacity < 0.5 | `#faq` last item; footer |

Changed:

- **MAND-03**: the stage-top tolerance applies to the new compact stage.
- **MSCROLL-05**: tighten its 120 ms limit to V4-PERF-01's 100 ms, or retire it in favour of V4-PERF-01.
- **PERF-04**: the image budget drops from 200 KB to 120 KB on home.
- **RM-01**: also asserts no `iso-flow` and no sticky stage under 48rem with reduced motion.
- **ADR-011**: record the `content-visibility` exception.
