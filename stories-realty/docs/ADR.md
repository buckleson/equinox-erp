# STORIES Realty website: Architecture Decision Records

Status: accepted for build · Date: 2026-11-29 · Scope: the marketing site served at
`https://buckleson.github.io/equinox-erp/stories/` from `stories-realty/` on branch
`claude/stories-realty-site`.

Companion documents: `docs/PLAN.md` (sections, tasks, testing hooks), `docs/HANDOFF.md` (how to
build it), `docs/CONTENT.md` (the only source of copy and figures).

## Context shared by every record

- **Client:** STORIES Realty, a Bengaluru-headquartered real-estate professional-services firm
  that runs sales and marketing mandates for developers (legal entity Mandala Academia Pvt Ltd).
  Tagline "Transforming projects into legacy." Most visitors arrive on phones.
- **Material we have:** a full fact sheet (`CONTENT.md`), a raster logo set (navy-teal star with
  gold facets, gold serif wordmark), and vendored GSAP 3.15.1 (core, ScrollTrigger, SplitText),
  html2canvas 1.4.1 and liquid-glass-js (MIT). **No photographs.** No backend.
- **Material we lack (and must not invent):** project photographs, a founder portrait, client
  logos, testimonials, LinkedIn/Instagram URLs.
- **Required by the brief:** light theme; premium, minimal but rich; generous radii, bento grids,
  subtle glass, one icon set, scroll effects and GSAP motion that respect reduced motion; a new
  palette and type (not the draft's gold serif on white) that still sits with the logo; mobile
  first with a bottom navigation dock; flawless from 320 to 2560 px; YAGNI (no framework, no
  bundler); relative URLs for a Pages subpath; files split so 4 developers can work at once.
- **Design rules in force:** the `taste-skill` (tasteskill 2.5.1) and `hallmark` (v2.0.0) skills.
  Where they conflict with the user's explicit words, the user wins, and the conflict is recorded
  in ADR-016 with the narrowest possible exception.
- **Could not be inspected:** the sandbox's network policy blocked ui.watermelon.sh, 60fps.design,
  the gsap.com docs, credvest.com and anarock.com. Library patterns (bento, marquee, spotlight
  cards, number tickers, text reveal, magnetic buttons, accordion, tabs, dock navigation, section
  transitions) are re-implemented from general knowledge in vanilla HTML, CSS and GSAP.
  Competitor benchmarking (Appendix A) is from general knowledge of those firms, not from their
  live pages.

---

## ADR-001 · Stack: static HTML, CSS and ES modules with a 1-file build script

**Context.** One long single page, no server logic, four parallel developers, a Pages subpath,
an explicit YAGNI requirement. The existing Pages workflow (`.github/workflows/pages.yml`) already
runs `node build.mjs` if present, then copies `index.html`, `assets/`, `css/` and `js/`.

**Decision.**
- No framework, no bundler, no npm dependencies. Plain HTML, CSS (custom properties, cascade
  layers, container-free media queries) and native ES modules.
- One dependency-free Node script, `build.mjs` (Node 18+, CI uses Node 20), that:
  1. assembles `index.html` from `src/index.template.html` and `src/partials/**` via
     `<!-- @include name.html -->` markers;
  2. inlines the icon sprite at `<!-- @sprite -->`;
  3. concatenates the CSS files, in a fixed order, into `css/site.css`;
  4. lints the output (missing includes, missing icons, duplicate ids, dead in-page anchors,
     root-relative URLs, em/en dashes and `[placeholder]` brackets in visible text, non-sRGB
     colour functions and `transition: all` in CSS) and exits 1 on any finding;
  5. `node build.mjs --check` rebuilds in memory and exits 1 if `index.html` or `css/site.css` on
     disk differ (used by CI and by tests).
- Generated files (`index.html`, `css/site.css`, `js/site.js`) are committed, and CI regenerates them.
- GSAP, ScrollTrigger and SplitText load as deferred classic scripts from `assets/vendor/`;
  page code is authored as ES modules under `js/` (one file per section, registered in `js/main.js`), and `build.mjs`
  bundles them into the generated `js/site.js`, the single script the page loads. `js/core/liquid.js` stays a separate
  lazy file, imported dynamically after `load`.

**Alternatives.**
- *Hand-edited single `index.html`:* zero tooling, but 4 developers editing one 2,000-line file
  means constant merge conflicts. Rejected.
- *Vite/Astro/11ty:* real includes and bundling, but adds `node_modules`, a lockfile, config and a
  build step that every agent must understand. Fails YAGNI for one static page. Rejected.
- *Client-side includes (fetch partials at runtime):* no build, but content hidden from no-JS
  visitors and crawlers, layout shift, an extra request per section. Rejected.
- *Web Components per section:* encapsulation we do not need; same runtime-content problem.
  Rejected.

**Consequences.** Developers run `node build.mjs` after editing a partial; the page is plain
static files that `python3 -m http.server` serves. The build is about 150 lines and has no
dependencies to update. Committing generated output means a stale `index.html` is possible;
`--check` in CI and in the test suite catches it.

---

## ADR-002 · File layout and conflict-free ownership

**Context.** Up to 5 agents edit at once; nobody may touch the same file concurrently.

**Decision.** One owner per file, decided up front (PLAN.md, Task breakdown). Shared files are
written once by Task 1 (Foundation) and then frozen; later changes to them go through the
Integration task only.

```
stories-realty/
  build.mjs                     T1   the only build tool
  index.html                    gen  never edit by hand
  src/
    index.template.html         T1   <head>, skip link, includes, scripts (frozen after T1)
    partials/
      header.html dock.html sheet.html                     Dev A
      hero.html proof.html                                 Dev A
      about.html catalysts.html services.html model.html   Dev B
      cases.html capital.html nri.html alliances.html      Dev C
      why.html team.html faq.html contact.html footer.html Dev D
      shared/tower.html         T1   the Storeys tower SVG, included by hero and model
  css/
    tokens.css base.css layout.css components.css utilities.css   T1
    chrome.css                  Dev A
    sections/<section>.css      owner of that section (one file per section)
    liquid.css                  Dev D
    site.css                    gen  concatenation, the only stylesheet the page links
  js/
    main.js core/env.js core/motion.js core/dom.js                 T1
    chrome/nav.js               Dev A
    sections/<section>.js       owner of that section
    core/liquid.js              Dev D
  assets/
    fonts/                      T1 (files already downloaded, see ADR-004)
    icons/sprite.svg  icons/whatsapp.svg  icons/LICENSE-lucide.txt   T1
    img/                        existing logo files; img/photos/ reserved for real photos later
    vendor/                     existing, never edited
  tools/                        source material, not deployed (Lucide sprite, WhatsApp mark)
  docs/
```

Task 1 creates every file in this tree as a stub (an empty partial with its `<section>` shell,
an empty CSS file with its `@layer sections {}` wrapper, a JS module exporting a no-op `init`),
and lists every partial, CSS file and module in `index.template.html`, `build.mjs` and
`js/main.js`. Section developers therefore never edit a shared file: they only fill their own.

**Alternatives.** Per-developer branches merged later (conflicts move to merge time); one CSS
file per developer (sections still collide inside it); CSS-in-JS (needs a runtime). Rejected.

**Consequences.** Zero merge conflicts by construction. A developer who needs a shared change
(a new token, a new icon) writes it in their brief's "Requests for Integration" list instead of
editing the shared file; until then they use a section-scoped custom property.

---

## ADR-003 · CSS architecture and tokens

**Context.** Five authors, one cascade, a requirement for one visual system (taste-skill
"one strict system per page"; hallmark Floor 1 and gate 48: every colour and font through a token).

**Decision.**
- **Cascade layers**, declared once at the top of `tokens.css`:
  `@layer reset, tokens, base, layout, components, chrome, sections, liquid, utilities;`
  Each file wraps its rules in its layer, so source order between section files never matters
  and utilities always win.
- **Naming:** BEM-style blocks. A section block is the section's id name (`.services`,
  `.services__tile`, `.services__tile--lead`). Shared components carry no section prefix
  (`.btn`, `.btn--primary`, `.glass`, `.chip`, `.tile`, `.section-head`). State is expressed with
  ARIA or data attributes (`[aria-pressed="true"]`, `[aria-current="true"]`, `[data-state]`),
  never with ad-hoc classes, except the documented `is-*` classes in HANDOFF.md.
- **Tokens only.** No colour literal, `font-family`, raw spacing length, radius, shadow, duration
  or easing outside `tokens.css` (hallmark Floor 1, gates 24a and 48). Section files may define
  section-scoped custom properties that reference tokens (`--tile-pad: var(--space-xl)`).
- **Colour designed in OKLCH, shipped as sRGB.** The palette was designed and contrast-checked
  in OKLCH (ADR-005, OKLCH values kept as comments beside each token), but CSS declares only hex
  and `rgb()/rgba()` values, and never uses `oklch()`, `color-mix()`, `color()` or `lab()`.
  Reason: html2canvas 1.4.1 (used by liquid glass, ADR-007) parses only `rgb`, `rgba`, `hsl` and
  `hsla` and throws "Attempting to parse an unsupported color function" on anything else, which
  would abort the snapshot for the whole page. Mixed values (glass fills, hover steps, scrims) are
  precomputed tokens. Neutrals are tinted toward the anchor hue 215 to 238 (hallmark craft § 2,
  gate 22).
- **Mobile-first media queries** at fixed rem breakpoints (custom properties cannot be used in
  media queries): `30rem` (480), `48rem` (768), `64rem` (1024), `80rem` (1280), `120rem` (1920).
  Capability queries for hover and pointer: `(hover: hover) and (pointer: fine)`, never width
  (hallmark responsive.md).
- **Base guards** (hallmark Floor): `overflow-x: clip` on `html` and `body`, never `100vw`;
  image tracks `minmax(0, 1fr)`; display heads `overflow-wrap: break-word; min-width: 0`;
  `:focus-visible` on every control, instant; no `transition: all`; never animate width, height,
  top or left.
- The Hallmark stamp is the first non-empty line of `tokens.css` and therefore of `site.css`
  (hallmark Floor 15). Text in HANDOFF.md, "Hallmark stamp".

The full token sheet (type, spacing, radii, shadows, glass, z-index, motion) is in PLAN.md § 2.

**Alternatives.** Utility CSS (Tailwind via CDN: a runtime JIT and a second naming system, and
taste-skill/hallmark both expect tokens); CSS Modules (needs a bundler); plain unlayered CSS
(order-dependent with five authors). Rejected.

**Consequences.** Predictable specificity, greppable tokens (`grep -n "#[0-9a-f]\{3,6\}" css/sections`
must return nothing), and a single 25 to 30 KB gzipped stylesheet.

---

## ADR-004 · Typography

**Context.** The draft used a gold serif on white, which the brief forbids copying. The logo's
wordmark is itself a light gold serif. Hallmark gate 1 and fonts.md ban Inter, Roboto, Poppins,
Montserrat, DM Sans and the other first-reach faces; taste-skill bans the same set. Indian rupee
amounts (₹) appear on almost every screen, so the faces must render U+20B9. The idea of the page
is architectural (ADR-009): seven storeys.

**Decision.**
- **Display: Anek Latin** (EkType, an Indian foundry; OFL 1.1), self-hosted as a variable
  instance at width 87.5 (semi-condensed) and weight 500 to 600. Tall, narrow, upright letters
  read as elevations and set big headlines without wrapping on a 320 px phone. Checked with
  `hallmark/scripts/theme.mjs check --face`: no catalog theme uses it.
- **Body and UI: Figtree** (OFL 1.1), variable, weight 400 to 600. Warm, open, very legible at
  16 px on phones; not on either skill's banned list.
- **Weights in running use: 400, 500, 600** (hallmark F19: three at most). Display heads 500;
  figures, buttons, labels and h3 600; body 400.
- **Files (already in `assets/fonts/`, 74 KB total):**
  `anek-latin-wdth87-wght500-600-latin.woff2` (44 KB),
  `figtree-wght400-600-latin.woff2` (20 KB),
  `figtree-wght400-600-latin-ext.woff2` (10 KB, carries ₹ and other currency signs),
  `OFL-AnekLatin.txt`, `OFL-Figtree.txt`.
  The Anek file holds only the Latin subset, so `font-family: "Anek Latin", "Figtree", ...`
  falls back per glyph to Figtree for ₹. Self-hosting removes a third-party connection, works
  offline in tests and keeps the font budget under 80 KB.
- `@font-face` with `font-display: swap`; preload the Anek and Figtree latin files;
  `font-synthesis: none`; fallbacks `ui-sans-serif, system-ui, sans-serif`.
- **Scale** (fluid `clamp()`, values in PLAN.md § 2.2): display 42 to 92 px, section head 32 to
  56 px, item title 20 to 26 px, lead 18 to 21 px, body 16 px (17 px from 120rem), small 14 px,
  smallest 13 px (nothing smaller, taste-skill system.md). Hero head is about 1.6 times the
  section head and the section head about twice the item title (hallmark layout § 2).
- Display tracking -0.015em (condensed face, hallmark craft § 1), line-height 0.98 to 1.05;
  `text-wrap: balance` on heads, `pretty` on body; `tabular-nums` on every figure.
- **No tracked capitals, no eyebrows** (hallmark Floor 9, gates 54 and 67): labels are Figtree a
  step smaller, sentence case, untracked.

**Alternatives.**
- *A serif display (Gloock, Fraunces):* echoes the draft's gold serif and the logo too closely.
- *Bricolage, Familjen, Schibsted or Hanken Grotesk:* each already the signature of a hallmark
  catalog theme (collision), so they read as a template.
- *Sora or Urbanist:* geometric and wide, read as crypto/fintech rather than architecture.
- *Google Fonts CDN:* works, but a third-party connection and 104 KB for the full variable Anek.

**Consequences.** A distinctive, Indian-made display voice that sits with, but does not imitate,
the serif logo. Width is fixed at 87.5 (no width animation). If a future weight is needed, it must
be fetched as a new instance file and the budget re-checked.

---

## ADR-005 · Palette: Porcelain, Peacock and Marigold

**Context.** Light theme required. The logo is navy-teal (#1f3f52, #10303f) with gold facets
(#e0c48c). The draft's gold-on-white is forbidden. Hallmark: OKLCH, tinted neutrals, one signal
accent under about 5% of a viewport unless a posture is declared; never violet or purple-blue
(hallmark 2a, taste-skill "never violet"); body text 4.5:1 minimum, 7:1 target.

**Decision.** A **full-palette posture** (hallmark craft § 2) with three named roles:
**field** navy (the logo's ink, used for one dark section and the footer), **signal** peacock
(links, focus, active states; India's peacock blue, a brighter cousin of the star's teal) and
**seal** marigold (the logo's gold made saturated and warm, used only as fills, rules and on navy,
never as text on light paper). Porcelain paper is tinted toward hue 215 so the page is cool and
calm, not cream (avoids hallmark 65, the cream-serif-clay look).

CSS ships the **Hex** column (ADR-003 explains why OKLCH stays in comments only).

| Token | OKLCH (design) | Hex (shipped) | Role |
|---|---|---|---|
| `--color-paper` | 97.6% 0.006 215 | `#f3f8fa` | page ground |
| `--color-paper-2` | 95.2% 0.010 215 | `#e8f1f3` | tinted well, alternate sections |
| `--color-paper-3` | 91.5% 0.014 215 | `#d9e5e9` | pressed states, deep wells |
| `--color-surface` | 99.2% 0.003 215 | `#fafdfe` | cards, inputs, glass base |
| `--color-rule` | 87.5% 0.014 220 | `#ccd8dc` | hairlines (decorative only) |
| `--color-ink` | 23.5% 0.040 238 | `#09212f` | text, primary button fill |
| `--color-ink-2` | 40.0% 0.032 236 | `#374b57` | secondary text |
| `--color-muted` | 50.5% 0.026 232 | `#566871` | labels, meta, field edges |
| `--color-peacock` | 50.0% 0.115 222 | `#007092` | signal: links, active, chart series |
| `--color-peacock-strong` | 43.0% 0.105 224 | `#005a7a` | link hover, text on peacock-soft |
| `--color-peacock-soft` | 93.0% 0.030 215 | `#d2edf4` | chips, spotlight, active pill |
| `--color-marigold` | 80.0% 0.140 78 | `#efb146` | seal: fills, rules, text on navy |
| `--color-marigold-deep` | 54.0% 0.115 62 | `#9d5d17` | the one marigold allowed as text on paper |
| `--color-marigold-soft` | 95.5% 0.040 85 | `#fdefd2` | warm band (alliances), mesh bloom |
| `--color-navy` | 25.5% 0.045 238 | `#0a2636` | field: model section, footer |
| `--color-navy-2` | 32.0% 0.048 236 | `#183748` | raised surface on navy |
| `--color-on-navy` | 96.5% 0.008 215 | `#eef5f7` | text on navy |
| `--color-on-navy-muted` | 80.0% 0.020 220 | `#b0c1c7` | secondary text on navy |
| `--color-focus` | 55.0% 0.150 222 | `#0082af` | focus ring on light grounds |
| `--color-error` | 52.0% 0.170 27 | `#b6322d` | field errors |
| `--color-success` | 52.0% 0.110 160 | `#177c52` | valid-state tick only |

**Contrast (WCAG 2.x ratios, computed from the hex values):**

| Pair | Ratio | Use and threshold |
|---|---|---|
| ink on paper / surface / paper-2 / paper-3 | 15.45 / 16.18 / 14.41 / 12.86 | body, AAA |
| ink-2 on paper / paper-2 | 8.51 / 7.94 | secondary text, AAA |
| muted on paper / paper-2 / surface | 5.43 / 5.07 / 5.68 | labels, field edges, AA |
| peacock on paper / surface / paper-2 | 5.26 / 5.50 / 4.90 | links, AA |
| peacock-strong on paper / peacock-soft | 7.15 / 6.25 | hover links, chip text, AAA/AA |
| surface on ink (primary button) | 16.18 | AAA |
| on-navy on navy / on-navy-muted on navy | 14.17 / 8.41 | dark sections, AAA |
| marigold on navy | 8.22 | figures and accents on navy, AAA |
| ink on marigold / marigold-soft | 8.70 / 14.53 | text on warm fills, AAA |
| marigold-deep on paper | 4.89 | small warm labels, AA |
| error on paper / surface | 5.63 / 5.90 | error text, AA |
| focus on paper / surface / paper-2 / navy | 4.08 / 4.27 / 3.80 / 3.58 | focus ring, non-text 3:1 (on navy the ring uses marigold, 8.22) |
| ink on glass (64% surface over paper-3 / peacock-soft) | 14.88 / 15.16 | glass panels, AAA |
| ink on dock glass (86% surface over navy, worst case) | 12.26 | dock over the footer, AAA |
| ink-2 / muted on dock glass over navy | about 6.7 / 4.31 | inactive dock labels use ink-2, never muted |
| marigold on paper | 1.78 | **never text**, decoration only |
| rule on paper | 1.3 | decoration only; field edges use muted |

**Alternatives.** Gold-and-navy on white (the draft; forbidden). Teal-only accent (hallmark
reports two catalog themes at hue 190, so the page would read like a template). Terracotta or
clay accent (hallmark 65). Saffron-green "Indian flag" palettes (clichéd and fights the logo).

**Consequences.** The logo's navy and gold reappear as field and seal, so the brand is
recognisable without copying the draft. The gold wordmark of the raster logo has poor contrast on
porcelain, so the header uses the star mark plus a live-text wordmark and the full logo appears on
navy in the footer (ADR-009). Accent footprint: peacock under 5% of any viewport; marigold is a
declared surface/seal role.

---

## ADR-006 · Motion system: GSAP with a strict budget and reduced-motion parity

**Context.** The brief asks for scroll effects, smooth transitions and "better animations" with
GSAP, ScrollTrigger and SplitText. Both skills warn that most pages move too much: taste-skill
(motion.md) allows a hero entrance, one or two dealt moments and a hover layer, and bans
card-by-card scroll reveals, parallax on text, scroll-jacking and smooth-scroll libraries;
hallmark (craft § 5, scroll-choreography.md) allows one reveal pattern and one scroll pattern,
transform and opacity only, and requires a reduced-motion fallback for every animation (Floor 7)
with content visible when scripts fail (gate 62).

**Decision.**
- **Engine:** GSAP 3.15.1 core + ScrollTrigger + SplitText, registered once in `js/core/motion.js`.
  CSS transitions for hover, press, tabs and the accordion; CSS keyframes for the marquee.
  No smooth-scroll library, no scroll-jacking, no pinning by ScrollTrigger: the one pinned
  sequence uses `position: sticky` and ScrollTrigger only reads progress.
- **Motion inventory (the whole page, nothing else moves):**
  1. *Hero entrance*, once on load, about 1.2 s: h1 lines rise from SplitText line masks, then the
     lead and actions fade up 12 px, the tower's seven floors rise floor by floor, the glass panel
     settles and the ₹1,000+ Cr figure counts up.
  2. *Heading reveal* (the page's one reveal pattern): every section `h2` with
     `data-reveal="heading"` rises line by line once when it enters (0.6 s). Headings only, never
     cards, rows or tiles.
  3. *Dealt moment 1, pinned chapters* in `#model`: a sticky frame holds the Storeys tower while
     the scroll walks the seven stages; ScrollTrigger scrubs `data-active-stage` 1 to 7.
  4. *Dealt moment 2, word highlight* in `#why`: the statement's words turn from muted to ink as
     it scrolls through (scrubbed, linear). Runs on phones too (taste-skill moments, still rule).
  5. *Number tickers* on real figures only (`data-count`), once, 0.8 to 1.2 s, final value in
     the HTML.
  6. *Data draws:* funding bars scale in on `#capital`; NRI corridor arcs draw on `#nri`.
  7. *One loop:* the proof ticker marquee, 45 s per cycle, paused on hover, focus and off-screen,
     with a visible pause button (hallmark 18, WCAG 2.2.2).
  8. *Hover and press layer:* buttons step 1 px and press, links draw an underline, linked
     tiles show a pointer spotlight, the hero primary button is magnetic (6 px maximum).
  9. *Functional transitions:* bottom sheet slide, nav indicator slide, tab indicator slide,
     filter result fade, accordion content fade, form result reveal.
- **Tokens:** durations `--dur-micro` 120 ms, `--dur-short` 220 ms, `--dur-long` 420 ms,
  `--dur-enter` 700 ms; easings `--ease-out` cubic-bezier(.2,.8,.2,1),
  `--ease-enter` cubic-bezier(.22,1,.36,1), `--ease-in` cubic-bezier(.4,0,1,1),
  `--ease-in-out` cubic-bezier(.65,0,.35,1). GSAP equivalents: `power3.out`, `expo.out`,
  `power2.in`, `power2.inOut`; scrubs use `none`. No bounce or overshoot (hallmark 12).
- **Properties:** transform and opacity; colour for the word highlight; `stroke-dashoffset` for the
  corridor arcs (cheap, SVG only). Never width, height, top, left, margin or padding.
- **Reduced motion parity:** all GSAP code runs inside `gsap.matchMedia()` with
  `(prefers-reduced-motion: no-preference)`, so it reverts to the authored end state when the
  preference flips. CSS: one `@media (prefers-reduced-motion: reduce)` block per file that limits
  transitions to opacity and colour; the marquee becomes a static wrapped row; the sticky
  sequence shows all seven stages lit; counters show final values; `scroll-behavior: auto`.
- **No-JS and failure parity:** nothing is hidden unless `html.js` is set by an inline head
  script; the hero's pre-entrance hiding (`html.enter [data-enter]`) is removed by a 1.6 s
  failsafe even if no module loads; headings are split and hidden only by the code that animates
  them.

**Alternatives.** CSS-only scroll timelines (`animation-timeline: view()`): elegant, but Safari
and Firefox support is still partial; we would need GSAP anyway for SplitText. Lenis smooth
scroll: scroll-jacking, banned by taste-skill and bad on phones. Motion One: smaller, but GSAP is
already vendored and SplitText is the requirement.

**Consequences.** About 50 KB gzipped of vendor JS on every visit, deferred. The motion reads as
rich because each piece is large and purposeful, not because everything moves. Deviations from
the skills (heading reveal on every section, spotlight, magnetic button, tickers, the marquee) are
recorded in ADR-016.

---

## ADR-007 · Liquid-glass usage policy

**Context.** liquid-glass-js renders refraction with WebGL over a single static html2canvas
snapshot of `document.body` taken when the first `Container` is created. Facts from reading
`container.js` and `button.js`:
- classic scripts that declare global `class Container` and `class Button` (lexical globals:
  reachable as bare `Container` from modules, not as `window.Container`); `Container` references
  `Button` only when children are added;
- the snapshot covers the whole body at scale 1 (expensive on a long page) and never updates, so
  anything that animates or changes behind the glass after the snapshot is shown stale;
- each `Container` re-renders on every scroll event; each `Button` runs a `requestAnimationFrame`
  loop forever; `Button` text is forced to white `system-ui`;
- it writes an inline `box-shadow: 0 25px 50px rgba(0,0,0,.25)` on its canvas, calls
  `console.log` ("Capturing page snapshot...", "Page snapshot captured") and `console.error` when
  WebGL or html2canvas fails; it has no destroy method; mobile is not optimised.

**Decision.**
- **At most two instances**, both `Container` (never `Button`), on showcase panels that sit over
  static backgrounds:
  1. `[data-liquid="hero-panel"]`: the "A new era of mandates" panel over the hero mesh and the
     tower's base (both static once the entrance has finished);
  2. `[data-liquid="contact-card"]`: the direct-contact card over the contact band's mesh.
- **Every panel is a working CSS glass panel first** (`.glass`, ADR-005 recipe, PLAN.md § 2.6).
  Liquid glass is a progressive enhancement layered behind the panel's content.
- **Guards, all required**, evaluated by `js/core/liquid.js` (Dev D):
  `(min-width: 64rem)`, `(hover: hover) and (pointer: fine)`,
  `(prefers-reduced-motion: no-preference)`, not `(prefers-reduced-transparency: reduce)`,
  a WebGL context can be created on a throwaway canvas, `navigator.connection.saveData` is not
  true, `navigator.deviceMemory` is undefined or 4 or more. URL overrides for tests and QA:
  `?liquid=off` forces off, `?liquid=on` skips the device guards (not the WebGL guard).
- **Timing:** after `window.load`, `document.fonts.ready`, the hero entrance's completion event
  (`stories:hero-entered`, dispatched on `document` by `hero.js`, or 2.5 s, whichever first) and
  `requestIdleCallback` (3 s timeout). Scripts load lazily, in order, as injected classic
  `<script>` tags: `html2canvas.min.js`, `liquid-glass/container.js`, `liquid-glass/button.js`
  (button.js is loaded only so the `Button` identifier exists; it is never instantiated).
- **Snapshot hygiene:** the fixed header, dock, sheet, ticker and both glass panels carry
  `data-html2canvas-ignore`, so the snapshot contains neither the chrome nor the panels' own text.
  Backgrounds behind the panels are pure CSS gradients (html2canvas renders `radial-gradient`; it
  does not render `filter: blur()` or `backdrop-filter`), so the mesh must be built from gradients
  only. html2canvas throws on any computed colour that is not `rgb/rgba/hsl/hsla`, so the whole
  stylesheet uses hex and `rgba()` only (ADR-003); a single `oklch()` or `color-mix()` anywhere
  in the page turns liquid glass into its fallback.
- **Mounting:** for each panel, `new Container({ type: 'rounded', borderRadius: <panel radius px>,
  tintOpacity: 0.12 })`; its `element` is inserted as the panel's first child, absolutely
  positioned to fill it (`.liquid-layer`), its canvas shadow replaced with `var(--shadow-glass)`;
  the panel gains `.is-liquid` (transparent background, border and highlight kept, content on
  `z-index: 1`).
- **State for tests:** `html[data-liquid-state]` is `off`, `pending`, `on` or `failed`.
- **Teardown:** on resize below 64rem or a preference change, remove the liquid layers, call
  `WEBGL_lose_context.loseContext()`, drop `.is-liquid`, set state `off`. No re-init in the same
  page view.
- **Console:** the library's `console.log` lines are expected and are not errors. Our guards make
  sure its `console.error` paths are never reached in a supported browser; if html2canvas
  rejects, `liquid.js` catches it, sets `failed` and the CSS glass remains.

**Alternatives.** Use it on the floating nav or dock (content scrolling under fixed chrome
includes animated sections, so the refraction would show stale content and a full-page snapshot
would block scrolling on phones: rejected). Use it everywhere a glass surface appears (heavy
WebGL, a long snapshot, gimmicky: rejected). Drop it entirely (the user asked for it; two guarded
showcase uses are safe: rejected).

**Consequences.** Desktop visitors with capable hardware get two real refraction panels; everyone
else gets the same panels in CSS glass, visually close. Cost: about 58 KB gzipped plus one
html2canvas pass (roughly 0.3 to 1.5 s of main-thread work) once, after idle, desktop only. Known
limitation: if layout above the contact card shifts after the snapshot (an FAQ answer opening),
the refraction samples a slightly shifted region; the backdrop is a soft gradient, so the shift is
invisible in practice.

---

## ADR-008 · Mobile navigation: bottom dock, top bar of logo plus action, upward sheet

**Context.** Most visitors are on phones; the brief asks for navigation at the bottom with
safe-area padding, a collapsed top header and a "more" menu that opens upward. 14 sections exist.

**Decision.**
- **Under 64rem (1024 px):**
  - Top bar `header.site-header` fixed, 56 px tall (48 px in landscape phones): the star mark plus
    live-text wordmark on the left, one primary button "Work with us" on the right. Same look at
    every scroll depth (taste-skill system.md, Nav).
  - Bottom dock `nav#dock`, a floating glass pill fixed `8px` above
    `env(safe-area-inset-bottom)`, inset 8 px from each side (plus safe-area-left/right), 64 px
    tall, five equal items with a Lucide icon over a 13 px label: Services, Model, Cases, NRI,
    More. Each item is at least 48 x 48 px. The current section's item carries
    `aria-current="true"` and a peacock indicator that slides by transform.
  - "More" opens `dialog#more-sheet`, a bottom sheet (top radius 28 px, max-height 85dvh,
    scrollable, safe-area padding) listing About, Funding, Alliances, Why STORIES, Team, FAQ,
    Contact and three quick actions (Call, WhatsApp, Email). Native `<dialog>` with
    `showModal()` gives focus trapping, Escape and `inert` background; it closes on backdrop tap,
    on the close button and on any link tap.
  - `body` reserves `padding-bottom: calc(var(--dock-h) + env(safe-area-inset-bottom) + var(--space-lg))`,
    so the footer's last line is never under the dock.
  - Landscape phones (`(orientation: landscape) and (max-height: 30rem)`): top bar 48 px, dock
    56 px with icons and labels side by side, sheet max-height 90dvh.
- **From 64rem:** the dock and sheet are `display: none`; the header becomes a floating glass pill
  (inset 12 px from the top, container width): mark and wordmark, seven links (About, Services,
  Our model, Case studies, NRI desk, Alliances, Team) with a sliding active pill, and the
  primary button. The sheet is never needed on desktop.
- Scroll-spy (IntersectionObserver, no scroll listener) updates both the dock and the desktop nav.

**Alternatives.** Hamburger in the top bar (thumb-unfriendly, hides structure); a sticky phone
action bar of one button (taste-skill's place pattern: too little navigation for 14 sections);
a side drawer (needs two hands on large phones). Rejected.

**Consequences.** Primary destinations sit under the thumb; the top bar keeps the one action.
The dock overlays content, so every section's bottom padding accounts for it and tests check that
no focused element is hidden under it.

---

## ADR-009 · Imagery strategy without photographs

**Context.** No project photos, no portrait, no network access to stock libraries from here.
Taste-skill wants photographs for service sites; hallmark bans drawn illustrations of buildings or
scenes (gate 80) unless the SVG is a labelled diagram of real data or a real system, bans empty
gradient boxes where pictures should be (81) and walls of blank portrait slots (68).

**Decision.** The page's pictures are **diagrams of the client's real systems and data**, drawn
in architectural line language, plus the logo:
1. **The Storeys tower** (signature, hero and `#model`): the seven stages of the STORIES Model
   drawn as a seven-storey tower in elevation, ground floor "01 Position" up to "07 Advocate",
   crowned by the real star mark. `role="img"`, labelled as the STORIES Model. Name pun:
   STORIES and storeys. Geometry in PLAN.md § 4.2.
2. **Funding ledger chart** (`#capital`): six real deals as horizontal bars summing to ₹365 Cr.
3. **NRI corridor diagram** (`#nri`): Bengaluru as hub, arcs to the seven real countries, the
   Dubai and Kuala Lumpur desks marked; plus a 3:1 "prepare, execute" bar (three months to
   prepare, one month to execute).
4. **Type as image:** large figures, the founder's quote set as a statement, partner brands set
   in type (never drawn logos), team as monogram plates (initials are what the client supplied).
5. **Light, not pictures, for atmosphere:** two static radial-gradient blooms (peacock-soft and
   marigold-soft) in the hero and the contact band; glass layers over them.
6. **Logo use:** header = `stories-mark.png` (star) + live text "STORIES Realty" in Anek Latin
   (the raster gold wordmark fails contrast on porcelain); footer = `source-1.webp` stacked logo
   with its tagline on navy, where the gold reads; favicon = `stories-mark.png`.

**Photo slots for later.** Three documented slots, each hidden until a real file exists so no
empty frame ever shows: `data-slot="founder-portrait"` (`#about`, 4:5), `data-slot="case-<slug>"`
(one per case card, 16:10) and `data-slot="hero-photo"` (`#home`, optional layer behind the
tower). Swap procedure in HANDOFF.md § 9.

**Alternatives.** Generic skyline illustrations (hallmark 80: drawn buildings read as generated);
stock photos (unavailable, and stock passed off as the client's projects is dishonest); gradient
placeholders (hallmark 81). Rejected.

**Consequences.** Every visual carries a real fact. The page looks finished today and gets richer
the day real photographs arrive, without layout changes.

---

## ADR-010 · Lead form: validate, compose a WhatsApp message, offer mailto

**Context.** No backend. CONTENT.md specifies the fields, the WhatsApp number, the message
format and the after-submit wording. Hallmark gate 70 forbids a fake "sent" state; taste-skill
forms require visible labels, errors under fields, and one status line.

**Decision.**
- Fields: Name (required), Company, Phone (required, `type="tel"`, `inputmode="tel"`,
  `autocomplete="tel"`), Email (optional, `type="email"`), I'm interested in (select of the 8
  options plus an empty first option "Choose a service"), Project details (textarea, 1,000
  characters maximum). Visible `<label for>` on each; 48 px controls; 16 px text.
- Validation on submit, then live on input for fields already touched. Rules: name 2 to 80
  characters after trimming; phone 10 to 15 digits once spaces, hyphens, brackets and a leading
  `+` are removed; email, if present, must pass the browser's email check. Each failing field gets
  `aria-invalid="true"`, its message in `#f-<field>-error` linked by `aria-describedby`, and the
  first failing field takes focus. The status line (`role="status"`) reads
  "Please add your name and phone number." when either is missing, otherwise names the count of
  fields to fix.
- On success, nothing is sent. The form composes:
  `Hi STORIES, I'd like to schedule a consultation.` then one line per filled field
  (`Name: …`, `Company: …`, `Phone: …`, `Email: …`, `Interested in: …`, `Project: …`) and reveals
  `[data-testid="contact-result"]`: "Your details are ready. Tap below to send them to us on
  WhatsApp." with two links: **Send on WhatsApp**
  (`https://wa.me/919108877007?text=<encodeURIComponent(message)>`, new tab, `rel="noopener"`)
  and **Email instead** (`mailto:hello@storiesrealty.in?subject=Consultation%20request%20from%20<name>&body=<message>`).
  Focus moves to the result heading. No "sent" or "thank you" wording anywhere (gate 70).
- Static hint under the submit button: "We'll prepare a WhatsApp message with your details
  filled in."
- Service tiles in `#services` link to `#contact` with `data-interest="<option value>"`; a
  delegated click handler in `contact.js` preselects that option.
- No-JS fallback: the form's `action` is `mailto:hello@storiesrealty.in` with `method="post"`
  and `enctype="text/plain"`; the direct-contact card (phone, WhatsApp, email) is always visible.
- No analytics, no storage of form data.

**Alternatives.** A form service (Formspree, Getform): would need an account and a privacy
notice, and the client prefers WhatsApp. Auto-opening WhatsApp with `window.open` on submit:
blocked by popup blockers and surprising. Rejected.

**Consequences.** Leads arrive in the client's WhatsApp exactly as they work today. The email
address `hello@storiesrealty.in` must be confirmed by the client (CONTENT.md data issue 6).

---

## ADR-011 · Performance budget

**Context.** Phones on Indian 4G networks; a long page; GSAP plus an optional WebGL layer.
Taste-skill perf.md gives FAIL lines (JS parsed 900 KiB, fonts 320 KiB, LCP 8 s on CPU); we set
much tighter targets because the page has no photographs.

**Decision (budgets are acceptance criteria for the Integration task):**

| Metric | Budget |
|---|---|
| LCP (mobile, Lighthouse "Slow 4G", mid-tier CPU) | 2.5 s or less; LCP element is the hero `h1` text |
| LCP (desktop) | 1.5 s or less |
| CLS | 0.05 or less (counters reserve width; fonts are metric-safe with `swap`; no late banners) |
| TBT (mobile) / INP | 200 ms or less / 200 ms or less |
| Initial JS (gzipped) | 75 KB or less: GSAP + ScrollTrigger + SplitText about 50 KB, own modules 25 KB or less |
| Lazy liquid-glass path | about 58 KB gzipped, desktop only, after idle; never on phones |
| CSS | one file, 30 KB gzipped or less |
| Fonts | 3 files, 80 KB or less (74 KB today) |
| Images on first load | 150 KB or less (logo mark, footer logo lazy) |
| Requests on first load | 20 or fewer |
| Lighthouse (mobile) | Performance 90+, Accessibility 95+, Best Practices 95+, SEO 95+ |

Techniques: deferred scripts; one bundled `js/site.js` built from the per-section modules (a 3-deep import waterfall
would cost requests and LCP), with `liquid.js` as the only lazy chunk; inline sprite (no icon requests);
preloaded fonts; `loading="lazy"` and `decoding="async"` on every image below the fold;
`width`/`height` on every `<img>`; no scroll listeners except GSAP's own. `content-visibility:
auto` is deliberately not used page-wide: it would change section heights as they render, shifting
ScrollTrigger positions for `#model` and `#why`, and html2canvas would snapshot skipped sections
as blank (YAGNI: the page has no heavy images to skip). **Narrowed by the V4 amendment below.**

**Alternatives.** No budget (drifts); Lighthouse-only budget (lab noise). Rejected.

**Consequences.** Every developer must check their module stays small (HANDOFF.md, DoD). A
section that wants a new library needs an Integration decision.

### Amendment (V4 audit, F5): `content-visibility: auto` on four sections

**Context.** The v3 build is 21,700 px tall on a phone. Scrolling it at 4x CPU spent 2.3 s in paint and 2.1 s in
layerize (V4-AUDIT § 3.2), and an A/B with `content-visibility: auto` on every below-fold section cut paint to 0.9 s and
layerize to 1.07 s. The original objection still holds for most of the page.

**Decision.** `css/layout.css` applies `content-visibility: auto; contain-intrinsic-size: auto 1000px` to `#team`,
`#faq`, `#contact` and `.site-footer` only. These are the sections below the last scrubbed timeline, step trigger and
sticky stage, so no ScrollTrigger *start* that sits above them can move when one of them renders. The two risks named
above are handled as follows.
- **Page length.** A skipped section is laid out at its 1,000 px estimate, so a jump to it (dock, sheet, hash) would land
  on the estimate and the page length would change while scrolling (NAV-02 to -04, ROB-03 and NAV-16, the page-long
  progress scrub, all failed with the plain rule). After boot `main.js` lays the four sections out once with
  `content-visibility: visible`, refreshes ScrollTrigger once while they are rendered (every trigger and reveal reads its
  real position), and writes each real height back as its `contain-intrinsic-size` (`auto <px>`); it repeats when the
  width changes and waits while a scroll is running. The page length is then final from the start.
  The reveal batches (`motion.enter`, behind `rise` and `unmask`) keep an element that has no boxes yet (a skipped
  subtree) pending until that refresh gives it a position, so a skipped section never reveals early.
- **html2canvas.** The liquid-glass snapshot (desktop only, after load) captures `#contact`. A skipped section snapshots
  blank, but the contact card is not skipped while it is near the viewport, and liquid glass mounts on the card when
  the visitor comes near it (A11Y-12 checks that it still reaches `on` at 1440).
- **Cost.** Paint containment clips overflow at the section edge: nothing in these four sections may overflow its box
  (glows and shadows stay inside the section padding).

**Measured** (360x800 at 4x CPU, a full-page wheel scroll at 1,200 px/s, three runs each, `docs/V4-AUDIT.md` § 3.2 method; the
four sections are 3,665 of 20,333 px, 18 % of the page): main-thread task time 10.0 s against 10.4 s without the rule
(-4 %), frames over 50 ms 5 to 6 against 6 to 12, long tasks unchanged. The audit's full-page A/B (-60 % paint) is the
upper bound; the narrowed rule keeps about a fifth of it and costs nothing in layout stability.

**Alternatives.** The whole page (the audit's A/B: -60 % paint, but it moves the `#model` and `#why` triggers and the
mandate stage); the sections' own `will-change`/layers (more memory, no paint saving). Rejected. Adding another section
to the list needs the same check: it must sit below every scrub and step trigger.

---

## ADR-012 · Accessibility

**Decision (WCAG 2.2 AA as the floor):**
- `lang="en-IN"`; landmarks `header`, `nav` (two, labelled "Primary" and "Sections"), `main`,
  `footer`; skip link first in the tab order to `#main`.
- One `h1` (hero). Every section is `<section id aria-labelledby="<id>-title">` with an `h2`
  whose id is `<id>-title`; groups inside use `h3`; heading levels never skip (hallmark F21).
- Contrast per ADR-005; focus ring 2 px `--color-focus` with 2 px offset (marigold on navy),
  never animated (hallmark 15, 26a); never hidden under the fixed header or dock
  (`scroll-padding-top`, `scroll-padding-bottom` and `scroll-margin` on targets).
- Tap targets 44 x 44 px minimum everywhere outside running text, 48 px in the dock and form.
- Keyboard: tabs (`#nri`) follow the ARIA tabs pattern with arrow keys, Home and End; case
  filters are toggle buttons with `aria-pressed` and a polite live region announcing the count;
  the accordion is native `<details>/<summary>`; the sheet is a native modal `<dialog>`; the
  ticker pause is a real `<button aria-pressed>`.
- Images: content images have `alt`; decorative SVG `aria-hidden="true"`; diagram SVGs are
  `role="img"` with an `aria-label` that states the data; icons inside labelled controls are
  `aria-hidden`.
- Motion: reduced-motion parity (ADR-006); `prefers-reduced-transparency: reduce` turns glass
  opaque; nothing flashes; the only loop pauses.
- Forms per ADR-010.
- Counters announce nothing while counting: the element carries the final value in an
  `aria-label` (or the counting text is `aria-hidden` beside a visually hidden final value).

**Consequences.** The test suite checks headings, names, focus visibility, target sizes and
reduced motion (PLAN.md § 8).

---

## ADR-013 · Deployment to a GitHub Pages subpath

**Context.** The site lives at `/equinox-erp/stories/`; the Pages workflow copies `index.html`,
`assets/`, `css/` and `js/` from `stories-realty/` after running `node build.mjs`.

**Decision.**
- Only relative URLs: `css/site.css`, `js/site.js`, `assets/...`. No leading slash, no `<base>`.
  `build.mjs` fails on any `src="/`, `href="/"` or `url(/`.
- Dynamic imports and lazily injected scripts resolve from `import.meta.url`
  (`new URL('../../assets/vendor/html2canvas.min.js', import.meta.url)`).
- In-page anchors only (`#services`); no other HTML pages (the workflow copies only
  `index.html`).
- Absolute URLs only where the format requires them: `og:url`, `og:image` and the canonical link
  use `https://buckleson.github.io/equinox-erp/stories/` (canonical stays a comment until the
  client's own domain exists).
- Nothing outside `index.html`, `assets/`, `css/`, `js/` is needed at runtime (`src/`, `tools/`,
  `docs/`, `build.mjs` are not deployed).
- Local serve: `python3 -m http.server 8000` from `stories-realty/`, open
  `http://localhost:8000/`. Subpath rehearsal: serve the repo root and open
  `http://localhost:8000/stories-realty/` to prove nothing assumes the root.

**Consequences.** The same files work at `/`, at `/stories-realty/` locally and at
`/equinox-erp/stories/` in production.

---

## ADR-014 · Icon set: Lucide, inline sprite

**Context.** The brief asks for one consistent, good-quality icon set, inline SVG, with its
licence. Hallmark imagery § 8: one library, one stroke width, `currentColor`, never in coloured
tiles; taste-skill icons.md uses Lucide for interface glyphs and real brand marks for brands.

**Decision.**
- **Lucide** (ISC licence). The complete sprite is vendored as source in
  `tools/lucide/lucide-sprite.svg` (1,862 symbols, ids `icon-<name>`) with `tools/lucide/LICENSE`.
- Task 1 extracts only the icons the page uses into `assets/icons/sprite.svg` as
  `<symbol id="i-<name>" viewBox="0 0 24 24">`, copies the licence to
  `assets/icons/LICENSE-lucide.txt`, and `build.mjs` inlines the sprite at `<!-- @sprite -->`.
- Usage: `<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-arrow-right"></use></svg>`.
  `.icon` sets `width/height: 1.25rem` (20 px; 24 px with `.icon--lg`), `stroke: currentColor`,
  `fill: none`, `stroke-width: 1.75`, round caps and joins.
- **One brand mark:** WhatsApp (gilbarbara/logos, CC0 drawing; trademark used nominatively),
  copied to `assets/icons/whatsapp.svg`, used in two slots only, both in `#contact` (hallmark 30b
  guard). Elsewhere WhatsApp links use Lucide `message-circle` with the word "WhatsApp".
- The initial icon list is in PLAN.md § 4.15; new icons are requested through Integration.

**Alternatives.** Phosphor (also good; not vendored here, and taste-skill's tooling assumes
Lucide). An icon font (accessibility and rendering issues). External sprite file (fails over
`file://` and in html2canvas snapshots). Rejected.

**Consequences.** Zero icon requests, about 15 to 20 KB of inline SVG, consistent stroke style.

---

## ADR-015 · Content and copy rules

**Decision.**
- `CONTENT.md` is the only source of copy and figures; its "Data issues" recommendations are
  applied: real numbers instead of animation start values; "₹1,000+ Cr" with the rupee sign;
  Indian grouping (1,000+, 5,000+, 45,000); placeholder mandate scopes replaced as recommended
  (Earth Aroma "Villa plots: sales and marketing mandate", Swasya Living "Sales & funding support",
  Sanghavi Eshan "Sales & marketing mandate", Pura Vida Villas "Villa project: sales and marketing
  mandate"); unknown types and locations omitted; LinkedIn and Instagram links omitted; Careers
  links to `#contact`; WhatsApp prefill "Hi STORIES, I'd like to discuss a project."; response
  time "within 24 hours" everywhere; HomeBee shown under Hospitality with its case card kept as a
  case entry; Mumbai never listed as an office.
- Mechanical copy rules from the skills (Floor-level in hallmark, gate 19, 54, 63, 67):
  no em or en dashes in visible text (replace with a colon, comma or full stop); no arrow glued to
  text (`Work With Us →` becomes the button "Work with us" with an arrow icon); no middle-dot
  strings (`Louvre · Sarovar · Radisson` becomes a list), the one legal exception being the legal
  line's single byline dot; no eyebrow labels above headings (the draft's "Who We Are",
  "What We Do", etc. become navigation names and the sections' `aria-label`s, not visible
  eyebrows); no uppercase tracked labels; button labels are a verb and an object in sentence case.
- The hero headline stays the client's line "Transforming projects into legacy." and the
  sub-line names the category in its first words (taste-skill copy rule 1 asks the h1 to name the
  category; the client's headline wins, the sub-line and `<title>` carry the category).
- The draft's uppercase eyebrow "NEW AGE | AI POWERED | CATALYTICAL" is not set as hero text
  (hallmark Floor 9 and 13); it appears inside the stacked footer logo image, whose `alt` reads
  "STORIES Realty: New Age, AI Powered, Catalytical".
- The founder quote keeps its words; its em dash becomes a comma.
- No invented proof: no testimonials, ratings, client logos or numbers beyond CONTENT.md.

**Consequences.** Some client punctuation changes; PLAN.md § 4 lists every visible string per
section so nothing is improvised.

---

## ADR-016 · Reconciling the design skills with the brief

**Context.** Both skills are binding "unless the user's own words say otherwise". Several user
requirements contradict skill rules. Each exception below is the narrowest version that satisfies
the user, and is recorded as a Hallmark waiver in the CSS stamp where hallmark has a gate for it.

| User requirement | Skill rule | Resolution |
|---|---|---|
| Subtle glassmorphism, gradient meshes | taste-skill backgrounds.md: service pages flat, no glass, no gradient; hallmark 29 (Reflex): no mesh blobs behind text; editorial genre refuses glass | Glass only on chrome (header pill, dock, sheet) and two showcase panels; meshes are two fixed radial blooms (hero, contact), never animated, never behind running text. Waive 29 on the record. |
| GSAP scroll effects, text reveal | taste-skill motion.md: nothing reveals on scroll except the dealt moment; "a section heading that rises on every section" is banned; hallmark: one reveal per page | One reveal pattern only (section `h2`s, once); two dealt moments as taste-skill deals them for a service page (`pinned-chapters`, `word-highlight`); never cards, rows or tiles. |
| Number tickers | taste-skill: no count on "other" pages, a count only in the hero on tech | Tickers on real figures only, once, final value in HTML, none under reduced motion. |
| Logo/partner marquee | taste-skill: no logo marquee; hallmark 18: loops must pause | Marquee of the client's real stats (not logos), pause on hover/focus/off-screen plus a visible pause button. Partner brands are static type. |
| Spotlight/glow-follow cards | taste-skill: no glow at the cursor; hallmark 29 lists spotlights; hallmark 11: hover on non-interactive elements | Spotlight only on service tiles that are real links (to `#contact` with the service preselected), fine pointers only, a low-alpha peacock-soft wash, one hover signal per tile (no lift). |
| Magnetic buttons | taste-skill: "magnetic-button" retired | One magnetic element: the hero primary button, 6 px maximum, fine pointer, reduced motion off. |
| Accordion FAQ | taste-skill: FAQs fully open, no accordion | Native `<details>`; first item open; no height animation (content fades only). |
| Tabs | taste-skill: no tabs on "other" pages | Tabs only where the content is a true switch (NRI India/International); click/keyboard only, never timed. Case filters are toggle buttons, not tabs. |
| Long page with 14 sections | hallmark: 6 to 9 sections, about 450 words; 80 words per screen (Floor 58) | The client's IA requires every section; copy is the client's (`copy: verbatim` in the stamp, which reports 58 as a note). Each screen still has one dominant idea. |
| Real contact details | taste-skill house rule 9: no house numbers, postcodes or real phone formats (written for invented clients) | This is a real client who supplied them: phone, email and the head-office address are shown as given. |
| Hero h1 = client tagline | taste-skill copy rule 1: the h1 names the category | Client headline kept; category named in the sub-line and title (ADR-015). |

**Consequences.** The page meets the brief while staying within the skills' intent: one system,
real facts, restrained motion with purpose, nothing hidden without script, everything still under
reduced motion. The Integration task runs `hallmark/scripts/sloplint.mjs` and records any further
waiver with a reason in the stamp.

---

## Appendix A · Competitor benchmark (from general knowledge; live sites not inspected)

| Typical on CREDVEST-type mandate firms and ANAROCK-type large services firms | What this site does better |
|---|---|
| Hero slider of project renders with a generic claim | One clear value proposition with a hard figure (₹1,000+ Cr a year since 2023) on the first screen |
| Services as a long list of icon cards | A bento of nine pillars, each a link that pre-fills the lead form with that service |
| Process described in paragraphs | The STORIES Model as a pinned seven-storey sequence, then a typical-versus-STORIES comparison |
| Project galleries without outcomes | Case index filtered by live mandates, signature cases and sales results, each with its outcome |
| Funding and M&A buried or absent | A transparent ledger of six deals totalling ₹365 Cr |
| NRI services as one paragraph | A dedicated desk: corridors, countries, cities, two overseas offices, the 3-month/1-month method |
| Heavy pages, desktop-first menus | Static, about 75 KB of JS, a thumb-reachable bottom dock, Lighthouse 90+ on phones |
| Generic "Contact us" form that disappears into email | A validated form that composes a WhatsApp message (their real channel) and offers email |
| Research-heavy authority (ANAROCK) | Authority from specific outcomes and a named, experienced team with years stated |

## Appendix B · Sources read

`docs/CONTENT.md`; `assets/vendor/liquid-glass/{container.js,button.js,glass.css,LICENSE}`;
`.github/workflows/pages.yml`; taste-skill `SKILL.md` and references (system, layout-v4, motion,
moments, cards, backgrounds, copy, copy-tells, icons, perf, sections, effects-usage) and its
library/assets index; hallmark `SKILL.md` and references (craft, layout, gates, patterns,
microinteractions, responsive, scroll-choreography, fonts, imagery, anatomy, direction, genres,
macrostructures 01, 04, 14) and `scripts/theme.mjs check` results for faces and hue.

---

# v2 decisions (2026-11-29)

Context for every v2 record: the client judged v1 "maybe 20% of the website", weak on mobile,
"a little AI-generated", and asked for interactive motion that works while scrolling on phones,
a cleaner and more premium look, glassmorphism, better layouts and grids, better icons, use of
the Hallmark, taste and Anatomy skills, and components from the given libraries (Watermelon UI,
GSAP, liquid-glass-js). Later client decisions: no photographs (none can be supplied now), two
Anatomy figures. Evidence: `docs/V2-AUDIT.md`. Plan: `docs/V2-PLAN.md`. Where a v2 record
contradicts a v1 record, the v2 record wins and names what it supersedes.

## ADR-017 · v2 motion budget: scroll choreography on every tier

**Context.** ADR-006 and ADR-016 limited motion to one reveal pattern, two dealt moments and one
loop, with no card reveals, no parallax and no overshoot, following taste-skill and Hallmark. The
audit (T5) shows the result reads as static and templated, and the client explicitly asks for the
opposite. The skills say the user's words win, with the narrowest exception.

**Decision.** Supersede ADR-006's "motion inventory" and its bans on card reveals, parallax and
overshoot. Keep its engine, properties and parity rules. The v2 inventory is the primitive list in
V2-PLAN § 4.2 (P1 to P12) and the per-section tables in § 7, nothing else:
- allowed: batched rises and clip-path mask reveals of cards and tiles (once), parallax on
  pictures and blooms only (never text), sticky figures that step on desktop **and phones**,
  sticky stacked cards on phones, two marquee loops (proof, testimonials) with pause controls,
  Flip layout transitions, micro-interaction overshoot (ADR-022);
- still banned: scroll-jacking, smooth-scroll libraries (no ScrollSmoother), ScrollTrigger `pin`
  (sticky is CSS), animating layout properties or shadows, motion on running text, loops without
  pause, motion without a reduced-motion end state;
- tiers: `desk`, `wide`, `mob`, reduced (V2-PLAN § 4.1), each through `motion.media()`.

**Alternatives.** Keep v1's budget (the client rejected the result). CSS scroll timelines only
(Safari/Firefox support still partial; GSAP is already here and needed for SplitText and Flip).

**Consequences.** More ScrollTriggers (≤ 50, batched); Integration measures frame budgets at 4x
CPU on phones; tests gain "visible at the end" and reduced-motion checks for every new primitive.
Hallmark gates relaxed on the record: 12 (overshoot, ADR-022), the "one reveal" rule
(craft § 5). taste-skill `[scroll-linked]`, `[scroll-reveal]`, `[pinned]` findings are waived as
client requirements.

## ADR-018 · Palette re-anchored on the logo: porcelain, star-steel, champagne, navy

**Context.** ADR-005 chose porcelain hue 215, peacock and marigold. The logo is a steel-blue star
with champagne facets and a champagne serif wordmark. Against it, marigold reads as saffron and
the cool porcelain as clinical; the page had one temperature (audit T3).

**Decision.** Supersede ADR-005's values (keep its method: designed in OKLCH, shipped as sRGB
hex/rgba, contrast verified). Warm porcelain paper `#f6f5f1` family, ink `#0e1c2b`, star-steel
`#2b5677` as the signal, champagne `#c8a464` as the seal (`#7f5f24` when it must be text on
light), navy `#0d2133` as the field, three tile tints (sand, mist, sage) for gallery meshes only.
Values and ratios in V2-PLAN § 3.1. Dark grounds at three points (model, testimonials, footer).

**Alternatives.** Keep v1 colours (off-brand). A black-and-gold luxury palette (heavier, and gold
text fails contrast on dark at small sizes). A serif display face to echo the wordmark (no font
file can be fetched offline; ADR-004's faces stay).

**Consequences.** Every section CSS is rewritten anyway in v2; the `theme-color` and the A11Y
contrast test values change; muted text is never used on `paper-3` (4.3:1).

## ADR-019 · Anatomy figures built at build time from a vendored kit

**Context.** The site had no pictures and the client asked for the Anatomy skill (MIT): crafted
isometric figures with many small precise parts. The skill offers an SVG kit (Node) and optional
WebGL/3D. Our stack is static, vanilla, with a dependency-free `build.mjs`.

**Decision.**
- Vendor `anatomy/kit/{iso-kit.mjs, lathe.mjs, tube.mjs, audit.mjs, iso.css}` unmodified into
  `tools/figures/kit/` with its licence. `tools/figures/build.mjs` (WS-A) generates committed
  outputs: two inline SVG partials (`src/partials/figures/storeys.html` for `#model`,
  `mandate.html` for `#mandate`), a standalone hero still and nine maquette SVGs in
  `assets/figures/`. The site build includes the partials and never runs the kit.
- SVG only: no WebGL, no 3D mode (a building and a desk gain nothing from shaders; phones keep
  their frames).
- Runtime: one GSAP timeline per figure built from data attributes (`data-step`, `data-enter`,
  `data-m`, `data-lit-at`, `data-exit`), stepped (not scrubbed) by caption ScrollTriggers with a
  .7 s ease toward the target step (the skill's "ease toward targets"), in `js/core/figure.js`.
  The authored SVG is the finished figure, so reduced motion, no GSAP and no JS show it complete.
- Craft and verification follow the skill: parts lists first, four-tone shading, one lit part,
  lines that resolve, `--audit` to `audit passed` where tubes and round parts exist,
  `scripts/lines.mjs` to `line ends: 0`. Words never appear in the drawing; plate corners use our
  label style (no uppercase or mono, Hallmark Floor 9).
- Tokens: the kit's `--anatomy-*` variables are set in `tokens.css` (light and navy sets) and
  consumed by `css/figure.css`; standalone SVGs embed the same values from `tools/figures/palette.mjs`.

**Alternatives.** Hand-drawn SVG (no craft tooling, the v1 tower was the result). Rendering the
kit in the browser (ships the kit to every visitor, slower first paint). WebGL figures (heavier,
mobile risk). Raster renders (blurry at 2x, heavier, no step animation).

**Consequences.** Two inline SVGs add up to about 56 KB gzip to the HTML (budget in ADR-021);
regenerating a figure is a deliberate step (`--check` catches staleness). Hallmark gate 80 (drawn
buildings) is waived on the record: the client asked for these figures, and every part maps to a
real stage, desk or typology. The v1 `shared/tower.html` and ADR-009's "labelled tower diagram"
are superseded.

## ADR-020 · A photo-free project gallery, with optional build-time photo slots

**Context.** The client wants a collage-style bento gallery with enlarge and a lightbox, and then
decided to supply no photographs (no AI generation, stock sites blocked). v1 had 19 hidden photo
slots (Hallmark REFLEX 68) and a card grid.

**Decision.**
- The gallery **replaces** v1's case grid in `#cases` (same 19 projects, filters and counts) as a
  bento of designed tiles: a typology mesh, an Anatomy maquette (7 typologies; projects whose type
  CONTENT.md does not state use a neutral "presentation desk" model, so no type is invented), a G3
  glass plate with the name, outcome and status, hover details, a Flip-based viewer with keyboard
  and swipe. Spans per filter are fixed in V2-PLAN § 8.7 so no view has a hole.
- Optional photos: `build.mjs` replaces `<!-- @photo <slot> -->` markers with an `<img>` **only
  when** the file in `src/photo-slots.json` exists; otherwise it emits nothing. No runtime probing
  (a missing-file request would log console errors and cost a round trip). Same mechanism for the
  founder portrait and a hero photo.

**Alternatives.** Runtime `Image()` probes (404s in the console, layout shift). Keeping hidden
empty slots (REFLEX 68). Gradient tiles without drawings (Hallmark 81, "an empty wash").

**Consequences.** The gallery is complete today; dropping a WebP in `assets/img/projects/` and
rebuilding upgrades a tile with no layout change. Supersedes HANDOFF § 9's case-cover procedure
(the new procedure: add the file, rebuild, commit).

## ADR-021 · More GSAP plugins, one vendor request, amended budgets

**Context.** v2 needs Flip (gallery filter, tile-to-viewer morph), touch gestures (viewer swipe)
and line drawing (figures, corridors, compare checks). All GSAP plugins are free since 3.13 and
available locally at 3.15.1. ADR-011 capped initial JS at 75 KB gzip and requests at 20.

**Decision.**
- Vendor **Flip** (9.7 KB gz), **Observer** (4.3 KB) and **DrawSVGPlugin** (2.2 KB). Not
  vendored: Draggable and InertiaPlugin (Observer covers swipe for 17 KB less), ScrollSmoother
  (scroll-jacking), MotionPathPlugin (not needed), CustomEase (the 60fps curve is exactly
  `back.out(1.7)`).
- `build.mjs` concatenates the six vendor files, unmodified with their banners, into
  `js/vendor.js` (one deferred request instead of three; with v2's plugins it saves five).
- Amend ADR-011: initial JS ≤ 100 KB gzip (vendor about 66, own ≤ 33), CSS ≤ 40 KB, HTML ≤ 95 KB
  (inline figures), first-load images ≤ 200 KB, requests ≤ 18, Lighthouse mobile Performance ≥ 85
  (was 90: the inline figures cost parse time), the rest unchanged.

**Alternatives.** Lazy-load Flip and Observer when the gallery nears (saves 14 KB on first load
for more code and a request later; revisit only if the budget is missed). Hand-written swipe and
FLIP (more own code and edge cases than the plugins).

**Consequences.** PERF-01/02/04/05 thresholds change (V2-TEST-NOTES); ROB-04 blocks `js/vendor.js`.

## ADR-022 · Micro-interaction tokens from 60fps.design (overshoot on small transforms)

**Context.** The client points to 60fps.design. Its measured signature is transform
`0.15s cubic-bezier(0.175,0.885,0.32,1.275)` (easeOutBack), opacity `0.5s ease`, colour
`0.2s cubic-bezier(0.44,0,0.56,1)`. Hallmark gate 12 forbids overshoot on UI state.

**Decision.** Add the token set in V2-PLAN § 3.8 (`--ease-spring`, `--ease-spring-soft`,
`--ease-fade`, `--ease-color`, `--dur-tap/press-in/color/fade/indicator`, `--mi-*` amounts) and
five recipes: press, hover lift, chip select, toggle, tab indicator (plus arrow nudge). Waive gate
12 with a guard: overshoot only on transforms of ≤ 4 px or ≤ 4 % scale and on indicators, never on
entrances, layout or content. Reduced motion keeps only colour and opacity at 150 ms.

**Consequences.** One feel across buttons, chips, tabs, the dock and the sheet; MI tests check the
press scale and indicator alignment.

## ADR-023 · Placeholder testimonials: flagged, visible as samples, blocked from release

**Context.** The client asked for a testimonials marquee with about ten mock quotes. Hallmark Floor
8 and taste-skill ban invented testimonials; ADR-015 banned them in v1. Publishing invented quotes
on a public preview could mislead visitors.

**Decision.** Ship ten sample quotes (V2-PLAN § 8.4) because the client asked, under these
controls: attribution by role, company type and city only (no names, no real companies, no
attribution that identifies a client in CONTENT.md); no figures beyond STORIES' published ones;
`data-placeholder` on the section and each card and a `PLACEHOLDER CONTENT` comment in the
partial; `build.mjs` prints the count on every build and `--release` exits 1 until none remain;
a visible note under the rows says they are sample quotes (default on, client decision); the
Hallmark stamp records it as `answered 46a`. Supersedes ADR-015's "no testimonials" for this
section only.

**Alternatives.** An empty section with a slot (the client wants to see the design). Fake names
(misleading). No section (ignores the request).

**Consequences.** Launch requires real quotes or removing the section; tests check the markers and
the release gate.

## ADR-024 · Watermelon UI components ported, not installed

**Context.** The client asked to take components from the given libraries. Watermelon UI (MIT) is
React, Tailwind and Motion, installed through a shadcn registry; our stack has no framework or
bundler.

**Decision.** Port 14 specific components and blocks (V2-PLAN § 5, W1 to W14) by taking their
layout, measurements and motion values and rebuilding them in vanilla HTML, CSS and GSAP; map
Motion springs to GSAP eases (for example fluid-tabs' stiffness 280, damping 25, mass 0.8 →
`back.out(1.2)` .32 s). Never copy their demo copy or images (their demos hot-link Unsplash).
Credit them in `ATTRIBUTIONS.md` with each source path, plus a short footer credit line.

**Alternatives.** Install React islands (violates ADR-001, adds a build tool). Ignore the library
(ignores the request).

**Consequences.** No new runtime; the ports live in shared CSS (`.bezel`, `.marquee`), `ui.js`
(`marquee`, `indicator`) and the owning sections.

## ADR-025 · Icons: Lucide kept, with a size and container system

**Context.** The client finds the icons weak and allows Phosphor (MIT) as the single family. The
audit (T10) shows the problem is usage: 20 px icons floating in large tiles, one stroke weight at
every size, a `sparkles` glyph.

**Decision.** Keep Lucide (offline, licensed, sprite tooling in place). Three sizes on the 24 grid
with matched strokes (20/1.75, 24/1.6, 32/1.25), a hairline `.icon-ring` container for feature
icons (not a coloured tile, Hallmark gate 3 holds), steel colour on light and champagne on navy,
`sparkles` retired. New symbols listed in V2-PLAN § 3.6. Supersedes nothing in ADR-014 except the
single 1.75 stroke.

**Alternatives.** Phosphor duotone (attractive, but not vendored here, a new extraction pipeline,
and duotone fills fight the line language of the Anatomy figures).

**Consequences.** Icons read as deliberate at each size; the figures carry the illustrative load.

## ADR-026 · Information architecture v2

**Context.** The client asked for an About section (who, mission, vision, what a mandate is, why
different), a bento gallery, testimonials, wordmarks and a better FAQ, plus two Anatomy figures.

**Decision.** 17 sections (V2-PLAN § 2.1): `home, proof, about, mandate, founder, catalysts,
services, model, cases, capital, nri, alliances, testimonials, why, team, faq, contact`. `#about`
becomes the company story (the founder moves to `#founder`, keeping v1's content verbatim);
`#mandate` explains a mandate step by step with Fig 2; `#proof` becomes a wordmark marquee of
projects, developers and funding partners (the v1 stat ticker's figures move into About's numbers
grid); `#cases` becomes the gallery; `#testimonials` is new; the FAQ grows to 13 questions in three
groups (six new ones answered only from CONTENT.md). Desktop nav hrefs are unchanged ("Case
studies" is labelled "Projects"); the sheet lists 10 links; the team is set in type without
initials. Supersedes PLAN.md § 1.1 and the relevant § 4 entries.

**Consequences.** Test updates in V2-TEST-NOTES § 1; four workstreams with non-overlapping
ownership (V2-PLAN § 10).
