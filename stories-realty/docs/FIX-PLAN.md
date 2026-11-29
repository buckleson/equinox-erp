# Fix plan after test run 1 (156 PASS, 40 FAIL)

Source log: `test-run-1.txt` (scratchpad). I reproduced every failure against the working tree with
`node tests/site.spec.mjs --only=…` and throwaway Playwright probes.

**Baseline: the current test suite, commit `471dffe` (197 cases; latest full run 180 PASS,
17 FAIL).** The test author relaxed several checks after run 1. This plan accepts those
relaxations: `#home` may be `section hero`, `#proof` needs no `.container`, the 14px hint, the
ledger fill on `::after`, the `assets/icons/` lazy exemption, and no ticker toggle in the
reduced-motion Tab walk. I re-ran the rest of the original list against `471dffe`:
**RESP-CARD (at 320, 390, 1024 and 1920), RESP-FONT, SEC-CASES-02, SEC-CAP-02/03, NAV-03, NAV-04,
A11Y-01 and PERF-04 all pass now.** Two of them are still timing-dependent (SEC-CASES-02 and
SEC-CAP-03 use fixed sleeps), so §7 and §8 list small hardening edits.
**Still failing, and real:** RESP-TAP, SEC-MODEL-03/04, MOT-06, ROB-01 (and the same NRI fade
under ROB-04 with gsap blocked), PERF-05, PERF-07. They are fixed in §4, §6, §9, §13, §12 and §5.
From here on, only Fix-3 edits `tests/`; the test-author session must stop editing it.

Classification: **(a)** real site bug, **(b)** test bug, over-strict test or race, **(c)** a plan
or budget decision to revisit.

| # | Test IDs (count) | Class | Owner |
|---|---|---|---|
| 1 | PAGE-08 (1) | (b) relaxed in HEAD, passes | none (optional site alignment) |
| 2 | RESP-FONT-* under 1024 (7) | (b) | Fix-3 (already fixed in HEAD) |
| 3 | RESP-CARD-* (12) | (b) | Fix-3 (already fixed in HEAD) |
| 4 | RESP-TAP-* (7) | (a) | Fix-2 |
| 5 | NAV-03, NAV-04 (2) → **PERF-07** | (a) liquid-glass freeze + (b) test isolation | Fix-1 site, Fix-3 test |
| 6 | SEC-MODEL-03, -04 (2) | (a) | Fix-2 |
| 7 | SEC-CASES-02 (1) | (b) race | Fix-3 |
| 8 | SEC-CAP-02, -03 (2) | (b) wrong element measured | Fix-3 |
| 9 | MOT-06 (1) | (a) | Fix-1 site, Fix-3 test tighten |
| 10 | A11Y-01 (1) | (b) | Fix-3 |
| 11 | PERF-04 (1) | (b) relaxed in HEAD, passes; lazy icons still recommended (ADR-011) | Fix-3 site |
| 12 | PERF-05 (1) | (c) → bundle the JS in build.mjs | Fix-1 |
| 13 | ROB-01-390, -1440 (2) | (a) | Fix-2 (NRI) + Fix-3 (FAQ) |

Run-1 totals: 14 real-bug failures (RESP-TAP ×7, SEC-MODEL ×2, NAV ×2, ROB-01 ×2, MOT-06),
25 test-issue failures (RESP-CARD ×12, RESP-FONT ×7, SEC-CAP ×2, SEC-CASES-02, A11Y-01,
PAGE-08, PERF-04), 1 budget decision (PERF-05). By distinct root cause there are 6 real site bugs:
the NRI tab width, the floor `data-state`, the magnetic clamp, the load-time fades (NRI, plus a
latent FAQ one), the liquid-glass scroll freeze behind NAV-03/04 and PERF-07, and the eager
WhatsApp icon (no longer gated by a test). There are 7 test issues and 1 budget decision.

---

## 1. PAGE-08: section shell classes (passes on HEAD)

- **Run-1 failure:** `#home class="section hero"`; `#proof has no .container`.
- **Contract:** PLAN §4 preamble (docs/PLAN.md:286) says `class="section X"` plus `.container`, but
  PLAN §4.2 makes `#proof` a full-bleed band, and the specific spec wins. `src/partials/hero.html:1`
  uses the BEM block name `hero`.
- **Class:** (b). HEAD accepts `section hero` and exempts `#proof` (tests/site.spec.mjs:706, 710).
  Accepted, no test change.
- **Optional (Fix-1, zero risk):** `class="section home hero"` in `src/partials/hero.html:1` to
  match the plan's convention literally. Nothing styles `.home`.

## 2. RESP-FONT (7 mobile viewports): `#contact p.contact__hint` is 14px

- **Root cause:** `css/sections/contact.css:45` `.contact__hint { font-size: var(--text-sm) }`.
  PLAN §2.2 defines `--text-sm` for "labels, meta". The hint is form meta, a single line beside the
  submit button, not running copy. The test treated every `<p>` over 60 characters as running text.
- **Class:** (b) over-strict test.
- **Fix:** none on the site. **Keep** the HEAD test change (`[class*="hint"]` exemption,
  tests/site.spec.mjs:858) and its TEST-CASES row.

## 3. RESP-CARD (all 12 viewports): stat figures and FAQ items "overflow"

- **Root cause (test):** the run-1 version tested text range rects against the card in **both**
  axes. `.figure` text uses `line-height` about 1.0 (`--lh-section`), so the glyph content box is
  taller than the line box and pokes 1 to 3px above the `p.stat` box. That happens for every stat,
  static "7" and "2" included, so the count animation is not the cause: `countUp`
  (`js/core/motion.js:45`) holds `min-width`, and the measured values are only incidental.
  `details.faq__item` was flagged because the text of collapsed answers still returns client rects.
  My probe at 390 found no horizontal overflow at all.
- **Class:** (b).
- **Fix:** none on the site. **Keep** the HEAD change (text checked horizontally only, child
  elements in both axes, collapsed `<details>` content skipped). I re-ran RESP-OVF, FONT, NAV and
  CARD at 320, 390, 1024 and 1920: all pass.

## 4. RESP-TAP (all 7 viewports under 1024): `#tab-india` is 39x48

- **Root cause:** `css/sections/nri.css:91-93`: `.tabs__tab { padding: 0 var(--space-3xs) }`
  (2px), so the "India" label sets the width (about 35px of text). ADR-012 and PLAN §8.4 require
  tap targets of 44px or more.
- **Class:** (a).
- **Fix (Fix-2):** in `.tabs__tab` add `min-width: var(--tap-min);` (44px) and change the padding to
  `padding: 0 var(--space-xs);`. The indicator already sizes from `offsetLeft`/`offsetWidth`
  (`js/sections/nri.js:15-19`), so it follows. Nothing else is needed.

## 5. PERF-07 (new), and the cause of run-1 NAV-03 (timed out at 90s) and NAV-04 (`dock-more` not actionable)

- **Root cause (site):** liquid glass freezes the renderer while the page scrolls. `assets/vendor/
  liquid-glass/container.js:638-662` (`startRenderLoop`) adds a `scroll` listener that calls
  `render()` **synchronously on every scroll event**, for **both** Containers, even when their
  panels are thousands of pixels off screen. The context uses `preserveDrawingBuffer: true`
  (container.js:177), and Chrome logs "GPU stall due to ReadPixels". Separately, simply keeping the
  two WebGL canvases in the layer tree while far away causes a one-time stall of about 2s around
  `#alliances` (profile: all time in native "(program)", no JS).
  Reproduced at 1440: a nav click sequence about → services → … → alliances gives rAF waits of
  200 to 430ms, then **8000ms+ (frozen)** at `#alliances`. With `?liquid=off` every wait is 16 to
  36ms. The new PERF-07 fails the same way (`renderer frozen for > 8s after navigating to
  #alliances`).
- **NAV-04 (390, liquid off)** is collateral damage. It passes alone, and 14 of 14 sheet round
  trips pass under 6x CPU throttling. In run 1 it came straight after NAV-03 had timed out with its
  WebGL page frozen. The runner closed the context but kept the same browser, whose GPU process was
  still saturated, so NAV-04's page produced no frames. Playwright's "stable" check needs two rAFs,
  so it could not pass, and the click timed out after 30s.
- **Class:** (a) real performance bug (on weak integrated GPUs it shows up as scroll jank) plus (b)
  test isolation.
- **Fix (site, Fix-1), in `js/core/liquid.js` only (do not edit vendor files):**
  1. Gate the vendor's scroll renders. After the three `loadScript` calls and next to
     `wrapSnapshot()`, patch `Container.prototype.startRenderLoop` once (guard with a
     `__gated` flag, like `__banded`). While the original runs, temporarily replace
     `window.addEventListener` so that a `'scroll'` listener is wrapped and coalesced to at most one
     call per animation frame, and skipped while `this.__liquidVisible === false`. Restore
     `window.addEventListener` in a `finally`. `startRenderLoop` is called synchronously from
     `setupShader` (container.js:635), so the patch catches the listener:
     ```js
     function gateRenders() {
       const proto = Container.prototype;
       if (proto.startRenderLoop.__gated) return;
       const original = proto.startRenderLoop;
       proto.startRenderLoop = function gated(...args) {
         const add = window.addEventListener;
         const self = this;
         window.addEventListener = function (type, fn, opts) {
           if (type !== 'scroll') return add.call(this, type, fn, opts);
           let queued = false;
           const coalesced = () => {
             if (queued || self.__liquidVisible === false) return;
             queued = true;
             requestAnimationFrame(() => { queued = false; fn(); });
           };
           return add.call(this, type, coalesced, opts);
         };
         try { return original.apply(this, args); } finally { window.addEventListener = add; }
       };
       proto.startRenderLoop.__gated = true;
     }
     ```
  2. Take far-away canvases out of the layer tree. **After** `setState('on')` (never before: the
     Container measures its element at construction, and a hidden layer would give a 0x0 canvas),
     create one `IntersectionObserver` with `rootMargin: '50% 0px'` that watches each mounted
     `panel`. On change set `entry.glass.__liquidVisible = isIntersecting`,
     `entry.layer.style.display = isIntersecting ? '' : 'none'`, and when it becomes visible call
     `entry.glass.render?.()` (the vendor stores it as `this.render`, container.js:662). In
     `teardown()`, disconnect the observer.
  Probe result with both measures: the same click sequence (PERF-07's path, including
  team → about → team round trips) gives worst rAF waits of 16 to 284ms, with nothing frozen.
  Measure 1 alone still showed the 1.8 to 2.0s stall at `#alliances`; measure 2 alone still froze.
  **Both are needed.** Design intent is unchanged: the refraction looks the same, it is drawn at
  most once per frame, and only while its panel is within half a viewport of the screen. On real
  hardware the visible panel still follows scroll each frame, and off-screen panels cost nothing.
  - **Fallbacks, only if PERF-07 still fails after this (in order):**
    (1) render the panels static: draw once on mount and again only when the panel re-enters view,
    with no scroll-driven updates; the snapshot is static, so the effect barely changes.
    (2) keep liquid glass on `hero-panel` only. Make `MAX_PANELS = 1`, or filter
    `[data-liquid="hero-panel"]`, and the contact card keeps its CSS glass. Record either choice in
    ADR-007.
- **Fix (test, Fix-3):** **keep** what HEAD (`471dffe`) already has: `safeClick` with a
  5s timeout and a diagnostic, `?liquid=off` for NAV-03/NAV-06, PERF-07 with `isolate: true`, and
  the browser restart after a timed-out case. **Add:** close the shared page whenever the next case does not use the
  same shared key. Change `if (c.shared && sharedKey && sharedKey !== c.shared) await closeShared();`
  in `main()` to `if (sharedKey && c.shared !== sharedKey) await closeShared();`. Today the last
  RESP page (2560x1440, liquid glass on) stays open in the background through every NAV, SEC and
  later case.

## 6. SEC-MODEL-03 (1440, reduced motion) and SEC-MODEL-04 (390)

- **Message in run 1:** `data-state values: done (7)`. The old check required at least 14
  `[data-state]` elements (7 stages + 7 floors) but found only the 7 stages.
- **Root cause:** `src/partials/shared/tower.html:3,8,13,18,23,28,33`: the floors are
  `<g class="tower__floor" data-stage="N">` with no `data-state`. PLAN §4.6 says "The HTML ships …
  `data-state="done"` on every floor and stage". `js/sections/model.js` writes floor states only
  in the desktop motion case, so at 390 and under reduced motion the floors keep no state.
  Opacity is fine.
- **Class:** (a).
- **Fix (Fix-2):** add `data-state="done"` to all 7 `<g class="tower__floor">` in
  `src/partials/shared/tower.html`. The hero includes the same partial. That is harmless: no CSS
  styles `[data-state="done"]` (components.css:233-247 styles only `todo` and `active`), and
  `hero.js` never reads `data-state`. **Keep** the HEAD test (a separate "7 floors done" check).

## 7. SEC-CASES-02: "results" shows 2 visible cards, 5 semi-transparent

- **Root cause (test race):** filtering is correct; the cards were mid-animation.
  `js/sections/cases.js:16-24` runs `gsap.from(autoAlpha 0, 0.3s, stagger 0.03)` on entering
  cards. At 1440, liquid glass takes its html2canvas snapshots in the first ~5s after load. I
  measured long tasks of 663, 822, 617 and 435ms. GSAP's lag smoothing stretches tweens across
  those stalls. The run-1 test clicked right after load and sampled after a fixed 500ms. Without
  the stalls, every card is at opacity 1.00 within 500ms.
- **Class:** (b) race.
- **Fix (Fix-3):** HEAD now uses `waitHero` + 500ms + `sleep(1200)` per click (line 1435), which is
  still a guess. Replace the fixed sleep with a wait for the stable state, then keep the same
  assertions:
  ```js
  async function casesSettled(P, n) {
    return P.page.waitForFunction((n) => {
      const vis = [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.rendered(a));
      return vis.length === n && vis.every((a) => window.__t.effOpacity(a) > 0.99);
    }, n, { timeout: 6000 }).then(() => true, () => false);
  }
  // in the loop: await P.page.click(...); await casesSettled(P, n);  then the existing checks
  ```
  If it never settles, the existing `visible cards` and `semi-transparent` assertions report it.

## 8. SEC-CAP-02 (reduced motion) and SEC-CAP-03: bars 3 to 6 at scaleX 1.0

- **Root cause (test):** the fill is `.ledger__bar::after { transform: scaleX(calc(var(--share) *
  var(--grow))) }` (`css/sections/capital.css:67-73`). The run-1 test read the transform of
  `.ledger__bar` itself (none, so 1.0). Bars 1 and 2 "passed" only because their shares are 1 and
  0.984. PLAN §4.8 does not say which element scales. The site is correct: `--grow: 1` is plain
  CSS and `capital.js` tweens `--grow` from 0.
- **Class:** (b).
- **Fix (Fix-3):** **keep** the HEAD measurement (bar, `::before` or `::after`, or the width ratio).
  For SEC-CAP-03 replace `sleep(1800)` (line 1497) with a poll of the same measurement (every bar
  within 0.02 of `--share`, timeout 6s), then assert. The ledger tween (0.9s + 5 × 0.08s stagger)
  can stretch under the liquid-glass stalls described in §7.

## 9. MOT-06: magnetic offset 7.7px (limit 6px)

- **Root cause:** `js/sections/hero.js:88,95-96` clamps **each axis** to ±6px (`clamp(dx*0.12)`,
  `clamp(dy*0.2)`), so at a diagonal the offset reaches √(6²+6²) = 8.5px. 7.7 is exactly
  x = 6, y = 4.8 at the button corner. PLAN §3 and ADR-016 say "never past 6px".
- **Class:** (a).
- **Fix (Fix-1):** clamp the vector. Replace `clamp` and the two calls with:
  ```js
  let tx = 0, ty = 0;
  if (near) {
    tx = dx * 0.12; ty = dy * 0.2;
    const len = Math.hypot(tx, ty);
    if (len > MAX) { tx *= MAX / len; ty *= MAX / len; }
  }
  x(tx); y(ty);
  ```
- **Fix (test, Fix-3):** after the site fix, **tighten** the HEAD loosening at tests/site.spec.mjs:2033 (`m <= 7.1`,
  "+1px hover lift allowed") to `m <= 6.5` with message ``magnetic offset ${m}px > 6px``. The
  premise was wrong: GSAP writes an inline `transform: translate(x, y)` that overrides the
  `.btn--primary:hover { transform: translateY(-1px) }` rule, so the lift never adds. 7.7 would
  fail 7.1 anyway. Update the TEST-CASES row too.

## 10. A11Y-01: "never focused: ticker toggle"

- **Root cause (test):** `cachedWalk` runs the Tab walk with `reducedMotion: 'reduce'`. Under
  reduced motion the ticker becomes a static grid and `css/sections/proof.css:91` hides
  `.ticker__toggle` (`display: none`), as PLAN §4.2 requires. A hidden control cannot be focused,
  and it must not be.
- **Class:** (b).
- **Fix (Fix-3):** **keep** the HEAD removal of the toggle assertion (passes now). Optional, to keep coverage: add a
  keyboard check to **SEC-PROOF-02** (motion on, 1440) after the click checks:
  `await P.page.focus('[data-testid="ticker-toggle"]'); await P.page.keyboard.press('Enter');`, then
  assert `aria-pressed` flipped, and assert the toggle's `tabIndex >= 0`. Fix the A11Y-01 row in
  TEST-CASES.md, which still lists "ticker toggle" before saying it is not required.

## 11. PERF-04: `assets/icons/whatsapp.svg` far below the fold without `loading="lazy"`

- **Root cause:** `src/partials/contact.html:61` (inside the hidden result) and `:74` (direct card)
  are eager `<img>`s. ADR-011 requires `loading="lazy"` and `decoding="async"` on every image below
  the fold. The icon is also one of the 26 first-load requests (§12).
- **Class:** (b) for the test (HEAD exempts `assets/icons/`, line 2258; accepted, passes). The
  site change is still recommended because ADR-011 asks for it.
- **Fix (Fix-3, site only):** add `loading="lazy" decoding="async"` to both
  `<img src="assets/icons/whatsapp.svg">`. This also takes one request off PERF-05.

## 12. PERF-05: 26 requests on first load (budget 20)

- **Root cause:** ADR-011 asks for "per-section dynamic `import()`" **and** "20 or fewer requests".
  Those conflict: `js/main.js:6-18` plus `core/*` gives 16 JS requests (main, env, dom, motion,
  nav, 10 sections, liquid). Add the document, CSS, logo, 3 fonts, 3 vendor files and whatsapp.svg
  and you get 26.
  The module graph is also a 3-deep waterfall (main → core → section dynamic imports). `html.enter`
  keeps the hero hidden until `hero.js` runs, so on slow 4G the waterfall delays the hero entrance
  (LCP).
- **Class:** (c). Options considered:
  - *Lazy-init section modules near the viewport:* changes the `data-ready="1"` contract ("all
    section modules initialised", PLAN §8.1), adds races for deep links and fast scrolling, and
    leaves `contact.js` (validation) unloaded until scrolled to. Rejected.
  - *Raise the budget:* keeps the waterfall. Rejected.
  - **Chosen: `build.mjs` concatenates the modules into one generated `js/site.js`**, the same way
    it already concatenates CSS into `css/site.css`. Authoring stays one file per section, and
    runtime behaviour and the `data-ready` contract do not change. First load at 390 becomes:
    document, site.css, stories-mark.png, 3 fonts, 3 vendor, `js/site.js`, `js/core/liquid.js`,
    for **11 requests** (whatsapp.svg is lazy after §11).
- **Fix (Fix-1):**
  1. `build.mjs`: add `buildJs()` and put `'js/site.js': buildJs()` into the `out` map, so build
     writes it and `--check` covers it. Algorithm (every module already follows this shape;
     verified with grep):
     - `IMPORT = /^import\s*\{([^}]*)\}\s*from\s*'([^']+)';[ \t]*$/gm`. For every source file, fail
       (lint) if an import source is not `./dom.js`, `../core/dom.js`, `./core/dom.js`,
       `./core/env.js` or `./core/motion.js` (any `{dom,env,motion}.js` under `js/core/`), or if
       an import list uses `as`.
     - Core, in this order: `js/core/dom.js`, `js/core/env.js`, `js/core/motion.js`. Strip the
       import lines, delete `^export default \w+;$` lines, and remove the leading `export ` from
       `export const|function|let|class`. Their top-level names (qs, qsa, on, mq, match, env,
       NO_PREF, nf, initMotion) do not collide.
     - Registry modules come from `js/main.js` with
       `/(\w+): \(\) => import\('\.\/((?:chrome|sections)\/\w+\.js)'\)/g`. For each, fail unless
       the file has exactly one `export` and it is `export default function init`. Emit
       `const __<name> = (() => {\n<source without imports, "export default function init" →
       "function init">\nreturn { default: init };\n})();`. The IIFE keeps module-level names
       such as `STAGES` and `magnetic` private.
     - Entry: `js/main.js` with its import lines stripped and each registry
       `() => import('./(chrome|sections)/x.js')` replaced by `() => Promise.resolve(__<name>)`.
       Leave `import('./core/liquid.js')` alone: it resolves the same way from `js/site.js` and
       stays a lazy, desktop-only chunk.
     - Prepend `// GENERATED by build.mjs from js/main.js and the modules it registers. Do not edit.`
       and put a `// ---- <path> ----` comment before each part. Syntax check:
       `try { new Function(bundle) } catch (e) { fail('js/site.js', e.message) }`.
     - Extend the final console line with the size of `js/site.js` (raw and gzip).
  2. `src/index.template.html:34`: `<script type="module" src="js/main.js">` →
     `src="js/site.js"`.
  3. Docs: ADR-001 (docs/ADR.md:58), the ADR-011 "Techniques" line (:581) and ADR-013 (:630)
     should name `js/site.js` as the loaded bundle. HANDOFF §5.2 (docs/HANDOFF.md:136,143) should
     say that `main.js` stays the source and is bundled by the build, and that developers run
     `node build.mjs` after editing JS too. Do not change PLAN §8.
  - Unchanged: PERF-01 (own JS is measured from the `/js/` responses), BUILD-09
    (`js/site.js`'s `import('./core/liquid.js')` resolves), ROB-04, the Pages workflow (it copies
    `js/`).
  - Not needed for the budget (YAGNI): skipping the `liquid.js` fetch on phones.

## 13. ROB-01 (JS disabled, 390 and 1440): NRI chips and label at opacity 0, panels "not visible"

- **Root cause:** `css/sections/nri.css:122`
  `.tabs__panel:not([hidden]) { animation: nri-panel var(--dur-short) … }` (opacity 0 → 1) runs on
  **first render**, with or without JS. Both panels are visible without JS, so both fade, and the
  test measures inside the 220ms window: 0.00 at 1440, 0.57 at 390. With JS it also fades the India
  panel on every page load, although the fade was meant for tab switches. The same flaw exists in
  `css/sections/faq.css:34`
  (`.faq__item[open] .faq__answer { animation: faq-in … both }` on the first, open-by-default item).
  ROB-01 will report it once the NRI items stop filling its 10-line output (probe: `faq-in`
  running at 16ms after load).
- **Class:** (a). The test is right: content must not be hidden at rest without JS. The same fade
  is behind the NRI opacity-0 lines seen with gsap blocked (ROB-04), because the fade is plain CSS.
- **Fix (Fix-2, NRI):** `css/sections/nri.css:122` → `.tabs[data-switched] .tabs__panel:not([hidden])
  { animation: … }`, and the same selector in the reduced-motion block (:137). In
  `js/sections/nri.js`, set `tabsRoot.dataset.switched = ''` in the click handler and in the
  keydown handler before calling `select(…)`, **not** in the initial `select` call. The newly
  shown panel goes from `display: none` to visible and starts the animation, so only user switches
  fade.
- **Fix (Fix-3, FAQ):** `css/sections/faq.css:34` → `.faq__item[data-toggled][open] .faq__answer
  { animation: … }`, and the same selector at :48 (reduced motion). In `js/sections/faq.js`, inside
  the `forEach`, add `on(qs('summary', item), 'click', () => { item.dataset.toggled = ''; });` and
  import `qs`. A click on `<summary>` fires before the default toggle, and keyboard Enter or Space
  also produces a click.

---

## Workstreams (parallel, non-overlapping file ownership)

**Shared rules.** Never hand-edit the generated files `index.html`, `css/site.css` or (after
Fix-1) `js/site.js`. Run `node build.mjs` before testing; the test runner builds by default.
Builds read the whole shared tree, so a concurrent build is harmless and the last one wins. Do not
commit; the integrator rebuilds once after all three land and commits sources plus generated
files. Only Fix-3 touches `tests/`.

### Fix-1: hero, core, liquid glass, build
Files: `src/partials/hero.html`, `js/sections/hero.js`, `js/core/liquid.js`, `build.mjs`,
`src/index.template.html`, `docs/ADR.md`, `docs/HANDOFF.md`.
- §1 (optional): add the `home` class to the hero section.
- §5 site (**PERF-07**): coalesce liquid-glass scroll renders into rAF, skip them off screen, and
  hide far-away layers. Use the fallbacks only if needed.
- §9 site: clamp the magnetic offset as a vector.
- §12: bundle `js/site.js`, switch the template, update the docs.

Re-test:
```
node build.mjs && node build.mjs --check
node tests/site.spec.mjs --only=BUILD,PAGE-05,PAGE-08,MOT-05,MOT-06,PERF-01,PERF-05,PERF-07,NAV-03,NAV-06,ROB-02,ROB-04,A11Y-07,A11Y-08
```
(MOT-06 passes under both the HEAD 7.1 limit and Fix-3's 6.5.)

### Fix-2: services, model, cases, capital, NRI
Files: `src/partials/shared/tower.html`, `css/sections/nri.css`, `js/sections/nri.js`.
(Cases and capital need no site change; their failures are test issues in Fix-3.)
- §4: tab min-width and padding.
- §6: `data-state="done"` on the 7 tower floors.
- §13 NRI: panel fade only after a user switch.

Re-test:
```
node tests/site.spec.mjs --only=RESP-TAP,SEC-MODEL,SEC-NRI,SEC-HOME,PERF-06,ROB-01
```
(ROB-01 fully passes only once Fix-3's FAQ change lands; until then, expect only `#faq` lines.)

### Fix-3: contact, FAQ, and all test edits
Files: `src/partials/contact.html`, `css/sections/faq.css`, `js/sections/faq.js`,
`tests/site.spec.mjs`, `tests/TEST-CASES.md`.
- §11: lazy WhatsApp icons (site only; keep the test exemption).
- §13 FAQ: answer fade only after a user toggle.
- Test edits:
  - SEC-CASES-02: settle wait instead of sleeps (§7).
  - SEC-CAP-03: poll instead of `sleep(1800)` (§8).
  - MOT-06: tighten to 6.5 (§9).
  - Optional: SEC-PROOF-02 keyboard toggle check, and tidy the A11Y-01 row (§10).
  - Close the shared page when the next case does not share it (§5).
  - Keep every HEAD relaxation: PAGE-08, RESP-FONT, RESP-CARD, SEC-MODEL-03/04, the SEC-CAP
    measurement, PERF-04, A11Y-01, NAV and PERF-07.
  - Update the matching TEST-CASES rows.

Re-test:
```
node tests/site.spec.mjs --only=PAGE-08,PERF-04,ROB-01,SEC-FAQ,SEC-CONT,FORM,SEC-CASES,SEC-CAP,SEC-PROOF,A11Y-01,MOT-06,RESP-FONT,RESP-CARD
```
(MOT-06 at 6.5 needs Fix-1's clamp, so expect it to fail until Fix-1 lands.)

### Integration (after all three)
```
node build.mjs && node build.mjs --check
node tests/site.spec.mjs            # full run; target 0 FAIL (197 cases including PERF-07)
```
