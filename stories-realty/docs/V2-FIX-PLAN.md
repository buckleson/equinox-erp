# STORIES Realty v2: fix plan after test run 1

Status: plan, not yet applied · Date: 2026-11-29 · Inputs: `docs/V2-PLAN.md`, `docs/V2-AUDIT.md`,
`docs/HANDOFF.md` § 12, ADR-017 to ADR-026, `tests/TEST-CASES.md`, `tests/site.spec.mjs` (commit 147db28).

## 0. What was run, and what changed since run 1

- **Run 1** (log `scratchpad/v2-test-run-1.txt`): 284 cases, 218 PASS, 64 FAIL, 2 SKIP. That log was
  produced by an **earlier revision of `tests/site.spec.mjs`** than the one committed in 147db28. For example,
  the log prints `nav.faq__groups[aria-label="FAQ topics"]` and an ERGO-02 that checks `.rail` itself, while the
  committed spec checks `nav[aria-label="FAQ topics"]` and `.rail__track`. Several run-1 failures were already
  fixed in the test before the commit.
- **Run 2** (this plan; log `scratchpad/v2-test-run-2.txt`): the committed spec against the committed site,
  full suite, same machine: **284 cases, 232 PASS, 50 FAIL, 2 SKIP**. Probes (throwaway Playwright scripts in
  `scratchpad/probes/`) confirmed each root cause below.

Run-2 failures: BUILD-11 PAGE-09 PAGE-11 RESP-OVF-{320,360,390,414,667x375} RESP-FONT-(10 viewports)
RESP-TAP-(8 viewports) SEC-PROOF-03 FORM-11 A11Y-03-{390,1440} A11Y-05-{390,1440} A11Y-06 A11Y-12 PERF-01 PERF-04
ROB-04 V2-00 FIG-01 VIEW-01 VIEW-03-390 MARQ-02 MARQ-04 MARQ-06 FAQ-03 FAQ-04 FAQ-06 SERV-03 MSCROLL-04 PERF-08
HALL-03 ERGO-01 ERGO-02 ERGO-03. Skipped: SEC-HOME-01 (hero still v1 stand-in), PERF-07 (liquid "pending").

**Summary of the 50:** 27 failing cases come from 17 real site bugs (counting each RESP viewport once:
overflow, tap targets, viewer photo dims, FORM-11 focus, Fig 1 stage colour, proof static grid, marquee
focus/no-GSAP, liquid stall, FAQ scroll-spy, rail contract and dimming, viewer close, hero stand-in, icon
aria-hidden, NRI rail snap); 7 are test bugs or over-strict/racy checks (PAGE-11, MARQ-04, HALL-03, A11Y-05
ghosts and indicator pill, FAQ-06, ERGO-01 submit width); 4 are budget/plan decisions resolved with real
reductions (PERF-01, PERF-08, MSCROLL-04, RESP-FONT note). The single largest cause is the **liquid-glass
stall at 1440** (§ 1.6): it alone explains A11Y-12, FIG-01, VIEW-01, FAQ-04, the PERF-07 skip and, depending on
timing, MI-03, VIEW-03-1440 and VIEW-04 (which failed in run 1 and passed in run 2).

Run-1 failures that **pass in run 2** with no site change (the test had already been fixed):
NAV-02, NAV-04 (hidden top bar now handled by `landedOn`), MOT-01-390, MOT-03-390, MOT-03-1440, A11Y-01,
A11Y-02, RM-01-390, ROB-02, MSCROLL-01, GAL-08, FAQ-07-390. RM-01-390, ROB-02, MOT-01 and A11Y-01 pass only
because the committed spec tolerates rail dimming everywhere (see § 1.2: the site still dims under reduced
motion and without GSAP; the plan fixes both). MI-03, VIEW-03-1440 and VIEW-04 pass in run 2 but are
order-dependent victims of the liquid stall. **MSCROLL-05 passes** in both runs (no 132 ms long task on
`#model` at 4x CPU in this run; nothing to fix).

Classification key: **BUG** real site bug · **TEST** test bug, over-strict or racy · **BUDGET** budget or
plan decision.

## 1. Every failure: root cause, class, fix

Line numbers are for the files as committed in 147db28.

### 1.1 Layout, overflow, sizes

| Case(s) | Class | Root cause (verified) | Fix (owner) |
|---|---|---|---|
| RESP-OVF-320/360 (after scroll too), ERGO-03 | BUG | `.nri__side` and `.nri__visual` are grids with an implicit `auto` column, so the column grows to the min-content of the offices rail and the tabs (351.9 px at 320). The offices `.rail` is 352 px wide in a 288 px container; its track (margin −gutter) ends at 384, which is exactly `body.scrollWidth`. The rail and the chip list are clipped at the screen edge. | `css/sections/nri.css:19`: add `grid-template-columns: minmax(0, 1fr);` to `.nri__visual, .nri__side`. Probe: body.scrollWidth 384 → 352 (the rest is the next row). (WS-C) |
| RESP-OVF-390/414/667x375 (at top), also 320/360 | BUG | The phone rail entrance in `js/sections/services.js:53-58` sets `x: 40` on the **scroll track** itself until it is in view; a translated scroll container is not clipped by anything below `html`, so it adds 32 to 40 px of scroll overflow to `body` at every phone width (body.scrollWidth 446 at 414, 697 at 667). | `services.js:53-58`: animate the cards inside the track (`qsa('.rail__item', track)`, which the track's own `overflow-x: auto` clips), not the track: `gsap.set(items, { x: 40, autoAlpha: 0 })` → `gsap.to(items, { x: 0, autoAlpha: 1, stagger: .04, … clearProps })`. (WS-C) |
| RESP-OVF-320 (residual 13 px) | BUG | The `#model` lane toggle is `width: fit-content` with two `nowrap` chips ("Typical journey", "STORIES-led journey"): 309 px at 320, so it pokes 13 px out of the 288 px container. | `css/sections/model.css:66-75`: give `html.js .compare__toggle` `max-width: 100%`; make its chips `flex: 1 1 0; min-width: 0; white-space: normal; text-align: center; padding-inline: var(--space-sm)` under 22.5rem. (WS-A) |
| RESP-FONT-* (all 10 viewports) | BUDGET | `p.testimonials__note` is 14 px **because V2-PLAN § 7.13 asks for 14 px**; the test's running-text rule (P over 60 chars ≥ 16 px on phones) already exempts `small`. The note is small print (a disclaimer), so `<small>` is the right element. | `src/partials/testimonials.html:105`: `<p class="testimonials__note"><small>Sample quotes …</small></p>`; move the font rules in `css/sections/testimonials.css:81-87` to `.testimonials__note small` (`font-size: var(--text-sm)` stays, ≥ 13 px floor holds). No test change. (WS-D) |
| RESP-TAP-360…768 (about) | BUG | `a.link.about__more` is a stand-alone inline-flex link 28 px tall (not a link inside running text). | `css/sections/about.css:110`: add `min-height: var(--tap-min);` to `.about__more`. (WS-B) |
| RESP-TAP-* (cases), A11Y-03-390/1440 | BUG | `.case__open` is a "stretched button": its `::after` (inset 0, `cases.css:177`) is meant to cover the tile and carries the focus ring (`cases.css:178-179`). But `.case__plate` has `backdrop-filter` (glass plate), which makes the **plate** the containing block of absolutely positioned descendants: the hit area and the ring cover the plate only (probe: a tap on the maquette hits `.case`, not the button). So the real target is the plate, the button box is 20 to 25 px tall, and the element itself has `outline: none`. | (a) `css/sections/cases.css:167-179`: give `.case__open` its own 44 px box without moving the layout: `display: block; min-width: var(--tap-min); padding-block: max(0px, calc((var(--tap-min) - 1lh) / 2)); margin-block: min(0px, calc((1lh - var(--tap-min)) / 2));`. Move the ring onto the button: `.case__open:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; border-radius: var(--radius-xs); }` and delete the `::after` outline rule; add `.case[data-mesh="dark"] { --color-focus: var(--color-focus-on-navy); }`. Keep `::after` (it still widens the target to the plate). (b) `js/sections/cases.js:378-383`: open the viewer from a click anywhere on the tile: `const tile = event.target.closest('.case'); if (!tile \|\| event.target.closest('a')) return; open(tile, qs('.case__open', tile));` and `cursor: pointer` on `.case` (fine pointer). Keyboard still uses the button. (WS-C) |
| ERGO-02 (run 2: "#services rail__track sticks out [38..412]"; "#nri ul.rail__track: after the swipe no card sits on a snap point") | BUG | (1) Services: the same `x: 40` track entrance as above, still mid-tween when the test measures. (2) NRI offices: two cards of `100% - 2 × --rail-peek`; after one swipe the track is at its maximum scroll and the last card cannot reach the start snap line (there is no trailing space), so it rests off-snap. Run 1's ERGO-02 failures (snap-type on `.rail`) were the old spec. | (1) fixed by the `services.js` change above. (2) `css/components.css:410-423` (phone rail): add a trailing spacer so the last card can snap to the start: `.rail__track::after { content: ""; flex: 0 0 max(0px, calc(var(--rail-peek) * 2 - var(--space-md))); }` (applies to every rail; it is a pseudo-element, so the counters and tests that read `children` are unchanged). (WS-C) |
| BUILD-11, PAGE-09, PERF-04 | BUG | The viewer's photo slot `img.viewer__photo` (`src/partials/cases.html:294`) has no `width`/`height`. | `cases.html:294`: add `width="1600" height="1200"` (the photo-slot size, § 8.7). (WS-C) |

### 1.2 Services rail dimming, reduced motion, no GSAP

| Case(s) | Class | Root cause | Fix |
|---|---|---|---|
| RM-01-390, ROB-02, ROB-04 (services lines), SERV-03 ("cards with [data-active]: 0") | BUG + TEST | Two problems. **Contract drift:** V2-PLAN § 7.7 names the active rail card `[data-active]`; F0's `ui.rail` writes `data-current` (`js/core/ui.js:171,186`), and `services.css` keys the dimming on it. **Dimming without motion:** `css/sections/services.css:154` dims every non-current tile under `html.js`, so it also dims under reduced motion and when GSAP is blocked. MOT-01 and A11Y-01 pass only because the test's designed floor (`.rail__item:not([data-active])` → 0.5) matches every card when nobody sets `data-active`. | **Decision (this plan):** neighbour dimming on a rail is a design choice for motion-on phones only. Content never depends on GSAP and reduced motion never dims. Site: `js/core/ui.js:171,186` write `data-active` (not `data-current`); `css/sections/services.css:144-156, 218-219`: replace the three `data-current` selectors by `[data-active]` and change line 154 to `html.motion-ok .services__tile:not([data-active]) { opacity: 0.6; }` (the scale rule already uses `motion-ok`); drop the reduced-motion override for opacity (no longer needed); `js/sections/services.js:2,66,68`: `data-current` → `data-active`. (WS-C) Test: in `designedFloor` (`tests/site.spec.mjs:427`) apply the 0.5 rail floor **only when `html.motion-ok`** (`if (mo && el.closest(...rail...))`), so reduced motion and no-GSAP dimming fail again; in A11Y-01 (`:2535`) keep the `rail__item ≥ 0.5` allowance (that walk runs under reduced motion, so after the site fix every card is at 1 and the allowance is moot). (WS-A, tests) |
| MI-03 (run 1 only; passes in run 2) | BUG (liquid, § 1.6) | At 1440 the hover lift CSS works (probe with `?liquid=off`: −2 px), but without `?liquid=off` the main thread is blocked by the liquid snapshot for about 20 s after load: the tile has not even finished its unmask and the hover transition never runs in 250 ms. | Fixed by § 1.6. No change in services. |

### 1.3 Figures, model, mandate (WS-A)

| Case(s) | Class | Root cause | Fix |
|---|---|---|---|
| A11Y-05-390 "Fig 1" 3.28:1 | BUG | `css/figure.css:127` sets `--story-ground: var(--color-paper-2)` on `.story`, which overrides `.model { --story-ground: navy }` from the section (the closer declaration wins). On phones the sticky `#model` stage is painted **paper-2** (238, 235, 228) inside the navy sheet, and the fade under it (`figure.css:169`) goes to paper-2. The on-navy "Fig 1" label sits on glass-navy over that light band. | `css/figure.css:127`: remove the `--story-ground` declaration from `.story`; at `:162` and `:169` use `var(--story-ground, var(--color-paper-2))`. `#mandate` keeps paper-2 from `mandate.css:5`. |
| A11Y-05-390 model chip 1.00:1 | TEST | The pressed lane chip is navy text on the shared indicator pill (a sibling `span.indicator`, `on-navy` fill). `bgOf()` only walks ancestors, so it sees navy on navy. The same blind spot applies to every indicator group (cases filters, NRI tabs, FAQ chips: light text on a transparent chip over paper); they were not reported in either run, so do not rely on that. | Test helper `bgOf` (`tests/site.spec.mjs:394-399`): if `el` (or its closest `[data-indicator] > *` item) is the active item (`[aria-pressed=true], [aria-selected=true], [aria-current=true]`) and the group's `:scope > .indicator[data-ready]` exists, composite the pill's background over the chain before returning. |
| PERF-08 (storeys.html 141.1 KB raw > 140) | BUDGET → real reduction | 144,521 bytes. Two lossless output reductions measured on the current file: omit `data-tone="lo"` (92 lines; `.iso-line` already strokes `--anatomy-lo`, `figure.css:25`) saves 1,380 B; write relative `l0 N` / `lN 0` as `vN` / `hN` saves ≥ 1,018 B (first segments only; a full pass saves more). Together: 142.1 KB → about **138.7 KB**. | In `tools/figures/build.mjs` (the vendored kit stays untouched, DOC-02): a post-process on the emitted partial and the standalone SVGs: strip ` data-tone="lo"`; rewrite path data with h/v shorthand (all implicit `l` segments too). Rebuild with `node tools/figures/build.mjs`, keep `--check` and `--audit` green, `lines.mjs` still `line ends: 0`. Apply to `mandate.html` as well (119 KB, headroom). No budget change. |
| MOT-03 "#model g opacity 0", "#nri hub plate transform", MSCROLL-01 "#proof/#testimonials svg opacity 0", "#faq svg rotate" | TEST (already fixed) | Run-1 only. The committed helpers skip SVG children, `data-exit` parts (the crane leaves by design), `.marquee-toggle` icons and CSS resting transforms. MOT-03-390/1440 and MSCROLL-01 pass in run 2 (see § 1.8 for the run-2 MSCROLL-01 result). | None. |
| FIG-01 (live region never written; both runs) | BUG (liquid, § 1.6) | `figure.js:113` debounces correctly: probe with `?liquid=off` logs `step:2` then `live:"Step 2 of 6, Launch"` **701 ms** later. The same probe with liquid on logs nothing at all in 2.2 s: the 4 to 7 s html2canvas tasks block the timer and even the step change. | Fixed by § 1.6. Optional hardening in `js/core/figure.js:118-123`: when `goTo(i, immediate)` lands on a new step (refresh sync), still schedule the announcement (`mirror(i, true)` unless it is the initial sync). |
| MSCROLL-04 (35.2 screens at 390) | BUDGET → trims | See § 2. WS-A share: `css/sections/model.css:8` `--step-min-h: 26svh` → `21svh` (−0.40 screen), `css/sections/mandate.css:12-18` phone caption cards `margin-block: var(--space-2xs); padding: var(--space-sm) var(--space-md)` (−0.13). | |

### 1.4 Chrome, hero, proof, about (WS-B)

| Case(s) | Class | Root cause | Fix |
|---|---|---|---|
| V2-00, SEC-HOME-01 (SKIP) | BUG | `src/partials/hero.html:14-31` still carries the temporary inline stand-in SVG (B2); `assets/figures/storeys-finished.svg` (640x640, 109 KB) exists. | Replace the comment and the inline `<svg class="hero__figure">` with the `<img class="hero__figure" src="assets/figures/storeys-finished.svg" width="640" height="640" alt="…" decoding="async">` from the comment (not lazy, it is above the fold). Remove the stand-in rules (`.hi-*`) from `css/sections/hero.css`; check `js/sections/hero.js:33,91` only animates `.hero__figure` as a whole (no `.hi-storey` children). This also shrinks index.html by about 6 KB and the liquid snapshot work. |
| SEC-PROOF-03, MARQ-06 (8 of 22 wordmarks in view) | BUG | Reduced motion (and no GSAP): the static 3-column grid `.proof .marquee__copy` sits in `.marquee__row` (flex) with `flex-shrink: 0` from `components.css:360`, so it takes its max-content width: three 272 px columns at 390 (816 px). Two of three columns are clipped by `.marquee { overflow: hidden }`. | `css/sections/proof.css:21-27`: add `flex: 1 1 100%; min-width: 0;` to the static `.proof .marquee__copy` (the running state is re-declared under the running selector, see § 1.5). |
| RESP-TAP about | BUG | see § 1.1 | `about.css:110` |

### 1.5 Marquees (shared `ui.js`: WS-C; section CSS: WS-B proof, WS-D testimonials)

| Case(s) | Class | Root cause | Fix |
|---|---|---|---|
| MARQ-02 (#proof: focusing proof-toggle does not pause) | BUG | `ui.marquee` listens for `focusin/focusout` on the `.marquee` root only (`js/core/ui.js:61-62`); the proof toggle is a sibling inside `[data-marquee-scope]`, outside the root. V2-PLAN P7 pauses on focus-within of the marquee *group*. | `ui.js:58-63`: bind `focusin`/`focusout` on `scope` (dedupe: only the scope owner binds), and set the `focus` reason on every root of the scope; `focusout` clears it when `!scope.contains(e.relatedTarget)`. (WS-C) |
| MARQ-04 (proof-toggle "overlaps" a wordmark) | TEST | The wordmarks scroll under the toggle's x-range **inside** `.marquee`, which has `overflow: hidden`; the toggle is a flex sibling outside that box. Nothing is visible under the toggle; the test compares unclipped item rects. | `tests/site.spec.mjs:3539`: intersect each item rect with its `closest('.marquee')` rect first and skip items whose visible part is empty. |
| ROB-04 "proof marquee not CSS-animated without GSAP" (both runs; the services lines of run 1 now pass only through the test's rail floor, § 1.2) | BUG | V2-TEST-NOTES § ROB-04 and V2-PLAN P7 (CSS keyframes) want the loop to run without GSAP; `ui.marquee` sets up through `_motion.media()`, which is a no-op without GSAP, and the proof CSS keys the one-row layout on `html.motion-ok`. | `ui.js:40`: run the marquee setup under `window.matchMedia('(prefers-reduced-motion: no-preference)')` (with a `change` listener) instead of `_motion.media` (nothing in it needs GSAP). `components.css:396`: hide the toggle with `[data-marquee-scope]:not(:has(.marquee[data-running])) .marquee-toggle, .marquee:not([data-running]) ~ .marquee-toggle { display: none; }` instead of `html:not(.motion-ok)`. `proof.css:36-41` and the testimonials row rules: `html.motion-ok .proof …` → `.proof .marquee[data-running] …` (with `.proof__inner:has(.marquee[data-running])` for the fixed band height). |

### 1.6 Liquid glass (WS-D)

| Case(s) | Class | Root cause | Fix |
|---|---|---|---|
| A11Y-12 (stuck "pending"), and the 1440 knock-ons: VIEW-01, VIEW-03-1440, VIEW-04 (click timeouts, controls not visible), FIG-01, MI-03, MARQ-02 timing, PERF-07 SKIP | BUG (performance) | Probe at 1440 without `?liquid=off`: WebGL works in headless; after load `liquid.js` loads html2canvas and mounts **two** panels; each mount takes a snapshot. html2canvas clones the **whole document** (400 KB of HTML, two inline anatomy figures, 19 maquettes, cloned marquees) even though `wrapSnapshot` crops to a 480 px band. Long tasks of 6.6 s, 4.4 s, 1.3 s…; the page is unresponsive for about 22 s, then the state flips to "on". Any test that clicks or waits for a transition in that window times out. This is also WS-A's "main thread stalls after load". | `js/core/liquid.js`: (1) in `wrapSnapshot` (`:76-83`) merge an `ignoreElements` that skips every element that does not intersect the crop band (compare `el.getBoundingClientRect()` + scrollY with `crop.y/height`; skip whole `main > section`, `footer`, `#dock`, `#more-sheet`, `dialog` outside the band) and always skips `.iso-svg`, `.marquee__copy[aria-hidden]`, `svg.sprite`, `.case__maquette`; chain the library's own predicate. (2) Mount the contact panel lazily: an IntersectionObserver with `rootMargin: '100% 0px'` on `[data-liquid="contact-card"]`; set "on" after the hero panel is ready (A11Y-12 accepts "on" with both panels once both are mounted; mount both before flipping to "on", or flip to "on" only when the second panel is mounted, whichever keeps A11Y-12's contract: settle within 15 s). (3) Budget guard: time the first snapshot; if it exceeds 1,500 ms, `teardown()` and `setState('off')`. (4) Run each snapshot inside `requestIdleCallback` (already for the first) and never during an active scroll (the existing scroll gate). Target: no long task over 200 ms at 1440 after load (PERF-07 and MSCROLL-05 style probe). |

### 1.7 Gallery and viewer (WS-C)

| Case(s) | Class | Root cause | Fix |
|---|---|---|---|
| VIEW-01 (run 2: "Enter on the tile button did not open the viewer"; run 1: click timeout), VIEW-04 and VIEW-03-1440 (run 1 only) | BUG (liquid, § 1.6) | Probe with `?liquid=off`: click, Enter and Space each open the right project. With liquid on, the same script's first click times out (no animation frames during the html2canvas tasks, so Playwright's "stable" check never completes) and later actions land while the open/close timelines are frozen. Which step fails depends on when the stall ends. | § 1.6. After it, the tile-wide click (§ 1.1 b) also gives Playwright a large stable target. |
| VIEW-03-390 (close 44 < 48), ERGO-01 (close centre at 34 of 844) | BUG | V2-PLAN § 7.9: on phones "controls in a bottom bar above the safe area (thumb zone)". `cases.css:449,496-500` keep the close button at the top right of the stage at 44 px. | `css/sections/cases.css:496-500` (phone block): `.viewer__close { top: auto; right: var(--gutter); bottom: calc(var(--space-sm) + env(safe-area-inset-bottom) + (3.5rem - var(--tap)) / 2); width: var(--tap); height: var(--tap); }` and give `.viewer__bar` `padding-right: calc(var(--gutter) + var(--tap) + var(--space-md))` so the counter and arrows sit left of it. The downward swipe-to-close stays. Desktop keeps the 44 px top-right close. |
| GAL-08 (run 1: no injected img) | TEST (already fixed) | Run-1 spec looked for `figure.case__media[data-slot] img`; the build emits `img.case__media[data-photo]` (HANDOFF § 12.3). The committed spec accepts both. Run-2 result in § 4. | None unless § 4 says otherwise. |

### 1.8 Sections of WS-D: FAQ, contact, why, testimonials

| Case(s) | Class | Root cause | Fix |
|---|---|---|---|
| FAQ-03 (run 2: "#faq-mandates in view: current chip [#faq-capital]") | BUG | Run 1 failed on the old chip selector; run 2 finds the chips. The scroll-spy in `js/sections/faq.js:94-106` drops every IntersectionObserver entry that arrives during the 1.1 s lock after a chip click, and an IO never re-reports a state that did not change. The test clicks the last chip (capital), then scrolls to mandates inside the lock window: the mandates entry is dropped and capital stays current. `entries.filter(...).pop()` also picks the last entry of a batch, not the current state. | `faq.js:94-106`: keep a `Set` of groups inside the band, updated on every callback even while locked; a `pick()` that chooses the last in-band group in document order; call `pick()` from the IO callback when not locked and from a `setTimeout(pick, lockLeft)` when the lock expires. (WS-D) |
| FAQ-04 (run 2 only: "height did not grow by 150 ms") | BUG (liquid, § 1.6) | Passed in run 1. Probe with `?liquid=off`: heights 84 → 96 → 171 → 218 → 218 px at 0/150/300/450/900 ms: the grid-rows animation works. Run 2 hit the stall window. | § 1.6. |
| FAQ-06 (run 2: "#faq-mandates: chip row top 260, want 64") | TEST | The chip row is sticky inside `.faq__layout`; with the first group's top at 40 % of the viewport (the test's placement) the row's natural position (260 px) is still below the top bar, so it is correctly not stuck yet. It sticks as soon as the groups scroll under it. | `tests/site.spec.mjs:3737`: place each group just under the chip row before measuring, e.g. `g.top + scrollY - innerHeight * 0.1` (row natural position above 64 px, so it must be stuck). |
| FAQ-07-390 (run 1 only) | TEST (already fixed) | Run 2 passes. Probe: header bottom 56, chip row bottom 118, group top 136. | None. |
| FORM-11 (sales tile → focus "") | BUG | `js/sections/contact.js:211-218`: a far tile click jumps to `#contact` and calls `control('name').focus()` at once, but the fields are still `visibility: hidden` from the entrance `motion.rise` (`:95`), and a hidden control cannot take focus. Later tiles pass because the fields have been revealed by then. | Before focusing (both branches, `:217` and `:220`), finish the entrance of the form: keep the `rise()`/`unmask()` triggers returned at `:94-95` and call `st.progress(1)`/`kill()` on them, or `motion.gsap?.set(qsa('.field, .contact__submit', form), { clearProps: 'opacity,visibility,transform' })` plus `form` clip-path clear; then focus. |
| PAGE-11 (labels not visible) | TEST (racy) | The labels are static and visible; at 1440 the test checks right after load, while `.field` is still hidden by the designed scroll entrance (`contact.js:95`, allowed by ADR-017). | `tests/site.spec.mjs:1054`: open with `reducedMotion: 'reduce'`, or `scrollToSel(P, '#contact-form', 100)` and wait 1 s before the check. |
| ERGO-01 (submit 287 of 342) | TEST | The submit is already `width: 100%` of the form's content box on phones (`contact.css:70`); the test compares with the bezel's outer width (two bezel paddings wider). | `tests/site.spec.mjs:4052`: compare with the submit's parent content width (`.contact__submit` `clientWidth`) or with `#contact-form .bezel__inner` minus its padding. |
| A11Y-06 (#why, #faq svg lacks aria-hidden) | BUG (contract) | HANDOFF § 5.8 requires `aria-hidden="true"` on every `svg.icon`. The 7 why icons and 13 FAQ toggle icons sit inside an `aria-hidden` span, so assistive tech already ignores them, but the svg itself lacks the attribute. | `src/partials/why.html` (7) and `src/partials/faq.html` (13): add `aria-hidden="true"` to each `svg.icon`. |
| A11Y-05 ghost wordmarks (case__word 1.12 to 1.24:1, footer sign 1.97:1) | TEST | Both are decoration and already hidden from assistive tech: `.case__visual[aria-hidden="true"]` holds `.case__word`; `p.footer__sign[aria-hidden="true"]`. WCAG 1.4.3 exempts pure decoration. | `tests/site.spec.mjs:2571`: skip `el.closest('[aria-hidden="true"]')`. (Keeps checking every exposed text.) |
| HALL-03 (straight double quote) | TEST | The site uses curly quotes (`founder.html:9` “…”). The test builds its text with `visibleTextFromHtml()`, which calls `norm()`, and `norm()` turns “” into `"`; the guard then flags its own normalisation. | `tests/site.spec.mjs:4012-4014`: search for `"` in the decoded text **before** `norm` (add a `raw` option to `visibleTextFromHtml`, or decode without `norm` for this check). |
| PERF-01 (own JS 33.4 KB > 33) | BUDGET → real reduction | 29.8 KB `js/site.js` + 3.6 KB `js/core/liquid.js` (loaded on every device after `load`; its guard runs inside). `js/site.js` carries every source comment: stripping whole-line `//` comments in the bundle (keeping the `// ---- file ----` banners) gives **23.4 KB** gz (measured; `new Function` still parses). | `build.mjs:buildJs` (`:131-159`): when pushing each part, remove lines matching `^[ \t]*\/\/(?! ----).*$` (whole-line comments only, never trailing ones, so strings and regex literals are untouched). Own JS becomes about 27 KB. No ADR change. |
| MSCROLL-04 | BUDGET → trims | § 2 (WS-D share: alliances wall, offers, HomeBee, contact rows). | |

## 2. Page length at 390 (MSCROLL-04: 35.2 → ≤ 32 screens)

Measured section heights at 390x844 (screens): home 1.30, proof 0.10, about 3.63, mandate 2.46, founder
1.11, catalysts 1.51, services 1.00, model 3.57, cases 4.17, capital 1.57, nri 1.79, alliances 2.65,
testimonials 1.22, why 1.03, team 1.25, faq 2.47, contact 2.09. Over the § 2.1 plan: about (+1.2), cases
(+0.9), alliances (+0.9), capital, catalysts. Section padding alone (72 px top and bottom, 17 sections) is
2.9 screens.

Each trim below was injected as CSS into the built page and measured (Δ = screens saved alone; together
they give **31.78 screens**, measured, with no feature removed):

| # | Trim (phones only, `max-width: 47.99rem`) | Δ | Owner / file |
|---|---|---|---|
| T1 | `--section-pad: 3.5rem` (56 px, from the 72 px clamp floor) | 0.55 | WS-B `css/tokens.css:204` (phone override block, next to `:303`) |
| T2 | `--bento-row: 6rem` (gallery row unit, from 7.5rem; standard tiles 192 px tall, maquette still ~115 px) | 0.66 | WS-B `css/tokens.css:217` |
| T3 | `.section--sheet { margin-block: var(--space-sm); }` | 0.20 | WS-B `css/layout.css:38-42` |
| T4 | `--section-pad-tight: 2.25rem; --head-gap: 1.5rem` | 0.15 | WS-B `css/tokens.css:205-206` |
| T5 | About differentiators: icon ring beside the title (`grid-template-columns: auto 1fr; padding: var(--space-md)`), the sticky stack stays | 0.37 | WS-B `css/sections/about.css:149-160` |
| T6 | About numbers: `.about__figure { padding-block: var(--space-sm); }`; mandate parts `padding-block: var(--space-xs)` | 0.16 | WS-B `about.css` |
| T7 | `#model` captions `--step-min-h: 21svh` (shorter sticky track) | 0.40 | WS-A `css/sections/model.css:8` |
| T8 | `#mandate` caption cards tighter | 0.13 | WS-A `css/sections/mandate.css:12-18` |
| T9 | `--stage-h-m: 40svh` (sticky figure stage) | 0.08 | WS-B `css/tokens.css:216` |
| T10 | Alliances wall 3 columns with 72 px cells (`.ally { min-height: 4.5rem; padding-block: var(--space-sm) }`, `gap: var(--space-xs)`) | 0.30 | WS-D `css/sections/alliances.css:5-17` |
| T11 | Alliances offers 2x2 on phones (the tablet rules from `:126-129`, `padding: var(--space-md)`) | 0.21 | WS-D `alliances.css` |
| T12 | HomeBee stats in one row of 3 at `--text-figure-s` | 0.19 | WS-D `alliances.css:166-171` |
| T13 | Contact rows `gap: var(--space-md)` | 0.03 | WS-D `css/sections/contact.css:101` |
| T14 | Capital ledger rows `padding-block: var(--space-sm)` | 0.06 | WS-C `css/sections/capital.css:39` |

Result 31.8 screens, no section over 4.5 (largest: cases 3.5, about 3.1, model 3.1). If a later change eats the
margin, the next lever is the about mandate card: on phones set its five parts as wrapping chips instead of
ruled rows (about −0.15), not deleting content. Check SEC-ABOUT, SEC-CASES (GAL spans), SEC-MODEL/MAND and
MSCROLL-02/03 after T2, T7 and T9.

## 3. Workstreams (parallel, non-overlapping files)

Shared files are assigned to exactly one workstream: `build.mjs`, `css/tokens.css`, `css/layout.css` → WS-B;
`js/core/ui.js`, `css/components.css` → WS-C; `tests/site.spec.mjs`, `tests/TEST-CASES.md` → WS-A.
`js/main.js` is not touched. Generated files (`index.html`, `css/site.css`, `js/site.js`) are rebuilt by
everyone and committed by whoever merges last (`node build.mjs --check` must pass).

### FX-A · Figures, model, mandate, and the test fixes (WS-A)

Files: `tools/figures/build.mjs` (+ regenerated `src/partials/figures/*.html`, `assets/figures/*.svg`),
`css/figure.css`, `css/sections/model.css`, `css/sections/mandate.css`, `js/core/figure.js` (optional
hardening), `tests/site.spec.mjs`, `tests/TEST-CASES.md`.

1. `figure.css:127,162,169`: `--story-ground` fallback (A11Y-05 "Fig 1").
2. `model.css:66-75`: lane toggle fits 320 (RESP-OVF-320 residual).
3. `model.css:8`, `mandate.css:12-18`: T7, T8.
4. `tools/figures/build.mjs`: drop `data-tone="lo"`, h/v path shorthand; rebuild (PERF-08).
5. Optional: `figure.js:118-123` announce after a refresh-driven step change (FIG-01 hardening).
6. Test edits (each is a correction, not a loosening of the contract; update the matching TEST-CASES rows):
   - `designedFloor` (`:424-430`): rail floor only under `html.motion-ok`.
   - `bgOf` (`:394-399`): composite the indicator pill behind the active item (A11Y-05).
   - A11Y-05 (`:2571`): skip `[aria-hidden="true"]` subtrees.
   - PAGE-11 (`:1054`): reduced motion or scroll the form in first.
   - MARQ-04 (`:3539`): clip item rects to their `.marquee`.
   - ERGO-01 (`:4052`): compare with the submit's container content width.
   - HALL-03 (`:4012-4014`): look for `"` before `norm()`.
   - FAQ-06 (`:3737`): place each group just under the chip row before checking that the row is stuck.

Re-test: `node tests/site.spec.mjs --only=A11Y-05,PERF-08,BUILD-14,RESP-OVF,MSCROLL,SEC-MODEL,MAND,FIG,MOT,RM-01,PAGE-11,MARQ-04,ERGO-01,HALL-03`
and `node tools/figures/build.mjs --check --audit`.

### FX-B · Chrome, hero, proof, about, page-length tokens, bundle (WS-B)

Files: `src/partials/hero.html`, `css/sections/hero.css`, `js/sections/hero.js` (check only),
`css/sections/proof.css`, `css/sections/about.css`, `css/tokens.css`, `css/layout.css`, `build.mjs`.

1. Hero: swap the stand-in for `img.hero__figure` → `storeys-finished.svg`; remove `.hi-*` CSS (V2-00, SEC-HOME-01).
2. `proof.css:21-27`: static grid `flex: 1 1 100%; min-width: 0` (SEC-PROOF-03, MARQ-06); `:36-41` key the running
   layout on `.marquee[data-running]` instead of `html.motion-ok` (ROB-04, together with FX-C step 4).
3. `about.css:110`: `.about__more { min-height: var(--tap-min) }` (RESP-TAP); T5, T6.
4. Tokens and layout: T1, T2, T3, T4, T9.
5. `build.mjs` `buildJs`: strip whole-line `//` comments from bundled sources (PERF-01).

Re-test: `node build.mjs && node build.mjs --check && node tests/site.spec.mjs --only=V2-00,SEC-HOME,SEC-PROOF,MARQ-06,RESP-TAP,RESP-OVF,MSCROLL-04,PERF-01,PERF-05,ROB-04,SEC-ABOUT,GAL`

### FX-C · Services, gallery, viewer, NRI, capital, rail and marquee primitives (WS-C)

Files: `css/sections/services.css`, `js/sections/services.js`, `src/partials/cases.html`,
`css/sections/cases.css`, `js/sections/cases.js`, `css/sections/nri.css`, `css/sections/capital.css`,
`js/core/ui.js`, `css/components.css`.

1. `nri.css:19`: `grid-template-columns: minmax(0, 1fr)` on `.nri__visual, .nri__side` (RESP-OVF-320/360, ERGO-03).
2. `services.js:53-58`: animate the rail items, not the track (RESP-OVF at top).
3. `ui.js:171,186` `data-current` → `data-active`; `services.css` dims only under `html.motion-ok`; `services.js`
   attribute rename (SERV-03, RM-01-390, ROB-02, ROB-04).
4. `ui.js` marquee: focus pause on the scope (MARQ-02); run without GSAP under the no-preference query, and
   `components.css:396` toggle visibility keyed on `[data-running]` (ROB-04).
5. `cases.html:294`: `width="1600" height="1200"` on `img.viewer__photo` (BUILD-11, PAGE-09, PERF-04).
6. `cases.css:167-179` + `cases.js:378-383`: 44 px button box, ring on the button, tile-wide click (RESP-TAP, A11Y-03).
7. `cases.css:496-500`: phone close button in the bottom bar at 48 px (VIEW-03-390, ERGO-01).
8. T14 in `capital.css`.
9. `components.css:410-423`: trailing spacer on phone rails so the last card snaps (ERGO-02, NRI offices).

Re-test: `node tests/site.spec.mjs --only=RESP-OVF,RESP-TAP,ERGO,SERV,RM-01,ROB-0,MOT-01,A11Y-01,A11Y-03,BUILD-11,PAGE-09,PERF-04,VIEW,GAL,MARQ,SEC-NRI,SEC-CASES,SEC-SERV`

### FX-D · Liquid glass, contact, testimonials, why, FAQ, alliances (WS-D)

Files: `js/core/liquid.js`, `js/sections/contact.js`, `css/sections/contact.css`, `src/partials/testimonials.html`,
`css/sections/testimonials.css`, `src/partials/why.html`, `src/partials/faq.html`, `css/sections/alliances.css`.

1. `liquid.js`: band-limited `ignoreElements`, lazy second panel, 1.5 s snapshot budget (A11Y-12, PERF-07, and the
   1440 knock-ons VIEW-01/03-1440/04, FIG-01, MI-03).
2. `contact.js:211-220`: finish the form entrance before focusing Name (FORM-11).
2b. `faq.js:94-106`: scroll-spy keeps its in-band set during the click lock and re-picks when the lock ends (FAQ-03).
3. `testimonials.html:105` + `testimonials.css:81-87`: note text in `<small>` (RESP-FONT-*); testimonials row rules
   keyed on `.marquee[data-running]` if they use `html.motion-ok` (ROB-04 parity with FX-B/FX-C).
4. `why.html`, `faq.html`: `aria-hidden="true"` on every `svg.icon` (A11Y-06).
5. T10 to T13 in `alliances.css` and `contact.css`.

Re-test: `node tests/site.spec.mjs --only=A11Y-12,PERF-07,VIEW,FIG-01,MI-03,FAQ,MARQ,FORM,RESP-FONT,A11Y-06,SEC-ALLY,SEC-CONTACT,SEC-TESTI,MSCROLL-04`
plus the 1440 stall probe: load `/` at 1440 without `?liquid=off`, record long tasks for 25 s; none over 200 ms.

### Order and integration

FX-A to FX-D run in parallel. Merge order: FX-C (ui.js contract) and FX-D (liquid) first, because several FX-A
test changes are only verifiable once the rail and the 1440 stall are fixed; then FX-B and FX-A. Integration then
runs the full `node tests/site.spec.mjs`, `node build.mjs --release` (expected exit 1, testimonials) and records
MSCROLL-04's screen count.

## 4. Expected result after the four workstreams

Every run-2 failure is mapped above; none is left unassigned. Expected after FX-A to FX-D: 284 cases, 284 PASS
or 283 PASS + PERF-07 SKIP only if headless WebGL is unavailable on the integration machine (it is available
here, so PERF-07 should run and pass once the stall is gone). `node build.mjs --release` still exits 1 by design
(testimonials placeholders, ADR-023). If any of MI-03, VIEW-03-1440, VIEW-04 or FAQ-04 still flakes after FX-D,
measure long tasks at 1440 first: they share the stall, not a section bug.

Probes used for this plan (rerun them after the fixes): `scratchpad/probes/ovf*.cjs` (overflow culprits),
`nri.cjs`, `svc*.cjs`, `len*.cjs` (page length with the § 2 trims injected), `liq.cjs` (1440 stall),
`fig01.cjs`, `view2.cjs`, `faq4.cjs`, `faq7.cjs`, `marq.cjs`, `stretch.cjs`, `chips*.cjs`, `fig1.cjs`, `proof.cjs`.
