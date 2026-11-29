# STORIES Realty v2: test notes

For the test author extending `tests/site.spec.mjs` (197 cases, custom runner, Playwright
Chromium). Read `V2-PLAN.md` §§ 6.5, 7, 8 and 10 first: the selectors below are the contract the
four workstreams build to. Keep the runner's conventions (`test(id, title, opts, fn)`, `parts`,
`shared`, fail on `pageerror` and `console.error`, wait for `html[data-ready="1"]`).

General helpers to add:
- `scrollThrough(page, { step = 0.5 })`: scrolls in half-screen steps with a 120 ms settle so every
  ScrollTrigger and IntersectionObserver fires (the v1 helper scrolls in larger steps, which can
  skip sticky-figure captions).
- `visibleScreens(page)`: `scrollHeight / innerHeight`.
- `noLeftoverMotion(page, scope)`: every element in scope has computed opacity 1 and an identity
  transform, except descendants of `.marquee__track` (running loop) and `[data-flow]` lines.
- `setPhotoFixture(slug)`: copies a 1600x1200 WebP test fixture (commit one small file under
  `tests/fixtures/`) to `assets/img/projects/<slug>.webp`, runs `node build.mjs`, and removes both
  the file and the rebuild in `finally` (rebuild again after deletion). Mark these tests
  `isolate: true` and never run them in parallel with others.

---

## 1. Existing tests that change

| Test | Why | Change |
|---|---|---|
| BUILD-04 | 17 sections now | expected order `home proof about mandate founder catalysts services model cases capital nri alliances testimonials why team faq contact` |
| BUILD-05/06/07/08/09/10/11 | still valid | BUILD-07 also bans visible "Lorem", and allows the testimonials sample note; BUILD-09 must resolve `js/vendor.js`, `assets/figures/*.svg` |
| new BUILD-12 | stamp | first non-empty line of `css/site.css` starts with `/* Hallmark · v2.0.0` |
| new BUILD-13 | release gate | `node build.mjs --release` exits 1 and prints `PLACEHOLDER:`; plain build exits 0 and prints the same warning |
| new BUILD-14 | figures | `node tools/figures/build.mjs --check` exits 0 |
| PAGE-03/04 | new assets | the list of allowed requests includes `js/vendor.js` and `assets/figures/*`; the three vendor `<script>` tags are gone |
| PAGE-08 | grounds and modules | `data-ground` per V2-PLAN § 2.1 (`grid`, `champagne`, `steel`, `navy-mesh` are new values); `data-module` on `about mandate founder catalysts alliances testimonials team` too |
| PAGE-13 | theme colour | `theme-color` is `#f6f5f1` |
| RESP-NAV-* / NAV-01 | dock label | the third dock item's label is "Projects" (href still `#cases`, testid `dock-cases`) |
| NAV-03 | label change | desktop link 4 text "Projects" (href `#cases`) |
| NAV-04 | sheet grew | 10 links in order `#about #mandate #founder #capital #alliances #testimonials #why #team #faq #contact` |
| NAV-05/06 | more sections | scroll-spy: still at most one `aria-current`; sections without a nav item (mandate, founder, testimonials) leave the previous item current or none, never two |
| new NAV-15 | mobile top bar | at 390: after scrolling down 2 screens `header#site-header` has a transform of `translateY(-…)` (hidden); after scrolling up 100 px it is back at 0; it never hides while `#more-sheet` or `#case-viewer` is open or while focus is inside it |
| new NAV-16 | progress hairline | at 1440, `.site-header__progress` scaleX ≈ 0 at the top and ≈ 1 at the bottom (± 0.02) |
| SEC-HOME-01 | tower gone | replace "7-floor tower" with: `[data-testid="hero-stage"] img.hero__figure[src$="storeys-finished.svg"]` with width 640, height 640, a non-empty alt, not `loading="lazy"`; panel h2 + 3 items; hero-stat "₹1,000+ Cr" |
| SEC-HOME-02 | unchanged | CTAs above the fold at all listed sizes |
| SEC-PROOF-01/02/03 | ticker → wordmark marquee | `[data-testid="proof-marquee"] .marquee__item:not([aria-hidden="true"])` = 22 items with the names of V2-PLAN § 8.6 in order; toggle `[data-testid="proof-toggle"]` flips `aria-pressed` and its label ("Pause the list" / "Play the list"), and the track's `animationPlayState` becomes `paused`; reduced motion: no running animation, copies hidden, 22 items visible |
| SEC-ABOUT-01 | founder moved | becomes SEC-FOUNDER-01 on `#founder`: h2 "Built by someone who has lived it.", blockquote + cite, bio, 8 plain-text associations; **no** `role="img"` monogram (the plate is removed); no `[data-slot="founder-portrait"]` element unless the photo file exists |
| SEC-CAT-01 | unchanged content | still a real `<ol>` of 3 with CSS counters |
| SEC-SERV-01 | unchanged contract | 10 tile links, `data-pillar`, `data-interest`, "5,000+" written out; icons now `use[href="#i-lightbulb"]` on practices (no `i-sparkles` anywhere) |
| SEC-SERV-02 | bento only ≥ 48rem | overlap check at 768/1024/1280/1440 as v1; at 390 assert the rail instead (see SEC-SERV-03) |
| SEC-MODEL-01 | tower → figure | 8 caption steps `#model .story__step[data-step]` (0 to 7) with the 7 v1 stage names on steps 1 to 7; `[data-testid="model-tower"]` is now on `.figure-art[data-figure="storeys"]` with 8 `[data-step]` groups present (`g.fig-part[data-step="N"]` for N = 0..7); compare 4 rows |
| SEC-MODEL-02 | still valid | `data-active-stage` walks 1 → 7 and back at 1440 (use `scrollThrough`), no `.pin-spacer` |
| SEC-MODEL-03/04 | phones animate now | at 1440 with reduced motion: `all` (unchanged). **At 390 with motion: `data-active-stage` walks 1 → 7** (was `all`); at 390 with reduced motion: `all`, all captions opacity 1 |
| SEC-CASES-01 | gallery | 19 `#cases article.case` (h3 each, names as v1), 4 filters, "All" pressed, count "Showing 19 projects"; each article has `data-slug`, `data-type`, a `.case__open` button inside its h3 with `aria-haspopup="dialog"` and `aria-controls="case-viewer"` |
| SEC-CASES-02/03 | Flip timing | wait for `gsap.isTweening` to be false on the tiles (or 900 ms) before counting visible tiles; counts 19 / 7 / 3 / 5 unchanged; legacy only under All |
| SEC-NRI-01/02 | unchanged contract | plus: each `[role="tab"]` ≥ 48 px tall and ≥ 112 px wide |
| SEC-ALL-01 | wall | `#alliances .alliances__wall > li` = 12 brand cells + 1 "+ 300 more" strip; no `img`/`svg` logos inside the wall (wordmark text only); 4 offers; statement; HomeBee figures |
| SEC-WHY-01 | unchanged + CTA | 7 benefits plus one `a[href="#contact"]` cell |
| SEC-TEAM-01 | initials removed | 5 + 4 members with exact names, roles and years; **no** `.member__initials`; years shown as "20+ yrs" etc. with `data-count` final values in HTML |
| SEC-FAQ-01 | 13 items, groups | 3 `.faq__group` (`#faq-mandates`, `#faq-sales`, `#faq-capital`) with 5 / 4 / 4 `details.faq__item`; first open; the 7 original Q&As verbatim; the 6 new questions as in V2-PLAN § 8.5; lead says "within 24 hours" |
| SEC-FAQ-02 | animation path | click, Enter and Space toggle; after the animation (wait 500 ms) `open` mirrors the state and the answer is visible (opacity 1, height > 0); closing removes `open` after ≤ 500 ms |
| SEC-CONT-01 | unchanged contract | plus: at 390 the three quick actions (`[data-testid="quick-call"]`, `quick-whatsapp`, `quick-email`) exist with the same hrefs as the direct card |
| SEC-FOOT-01 | logo change | the footer brand is `img[src$="stories-mark.png"]` + live text "STORIES" "Realty"; `source-1.webp` no longer required; credits line mentions Anatomy and Watermelon UI; the sign-off is `aria-hidden="true"` |
| SEC-SLOT-01 | build-time slots | **without** photo files: no `[data-slot]` element in the HTML at all (no hidden empty frames); with the Natura fixture: exactly one `figure.case__media[data-slot="case-natura"] img` and `#case-natura[data-has-photo]` (see GAL-08) |
| SEC-COUNT-01..04 | more counters | add the 8 about numbers, team years and capital total; same rules |
| MOT-01/02/03 | new motion | MOT-01: reduced motion, no element with opacity < 1 or transform, **including** `.fig-part`, `.case`, `.bezel`, `.stack` children; MOT-02: no `.pin-spacer`, `data-active-stage="all"` and `#mandate[data-active-step="all"]`; MOT-03: motion on, after `scrollThrough` every `[data-reveal]`, `.case`, `.bezel`, `.story__step` ends visible; exclude marquee tracks and flow lines from the transform check |
| MOT-06 | unchanged | magnetic CTA ≤ 6 px, fine pointer, 64rem+ |
| A11Y-01 | tab order | adds: proof toggle, about link to `#mandate`, services rail buttons (390), gallery tile buttons, quotes toggle, FAQ chips and summaries |
| A11Y-06 | diagrams | `svg.iso-svg[role="img"][aria-label]` × 2 (storeys, mandate); maquette `img` have `alt=""` (decorative, the tile names the project) |
| A11Y-11/12 | liquid targets | the two `[data-liquid]` are still `.glass` (`hero-panel` now the floating card in the stage, `contact-card`) |
| PERF-01 | budget amended (ADR-021) | initial JS ≤ 100 KB gzip (vendor ≤ 67, own ≤ 33) |
| PERF-02 | budget amended | CSS ≤ 40 KB gzip |
| PERF-04 | images | first-load image bytes ≤ 200 KB (the hero SVG); maquettes lazy |
| PERF-05 | requests | ≤ 18 at 390 before scrolling (vendor bundle saves 2) |
| ROB-01 | JS off | all 17 sections' text visible; 19 cases with `.case__more` expanded; both NRI panels; figures show every `[data-step]` group at opacity 1; FAQ native; 13 details |
| ROB-04 | GSAP blocked | block `js/vendor.js` (not the three old files); page complete and static, figures finished, marquees still CSS-animated but pausable |

Unchanged and still required: BUILD-01..03, PAGE-01/02/05/06/07/09..12/14/15, RESP-OVF/FONT/CARD/TAP/SAFE/COVER/NAV-BOUNDARY,
NAV-07..14, FORM-01..13, A11Y-02..05, PERF-03/06/07, ROB-02/03/05.

---

## 2. New test cases

Ids follow the v1 pattern. "390" means 390x844 `isMobile` `hasTouch`; "1440" means 1440x900.

### 2.1 About (`#about`)

- **ABOUT-01** content: h2 present and `[data-reveal="heading"]`; four h3 cards "Our mission", "Our
  vision", "What is a mandate?", "Not a brokerage"; mission and vision `p[data-draft]`; the mandate
  card contains the five mandate components (positioning, pricing and the sales roadmap; brand GTM
  and lead generation; salesforce hiring and coaching; channel partner and NRI activation; CRM and
  stage-wise collections) and a link `a[href="#mandate"]`; 8 numbers whose text equals the
  formatted `data-count` values (₹1,000+ Cr, ₹100 Cr, 10+, 1/60, 5,000+, ₹250 Cr, 300+, 20+ yrs);
  4 differentiators.
- **ABOUT-02** no eyebrow: no element above the h2 inside `#about` with uppercase `text-transform`
  or `letter-spacing` > 0.05em.
- **ABOUT-03** (390, motion) differentiator stack: after `scrollThrough`, the last `.stack` card is
  fully visible (opacity 1, its bounding box inside the viewport at some point and its scale 1 at
  the end of the section).

### 2.2 Mandate (`#mandate`) and the shared figure runtime

- **MAND-01** content: 7 `.story__step[data-step]` (0 to 6) with the h3s of V2-PLAN § 8.2 and
  `data-label`s; `svg.iso-svg[role="img"][aria-label]` inside `.figure-art[data-figure="mandate"]`
  with `g.fig-part[data-step]` groups for 0..6.
- **MAND-02** (1440, motion) `section#mandate[data-active-step]` walks 0 → 6 in order while
  scrolling (`scrollThrough`), and back down on scroll up; the readout text matches
  `Step N of 6, <label>` at each step; no `.pin-spacer`; `.story__stage` computed `position` is
  `sticky`.
- **MAND-03** (390, motion) the same walk; the stage's top stays within 8 px of
  `header-h + space-xs` while the captions scroll; captions are never covered by the stage when
  active (active caption's top ≥ stage bottom − 1 px).
- **MAND-04** (reduced motion, 390 and 1440) `data-active-step="all"`; every `g.fig-part` opacity
  1 with an identity transform; every caption opacity 1; `.story__stage` not sticky.
- **MAND-05** (motion) after scrolling to the last caption, the step 6 parts are visible and the
  owner's table has `[data-lit]`; conduits carry `[data-flow]`; when the section is scrolled
  out of view, flow animations are paused (`animationPlayState` paused or `[data-flow-paused]`).
- **FIG-01** live region: `[data-story-live]` is empty at load and contains the step label 700 to
  1500 ms after a step change, and is not updated on every scroll event (count mutations over a
  2 s scroll: ≤ number of step changes).
- **FIG-02** (both figures) SVG sanity: no `<text>` inside `.iso-svg` (no words in the drawing);
  every `[data-enter="drop"],[data-enter="move"]` has a `data-m` of two numbers.

### 2.3 Model (`#model`)

- **MODEL-05** (390, motion) lane toggle: two `aria-pressed` buttons; default "STORIES-led
  journey" pressed; pressing "Typical journey" shows the 4 typical cells and hides the STORIES
  cells visually (`data-lane` on the table), with both lanes still in the accessibility tree;
  exactly one pressed.
- **MODEL-06** storey gauge: at each `data-active-stage` value, the gauge rider's `translateY`
  differs from the previous stage's (moves monotonically).

### 2.4 Project gallery and viewer (`#cases`)

- **GAL-01** tiles: 19 articles in the DOM order of V2-PLAN § 8.7 (slugs); each has
  `.case__visual` with either an `img.case__maquette[src^="assets/figures/type-"]` (16 tiles) or a
  strip without maquette (elements, olympia-group, artha-axiom); `data-type` matches the table;
  every maquette `img` loads (naturalWidth > 0) and has `loading="lazy"` and width/height.
- **GAL-02** no holes: at 1024 and 1440, for each filter (all, current, signature, results), the
  union of visible tile rectangles covers the grid's bounding box minus gaps (sum of tile areas +
  gap areas ≈ grid area within 2 %); at 390 and 768 the same for all four filters (exercises the
  odd-count `data-lead` rule).
- **GAL-03** fallback design without photos: no `[data-slot]` in the HTML; every tile's visual has
  a non-`none` computed `background-image` (the mesh) and the plate shows the name; no tile has
  computed height < 120 px.
- **GAL-04** hover details (1440, fine pointer): hovering a tile expands `.case__more` (its height
  goes from ~0 to > 0 within 400 ms) and focusing the tile's button does the same; at 390 tapping
  does **not** expand it (the viewer opens instead).
- **GAL-05** filter transitions: after each filter click the count text updates within 1 s,
  exactly one `aria-pressed="true"`, the indicator's transform changes, no tile is left with
  opacity between 0.01 and 0.99 after 1 s, and rapid clicking (4 filters in 300 ms) settles to the
  last one.
- **GAL-06** reveal and parallax (motion on, 390 and 1440): after `scrollThrough`, every visible
  tile has `clip-path` computed `inset(0px …)` or `none` (fully revealed) and opacity 1;
  maquettes have a `translate` that changes between two scroll positions while the tile is in
  view (parallax), and none under reduced motion.
- **GAL-07** reduced motion: tiles fully visible at load, no clip-path, no transform; filter
  changes are instant (count and visibility correct immediately).
- **GAL-08** (isolate) optional photo: with the Natura fixture built in, `#case-natura` gains
  `[data-has-photo]`, contains exactly one `figure.case__media[data-slot="case-natura"] img` with
  the § 8.7 alt, width 1600, height 1200, `loading="lazy"`, and the maquette is hidden
  (`display: none` or not rendered); the other 18 tiles are unchanged; after removing the fixture
  and rebuilding, no `[data-slot]` remains. No request to `assets/img/projects/` happens in the
  default build (assert via the network log on a normal page load).
- **VIEW-01** open: clicking a tile's `.case__open` opens `dialog#case-viewer[open]`
  (`data-testid="case-viewer"`), `aria-modal` behaviour (page behind inert), focus on
  `#viewer-title` whose text equals the tile's h3, counter "N of 19" (All); Enter and Space on the
  button open it too.
- **VIEW-02** keyboard: ArrowRight → next project (title and counter change, wraps from 19 to 1);
  ArrowLeft → previous (wraps); Home → 1; End → last; Escape closes; focus returns to the opening
  tile's button.
- **VIEW-03** buttons: `[data-testid="viewer-next"]`, `viewer-prev`, `viewer-close` work and are
  ≥ 44 px (48 px on 390).
- **VIEW-04** filter-aware: with "Signature cases" pressed, opening Amberstone shows "1 of 3";
  next goes to Taj Skyview, then Lamborghini Residences, then wraps to Amberstone.
- **VIEW-05** (390, touch) swipe: a touch drag of −120 px on the stage goes to the next project; +120
  px to the previous; a −40 px drag springs back (title unchanged); a vertical drag of 200 px on
  the info pane scrolls it and does not change the project. Use `page.touchscreen` with intermediate
  moves (CDP `Input.dispatchTouchEvent`) so Observer sees a drag.
- **VIEW-06** details: the viewer lists the same facts as the tile's `.case__more` (text equality
  of the list items).
- **VIEW-07** scroll lock: while open, wheel/touch scroll does not move `window.scrollY`; after
  close, `scrollY` equals the value before opening.
- **VIEW-08** reduced motion: opening and navigating complete within 200 ms with no transform left
  on the viewer stage; swipe still navigates.
- **VIEW-09** console: open, navigate 5 times, swipe twice, close: zero console errors.

### 2.5 Marquees (proof and testimonials)

- **MARQ-01** (1440) hover pause: hovering `[data-testid="quotes-row-1"]` sets
  `animationPlayState` to `paused` on both rows' tracks within 100 ms; leaving resumes.
- **MARQ-02** focus pause: focusing the toggle or any focusable inside a row pauses.
- **MARQ-03** (390, touch) touch hold: `touchstart` on a row pauses both rows; they stay paused
  for ≥ 2 s after `touchend` and run again within 3.5 s; the page still scrolls vertically on a
  vertical swipe over the row.
- **MARQ-04** toggle: `[data-testid="quotes-toggle"]` and `[data-testid="proof-toggle"]` flip
  `aria-pressed`, change their label and pause/resume; the toggle never overlaps any card or
  wordmark (bounding boxes do not intersect).
- **MARQ-05** off-screen: scrolled far away, the tracks are paused (or their animation is not
  running per `getAnimations()`), and running again when back in view.
- **MARQ-06** reduced motion: no running animations; copies hidden; testimonials rows become
  horizontally scrollable lists with all 10 quotes reachable; proof shows 22 wordmarks in a wrapped
  grid.

### 2.6 Testimonials content

- **TESTI-01** exactly 10 `figure.quote[data-placeholder="testimonial"]` not inside an
  `aria-hidden` copy; each has a `blockquote` and a `figcaption` with a role and an organisation
  type; `section#testimonials[data-placeholder]`; the HTML source of the partial contains the
  `PLACEHOLDER CONTENT` comment.
- **TESTI-02** no names: no figcaption contains a capitalised two-word personal name pattern or
  any project/developer/brand name from CONTENT.md (check against the § 8.6 lists); no
  `img`, no star or rating glyph (`★`, `☆`, `i-star` icons) inside the section.
- **TESTI-03** figures consistency: every number in a quote is one of CONTENT.md's published
  STORIES figures (allow-list: "1 in 60", "one in sixty", "three months", "one month") or absent.
- **TESTI-04** sample note visible (default): `#testimonials .testimonials__note` text contains
  "Sample quotes"; contrast ≥ 4.5:1 on navy.

### 2.7 FAQ

- **FAQ-03** groups and chips: desktop, the intro column computed `position: sticky`; clicking a
  group chip scrolls its group to below the header; the chip indicator follows the group in view
  (pressed/current state changes as you scroll through the three groups).
- **FAQ-04** height animation: opening an item, sample the answer wrapper's height at 0, 150 and
  450 ms: strictly increasing then stable; no animation of `height` on the element itself (inspect
  `getAnimations()` for `grid-template-rows` or the `::details-content` path, not `height`).
- **FAQ-05** new answers trace: each new answer's sentences appear as substrings or as listed
  facts in CONTENT.md (encode the six source snippets from V2-PLAN § 8.5 in the test and compare).
- **FAQ-06** mobile sticky chips (390): the chip row stays below the top bar while scrolling the
  groups and never covers a focused summary (A11Y-04 style check).

### 2.8 Services rail (390)

- **SERV-03** rail: `.rail` scrolls horizontally inside its container with no page overflow;
  `[data-testid="services-count"]` reads "1 / 10" then "2 / 10" after pressing next; prev/next
  buttons ≥ 44 px; the active card has opacity 1 and neighbours < 1; JS off: the rail is a plain
  horizontal scroll with all 10 cards in the DOM.

### 2.9 Mobile scroll effects "visible at the end" (390, motion on)

- **MSCROLL-01** after `scrollThrough` from top to bottom, for each section: its h2, every card,
  tile, bezel, caption and figure part (excluding running loops) is at opacity 1 with no leftover
  translate or scale ≠ 1 (stacked cards may keep their final stacked scale only while the section
  is still in view; check at the section's end scroll position that the last card is scale 1).
- **MSCROLL-02** jump navigation: load `/#contact`, then jump to `#mandate` and `#model` with the
  dock/sheet: the figures show the step matching the caption at the trigger line (not stuck at
  step 0) and every heading above is revealed (extends MOT-04).
- **MSCROLL-03** sticky behaviour does not trap: scrolling through `#mandate` and `#model` with
  10 wheel/touch steps per screen never leaves `scrollY` unchanged for more than one step (no
  scroll-jacking).
- **MSCROLL-04** screens: `visibleScreens` at 390 ≤ 32; no section taller than 4.5 screens.
- **MSCROLL-05** frame budget (isolate, 4x CPU throttle via CDP `Emulation.setCPUThrottlingRate`):
  record `PerformanceObserver('longtask')` while scrolling through `#mandate`, `#model`, `#cases`
  and `#testimonials`: no long task over 120 ms; total long-task time < 1.5 s per section.

### 2.10 Reduced motion (both widths)

- **RM-01** the global MOT-01 check, plus: figures finished (every `[data-step]` group visible),
  `[data-active-stage]` and `[data-active-step]` = `all`, marquees static, gallery tiles with no
  clip-path, sticky stacks rendered as a normal grid/list (no `position: sticky` on `.stack > *`),
  viewer opens without Flip, FAQ toggles instantly.
- **RM-02** micro-interactions: pressing a `.btn` does not change its transform (only colour);
  no `transition-timing-function` with the overshoot curve is active.

### 2.11 Micro-interactions (1440, motion on)

- **MI-01** press: during `mousedown` on the hero primary, its computed transform scale is
  between 0.96 and 0.98; after `mouseup` it returns to 1 within 250 ms.
- **MI-02** tab indicator: after clicking `#tab-international`, `.tabs__indicator` ends aligned to
  the tab (its bounding box centre within 2 px of the tab's) within 450 ms.
- **MI-03** hover lift: hovering a services tile translates it by −2 px (± 0.5) within 250 ms; none
  at 390.

### 2.12 Build-time and docs

- **DOC-01** `ATTRIBUTIONS.md` exists and mentions "Watermelon", "MIT", "Anatomy", "GSAP",
  "Lucide", "liquid-glass", "html2canvas", "Anek Latin", "Figtree".
- **DOC-02** `tools/figures/kit/LICENSE` exists and is MIT.
- **DOC-03** every `data-draft` element is listed (by its `data-draft` value) in V2-PLAN § 11 item 1
  (`mission`, `vision`, `about-h2`, `about-lead`, `mandate-h2`, `mandate-lead`, `step0-model`,
  `step0-mandate`, `mandate-steps`, `testimonials-h2`).
