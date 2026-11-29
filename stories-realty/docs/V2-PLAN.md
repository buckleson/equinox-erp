# STORIES Realty v2: redesign plan

Read with `docs/V2-AUDIT.md` (why), `docs/ADR.md` (ADR-017 to ADR-026 are the v2 decisions),
`docs/HANDOFF.md` (how the repo works; its rules still hold unless this plan or a v2 ADR changes
them) and `docs/CONTENT.md` (the only source of facts). `docs/V2-TEST-NOTES.md` lists the test
changes.

v1 conventions that **stay**: static site, `build.mjs` assembles `src/partials` into
`index.html`, `css/site.css` and `js/site.js`; one owner per file; tokens only; sRGB only (no
`oklch()`/`color-mix()`, html2canvas); mobile first; `motion.media()` for every GSAP setup;
content visible without JS; no em/en dashes or `→` in visible text; client copy verbatim.

v1 rules that **change** (ADR-017): scroll-driven reveals of cards and tiles are now allowed (as
specified here, nowhere else), parallax on pictures (never on text), a small overshoot on
micro-interactions, sticky figures that animate on phones, two marquee loops.

---

## 0. The brief in one paragraph

Make the site feel like a premium real-estate firm's showroom, not a template: pictures on every
screen without photographs (isometric Anatomy figures and architectural maquettes built from the
client's real facts), a palette taken from the logo, glass that actually reads as glass, a
distinct composition for every section, a mobile layout designed for the thumb rather than
stacked, and motion that responds to scrolling and touch on phones as well as desktops, while
staying at 60 fps (transform, opacity and clip-path only) with complete reduced-motion parity.

---

## 1. Picks (Hallmark v2.0.0, redesign · full)

- **Redesign** · full · 1 page (`/`), 17 sections + chrome. Keeps the content, the wiring, the
  form logic and every `data-testid` that still has a purpose (V2-TEST-NOTES lists the renames).
- **Before** · sloplint 5 FAIL, 3 REFLEX · taste 95 FAIL (72 at 1440, 23 at 390) · a pale
  card-grid template; the ledger, the corridor diagram and the form stay.
- **Keeps** · every fact, link, field and handler · the logo (now the palette source) · Anek
  Latin + Figtree · the dock pattern · the build and test harness.
- **Direction** · custom (by request: Hallmark direction.md). Name: **"The model room"**: a
  developer's sales gallery where the work is shown as architect's models. Warm porcelain paper,
  star-steel blue signal, champagne seal, deep navy field.
- **Chrome** · nav: floating glass pill with a scroll-progress hairline (desktop), top bar that
  hides on scroll down plus a bottom glass dock (mobile) · footer: navy mast with a giant
  wordmark sign-off.
- **Hero** · Stage: head on columns 1 to 6, a glass stage on 7 to 12 holding the finished
  STORIES building (Anatomy figure) with two floating glass cards.
- **Signature** · the STORIES Model as an isometric building that assembles storey by storey as
  you scroll (Fig 1), mirrored by the mandate desk that lights up desk by desk (Fig 2).
- **Imagery** · Anatomy figures: 2 sticky figures (inline SVG), 1 hero still, 7 maquettes (+2 dark
  variants) for the gallery; diagrams of real data (ledger, corridors). Optional photo slots are
  injected at build time only when a file exists. No external image URLs, no stock.
- **Material** · real: everything in CONTENT.md · drawn from real facts: the figures, maquettes,
  ledger, corridors · absent (and never invented): photographs, logos, ratings · **placeholder by
  client request, flagged**: 10 sample testimonials (ADR-023).
- **Posture** · full palette: field navy, signal star-steel, seal champagne, ink.
- **Stamp** · see § 3.10.

---

## 2. Information architecture

### 2.1 Section order

Screens are estimates at 1440x900 and 390x844 with motion on. "Ground" maps to
`data-ground` (layout.css, § 3.3). Owner: workstream in § 10.

| # | id | Purpose | Composition (desktop / mobile) | Ground | Screens d / m | Owner |
|---|---|---|---|---|---|---|
| 0 | chrome | Navigate with the thumb | Glass pill + progress hairline / top bar (hide on scroll down) + glass dock + sheet | G1 glass | fixed | B |
| 1 | `home` | What STORIES is, one hard figure, the action | Stage: text 1-6, glass stage 7-12 / text, then the stage | `mesh` | 1 / 1.4 | B |
| 2 | `proof` | Who trusts them | Wordmark marquee band (projects, developers, funding partners) | `paper` band | 0.2 / 0.2 | B |
| 3 | `about` (new) | Who STORIES is, mission, vision, what a mandate is, why different | Bento of 4 cards + numbers grid + differentiators / stacked cards, numbers 2x4, sticky stack | `grid` (paper + architectural grid texture) | 2 / 2.4 | B |
| 4 | `mandate` (new) | What happens under a mandate, step by step | Sticky figure: Fig 2 left 1-7, 7 captions right 9-12 / figure pinned at the top third, captions below | `paper-2` sheet | 4 / 3.2 | A |
| 5 | `founder` (was `#about`) | Built by a 20-year practitioner | Quote as picture: quote 1-8 at display-s, bio + associations 9-12 / quote, bio, associations rail | `champagne` mesh sheet | 1 / 1.3 | B |
| 6 | `catalysts` | The three things that slow projects | Sticky head 1-4 (persistence) + 3 bezel cards 6-12 / sticky stacked deck | `paper` | 1.2 / 1.3 | B |
| 7 | `services` | Nine pillars, one team | Bento of 10 glow-border tiles / snap rail of 10 cards with counter | `paper-2` sheet | 1.8 / 1.1 | C |
| 8 | `model` | First story to last collection | Sticky figure: Fig 1 right 6-12, 8 captions left 1-4; then lane comparison / figure pinned at the top third; comparison as a lane toggle | `navy` sheet | 4.5 / 4.2 | A |
| 9 | `cases` | Proof by project | Filterable bento gallery of 19 maquette tiles + lightbox / 2-column bento + swipe lightbox | `paper` | 2.6 / 3.3 | C |
| 10 | `capital` | ₹365 Cr facilitated, deal by deal | Split: graphic-scale total 1-5, glass ledger 6-12 over a steel mesh / stacked | `steel` mesh sheet | 1 / 1.3 | C |
| 11 | `nri` | The diaspora desk | Figures row, then corridor diagram 1-6 + tabs and offices 7-12 / figures 2x2, diagram, tabs, offices rail | `paper` | 1.4 / 1.8 | C |
| 12 | `alliances` | Brands that make destinations | Wordmark wall (12 glass cells) + offers strip + scrubbed statement + HomeBee dark card | `champagne` sheet | 1.5 / 1.7 | D |
| 13 | `testimonials` (new) | What developers say (sample) | Two marquee rows, opposite directions, dark bezel cards | `navy-mesh` sheet | 1 / 1 | D |
| 14 | `why` | We build stories people buy into | Scrubbed word-highlight statement + benefits rail | `paper` | 1 / 1 | D |
| 15 | `team` | The enablers, named | Credits layout: rows with names, roles and years set large / compact rows | `paper-2` sheet | 1 / 1.1 | D |
| 16 | `faq` | Questions developers ask | Sticky intro + group chips 1-4, three groups of accordions 6-12 / sticky chip row, groups stacked | `paper` | 2 / 2.4 | D |
| 17 | `contact` | Start the conversation | Bezel form 6-12, glass direct card 1-5 over mesh / quick actions, form, direct card | `mesh` sheet | 1 / 2 | D |
| 18 | footer | The firm, links, legal, sign-off | Navy mast + giant wordmark | `navy` | 0.7 / 1.2 | D |

Totals: about 30 screens at 1440 (sticky figures account for 8.5 of them, by design) and about
31 at 390, but **no section is a stack of identical boxes, and every screen has a picture or a
moving element**. Hard target for Integration: ≤ 32 screens at 390, no section over 4.5, the hero
action visible at 320x568.

Rhythm: dark grounds at 8 (model), 13 (testimonials) and the footer; champagne at 5 and 12; no
two neighbours share a ground or a skeleton.

### 2.2 Navigation map

- **Desktop pill (64rem+), 7 links:** About `#about`, Services `#services`, Our model `#model`,
  Projects `#cases`, NRI desk `#nri`, Alliances `#alliances`, Team `#team`; primary button
  "Work with us" `#contact`. (Same hrefs as v1; "Case studies" becomes "Projects".)
- **Mobile top bar:** logo link `#home` + "Work with us" `#contact`. Hides (yPercent -100) on
  scroll down after 1 screen, returns on any scroll up, always shown when focus is inside it.
- **Dock (under 64rem):** Services `#services` (`layout-grid`), Model `#model` (`layers`),
  Projects `#cases` (`building-2`), NRI `#nri` (`globe`), More (`ellipsis`).
- **Sheet "All sections", 10 links in a 2-column grid of 56 px tiles:** About `#about`
  (`user-round`), Our mandate `#mandate` (`clipboard-list`), Founder `#founder` (`quote`),
  Funding `#capital` (`landmark`), Alliances `#alliances` (`hotel`), What developers say
  `#testimonials` (`message-square-quote`), Why STORIES `#why` (`compass`), Team `#team`
  (`users`), FAQ `#faq` (`circle-question-mark`), Contact `#contact` (`send`); quick actions Call,
  WhatsApp, Email (unchanged).
- **Footer:** Company (About, Our mandate, Team, Projects, Careers `#contact`), Services (as v1),
  Connect (as v1).

---

## 3. Design system v2 (Foundation writes these into `css/tokens.css`)

### 3.1 Colour: porcelain, star-steel, champagne, navy (ADR-018)

Anchored on the logo (`assets/img/source-1.webp`: steel-blue star, champagne facets and
wordmark). Hex shipped (sRGB, ADR-003); contrast ratios computed against paper unless noted.

| Token | Hex | Role | Contrast |
|---|---|---|---|
| `--color-paper` | `#f6f5f1` | page ground, warm porcelain | |
| `--color-paper-2` | `#eeebe4` | sheets, wells | |
| `--color-paper-3` | `#e2ddd2` | tracks, pressed states (no muted text on it) | |
| `--color-surface` | `#fcfbf8` | card inner surface | |
| `--color-rule` | `#d6d1c5` | hairlines | 1.4 (rule) |
| `--color-ink` | `#0e1c2b` | text, primary fill | 15.8 |
| `--color-ink-2` | `#33414f` | secondary text | 9.6 |
| `--color-muted` | `#5b6672` | labels (paper, paper-2, surface only) | 5.4 / 4.9 / 5.7 |
| `--color-steel` | `#2b5677` | signal: links on hover, focus, active indicator, lit figure part | 7.1 |
| `--color-steel-strong` | `#1f4561` | text on steel-soft | 8.0 on steel-soft |
| `--color-steel-soft` | `#dde7ee` | soft fills, mesh bloom | |
| `--color-champagne` | `#c8a464` | seal: the star, rules and figures on navy, marquee separators | 7.0 on navy |
| `--color-champagne-deep` | `#7f5f24` | champagne as text on light grounds | 5.4 |
| `--color-champagne-soft` | `#f4ecdb` | champagne sheet ground, bloom | |
| `--color-navy` | `#0d2133` | field: model, testimonials, footer | |
| `--color-navy-2` | `#17324a` | raised surfaces on navy | |
| `--color-on-navy` | `#f1efe8` | text on navy | 14.2 / 11.5 on navy-2 |
| `--color-on-navy-muted` | `#b9c2cb` | secondary text on navy | 9.1 |
| `--color-focus` | `#2b5677` (light), `#e2c48a` (on navy) | focus ring | ≥ 3:1 |
| `--color-error` | `#a8322c` | | ≥ 4.5 |
| `--color-success` | `#2f6f4e` | | ≥ 4.5 |

Tile tints (gallery meshes only): `--tint-sand: #efe6d4`, `--tint-mist: #e3ebef`,
`--tint-sage: #e2e9e1`.

Derived (precomputed rgba; Foundation adds alpha variants only as listed, more through
Integration): `--color-ink-a04 rgba(14,28,43,.04)` (grid texture), `-a06`, `-a10`, `-a16`, `-a24`;
`--color-white-a55/-a70/-a85` (glass edges, highlights); `--color-on-navy-a08/-a12/-a20`;
`--color-steel-a12/-a35/-a45`; `--color-champagne-a12/-a18/-a35`; scrim
`rgba(13,33,51,.55)`; bloom pairs (each bloom fades to its own colour at alpha 0, as v1):
steel-soft `.9/0`, champagne-soft `.95/0`, sand, mist, sage `.9/0`, navy-steel `rgba(43,86,119,.45)/0`,
navy-champagne `rgba(200,164,100,.18)/0`.

Anatomy figure tokens (consumed by `css/figure.css`, WS-A): two sets.

| Token | Light set (paper, about/mandate/maquettes) | Navy set (`.iso--navy`, model) |
|---|---|---|
| `--anatomy-paper` | `#fcfbf8` | `#132c42` |
| `--anatomy-face` / `--anatomy-top` | `#fefdfb` / `#ffffff` | `#1b3650` / `#1e3a55` |
| `--anatomy-shade-0..3` | `#d9d4c8` `#e3dfd5` `#ebe8e0` `#f3f1ec` | `#10263a` `#13293e` `#162d43` `#193148` |
| `--anatomy-lit-top` / `-lit-shade` | `#ffffff` / `#eef1f4` | `#24435f` / `#1d3a55` |
| `--anatomy-hi` / `-mid` / `-lo` / `-faint` | `#1d2a36` `#8b8f93` `#b6b5ae` `#d7d3c9` | `#e9e6dd` `#7f8e9c` `#4a5d70` `#2c4459` |
| `--anatomy-lit` (the one watched part) | `#2b5677` (steel) | `#e2c48a` (champagne light) |
| `--anatomy-seal` (the crown star only) | `#c8a464` | `#c8a464` |
| `--anatomy-halo` / opacity | `#8a8576` / .28 | `#050d16` / .8 |
| `--anatomy-dot` | `#3a3f45` | `#e9e6dd` |

### 3.2 Type

Faces unchanged (Anek Latin 500/600, Figtree 400/600; no new files, ADR-004 holds). Changes:

```
--text-display:   clamp(2.75rem, 1.55rem + 5.6vw, 6.5rem);   /* h1 44 → 104 */
--text-display-s: clamp(2.125rem, 1.4rem + 3.4vw, 4.5rem);   /* statements, quote */
--text-section:   clamp(2.125rem, 1.5rem + 2.8vw, 3.75rem);  /* h2 34 → 60 */
--text-numeral:   clamp(4rem, 2rem + 8vw, 9rem);             /* graphic-scale numerals, one per section at most */
--text-figure-s:  clamp(1.75rem, 1.4rem + 1.4vw, 2.5rem);
--text-title:     clamp(1.25rem, 1.12rem + 0.55vw, 1.625rem);
--text-lead:      clamp(1.125rem, 1.05rem + 0.35vw, 1.3125rem);
--track-display: -0.02em; --track-section: -0.015em;
--lh-display: 0.98; --lh-section: 1.04;
```
Figures always `font-variant-numeric: tabular-nums` (fixes F6). Quotes use curly quotes in the
partials (fixes F1). Body stays 16 px / 1.6.

### 3.3 Space, grids, grounds, radii, shadows

- Space scale unchanged. Add `--rail-peek: 9vw` (mobile rails), `--stage-h-m: 44svh` (mobile
  sticky figure stage), `--bento-row: 9rem` (gallery row unit, `7.5rem` under 48rem).
- **Four grid patterns** (the "better grid patterns" brief), named so every section uses one:
  1. **Split 5/7 or 7/5** on 12 columns (hero, capital, contact, founder, catalysts, faq).
  2. **Bento** with an explicit row unit and per-tile spans (about, services, cases).
  3. **Rail**: mobile horizontal snap list, `scroll-snap-type: x mandatory`, cards
     `flex: 0 0 calc(100% - var(--rail-peek) * 2)`, `scroll-padding-inline: var(--gutter)`,
     clipped inside the container so the page never scrolls sideways (services, benefits, offices,
     founder associations; testimonials under reduced motion).
  4. **Sticky diptych**: one side sticky (figure, intro or head), the other scrolls (mandate,
     model, faq, catalysts).
- **Grounds** (`data-ground`): `paper`, `paper-2`, `champagne` (champagne-soft + a champagne bloom),
  `steel` (paper-2 + steel-soft blooms), `mesh` (paper + steel-soft top-right + champagne-soft
  bottom-left), `navy`, `navy-mesh` (navy + navy-steel bloom top-left + navy-champagne bloom
  bottom-right), `grid` (paper + architectural grid texture: two `repeating-linear-gradient`s of
  1 px `--color-ink-a04` lines every 4rem, masked to fade at the edges; static, gradients only, so
  html2canvas renders it). Max three stops per gradient (Hallmark colour bans).
- **Radii:** unchanged, plus `--radius-bezel: 6px` (bezel padding) and the concentric rule
  (`inner = outer − padding`).
- **Shadows:** `--shadow-1` (resting), `--shadow-2` (hover, on a pseudo-element whose opacity
  animates; never animate `box-shadow`), `--shadow-glass`, `--shadow-chrome`
  `0 10px 30px -14px rgba(14,28,43,.28), inset 0 1px 0 rgba(255,255,255,.8)`, `--shadow-navy`
  `0 24px 48px -24px rgba(0,0,0,.5), inset 0 1px 0 rgba(241,239,232,.08)`. One edge treatment per
  surface: glass uses its border and inset highlight, not a wide shadow plus a hairline (F24).

### 3.4 Glass recipes (components.css, Foundation)

Glass only ever sits over a mesh, a figure, a photograph or a dark ground, never over flat paper
(that is why v1's glass read as white cards, AUDIT T12).

| Recipe | Class | Background / filter / edge | Used by |
|---|---|---|---|
| G1 chrome | `.glass-chrome`, `--strong` | `rgba(252,251,248,.72)` (`.9` strong) · `blur(18px) saturate(1.6)` · 1 px `--color-white-a55` + `--shadow-chrome` | header pill, mobile top bar, dock, sheet, mobile figure stage edge |
| G2 panel | `.glass` (keeps the v1 class and `data-liquid` contract) | `rgba(252,251,248,.58)` · `blur(24px) saturate(1.5)` · 1 px `--color-white-a55`, inset top `--color-white-a85`, `--shadow-glass` | hero floating cards, capital ledger card, contact direct card, lightbox info panel |
| G3 plate | `.glass-plate` | `rgba(252,251,248,.68)` · `blur(14px) saturate(1.4)` · inset top highlight only, radius md | gallery tile plates, corridor labels |
| G4 bezel (not blurred) | `.bezel` > `.bezel__inner` | outer shell padding 6 px, `linear-gradient(180deg, --color-steel-a12, --color-champagne-a12)`, 1 px `--color-ink-a06`, radius xl; inner `--color-surface`, radius `calc(xl - 6px)`, shadow `inset 0 1px 3px 1px #fff` token, `0 0 0 1px --color-ink-a06`, `0 1px 4px --color-ink-a06`; hover: `::before` radial wash (steel-a12) opacity 0 → 1, 300 ms, scale 1.5 → 1, 500 ms (testimonials-2 port) | about cards, catalysts, mandate captions (mobile), testimonials (light variant unused), contact form, FAQ group panels |
| G5 navy glass | `.glass-navy`; `.bezel--navy` | `rgba(23,50,74,.55)` · `blur(20px) saturate(1.3)` · 1 px `--color-on-navy-a12`, inset top `--color-on-navy-a08`, `--shadow-navy` | testimonials cards, model figure plate, HomeBee card, vision card |

Fallbacks (every recipe): `@supports not (backdrop-filter)` → the same colour at alpha .94;
`prefers-reduced-transparency: reduce` → opaque surface. Liquid glass (ADR-007) stays on exactly
two G2 panels: the hero "A new era of mandates" card and the contact direct card.

### 3.5 Meshes for gallery tiles (components.css, Foundation)

`[data-mesh="<type>"]` sets two radial blooms (≤ 3 stops each) over a base:

| Mesh | Base | Bloom 1 (top-right) | Bloom 2 (bottom-left) |
|---|---|---|---|
| `villa` | paper | sand | sage |
| `plots` | paper | sage | champagne-soft |
| `senior` | paper | mist | champagne-soft |
| `resort` | paper | mist | sage |
| `pavilion` | paper | steel-soft | sand |
| `desk` | paper-2 | steel-soft | champagne-soft |
| `dark` (signature tiles) | navy | navy-steel | navy-champagne |

### 3.6 Icons (ADR-025): Lucide kept, used with care

- One family: Lucide (offline, ISC, sprite tooling exists). Phosphor rejected: not vendored, would
  need a new pipeline, and the problem in v1 was usage, not the set.
- **Three sizes on the 24 grid, each with its stroke:** `.icon` 20 px / stroke 1.75 (inline UI),
  `.icon--lg` 24 px / 1.6 (nav, dock, buttons), `.icon--xl` 32 px / 1.25 (feature icons). Never
  scaled to other sizes.
- **Container:** `.icon-ring`: a 56 px circle (48 px under 48rem) with a 1 px `--color-rule`
  hairline, no fill (on navy: `--color-on-navy-a20`), icon in `--color-steel`; hover on its linked
  card: ring hairline → steel, icon `translateY(-1px)` spring. Not a coloured tile (Hallmark gate
  3 holds).
- Retire `sparkles` (AI tell) → `lightbulb` for New practices; `wand`/`bot` never.
- New symbols to add (Foundation, from `tools/lucide/lucide-sprite.svg`): `building-2` (exists),
  `clipboard-list`, `message-square-quote`, `chevron-left`, `plus`, `minus`, `maximize-2`,
  `lightbulb`, `scale`, `megaphone`, `user-check`, `network`, `vault`, `chart-column`,
  `arrow-left`. Check each exists (`grep -c 'id="icon-NAME"'`); substitute the nearest existing
  name if one is missing and record it.

### 3.7 Wordmark styles (typographic logos, no logo files)

Used by the proof marquee, the alliances wall and the founder's associations. Four styles, each
set only in our two families and three weights, colour `--color-ink-2` at rest and `--color-ink`
on hover/focus (200 ms `--ease-color`); on navy `--color-on-navy-muted` → `--color-on-navy`.
Hallmark allows capitals and tracking in a wordmark (craft § 1); these are wordmarks, not labels.

| Style | Class | Recipe |
|---|---|---|
| W1 "Roman caps" | `.wordmark--caps` | Anek Latin 600, uppercase, `letter-spacing: .14em`, 1.125 rem |
| W2 "Grotesk title" | `.wordmark--title` | Anek Latin 500, title case, `letter-spacing: -0.01em`, 1.5 rem |
| W3 "Wide small caps" | `.wordmark--wide` | Figtree 600, uppercase, `letter-spacing: .28em`, .875 rem (≥ 13 px floor) |
| W4 "Ruled" | `.wordmark--ruled` | Figtree 400, title case, 1.25 rem, a 1 px rule above and below the word (pseudo-elements, width 100 %, `--color-rule`) |

Assignment is fixed in § 8.6 so the wall looks varied but deliberate. The proof marquee
separator is a 10 px four-point star in `--color-champagne` (inline SVG drawn from the logo's
star silhouette, `aria-hidden`), not a dot.

### 3.8 Micro-interaction tokens (from 60fps.design, ADR-022)

60fps.design's measured signature: transform `0.15s cubic-bezier(0.175,0.885,0.32,1.275)` (a
slight overshoot; it is Penner's easeOutBack, GSAP `back.out(1.7)`), opacity `0.5s ease`, colour
`0.2s cubic-bezier(0.44,0,0.56,1)`.

```
--ease-spring:      cubic-bezier(0.175, 0.885, 0.32, 1.275); /* GSAP "back.out(1.7)" */
--ease-spring-soft: cubic-bezier(0.34, 1.36, 0.64, 1);       /* GSAP "back.out(1.2)", long travel */
--ease-fade:        cubic-bezier(0.25, 0.1, 0.25, 1);        /* the measured opacity curve */
--ease-color:       cubic-bezier(0.44, 0, 0.56, 1);
--dur-tap: 150ms; --dur-press-in: 90ms; --dur-color: 200ms; --dur-fade: 500ms; --dur-indicator: 320ms;
--mi-press: 0.97;  --mi-press-sm: 0.94;  /* buttons, cards / dock items, chips, icon buttons */
--mi-lift: -2px;   --mi-lift-sm: -1px;   /* linked cards / buttons */
--mi-nudge: 3px;                          /* arrow icons */
--mi-pop: 1.04;                           /* chip selected settle */
--mi-knob: 1.25rem;                       /* toggle travel */
```

| Interaction | Recipe (CSS unless noted) | Where |
|---|---|---|
| **Press** | `:active` → `scale(var(--mi-press))` over `--dur-press-in` `--ease-out`; release back to 1 over `--dur-tap` `--ease-spring` | `.btn`, linked cards (`--mi-press`), dock items, chips, icon buttons (`--mi-press-sm`) |
| **Hover lift** (fine pointer only) | `translateY(var(--mi-lift))` over `--dur-tap` `--ease-spring`; the shadow change is `::after` opacity 0 → 1 over `--dur-color` | services tiles, gallery tiles, bezel cards that are links, alliance cells |
| **Chip select** | colour and background over `--dur-color` `--ease-color`; the chip pops `scale(.96 → var(--mi-pop) → 1)` (GSAP `back.out(1.7)`, .3 s) on becoming pressed; the shared pill moves (next row) | cases filters, FAQ group chips, compare lane toggle |
| **Toggle** | knob `translateX(var(--mi-knob))` over `--dur-tap` `--ease-spring`; icon swap crossfade 150 ms | marquee pause buttons, compare lane switch |
| **Tab indicator** | one `span` per group moved by `translateX` + `scaleX` (never width) over `--dur-indicator` `--ease-spring-soft` (GSAP `back.out(1.2)` .32 s); fluid-tabs port | NRI tabs, cases filters, FAQ chips, desktop nav pill, dock bar |
| **Arrow nudge** | arrow icon `translateX(var(--mi-nudge))` (diagonal arrows `translate(2px,-2px)`) over `--dur-tap` `--ease-spring` | buttons with arrows, tile arrows |

Guard (Hallmark gate 12 waiver): overshoot only on transforms of ≤ 4 px travel or ≤ 4 % scale,
or on indicators; never on entrances, layout or content. Reduced motion: no transforms, colour
and opacity over 150 ms.

### 3.9 Motion tokens (kept, plus)

v1 tokens stay (`--dur-micro/short/long/enter`, `--ease-out/enter/in/in-out`). GSAP equivalents
are listed in § 4.

### 3.10 Hallmark stamp v2 (first lines of `css/tokens.css`; build emits them first, § 10 F0)

```css
/* Hallmark · v2.0.0 · theme: custom (by request) · redesign: full · idea: "the model room: a developer's sales gallery where the work is shown as architect's models" · vibe: "warm porcelain, star-steel and champagne; architect's maquettes under glass" · paper: warm porcelain · display: Anek Latin 500 · body: Figtree · accent: star-steel · posture: full palette (field navy, signal steel, seal champagne) · hero: stage, text left, glass stage with the finished STORIES building right · nav: floating glass pill with progress hairline; top bar plus bottom dock on mobile · footer: navy mast with wordmark sign-off · job: hire · signature: the STORIES Model building assembling storey by storey (Anatomy figure) · imagery: Anatomy isometric figures and maquettes from real facts, diagrams of real data, no photographs (optional slots injected at build) · copy: verbatim (client copy from CONTENT.md, drafts marked) */
/* Hallmark · pre-emit critique: P4 H4 E5 S5 R4 V5 · weakest: P, a long client IA; every section has its own composition and a picture or motion */
/* Hallmark · waive 29 · glass recipes G1 to G5 always over a mesh, figure or navy ground; blooms static, never under running text · the client asks for glassmorphism on this page */
/* Hallmark · waive 80 · isometric Anatomy figures and maquettes: every part maps to a real stage, desk or typology from CONTENT.md · the client asked for Anatomy figures and decided against photographs */
/* Hallmark · waive 12 · overshoot only on micro transforms ≤ 4 px or ≤ 4 % and indicators · the client asked for the 60fps.design micro-easing on this page */
/* Hallmark · answered 46a · 10 testimonials are placeholders by client request, data-placeholder, visible sample note, build --release fails until replaced (ADR-023) */
```

---

## 4. Motion system

### 4.1 Tiers (Foundation adds to `env.mq` and documents in HANDOFF)

| Tier | Query (always `and (prefers-reduced-motion: no-preference)`, added by `motion.media`) | Gets |
|---|---|---|
| `desk` | `(min-width: 64rem) and (hover: hover) and (pointer: fine)` | everything, incl. hover choreography and the magnetic CTA |
| `wide` | `(min-width: 48rem)` | sticky diptychs, bento reveals, parallax at full amount |
| `mob` | `(max-width: 47.99rem)` | mobile variants: smaller distances (16 px instead of 24 px rises, parallax amount ×0.6), sticky-top figure, rails, stack deck, swipe |
| reduced | `(prefers-reduced-motion: reduce)` | nothing moves except colour/opacity ≤ 150 ms; finished figures; static marquees; all captions; no sticky stacking |

`env.saveData` → no parallax (everything else stays: it is cheap).

### 4.2 Primitives (Foundation implements in `js/core/motion.js` and `js/core/ui.js`; sections call them)

All are transform/opacity/clip-path only, set up inside `motion.media(tier, …)`, revert on tier
change, and leave the authored end state in the DOM (no-JS and reduced motion see the end).

| Id | API | Default values | Mobile variant |
|---|---|---|---|
| P1 heading reveal | automatic on `[data-reveal="heading"]` (v1) | SplitText lines + mask, `yPercent 100 → 0`, .7 s `expo.out`, stagger .08, start `top 85%`, once | same |
| P2 rise batch | `motion.rise(targets, { y, stagger })` → `ScrollTrigger.batch` | `y 24 → 0`, `autoAlpha 0 → 1`, .6 s `power3.out`, stagger .06, start `top 88%`, once; batch max 8 | `y 16`, stagger .05 |
| P3 mask reveal | `motion.unmask(targets, { from })` | `clip-path: inset(100% 0 0 0 round R) → inset(0 0 0 0 round R)`, .9 s `expo.out`; inner `[data-unmask-media]` `scale 1.12 → 1` 1.1 s; stagger .08; once; R read from `--r` on the element | .7 s, from `inset(0 0 100% 0)` (top-down feels right under the thumb) |
| P4 parallax | `motion.parallax(el, { amount })` | `yPercent -amount → amount` (default 6) scrubbed (`scrub: true`, ease `none`) over the element's viewport transit; pictures and blooms only, never text | amount × 0.6; off under `saveData` |
| P5 sticky stack | `ui.stack(listEl)` + `.stack` CSS | each card `position: sticky; top: calc(var(--header-h) + var(--space-md) + var(--i) * 0.75rem)`; as the next card arrives, the previous scrubs `scale 1 → 1 - (n - i) * .04` and its `::after` dim `opacity 0 → .25`, `transform-origin: top center` | used on mobile only for catalysts and differentiators; on desktop the same cards sit in a grid |
| P6 sticky figure | `figure(root, …)` in `js/core/figure.js` (WS-A, § 6.5) | step changes tween the figure timeline to the step label in .7 s `power3.out`; progress rail scrubbed | stage sticky at top (`--stage-h-m`), captions scroll beneath; same tweening |
| P7 marquee | `ui.marquee(root)` + `.marquee` CSS | CSS keyframes `translate3d(0,0,0) → translate3d(-50%,0,0)`, `linear infinite`, duration from `--marquee-dur`; reverse rows `animation-direction: reverse`; paused when `[data-paused]` (hover, focus-within, touch hold, toggle) or off-screen (IntersectionObserver) | touch: `pointerdown` pauses every row of the group, resumes 2.5 s after `pointerup`/`pointercancel`; rows are not horizontally scrollable while running (`touch-action: pan-y` keeps the page scrolling) |
| P8 count | `motion.countUp` (v1, automatic) | unchanged | unchanged |
| P9 line draw | `motion.draw(paths, opts)` (DrawSVGPlugin) | `drawSVG: "0% 0%" → "0% 100%"`, 1.2 s `power2.inOut`, stagger .1, once in view | same |
| P10 word highlight | `#why` (v1) | unchanged, scrubbed, all tiers | unchanged |
| P11 indicator | `ui.indicator(groupEl)` (Flip-free: measures the active item, sets `x` and `scaleX` on the indicator with GSAP `back.out(1.2)` .32 s; CSS fallback via custom properties when GSAP is missing) | | |
| P12 Flip layout | `Flip` (gallery filter, tile → viewer) | .6 s `power3.inOut`, `absolute: true`, entering `opacity 0, scale .92 → 1`, leaving reverse | same |

GSAP ease map: `--ease-out` = `power3.out`, `--ease-enter` = `expo.out`, `--ease-in` =
`power2.in`, `--ease-in-out` = `power2.inOut`, `--ease-spring` = `back.out(1.7)`,
`--ease-spring-soft` = `back.out(1.2)`, scrubs `none`.

### 4.3 Budgets and hygiene

- **Properties:** transform, opacity, clip-path (P3 only, ≤ 6 concurrent), `stroke-dashoffset`
  via DrawSVG, colour (word highlight and micro colour). Never width/height/top/left/margin/
  padding, never `box-shadow` or `filter` in a scroll animation.
- **ScrollTriggers:** ≤ 50 on the page (batch for tiles, one per caption in sticky figures).
  `ScrollTrigger.config({ ignoreMobileResize: true })` (no re-layout when the phone's address bar
  moves). No `pin` (CSS sticky, as v1), no `normalizeScroll`, no ScrollSmoother (ADR-021).
- `will-change` only while animating (GSAP's `force3D` handles it); never on a class.
- `motion.refresh()` after fonts, after the figure partials have laid out, after a gallery filter
  and after FAQ height animations.
- Every loop pauses off-screen and has a visible pause button (marquees).
- **Mobile performance checks (Integration):** 4x CPU throttle at 390: the sticky figures and
  marquees hold ≥ 50 fps in the Chrome performance panel (no long frames over 50 ms while
  scrolling the figure sections), INP ≤ 200 ms on filter, lightbox and FAQ.
- **Reduced-motion parity:** for every row in § 7's motion tables, the end state is the HTML/CSS
  default. Tests check it (V2-TEST-NOTES § 3.9).

---

## 5. Components ported from Watermelon UI (MIT)

Source root: `scratchpad/libs/watermelon-platform/src/data/contents/` (Watermelon Platform
Contributors, MIT, 2026). React + Tailwind + Motion in the source; ported as static HTML, CSS and
GSAP. We take layout, measurements and motion values, never code wholesale, never their copy or
images (their demos hot-link Unsplash; we use none). Foundation adds the attribution file (§ 10
F0.9).

| # | Source path | What we take | What we drop | Port (vanilla) | Where | Owner |
|---|---|---|---|---|---|---|
| W1 | `blocks/faq/faq-5/index.tsx` | Grouped FAQ: per-category grid `lg:grid-cols-12`, category intro `lg:sticky lg:top-8 lg:col-span-4`, accordion `lg:col-span-8`, `gap-16`, item `py-5` triggers `text-lg md:text-xl` | Radix accordion, Tailwind | sticky intro column with group chips; three `div.faq__group` with `h3` and `details`; CSS grid | `#faq` | D |
| W2 | `blocks/faq/faq-6/index.tsx` | Q numbering (`Q1` at `text-xs`, untracked in our version), 32 px square plus/minus toggle at the row end, `py-6 md:py-8` rows, answer indented to the question text | tracked caps, dashed borders | number as `span.faq__num` (Figtree 600 14 px, muted); toggle as 36 px `.icon-ring` with a `plus` icon that rotates 45° to read as close (`--ease-spring`, 150 ms) | `#faq` | D |
| W3 | `components/accordion/variant-1.tsx` | `type="multiple"`, first item open by default, trigger icon variant | Radix | native `<details>`; height animation by a `grid-template-rows: 0fr → 1fr` wrapper (§ 7.17) | `#faq` | D |
| W4 | `blocks/testimonials/testimonials-2/index.tsx` | Double-bezel card: outer tinted shell `p-2 rounded-4xl` with a vertical gradient, inner `rounded-3xl` surface with `shadow 0 0 4px 2px rgba(0,0,0,.04), 0 0 0 1px rgba(0,0,0,.05), inset 0 1px 4px 1px #fff`; hover radial wash `scale 1.5 → 1` over 500 ms, opacity 300 ms | star ratings, avatars, "See all" link | `.bezel` (G4) and `.bezel--navy` (G5) in components.css | testimonials, about, catalysts, contact, FAQ groups | F0 (CSS), D/B (use) |
| W5 | `blocks/testimonials/testimonials-4/index.tsx` | Edge fades (`h-20` gradient from the background at both ends), autoplay with `stopOnMouseEnter`, resume on leave | Embla vertical carousel | `.marquee` with `mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent)` and the pause semantics of P7 | proof, testimonials | F0 (`ui.marquee`) |
| W6 | `animated-components/fluid-tabs/original.tsx` | Shared active pill (`layoutId`, spring stiffness 280, damping 25, mass 0.8 → ζ ≈ 0.84, a 1 to 2 % overshoot), icon `scale 1.03` when active (spring 300/15), text weight change | blur pulse, Framer layout | `ui.indicator()` (P11) with `back.out(1.2)` .32 s; the active icon pops `scale 1.03` | cases filters, NRI tabs, FAQ chips, compare toggle | F0 (`ui`), C/D/A (use) |
| W7 | `animated-components/carousel-slider/original.tsx` | Swipe navigation: drag threshold `offset.x ±120`, enter from `x ±200, scale .75, opacity 0`; transition `x` spring (bounce .2, .5 s), `scale` .35 s, `opacity` .25 s; pagination dots `scale 1.2` active | the ±30° rotation and `brightness(2)` filter, the tilted frame | lightbox prev/next: GSAP Observer swipe (threshold 80 px or 500 px/s), slides from `xPercent ±18, scale .94, autoAlpha 0` with `x .5 s back.out(1.2)`, `scale .35 s`, `autoAlpha .25 s` | `#cases` viewer | C |
| W8 | `animated-components/expandable-profile-card/original.tsx` | Shared-element expand of a card into an overlay with `backdrop-blur`, `scale 1.05` hover | Framer `layoutId` | GSAP Flip from the tile's visual to the viewer's stage (.55 s `power3.inOut`), backdrop blur on the dialog `::backdrop` | `#cases` viewer | C |
| W9 | `blocks/team/team-1/index.tsx` | Tile hover choreography: image `scale 1.05` over 700 ms ease-out, details revealed by `grid-rows-[0fr] → [1fr]` over 300 ms with opacity, bottom gradient scrim, `border-6` frame | photos, social links | gallery tile: maquette `scale 1.03` + `y -4px` (700 ms `--ease-out`), glass plate details expand by grid rows (300 ms), focus-within mirrors hover | `#cases` tiles | C |
| W10 | `blocks/stats/stats-4/index.tsx` (`GlowingBorderCard`) | 2 px padded border well (`bg-border/40 p-[2px] rounded-2xl`), pointer-following `radial-gradient(600px circle at x y, glow, transparent 40%)` with opacity 0 → 1 over 300 ms, repeating 45° stripes (15 px) at low opacity under a gradient to the background | blue and purple glows (purple is banned), React state | services tiles: the tile is a 2 px well whose `::before` glow follows `--mx/--my` (rAF-throttled pointer, fine pointers only), glow `--color-steel-a35`, champagne on the lead tile; stripes only on the lead tile at `--color-ink-a04` | `#services` | C |
| W11 | `blocks/feature/feature-2/index.tsx` | Inset well (`bg-muted`, `shadow inset 0 0 4px rgba(0,0,0,.1)`, `rounded-xl p-8`) holding absolutely placed overlapping glass cards (`bg-background/80 backdrop-blur-md shadow-md/lg`, offsets top-left and `top-28 right-0`) | dashboard copy, badges | the hero glass stage: a well holding the finished building with two G2 cards overlapping its edges | `#home` | B |
| W12 | `blocks/footer/footer-22/index.tsx` | Giant wordmark sign-off (`text-[13vw] md:text-[14vw] leading-none whitespace-nowrap select-none`), staggered entrance (`opacity 0, y 20, blur(4px)` → visible; container stagger) | `mix-blend-overlay`, newsletter form | `p.footer__sign` "STORIES" in Anek 600 at `clamp(4rem, 15vw, 16rem)` (font size in vw is fine; never `100vw` widths), `--color-champagne-a35`; entrance P3 mask + `y 20 → 0`, no blur | footer | D |
| W13 | `animated-components/scroll-island/original.tsx` | Conic-gradient progress ring (`conic-gradient(white p%, #333 0)` with a 2.5 px inset disc) driven by scroll progress | the morphing island | `.progress-ring` (28 px, `conic-gradient(var(--color-steel) calc(var(--p) * 1%), var(--color-rule) 0)` with an inset disc) for sticky-figure step progress; a 2 px scaleX hairline for the header (same idea, linear) | mandate, model, header | A, B |
| W14 | `animated-components/step-indicator/original.tsx` | Step dots with a spring (bounce 0, .4 s) and the active step emphasised | width animation | mobile figure step dots: 7 or 8 dots, the active one is a pill made by `scaleX(2.4)` on a fixed-width dot (transform, not width), `power3.out` .4 s | mandate, model (mobile) | A |

---

## 6. Anatomy figures (ADR-019)

Skill: `scratchpad/skills/anatomy/` (MIT). Read its `SKILL.md`, `references/craft.md`,
`motion.md`, `kit.md`, `verify.md` and `walkthrough.md` before building. The SVG path
(`kit/iso-kit.mjs`, `lathe.mjs`, `tube.mjs`, `audit.mjs`) is used; **no WebGL, no 3D mode** (it
adds nothing a building or a desk needs, and costs mobile frames).

### 6.1 Toolchain (WS-A)

```
tools/figures/
  kit/               vendored copy of anatomy/kit/{iso-kit.mjs, lathe.mjs, tube.mjs, audit.mjs, iso.css} + LICENSE (MIT, unmodified)
  palette.mjs        the § 3.1 anatomy token values (light + navy) for standalone SVGs; one source, documented "must match tokens.css"
  build.mjs          node tools/figures/build.mjs [--only storeys|mandate|maquettes] [--audit] [--check] [--preview]
  storeys.mjs        Fig 1 geometry + step map
  mandate.mjs        Fig 2 geometry + step map
  maquettes.mjs      the 7 typologies
  out/               preview pages for lines.mjs and capture.mjs (git-ignored)
```

Outputs (committed, like `index.html`; never edited by hand):

| File | Kind | Used by |
|---|---|---|
| `src/partials/figures/storeys.html` | inline `<svg class="iso-svg">` (classes, tokens from `css/figure.css`, navy set) with step groups | `#model` (WS-A) |
| `src/partials/figures/mandate.html` | inline SVG, light set, step groups | `#mandate` (WS-A) |
| `assets/figures/storeys-finished.svg` | standalone SVG (`figureSvg({ standalone: "light" })`, styles embedded, palette from `palette.mjs`), Fig 1 at its final step with the crane removed, viewBox 640×640 | hero stage `<img>` (WS-B) |
| `assets/figures/type-{villa,plots,senior,branded,resort,pavilion,desk}.svg` | standalone light SVG, transparent ground (no plate fill), viewBox 480×360 | gallery tiles and viewer (WS-C) |
| `assets/figures/type-{branded,desk}-dark.svg` | standalone navy-set variant | signature tiles on the dark mesh |

`build.mjs` (site) does not run the figure build (the site build stays dependency-free and
fast). `node tools/figures/build.mjs --check` exits 1 when an output is stale; Integration runs it.

Size budget: each inline figure ≤ 140 KB raw / ≤ 28 KB gzip; each maquette ≤ 40 KB raw; hero
still ≤ 120 KB raw. Paths rounded to 0.1 (the kit's default).

### 6.2 Craft rules that apply (from the skill, binding for WS-A)

- **The object is the explanation**: a recognisable thing built from many small, precise parts,
  each sitting on another. Solids, never wireframes; four-tone shading from the kit; one `lit`
  part at a time (the active step's part); tones by role (`lo` base, `mid` structure, `hi`
  subject).
- Lines resolve (every line ends on a face, a line or a terminal dot); no leader lines, no
  floating labels, **no words in the drawing** (the captions carry the words; the readout lives in
  the plate corner).
- Painter's order back to front, bottom to top; parts that move are drawn at their slot. With
  pipes or round parts, record shapes with `A.recorder`, `A.settle`, end with `A.auditOrExit`
  (`--audit` must print `audit passed`).
- **Light ships**; navy (dark) set for `#model`. Every colour is a token; no colour typed into the
  figure.
- Verify like a critic: `scripts/lines.mjs` must print `line ends: 0` on each preview page;
  4x close-ups of every junction; desktop and 390 captures with `scripts/capture.mjs`.
- Plate corners: the kit's uppercase tracked corner labels break Hallmark Floor 9, so our plate
  corners use the body face at 14 px, sentence case, untracked: "Fig 1" (top left), title (top
  right), readout (bottom right). No hint corner (scroll is the interaction).

### 6.3 Fig 1 "The STORIES Model, built" (`#model`, Hero tier, 110 to 150 parts)

**Object:** an architect's site model on a plinth: a seven-storey building rising on its site,
with a tower crane, a site office and a road. **What moves and what it means:** each scroll step
adds one storey (the stage it stands for) plus the site details that stage brings; the crown star
lands at step 7. Camera azimuth 40° (long facade to the viewer), elevation 30°, viewBox 640×720.

| Step | Caption (§ 8.3) | Parts added (enter mode) | Lit part |
|---|---|---|---|
| 0 | "Every mandate starts on an empty site." | always visible: plinth on 4 feet with groove, corner screws, label plate (3 rule lines, `free`), ruler strip with ticks along the front edge; ground slab, kerb, road strip with faint lane marks, 2 trees (post + dome), site office cabin (door seam, window), tower crane (mast as stacked lattice prisms, jib, counter-jib, counterweight blocks, trolley, hook line), storey gauge (a post with 7 major ticks and a rider) | none |
| 1 | 01 Position | raft foundation, plinth beam ring, storey 1 slab + columns + glazing panes, 4 survey pegs with a string line ending on pegs; a pricing board on the site office (stepped bars = phased price appreciation) (`drop`, `draw` for the string) | storey 1 |
| 2 | 02 Launch | storey 2; hoarding frame along the road with 3 rule lines (`drop`) | hoarding |
| 3 | 03 Generate | storey 3; scaffold on the side face (poles, boards); crane trolley moves out, hook lowers (`drop`, crane parts `move`); storey 1 and 2 windows light (`light`) | lit windows |
| 4 | 04 Activate | storey 4 with balconies and railings; drop-off canopy; two cars arrive along the road (`move` along x) | cars |
| 5 | 05 Convert | storey 5; a glazed sales lounge at ground level with a model table and seats (`drop`) | sales lounge |
| 6 | 06 Collect | storey 6 with facade fins; a dial gauge on the site office wall whose needle swings to its end stop (`move` = rebuilt needle path per state, 8 precomputed frames ≤ 0.25 px per step as the skill requires) | gauge |
| 7 | 07 Advocate | storey 7 (roof) with roof garden (planters, small trees), the crown star (seal tone, a flat inlay of the logo's star silhouette drawn as a solid, not the PNG); scaffold fades out, crane jib slews away (`fade`, `move`); a dotted walkway line in the plaza (texture line, ends on kerbs) | crown |

Readout (plate bottom right, live, from the same step model): "Storey 4 of 7, Activate" (a comma,
never a middle dot); step 0 reads "Empty site". The storey gauge rider moves to the current storey
at each step. Fig 2's readout follows the same form: "Step 3 of 6, Salesforce".

### 6.4 Fig 2 "Anatomy of a mandate" (`#mandate`, Hero tier, 100 to 140 parts)

**Object:** a model of one office floor, the "mandate desk": a floor plate on feet with six
stations around a central owner's table, joined by conduits. **What moves and what it means:**
each step assembles and lights one station, its conduit to the owner's table draws, and a flow of
dashes starts along it; the last step lights the owner's table: one accountable owner. Camera
azimuth 45°, elevation 34° (to see into the desks), viewBox 640×560.

| Step | Caption (§ 8.2) | Station parts (enter `drop` + conduit `draw` + `flow`) | Lit |
|---|---|---|---|
| 0 | One agreement, one owner | floor plate on 4 feet, groove, ruler strip, label plate; the owner's round table (lathe) with a face-up dial ring with 12 ticks (the months of monthly targets) and a needle at 0; 6 empty floor seats (faint outlines) | table |
| 1 | Position and price | strategy desk: desk on legs, pricing board with stepped bars, a benchmark scale ruler | desk |
| 2 | Launch and generate | brand and lead studio: a screen on a stand, an antenna mast with a dish, a speaker cabinet | studio |
| 3 | Hire and coach | sales gallery: a model table with a miniature tower, 4 chairs, a lectern | gallery |
| 4 | Activate partners | partner hub: a junction cabinet with 6 cable ports and cables (tube.mjs) to plate-edge connectors, a small globe on a stand (sphere with meridian ribs) for the NRI desk | hub |
| 5 | Collect | CRM vault: a safe with a dial knob, handle and hinge pins, a document tray rack with drawers | vault |
| 6 | Report to one owner | MIS board: a wall panel with bar ticks hanging from a ruler strip, a report tray; all conduits flow; the owner's table becomes the lit part; the dial needle reaches its last tick | owner's table |

Needle: one rebuilt path per step (7 states). Conduits are `tubePieces` routed along floor
channels (real ports both ends, collars at joints), so `--audit` is mandatory. Flow: `.iso-line[data-flow]`
dash animation (kit CSS), running only on lit conduits, paused off-screen and under reduced
motion.

### 6.5 Runtime contract (`js/core/figure.js`, WS-A; bundle allowlist added by F0)

Markup produced by the figure build:

```html
<div class="iso figure-art" data-figure="storeys" data-steps="8">
  <svg class="iso-svg" viewBox="0 0 640 720" role="img" aria-label="…">
    <g class="fig-part" data-step="0">…</g>
    <g class="fig-part" data-step="1" data-enter="drop" data-m="0 -46">…</g>   <!-- data-m: screen offset of the enter move, precomputed with translateAlong -->
    <path class="iso-line" data-step="1" data-enter="draw" …/>
    <g class="fig-part" data-step="3" data-enter="light">…</g>
    <g class="fig-part" data-step="4" data-enter="move" data-m="-120 69">…</g>
    <g class="fig-part" data-step="7" data-enter="fade" data-exit="7">…</g>  <!-- parts that leave at a step -->
    <g class="fig-part" data-lit-at="4">…</g>                                  <!-- receives data-lit when step == 4 -->
  </svg>
</div>
```

Section markup (WS-A partials):

```html
<div class="story" data-story>                                   <!-- sticky diptych -->
  <div class="story__stage">                                     <!-- sticky -->
    <div class="figure-plate glass-navy | bezel">                 <!-- plate corners -->
      <span class="figure-plate__fig">Fig 1</span><span class="figure-plate__title">The STORIES Model</span>
      <!-- @include figures/storeys.html -->
      <span class="figure-plate__readout" data-readout aria-hidden="true">Storey 7 of 7, Advocate</span>
      <span class="progress-ring" style="--p: 100" aria-hidden="true"></span>
      <ol class="story__dots" aria-hidden="true">…</ol>          <!-- mobile only -->
    </div>
  </div>
  <ol class="story__steps">
    <li class="story__step" data-step="1" data-label="Position">…caption…</li>
  </ol>
  <p class="visually-hidden" aria-live="polite" data-story-live></p>
</div>
```

Behaviour:
- `figure(root, ctx)` builds one paused GSAP timeline with labels `s0` to `sN`; per step: parts
  `drop` from `x,y = data-m` with `autoAlpha 0` (.5 s `power3.out`, stagger .03 in DOM order),
  `draw` (DrawSVG, .6 s `power2.inOut`), `light` (fill opacity on window panes, stagger .02),
  `move` (from `data-m` with no fade), `fade`, exits (`data-exit` → `autoAlpha 0` at that step);
  `data-lit` toggled on `[data-lit-at]` at its step; `data-flow` set on conduits from their step.
- One ScrollTrigger per caption: `start: "top 62%"` (mobile `"top 78%"`, below the stage),
  `end: "bottom 62%"`; on enter/enter-back → `goTo(i)` = `tl.tweenTo("s" + i, { duration: .7, ease: "power3.out" })`.
  Never scrubbed (the skill: ease toward targets, calm). One more scrubbed trigger on `.story__steps`
  drives the progress ring (`--p`) and the header-independent rail.
- Readout and `[data-story-live]`: text from the active caption's `data-label`; the live region is
  written 700 ms after the step settles (no stream of announcements).
- Sets `section[data-active-stage]` (`#model`, kept from v1 for tests) or
  `section[data-active-step]` (`#mandate`) to the step number; `all` when not animating.
- Clicking a caption (desktop) scrolls it to the trigger line (native smooth scroll unless reduced
  motion).
- **Reduced motion, no GSAP or no JS:** timeline never built; all parts at their final state (the
  SVG's authored state is the finished figure), conduits not flowing, `data-active-*="all"`,
  `.story__stage` not sticky (`html:not(.motion-ok) .story__stage { position: static }`), every
  caption at full contrast.
- Stops off-screen: an IntersectionObserver on the section pauses the flow animation
  (`[data-flow-paused]`).
- `figure.js` is a core module (no default export) exporting `figure(root, ctx)`; it is imported by
  `sections/model.js` and `sections/mandate.js`, whose own `export default function init` calls it
  (F0 widens the bundler allowlist to `core/figure.js` and `core/ui.js`).

### 6.6 Maquettes (gallery, Figure tier, 25 to 45 parts each)

Architect's maquettes on a small plinth (no text), camera azimuth 45°, elevation 30°, fitted
with pad 28 in 480×360, transparent page so the tile mesh shows through.

| Typology | File | Model (parts) | Used for (CONTENT.md basis) |
|---|---|---|---|
| villa | `type-villa.svg` | three two-storey villas (stepped boxes, flat roofs, pergola slats, a pool inlay, garden walls, 3 trees) | villa projects: Sterlitee Regal Park, Pura Vida Villas, Natura, Geethanjali Urban X |
| plots | `type-plots.svg` | plotted layout: plot grid inlays, a road loop, an entrance arch, corner pegs, trees | Earth Aroma (villa plots) |
| senior | `type-senior.svg` | low-rise courtyard block (L-shape), a ramp with handrails, benches, a garden | Cradle of Life (senior living) |
| branded | `type-branded.svg`, `-dark.svg` | slim tower on a podium, a porte-cochère canopy, crown fins | Taj Skyview (branded residence concept), Lamborghini Residences |
| resort | `type-resort.svg` | cottages around a pool, a deck, palms (post + dome clusters) | HomeBee Stays (resorts) |
| pavilion | `type-pavilion.svg` | experience-centre pavilion: glass box under a roof overhang, a model table inside, an entrance canopy | Makuta (developed the entire experience centre) |
| desk | `type-desk.svg`, `-dark.svg` | architect's presentation table: drawing board with a site-plan inlay, scale ruler, rolled drawings (lathe), pegs | every project whose type CONTENT.md does not state: the drawing shows the work (a mandate, a strategy), not a building type, so nothing is invented |

---

## 7. Section specifications

Conventions as v1 (`section#X.section.X[aria-labelledby="X-title"][data-ground][data-module]`,
`.container`, `h2#X-title`). "Desktop" 64rem+, "tablet" 48 to 64rem, "mobile" under 48rem. Copy
is CONTENT.md verbatim (with ADR-015 punctuation) unless marked **draft** (§ 8). Each motion row
lists trigger, targets and properties, duration and ease, stagger, and the mobile variant; the
reduced-motion state is always the authored end state.

### 7.0 Chrome (WS-B)

- **Desktop pill (G1):** container width, 60 px tall, 14 px from the top. Brand: `stories-mark.png`
  32 px + live-text "STORIES" (Anek 600, `letter-spacing: .08em`, uppercase: it is the wordmark)
  + "Realty" (Figtree 600, champagne-deep). 7 links (§ 2.2) with a sliding steel-soft pill
  indicator (P11) and the primary CTA. A 2 px scroll-progress hairline along the pill's bottom
  inner edge: `transform: scaleX(progress)`, `transform-origin: left`, champagne, scrubbed on the
  whole document (W13). `.is-scrolled` → G1 strong.
- **Mobile top bar (G1 strong):** 56 px, logo + "Work with us" (44 px). Hide on scroll down:
  ScrollTrigger on the document, `onUpdate` direction → `yPercent: -110` / `0`, .35 s
  `power3.out`; never hidden within the first screen, when the sheet or viewer is open, or when it
  contains focus.
- **Dock (G1 strong):** as v1 (ADR-008) with the new label "Projects" and `building-2`; icons
  `.icon--lg`; the active bar is the P11 indicator; press `--mi-press-sm`.
- **Sheet:** 10 links in a 2-column grid of 56 px tiles (icon `.icon--lg` + label), quick actions
  row below; open: panel `yPercent 100 → 0` .32 s `expo.out`, tiles P2 rise y 12, stagger .03;
  close .22 s `power2.in`.
- **Acceptance:** v1 T2 list still true; hide-on-scroll never hides the bar while the sheet is
  open or focus is inside; progress hairline reaches 1 at the page end; no layout shift from the
  bar hiding (transform only).

| Motion | Trigger | Targets, properties | Duration, ease | Mobile |
|---|---|---|---|---|
| progress hairline | document scroll, scrub | `.site-header__progress` scaleX 0 → 1 | linear | n/a (hidden under 64rem) |
| nav indicator | scroll-spy change | P11 | .32 s `back.out(1.2)` | dock bar, same |
| top bar hide/show | scroll direction | yPercent 0 ↔ -110 | .35 s `power3.out` | mobile only |

### 7.1 `#home` Hero (WS-B)

**Content:** h1 "Transforming projects into legacy."; lead (verbatim, 26 words, set at
`--text-lead` with `max-width: 40ch`); primary "Work with us" (magnetic, as v1), secondary "View
our mandates" `#cases`. Glass card 1 `aside.hero__panel.glass.panel[data-liquid="hero-panel"]`
"A new era of mandates" + 3 check items (verbatim); glass card 2 `p.hero__stat[data-testid="hero-stat"]`
"₹1,000+ Cr" (`data-count="1000" data-prefix="₹" data-suffix="+ Cr" data-count-manual`) + "annual
growth and revenues enabled, each year since 2023."

**Visual (W11 glass stage):** `div.hero__stage[data-testid="hero-stage"]`: a well (paper-2,
radius-xl, `inset 0 0 0 1px --color-ink-a06, inset 0 2px 14px --color-ink-a06`) with a mesh of
its own (steel-soft top-right, champagne-soft bottom-left), holding
`<img class="hero__figure" src="assets/figures/storeys-finished.svg" width="640" height="640" alt="The STORIES Model as a finished seven-storey building, one storey for each stage from Position to Advocate, crowned by the STORIES star" decoding="async">`
at 112 % of the well's width, anchored bottom-centre so the plinth bleeds below the well's lower
edge (the well clips it: `overflow: clip`). Card 1 overlaps the well's left edge (desktop
`left: -12%`, `bottom: 8%`, width `min(22rem, 68%)`); card 2 overlaps the top-right corner
(`top: 6%`, `right: -6%`). Optional `figure.hero__photo[data-slot="hero-photo"]` injected only when
a file exists (§ 8.7).

**Layout:** desktop grid 12: text 1-6 vertically centred, stage 7-12, `min-height: 100svh`
(min 44rem); at 1280x800 the h1, lead, both CTAs and card 2 are in the first screen. Tablet:
text 1-6 of 6, then stage full width at 4:3. Mobile: h1, lead, CTAs (primary full width; secondary
full width below), then the stage at 4:5 with card 2 overlapping its top-right and card 1
overlapping its bottom edge by 2rem (card 1 then flows into the document, not absolutely placed).

| Motion | Trigger | Targets, properties | Duration, ease | Stagger / start | Mobile |
|---|---|---|---|---|---|
| h1 | load (module init), once | SplitText lines, mask, yPercent 100 → 0 | .8 s `expo.out` | .08 | same |
| lead, actions | t .35 | y 16 → 0, autoAlpha | .6 s `power3.out` | .06 | same |
| stage | t .15 | clip-path `inset(10% 10% 10% 10% round R) → inset(0 round R)` | 1.0 s `expo.out` | | `inset(0 0 14% 0)` start |
| figure | t .15 | scale 1.08 → 1, y 24 → 0 | 1.2 s `expo.out` | | same |
| card 1, card 2 | t .7 / .85 | y 24 → 0, autoAlpha | .6 s `expo.out` | | same |
| stat count | t .9 | `motion.countUp` | 1.0 s | | same |
| scroll-out | stage leaves | figure scale 1 → 1.05; card 1 y 0 → -40; card 2 y 0 → -24 (P4 style scrub) | scrub | `top top` → `bottom top` | amounts ×0.6 |
| magnetic CTA | pointer within 80 px | x/y ≤ 6 px (v1 clamp) | quickTo .3 s | | none |

Entrance ends within 1.4 s, dispatches `stories:hero-entered`, sets `html[data-hero="entered"]`
(v1 contract). **Acceptance:** v1 hero list (one h1, CTAs above the fold at 320x568 to 1440x900,
no CLS from the entrance); the stage image is not lazy and has width/height; with JS off or
reduced motion the stage, image and both cards are fully visible.

### 7.2 `#proof` Wordmark marquee (WS-B)

- `h2#proof-title.visually-hidden` "Projects, developers and partners we have worked with".
- `div.marquee[data-testid="proof-marquee"][data-html2canvas-ignore]` → `ul.marquee__track` with
  the 22 wordmarks of § 8.6 (`li.marquee__item > span.wordmark.wordmark--<style>`) followed by an
  `aria-hidden` copy; star separators between items; edge fades (W5). Pause button
  `button.marquee__toggle[data-testid="proof-toggle"][aria-pressed="false"]` "Pause the list" /
  "Play the list" (44 px, right end, outside the masked track so it never covers a name).
- Band: `paper`, 96 px tall (80 px mobile), hairlines top and bottom, the track centred vertically.
- Motion: P7, `--marquee-dur: 70s` (mobile 55 s); hover/focus/touch/toggle/off-screen pause.
- Reduced motion: copy hidden, the 22 wordmarks wrap into a centred static grid (3 columns mobile,
  6 desktop).
- **Acceptance:** 22 unique names exposed to assistive tech; nothing overlaps the toggle; no
  horizontal page scroll; pauses on touch at 390 and resumes 2.5 s after release.

### 7.3 `#about` Who we are (new, WS-B)

**Content (draft copy, § 8.1):** h2, lead, Mission card, Vision card, "What is a mandate?" card
(with a link "See a mandate, step by step" → `#mandate`), "Not a brokerage" card; numbers grid
(the 8 v1 ticker figures, with `data-count`); "Why STORIES is different" with 4 differentiators.

**Layout:**
- Desktop: head (h2 1-7, lead 8-12 baseline-aligned: `section-head--split`). Bento 12 columns,
  `grid-auto-rows: minmax(11rem, auto)`: Mission 1-6 (G4 bezel, champagne wash), Vision 7-12
  (G5 navy glass card on a navy-mesh inner ground: the only dark block in the section), Mandate
  1-8 row 2 (bezel; definition set at `--text-title`; the five mandate components as a
  numbered inline list), Not a brokerage 9-12 row 2 (bezel). Numbers: a 4×2 grid with vertical hairlines,
  figures at `--text-figure-s`, labels 14 px; first figure "₹1,000+ Cr" at `--text-section`
  spanning 2 columns. Differentiators: 4 columns, each `.icon-ring` (`.icon--xl`) + h3 + one line.
- Tablet: bento 2 columns; numbers 4×2; differentiators 2×2.
- Mobile: cards stacked full width (Vision stays dark); numbers 2×4; differentiators as a sticky
  stack (P5).

| Motion | Trigger | Targets | Duration, ease | Stagger | Mobile |
|---|---|---|---|---|---|
| bento cards | in view (batch) | P3 unmask from bottom, inner text y 12 → 0 | .9 s `expo.out` | .08 | P3 mobile |
| numbers | in view | `countUp` (automatic) + hairlines `scaleY 0 → 1` | 1.0 s / .6 s `power3.out` | .05 | same |
| differentiators | in view | P2 rise; icon ring `scale .8 → 1` `back.out(1.7)` .4 s | .6 s | .06 | P5 stack |
| texture | ground | architectural grid parallax `yPercent -3 → 3` | scrub | | off |

**Acceptance:** mission and vision lines wrapped in `<p data-draft="mission">`/`"vision"` and
listed in Integration's client list; 8 figures with final values in HTML; the mandate definition
matches CONTENT.md FAQ wording; link to `#mandate` resolves; no eyebrow labels (the card titles
are h3s: "Our mission", "Our vision", "What is a mandate?", "Not a brokerage").

### 7.4 `#mandate` Anatomy of a mandate (new, WS-A)

**Content:** h2 "What we do under a mandate." (**draft**); lead "A mandate puts one accountable
team in charge of your project's revenue, against monthly targets agreed with you." (**draft**,
built from FAQ wording); 7 captions (§ 8.2), each `li.story__step` with `span.story__num` (CSS
counter), `h3`, `p`; Fig 2 (§ 6.4).

**Layout:** sticky diptych (§ 6.5). Desktop: stage (bezel plate on paper-2, figure 112 % inside
the plate with `overflow: clip`) columns 1-7, sticky `top: calc(var(--header-h) + var(--space-lg))`,
height `calc(100svh - var(--header-h) - 2 * var(--space-lg))`; captions columns 9-12, each
`min-height: 62svh`, text vertically centred; inactive captions `opacity .38`, the active one 1
(CSS transition 300 ms on `[data-state]`); progress ring (W13) in the plate's bottom-left.
Tablet: same diptych at 6/6 with captions `min-height: 56svh`. Mobile: stage sticky at
`top: calc(var(--header-h) + var(--space-xs))`, height `--stage-h-m`, G1-strong edge with a 24 px
fade at its bottom so captions slide under cleanly; step dots (W14) under the plate; captions as
bezel cards, `min-height: 44svh`, the last with extra bottom padding so step 6 can settle.

| Motion | Trigger | Targets | Duration, ease | Mobile |
|---|---|---|---|---|
| figure steps | caption enters the trigger line | timeline `tweenTo(sN)` (P6) | .7 s `power3.out` | trigger line `top 78%` |
| caption state | same | `data-state` active/idle → opacity .38 ↔ 1, `y 8 → 0` | CSS 300 ms `--ease-out` | same |
| progress ring | `.story__steps` scroll | `--p` 0 → 100 | scrub | dots scaleX (W14) |
| conduit flow | lit conduits | CSS dash animation | 1.6 s linear loop | same, paused off-screen |

**Acceptance:** stepping 0 → 6 and back in order at 1440 and 390; `section#mandate[data-active-step]`
mirrors the step (`all` under reduced motion/no JS); figure finished and captions all visible
under reduced motion; `--audit` passed and `line ends: 0` for Fig 2; no `.pin-spacer`.

### 7.5 `#founder` Built by someone who has lived it (WS-B; v1 `#about` content)

**Content:** v1 founder content verbatim (h2, quote with cite, bio, "Career associations" + 8
names). No monogram plate (AUDIT T7); `figure.founder__portrait[data-slot="founder-portrait"]`
exists only when the photo is injected at build (§ 8.7).

**Layout:** champagne sheet. Desktop: quote as the picture: a champagne hanging quote mark
(`quote` icon at 64 px, stroke 1.25, champagne-deep) and the quote at `--text-display-s`, Anek 500,
columns 1-8, `max-width: 24ch`; cite below; columns 9-12: bio, then associations as W4 ruled
wordmarks stacked (they are career associations, not clients; the h3 says so). Mobile: quote at
`--text-display-s` (34 px), cite, bio, associations as a rail (§ 3.3 pattern 3). With a photo:
the portrait takes columns 9-12 above the bio (4:5, radius-xl, P3 unmask) and nothing else moves.

| Motion | Trigger | Targets | Duration | Mobile |
|---|---|---|---|---|
| quote | in view | SplitText lines + mask, yPercent 100 → 0 | .8 s `expo.out`, stagger .07 | same |
| quote mark | in view | scale .85 → 1, autoAlpha | .5 s `back.out(1.7)` | same |
| associations | in view | P2 rise | .6 s, stagger .05 | rail x 32 → 0 |

**Acceptance:** blockquote + cite; 8 associations as text; no empty portrait frame in the HTML
when no photo exists.

### 7.6 `#catalysts` Pain points (WS-B)

**Content:** v1 verbatim (h2, lead, `ol` of 3 with CSS counter numerals).

**Layout:** desktop sticky diptych: head (h2 + lead) columns 1-4 `position: sticky`
(persistence opening, Hallmark § 7 move 12); cards columns 6-12, each a bezel with the numeral at
`--text-numeral` in `--color-champagne-deep` outline style (Anek 500, `color: transparent;
-webkit-text-stroke: 1px var(--color-champagne-deep)` with a solid fallback), h3, p. Mobile: head,
then the 3 bezel cards as a sticky stack (P5), numerals at 4rem.

| Motion | Trigger | Targets | Duration | Mobile |
|---|---|---|---|---|
| cards | in view (batch) | P3 unmask; numeral `yPercent 30 → 0` | .9 s `expo.out`, stagger .1 | P5 stack (scale .96, .92) |

**Acceptance:** real `<ol>`, counters, no "01" text in the HTML; stack ends with all three cards
readable (last card fully visible at the end of the section, MOT checks).

### 7.7 `#services` Service delivery pillars (WS-C)

**Content:** v1 verbatim (10 tiles; links to `#contact` with `data-interest`). Icons
`.icon--xl` in `.icon-ring` (§ 3.6): sales `trending-up`, brand `badge-check`, leadgen `target`,
nri `plane`, consulting `graduation-cap`, funding `landmark`, hospitality `hotel`, crm `building-2`,
channel `handshake`, practices `lightbulb`.

**Layout:** desktop bento as v1 spans (12 cols, `grid-auto-rows: minmax(15rem, auto)`), each tile
a W10 glowing-border well: 2 px well (`--color-rule` at rest), inner surface radius `lg - 2px`;
the lead tile (sales) carries the 45° stripe texture and its 4-step strip drawn as a connected
line with 4 nodes (SVG, P9 draw on reveal). Channel tile: "5,000+" at `--text-numeral`. Arrow
`arrow-up-right` top-right nudges on hover. Tablet: 2-column grid. **Mobile: rail** of 10 cards
(`.rail`), each `min-height: 22rem`, with a counter
`p.services__count[data-testid="services-count"][aria-live="off"]` "3 / 10"
(updated by IntersectionObserver on the cards) and two 44 px buttons (prev/next, `chevron-left/right`)
that scroll by one card; the active card full opacity, neighbours `opacity .6, scale .96`
(CSS transition on `[data-active]` 300 ms `--ease-spring-soft`).

| Motion | Trigger | Targets | Duration | Mobile |
|---|---|---|---|---|
| tiles | in view (batch) | P3 unmask + icon ring `scale .8 → 1` | .9 s `expo.out`, stagger .06 | rail enters: track `x 40 → 0`, autoAlpha, .7 s `power3.out` |
| lead strip | lead tile in view | P9 draw of the step line, nodes pop `scale 0 → 1` `back.out(1.7)` | 1.2 s, nodes stagger .15 | same, when the card is active |
| glow | pointermove (fine) | `--mx/--my` (rAF), `::before` opacity 0 → 1 | 300 ms | none |
| hover | fine pointer | lift `--mi-lift`, arrow nudge | `--dur-tap` `--ease-spring` | press only |

**Acceptance:** v1 SEC-SERV-01 content true; tile links and `data-interest` unchanged; rail
never causes page overflow at 320; buttons and counter work with keyboard; with JS off the rail is
a plain horizontal scroll list.

### 7.8 `#model` The STORIES Model (WS-A)

**Content:** h2 and lead (v1 verbatim); 7 stages + a step-0 caption (§ 8.3); comparison (v1
verbatim, 4 pairs).

**Layout:** navy sheet. Sticky diptych mirrored from `#mandate`: captions columns 1-4, stage
(G5 navy plate, navy figure set) columns 6-12. Caption numerals in champagne. Mobile: as
`#mandate` (stage top, captions below, dots).

**Comparison:** desktop: a two-lane table `table.compare[data-testid="compare"]` (kept for
semantics), the "Typical" lane muted with `x` icons, the STORIES lane in on-navy with champagne
`check` icons; on scroll into view, typical rows dim to `opacity .55` and STORIES checks draw
(P9 on the icon paths, stagger .12). Mobile: a lane toggle (W6 indicator, `[role="group"]` of two
`aria-pressed` buttons "Typical journey" / "STORIES-led journey", default STORIES) above the 4 rows
showing one lane at a time; the table stays in the DOM for assistive tech (the toggle only hides
the other lane's cells visually with `data-lane` on the table; `td::before` labels as v1).

| Motion | Trigger | Targets | Duration | Mobile |
|---|---|---|---|---|
| figure steps | caption trigger lines | P6 | .7 s `power3.out` | `top 78%` |
| storey gauge rider | step change | `y` to the storey tick | .7 s `power3.out` | same |
| compare | table in view | typical rows opacity 1 → .55; check paths P9 | .6 s / 1.0 s, stagger .12 | lane switch: rows crossfade 200 ms + x 12 → 0 |

**Acceptance:** `section#model[data-active-stage]` walks 1 → 7 in order at 1440 **and at 390**
with motion (v1 kept "all" on phones; v2 animates phones too), back down on scroll up; `all`
under reduced motion or without JS; `[data-testid="model-tower"]` moves to the figure wrapper
(`.figure-art[data-figure="storeys"]`), 8 step groups; compare has 4 rows and both lanes readable
at 320; Fig 1 `line ends: 0`; no `.pin-spacer`.

### 7.9 `#cases` Project gallery (WS-C)

**Content:** h2 and lead (v1 verbatim); filters (v1: All, Current mandates, Signature cases, Sales
results); count line "Showing N projects"; 19 projects (§ 8.7) with the v1 facts; the viewer.

**Tile markup (contract):**

```html
<article class="case" id="case-amberstone" data-category="signature" data-slug="amberstone"
         data-type="desk" data-mesh="dark" style="--c: 7; --r: 4; --c-f: 12; --r-f: 2; --cm: 2; --rm: 3">
  <div class="case__visual" data-mesh="dark" aria-hidden="true">
    <img class="case__maquette" src="assets/figures/type-desk-dark.svg" width="480" height="360" alt="" loading="lazy" decoding="async">
  </div>
  <!-- @photo case-amberstone -->            <!-- build injects figure.case__media[data-slot] + <img> only if the file exists -->
  <div class="case__plate glass-plate">
    <p class="case__status"><time datetime="2025">2025</time><span class="chip">5 projects in 8 months</span></p>
    <h3 class="case__name"><button class="case__open" type="button" aria-haspopup="dialog" aria-controls="case-viewer">Amberstone</button></h3>
    <p class="case__outcome">₹360 Cr in 5 months</p>
    <div class="case__more"><div class="case__more-inner"><ul class="case__list">…facts…</ul></div></div>
  </div>
</article>
```

- `.case__open::after` stretches over the whole tile (one target, 44 px+). The tile has
  `--r` (tile radius) for P3.
- **Spans:** `--c/--r` = layout under "All"; `--c-f/--r-f` = layout under the tile's own filter;
  `--cm/--rm` = mobile (2-column grid). Values in § 8.7. CSS:
  `.cases__grid[data-filter="all"] .case { grid-column: span var(--c); grid-row: span var(--r); }`,
  `.cases__grid:not([data-filter="all"]) .case { grid-column: span var(--c-f); grid-row: span var(--r-f); }`,
  mobile uses `--cm/--rm`. These spans pack every view with no empty cell (checked in § 8.7).
- Plate: G3, bottom-left, inset `var(--space-md)`; name in Anek 600 at `--text-title` (XL tile
  `--text-figure-s`); outcome in Anek 600 (results tiles: `--text-section`, it is the picture);
  status chip only for real status ("Live" for current mandates, the Amberstone tag); legacy
  "Legacy client" becomes plain text in the status line (AUDIT T6).
- `.case__more` collapsed by `grid-template-rows: 0fr` with `overflow: clip` (still in the
  accessibility tree, no focusables inside); desktop hover/focus-within expands it to `1fr`
  (W9, 300 ms); never expanded on touch (the viewer shows details). JS off: expanded.
- Signature tiles: `data-mesh="dark"` with the `-dark` maquettes, on-navy text in a G5-style plate.
- Legacy tiles (Elements, Olympia Group, Artha & Axiom): "strip" tiles, 1 row, wordmark W2 + year,
  no maquette (they are names only in CONTENT.md). HomeBee: resort maquette.

**Filters:** `div.cases__filters[role="group"][aria-label="Filter projects"]` of
`button.filter[aria-pressed]` with the W6 indicator; on click: `Flip.getState(tiles)` → set
`data-filter` on the grid and `hidden` on non-matching tiles → `Flip.from(state, { duration: .6,
ease: "power3.inOut", absolute: true, scale: true, onEnter: el => fromTo(opacity 0, scale .92 →
1), onLeave: el => to(opacity 0, scale .92) })` → update the count → `motion.refresh()`. Under
reduced motion: instant. Legacy tiles only under All (v1 rule).

**Viewer (lightbox):** `dialog#case-viewer.viewer[aria-labelledby="viewer-title"][data-testid="case-viewer"]`
(one dialog for all tiles):
- Layout desktop: 2 panes in a 1080 px max frame: stage (mesh + maquette at 100 %, or the photo)
  left 7/12; info right 5/12 in a G2 panel: status, `h2#viewer-title.viewer__title[tabindex="-1"]`,
  outcome, facts (cloned from the tile's `.case__more`), location/type `dl`. Controls: close
  (`x`, 44 px, `data-testid="viewer-close"`), prev/next (`chevron-left/right`, 48 px,
  `data-testid="viewer-prev"/"viewer-next"`), counter `p.viewer__count[data-testid="viewer-count"]`
  "3 of 19" (counts the tiles visible under the current filter). Mobile: full-screen sheet; stage
  on top (4:3), info below (scrollable), controls in a bottom bar above the safe area (thumb zone).
- Behaviour (`cases.js`): open with `showModal()`; Flip from the tile's `.case__visual` to the
  viewer stage (W8, .55 s `power3.inOut`; backdrop blur 8 px + scrim fade .3 s); focus moves to
  `#viewer-title`; `ArrowLeft/ArrowRight` prev/next (wrap), `Home/End` first/last, `Escape`
  closes (native); body scroll locked; close returns focus to the tile's button and Flips back to
  the tile if it is in view (otherwise fades). Prev/next: the outgoing slide `xPercent ∓18,
  autoAlpha 0` (.25 s `power2.in`), the incoming from `xPercent ±18, scale .94, autoAlpha 0` to
  rest (`x` .5 s `back.out(1.2)`, scale .35 s, autoAlpha .25 s) (W7).
- **Swipe (mobile and touch screens):** GSAP Observer on the stage (`type: "touch,pointer"`,
  `dragMinimum: 8`, `lockAxis: true`, `preventDefault` only on horizontal drags): during the drag
  the slide follows `x = deltaX * .6`; on release, next/prev if `|deltaX| > 80` or velocity
  `> 500 px/s`, else spring back (.4 s `back.out(1.7)`); vertical drags pass to the info pane.
  Swipe down by more than 120 px on the stage closes (mobile only).
- Reduced motion: no Flip, no slide; 150 ms crossfades; swipe still navigates.

| Motion | Trigger | Targets | Duration | Stagger | Mobile |
|---|---|---|---|---|---|
| tile reveal | grid in view (batch, per row) | P3 unmask; maquette `scale 1.12 → 1` | .9 s `expo.out` | .06 | P3 mobile |
| maquette parallax | tile transit | P4 on `.case__maquette`, amount 6 | scrub | | amount 3.6 |
| hover | fine pointer | tile lift; maquette `scale 1.03, y -4`; plate details expand | 700 ms / 300 ms | | none |
| filter | click | P12 Flip | .6 s `power3.inOut` | | same |
| viewer | open/close/nav | as above | as above | | swipe |

**Acceptance:** 19 `article.case` with h3 names; filter counts 19 / 7 / 3 / 5 with exactly one
`aria-pressed="true"` and the count announced; no empty grid cell in any view at 768, 1024, 1440;
every tile shows a designed visual with no photo files present (maquette or wordmark strip);
viewer opens from click, Enter and Space; keyboard nav, Escape, focus return; swipe left/right at
390 changes project; counter respects the filter; with a test photo dropped at
`assets/img/projects/natura.webp` and a rebuild, Natura's tile shows the photo and every other
tile is unchanged; no console errors (no runtime probing of missing files).

### 7.10 `#capital` Capital and funding support (WS-C)

**Content:** v1 verbatim (total, caption, ledger 6 rows, `--share`).

**Layout:** steel mesh sheet. Desktop split 5/7: left the total "₹365 Cr" at `--text-numeral`
(the section's one graphic numeral), label, the composition bar (6 segments by share, champagne
for the last, as v1) and the caption; right the ledger in a G2 glass card over the mesh, rows
64 px, bars steel on a paper-3 track, row hover: bar `scaleY 1.15` + row background steel-soft
(fine pointer). Mobile: total at 4.5rem, composition bar, then the ledger card full width with
rows restacked (v1).

| Motion | Trigger | Targets | Duration | Stagger | Mobile |
|---|---|---|---|---|---|
| total | in view | `countUp` | 1.0 s | | same |
| composition bar | in view | segments `scaleX 0 → 1` from left, sequential | .5 s each `power3.out` | .08 | same |
| ledger card | in view | P3 unmask | .9 s `expo.out` | | same |
| bars | card in view | `scaleX 0 → var(--share)` | .9 s `power3.out` | .08 | same |

**Acceptance:** v1 SEC-CAP list (six rows summing to 365, `--share`, bars at share under reduced
motion).

### 7.11 `#nri` NRI desk (WS-C)

**Content:** v1 verbatim.

**Layout:** figures row (4 across with vertical hairlines desktop, 2×2 mobile); desktop split
6/6: corridor diagram (in a bezel) + method bar left; tabs + offices right. Corridor: labels in
G3 plates (HTML overlay positioned in % over the SVG, so labels stay ≥ 14 px at every width),
desks ringed in champagne. Tabs: W6 indicator (fixes v1 tap width: each tab ≥ 48 px tall,
min-width 7rem). Offices: two bezel cards; mobile rail.

| Motion | Trigger | Targets | Duration | Stagger | Mobile |
|---|---|---|---|---|---|
| arcs | diagram in view | P9 DrawSVG (replaces v1 dashoffset) | 1.2 s `power2.inOut` | .1 | same |
| nodes | after each arc | `scale .6 → 1`, autoAlpha, `transform-origin` centre | .4 s `back.out(1.7)` | .1 | same |
| method bar | in view | segments `scaleX 0 → 1` | .5 s each | .12 | same |
| tabs | click/arrows | P11 indicator; panel chips P2 rise y 8 | .32 s / .3 s | .02 | same |

**Acceptance:** v1 SEC-NRI list; JS off: both panels visible, no element at opacity 0 (v1 ROB-01
lesson).

### 7.12 `#alliances` Hospitality and brand alliances (WS-D)

**Content:** v1 verbatim (12 brand names + notes, "+ 300 more", offers, statement, HomeBee).

**Layout:** champagne sheet. **Wordmark wall:** `ul.alliances__wall` of 12 brand cells (Taj,
Marriott International, Hyatt Hotels, Tonino Lamborghini, Louvre, Sarovar, Radisson, Wyndham,
Cygnett, Ramada, Sayaji, Best Western) in `repeat(4, minmax(0, 1fr))` on desktop (4×3), 3 columns
on tablet (3×4), 2 on mobile (2×6), followed by the "+ 300 more / At your disposal" cell as a
full-width strip (no orphan in any row). Each cell is a G3
glass plate (over the champagne mesh) with the brand set in its W style (§ 8.6) and the v1 note
line ("IHCL umbrella", "Branded living") in 14 px muted. v1 grouped lines ("Louvre, Sarovar,
Radisson") become separate cells; their grouping note is dropped (CONTENT.md gives no note for
them). **Offers strip:** one bezel with 4 items separated by vertical hairlines: "300+" Brands at
your disposal; "10" Brands for sale & leaseback; "Fractionals" Sell fractionals; "Branded real
estate" Sell branded real estate (figures at `--text-figure-s`, words in Anek 500 at the same size,
so no item looks empty). **Statement** "Name it: we will get it for you." at `--text-display-s`
with the Hallmark scroll pattern 2 clip wipe (scrubbed). **HomeBee:** G5 navy card (dark block in
a light section), 3 counts.

| Motion | Trigger | Targets | Duration | Stagger | Mobile |
|---|---|---|---|---|---|
| wall cells | in view (batch) | P2 rise y 16; wordmark colour ink-2 → ink | .6 s; colour .4 s | .04 (grid order) | same |
| statement | scrub `top 85%` → `top 45%` | `clip-path: inset(0 100% 0 0) → inset(0)` + `x -0.25em → 0` | scrub | | same |
| HomeBee | in view | P3 unmask + counts | .9 s | | same |
| cell hover | fine pointer | lift, wordmark ink | `--dur-tap` | | press |

**Acceptance:** no logos or images of brands; no middle dots; 12 brand cells + "+ 300 more";
HomeBee figures final in HTML; text contrast ≥ 4.5:1 on champagne.

### 7.13 `#testimonials` What developers say (new, placeholder, WS-D)

**Content:** h2 "What developers say about working with us." (**draft**); 10 sample quotes
(§ 8.4); visible note `p.testimonials__note` under the rows, 14 px on-navy-muted: "Sample quotes for layout review. They
will be replaced with testimonials approved by STORIES clients before launch." (client decision
§ 11; default shown).

**Markup:** the section and each card carry `data-placeholder`; an HTML comment at the top of the
partial (ADR-023):

```html
<!-- PLACEHOLDER CONTENT: 10 sample testimonials written for layout review (docs/V2-PLAN.md § 8.4).
     Replace every figure.quote with real, client-approved quotes before launch.
     `node build.mjs --release` fails while any [data-placeholder] remains. -->
<section id="testimonials" class="section testimonials" aria-labelledby="testimonials-title"
         data-ground="navy-mesh" data-module="testimonials" data-placeholder="testimonials">
  …
  <div class="marquee marquee--quotes" data-testid="quotes-row-1"> <ul class="marquee__track">
    <li><figure class="quote bezel bezel--navy" data-placeholder="testimonial">
      <blockquote class="quote__text"><p>“…”</p></blockquote>
      <figcaption class="quote__by"><span class="quote__role">Managing Director</span>, <span class="quote__org">villa developer, Chennai</span></figcaption>
    </figure></li> …
```

**Layout:** two rows (5 quotes each), row 1 left, row 2 right (`reverse`), 24 px gap; cards
`width: 24rem` desktop / `82vw` mobile (max 22rem), quote 18 px/1.55 on-navy, a `quote` icon
`.icon--lg` champagne top-left, attribution 14 px on-navy-muted bottom-aligned (Hallmark finish:
testimonials attribution bottom-aligned). No avatars, no names, no stars. Edge fades in navy. One
pause button for both rows `button.marquee__toggle[data-testid="quotes-toggle"]` "Pause quotes" /
"Play quotes".

| Motion | Trigger | Targets | Duration | Mobile |
|---|---|---|---|---|
| rows | always (CSS), P7 | `--marquee-dur: 80s` row 1, `95s` row 2 (reverse) | linear | 60 s / 70 s; touch hold pauses both |
| section enter | in view | rows `x ±60 → 0`, autoAlpha (row 1 from right, row 2 from left) | .9 s `expo.out` | same |
| card hover | fine pointer | bezel wash (W4), lift | 300/500 ms | none |

Reduced motion: copies hidden; each row becomes a horizontal snap rail (static) with scroll
buttons. **Acceptance:** 10 unique quotes exposed to assistive tech (copies `aria-hidden`); both
rows pause on hover, focus-within, touch hold, toggle and off-screen; build prints the placeholder
warning; `--release` exits 1; no claim that contradicts CONTENT.md figures.

### 7.14 `#why` Benefits statement (WS-D)

**Content:** v1 verbatim. **Layout:** statement at `--text-display-s` columns 1-10 with the v1
word highlight (P10); benefits: desktop a 4×2 grid whose eighth cell is a bezel holding the
primary CTA "Work with us" (a real action, so the last row has no orphan or filler); tablet 2×4;
mobile a rail of the 7 benefits with the CTA below it. Icons `.icon--xl` in rings.

| Motion | Trigger | Targets | Duration | Mobile |
|---|---|---|---|---|
| statement | scrub (v1) | P10 | scrub | same |
| benefits | in view | P2 rise; ring pop | .6 s, stagger .05 | rail x 32 → 0 |

**Acceptance:** v1 SEC-WHY list; 7 benefits; statement ink after scroll; CTA cell links
`#contact`.

### 7.15 `#team` The enablers (WS-D)

**Content:** v1 verbatim (9 people). **No initials discs** (AUDIT T7).

**Layout:** "credits": two groups (h3 "Leadership (CxOs)", "Middle management"); each member a
row: name (Anek 500 at `--text-title`), role (ink-2), years set large at the row end
(`--text-figure-s`, tabular, "20+ yrs"). Desktop: the two groups side by side (7/5 columns),
rows with hairlines, row hover: background steel-soft wash slides in (`scaleX 0 → 1` pseudo, 300 ms)
and the years figure turns steel. Mobile: compact rows (name + role left, years right), 9 rows
≈ 1 screen.

| Motion | Trigger | Targets | Duration | Stagger | Mobile |
|---|---|---|---|---|---|
| rows | in view (batch) | P2 rise y 12; hairline `scaleX 0 → 1` | .5 s | .04 | same |
| years | row in view | `countUp` on the number part (`data-count="20" data-suffix="+ yrs"`) | .8 s | | same |

**Acceptance:** 5 + 4 members with exact names, roles and years; no portrait slots; years final
in HTML.

### 7.16 `#faq` Questions developers ask us (WS-D)

**Content:** h2, lead and the two actions (v1 verbatim); **13 questions in 3 groups** (§ 8.5):
the 7 CONTENT.md questions verbatim + 6 new ones answered from CONTENT.md facts.

**Layout (W1 + W2 + W3):** desktop: intro columns 1-4 `position: sticky; top: calc(var(--header-h)
+ var(--space-xl))` with h2, lead, actions and the group chips (`nav.faq__groups[aria-label="FAQ
topics"]` of 3 links to `#faq-mandates`, `#faq-sales`, `#faq-capital`, W6 indicator following the
group in view via scroll-spy); groups columns 6-12, each `div.faq__group#faq-<id>` with `h3` and
its `details.faq__item`s: summary row ≥ 64 px with `span.faq__num` ("Q1" … "Q13", Figtree 600 14 px
muted, not tracked), question (Figtree 600, 18 px), and the 36 px plus/minus ring at the end.
Mobile: h2, lead, actions; the chip row sticks under the top bar (`top: calc(var(--header-h) +
var(--space-xs))`, G1 strong, horizontally scrollable) while the groups scroll.

**Height animation:** each `details` holds `div.faq__answer > div.faq__answer-inner`. Progressive:
where `::details-content` and `interpolate-size` are supported (feature-detect
`CSS.supports("interpolate-size: allow-keywords")`), CSS animates `block-size` of
`::details-content` (allowed: it is the browser's own disclosure animation, `--dur-long`
`--ease-in-out`). Elsewhere (`faq.js`): intercept the summary click, set `data-state="opening"`,
animate the wrapper from `grid-template-rows: 0fr` to `1fr` (Hallmark microinteractions' tab-height
recipe) over 420 ms `--ease-in-out` with the inner content `opacity 0 → 1, y -6 → 0`, then set
`open`; closing reverses (exit at 65 %: 280 ms) and removes `open` at the end. Keyboard (Enter/
Space on summary) goes through the same path. Without JS: native details, no animation. Reduced
motion: instant, opacity 150 ms. After each toggle: `motion.refresh()`.

| Motion | Trigger | Targets | Duration | Mobile |
|---|---|---|---|---|
| groups | in view (batch) | P2 rise per item | .5 s, stagger .04 | same |
| toggle | summary | height 0fr ↔ 1fr, icon rotate 0 ↔ 45° (`--ease-spring` 150 ms) | 420 / 280 ms | same |
| chips | group in view | P11 indicator | .32 s | sticky chip row, same |

**Acceptance:** 13 `details.faq__item`, first open, grouped 5 / 4 / 4; the "Q1" numbers are text
in `span.faq__num[aria-hidden="true"]`, so screen readers read only the question; answers of the
7 originals verbatim; new answers use only CONTENT.md facts (Integration checks each sentence
against its source line in § 8.5); toggles by click, Enter, Space; no element at opacity 0 without
JS.

### 7.17 `#contact` Let's write your project's next story (WS-D)

**Content and behaviour:** v1 verbatim (form, validation, WhatsApp/mailto composition, interest
preselect). **Layout:** mesh sheet; desktop split 5/7: head + G2 direct card (liquid) 1-5, form in
a bezel 6-12 (fields 2 columns as v1). **Mobile (thumb zone):** head, then a row of three 56 px
quick-action buttons (Call, WhatsApp, Email; icon + label; `data-testid="quick-call"`,
`"quick-whatsapp"`, `"quick-email"`; hidden from 64rem) right under the lead, then the form (one
column, 52 px inputs, submit full width), then the direct card with the address.

| Motion | Trigger | Targets | Duration | Mobile |
|---|---|---|---|---|
| form bezel, card | in view | P3 unmask | .9 s, stagger .1 | same |
| fields | in view | P2 rise y 12 | .5 s, stagger .04 | same |
| result | valid submit | v1 (y 8 → 0, autoAlpha) | .3 s | same |
| submit press | press | `--mi-press` | tokens | same |

**Acceptance:** all v1 FORM tests still pass unchanged (ids, texts, hrefs); quick actions have
the same hrefs as the direct card.

### 7.18 Footer (WS-D)

Navy mast. Row 1: star mark (`stories-mark.png`, 48 px) + live-text wordmark "STORIES" (W1, on-navy)
and "Realty" (champagne) + tagline (v1); the v1 raster logo on a white tile is removed (AUDIT T13;
the `source-1.webp` alt text moves to nothing: the live text says it). Row 2: three link columns
(§ 2.2). Row 3: locations. Row 4: legal lines (v1) + "Illustrations: built with the Anatomy kit
(MIT). Components adapted from Watermelon UI (MIT)." (short credits line; full list in
`ATTRIBUTIONS.md`). Row 5: the giant sign-off wordmark (W12), `aria-hidden="true"`.

| Motion | Trigger | Targets | Duration |
|---|---|---|---|
| sign-off | footer in view | P3 unmask from bottom + y 20 → 0 | 1.0 s `expo.out` |
| columns | in view | P2 rise | .5 s, stagger .05 |

**Acceptance:** legal line exact; no social links; Careers → `#contact`; last line above the dock
at 320 to 768; the footer test's logo check moves to the star mark (V2-TEST-NOTES).

### 7.19 Liquid glass (WS-D)

ADR-007 unchanged in policy: two `Container`s on `[data-liquid="hero-panel"]` (now the hero's
floating card 1, over the stage well and the figure image: static after the entrance) and
`[data-liquid="contact-card"]`. Check html2canvas renders the stage's `<img>` of an SVG (same
origin; it does) and the mesh gradients; keep the FIX-PLAN § 5 scroll gating. The hero card moves
during the scroll-out parallax: **disable the scroll-out tween on card 1 while
`html[data-liquid-state="on"]`** (refraction samples a static snapshot; a moving panel would show
it sliding), keep it for card 2.

---

## 8. Content

### 8.1 About copy (**draft copy for client approval**, grounded in CONTENT.md §§ 1, 2, 4, 6, 16)

- **h2:** "One accountable team for your project's revenue."
- **Lead:** "STORIES Realty is India's premium real estate professional services firm, based in
  Bengaluru. We work for developers, not alongside them: we build and run the sales engine, from
  product and pricing to the final collection."
- **Our mission (draft):** "To give every developer one accountable team that turns a project
  into a story buyers believe in, and that story into revenue, month after month."
- **Our vision (draft):** "A market where projects are positioned, not pushed: where every launch
  builds a community and every developer builds a brand that lasts."
- **What is a mandate?** "A mandate is an agreement under which we take ownership of your
  project's monthly revenue targets, agreed with you, and run the work that delivers them:"
  then the numbered inline list "positioning, pricing and the sales roadmap; brand GTM and lead
  generation; salesforce hiring and coaching; channel partner and NRI activation; CRM and
  stage-wise collections." + link "See a mandate, step by step" (`#mandate`). (FAQ "What does a
  STORIES mandate include?", reworded only to define the word.)
- **Not a brokerage:** "We are a professional services firm. We work as an extension of your
  brand, not as a parallel seller. Without a mandate, we still structure, recruit, train and coach
  your in-house team." (FAQ "Are you a brokerage?" + "without an exclusive mandate".)
- **Numbers (h3 "STORIES in numbers", 8 figures, v1 ticker labels):** ₹1,000+ Cr "Every year,
  2023 to 2025"; ₹100 Cr "Monthly streak, 4 months"; 10+ "Geographies"; 1/60 "Selective hiring";
  5,000+ "Channel partners"; ₹250 Cr "NRI revenues, 2 years"; 300+ "Hospitality brands"; 20+ yrs
  "Leadership experience".
- **Why STORIES is different (h3), 4 items** (CONTENT.md § 6 comparison, § 3, § 10, § 13):
  1. `user-check` "One owner" / "Single-point accountability against monthly revenue targets."
  2. `scale` "Advisory selling" / "Knowledge-driven, non-intrusive luxury selling, never pushy."
  3. `graduation-cap` "One in sixty" / "We hire 1 in 60 applicants and coach them to an
     ultra-luxury standard."
  4. `landmark` "Capital and brands" / "₹365 Cr of funding facilitated and 300+ hospitality brands
     at your disposal."

### 8.2 Mandate steps (Fig 2 captions; h3 **draft** labels, bodies from CONTENT.md)

| # | `data-label` | h3 | Body (source) |
|---|---|---|---|
| 0 | Agreement | One agreement, one owner | "We agree monthly revenue targets with you and take ownership of them." (FAQ mandate) |
| 1 | Position | Position and price | "Product development, pricing strategy, benchmarking, phased price appreciation and a sales roadmap built around your project's positioning." (§ 4.1) |
| 2 | Launch | Launch and generate | "A synchronised brand GTM, then the right audience found with data and advanced technology. We never stop until CPLs improve." (§ 4.2, 4.3) |
| 3 | Salesforce | Hire and coach | "We hire just 1 in 60 applicants, then deploy, coach and rehearse every sales flow until it closes." (§ 3.2) |
| 4 | Partners | Activate partners | "5,000+ active channel partners, NRI roadshows across 7 countries, and hospitality brand alliances." (§ 4.4, 4.9, § 13) |
| 5 | Collect | Collect | "A dedicated CRM desk handles bank APFs and stage-wise collections, with a simple, precise MIS." (§ 4.8, § 6) |
| 6 | Report | Report to one owner | "Transparent dashboards for leads, CPLs, site visits, bookings and collections. You always know where your revenue stands." (FAQ performance) |

### 8.3 Model steps (Fig 1 captions)

Step 0: h3 "An empty site" + "Every mandate starts before the first brochure is printed." (**draft**).
Steps 1 to 7: v1 stage names and descriptions verbatim (Position / Story, product & pricing; Launch /
Synchronised brand GTM; Generate / High-intent leads, lower CPLs; Activate / CPs, NRI & alliances;
Convert / Coached, classy selling; Collect / CRM, APFs & stage-wise MIS; Advocate / Communities &
referrals), each with `data-label` = the name.

### 8.4 Testimonials (**PLACEHOLDER / SAMPLE CONTENT**, replace before launch, ADR-023)

Rules used: no names of people, no real company names, attribution by role, company type and city;
no attribution that maps one-to-one to a client named in CONTENT.md (for example no "senior-living
developer, Pune"); no numbers except STORIES' own published figures; nothing contradicting
CONTENT.md.

| # | Theme | Quote | Attribution |
|---|---|---|---|
| 1 | Founder | “Sudeep reads a site the way a buyer will. He told us what our project's story was before we had printed a single brochure.” | Founder, residential developer, Bengaluru |
| 2 | Mandate model | “Ads, brokers and the CRM vendor used to point at each other. Under the mandate there was one owner and one monthly number.” | Managing Director, villa developer, Chennai |
| 3 | Salesforce | “They hire one in sixty, and it shows in the sales gallery. Our walk-throughs started to sound like advice, not a pitch.” | Director, residential developer, Hyderabad |
| 4 | Mission | “STORIES talks about communities, not inventory. That changed how our buyers talked about us.” | Promoter, plotted-development company, Mysuru |
| 5 | NRI | “Three months of preparation, one month of roadshows. The NRI desk came back with conversations our team could close from Bengaluru.” | Head of Sales, residential developer, Bengaluru |
| 6 | Collections | “The stage-wise MIS was the first collections report our construction team actually waited for.” | Chief Financial Officer, apartment developer, Pune |
| 7 | Channel partners | “Our channel partners had gone quiet. STORIES brought them back to the site with a plan for every week.” | Director, villa developer, Bengaluru |
| 8 | Funding | “They knew which financial partners fit our project, and they prepared us for every meeting.” | Managing Partner, real estate developer, Chennai |
| 9 | Alliances | “We asked about a hotel brand for the clubhouse. Within weeks we were sitting with operators.” | Founder, resort-residence developer, Goa |
| 10 | Consulting | “We kept our in-house team. STORIES trained, coached and monitored them until they were hitting their monthly targets.” | Sales Director, residential developer, Coimbatore |

### 8.5 FAQ (13 questions, 3 groups)

Group `faq-mandates` h3 "Mandates and the model":
1. What does a STORIES mandate include? (CONTENT.md verbatim)
2. Are you a brokerage? (verbatim)
3. Can you work with us without an exclusive mandate? (verbatim)
4. **New:** "What is the STORIES Model?" A: "Seven stages run against monthly targets that we set
   with you: Position (story, product and pricing), Launch (a synchronised brand GTM), Generate
   (high-intent leads, lower CPLs), Activate (CPs, NRI and alliances), Convert (coached, classy
   selling), Collect (CRM, APFs and stage-wise MIS) and Advocate (communities and referrals)."
   (§ 6)
5. How do you track performance? (verbatim)

Group `faq-sales` h3 "Sales, teams and reach":
6. Which cities and project types do you cover? (verbatim)
7. **New:** "How do you hire and train sales teams?" A: "We hire just 1 in 60 applicants, then
   deploy, coach and rehearse every sales flow until it closes. Our enablers team recruits, refines
   and strengthens the salesforce across every project site and coaches it to an ultra-luxury
   standard." (§ 3, § 15)
8. **New:** "How does your NRI desk work?" A: "Three months to prepare, one month to execute.
   Focused campaigns, roadshows and on-ground offices in Dubai and Kuala Lumpur build trust with
   the Indian diaspora across 7 countries and 30+ USA cities. NRI revenues reached ₹250 Cr over two
   years." (§ 12, § 4.4)
9. **New:** "How large is your channel partner network?" A: "We give you access to 5,000+ active
   channel partners across Pune, Mumbai and Bengaluru, driving real footfall to your project."
   (§ 4.9)

Group `faq-capital` h3 "Capital, brands and beyond":
10. Can you bring a hotel brand to our project? (verbatim)
11. Do you help raise funding? (verbatim)
12. **New:** "Do you manage properties after the sale?" A: "Yes. Through HomeBee Stays we run
    property and asset management: 45,000 guests hosted, 18 resorts managed and 21+ OTAs
    integrated, on simple tech with SOP-trained teams and 5-star reviews. A dedicated CRM desk
    handles bank APFs and collections." (§ 4.8, § 13)
13. **New:** "Can you build our brand and website?" A: "Yes. Our new practices cover digital
    transformation, AI integrations, branding and website creation, online product launches,
    hospitality marketing, and destination, escape and retreat marketing." (§ 5)

### 8.6 Wordmarks

**Proof marquee (22, order as listed; style):** Sterlitee Regal Park (W2), Endeavour Evara (W1),
Cradle of Life (W4), Earth Aroma (W3), Swasya Living (W2), Sanghavi Eshan (W1), Pura Vida Villas
(W4), Amberstone (W1), Taj Skyview (W2), Lamborghini Residences (W3), Geethanjali Urban X (W2),
Natura Atavi (W4), Makuta (W1), Vibez Estates (W3), Lifestyle Housing (W2), Elements (W1), Olympia
Group (W4), Artha & Axiom (W2), HomeBee Stays (W3), Soulstreet by Navavedam (W4), Parisara Builders
(W1), Kaira Inner Circle (W2). (All from CONTENT.md §§ 7 to 10; ITC is not listed here because
"Storii by ITC" is a brand partnership, shown in the ledger.)

**Alliances wall (12 + strip):** Taj (W1, note "IHCL umbrella"), Marriott International (W2),
Hyatt Hotels (W4), Tonino Lamborghini (W3, note "Branded living"), Louvre (W1), Sarovar (W2),
Radisson (W3), Wyndham (W4), Cygnett (W1), Ramada (W2), Sayaji (W4), Best Western (W3); strip
"+ 300 more" / "At your disposal".

**Founder associations (W4 ruled, stacked):** CBRE, Puravankara, Taj, IL&FS, Cushman & Wakefield,
Axiom Estates, DLF, Lamborghini.

### 8.7 Gallery slot table (19 projects; spans; optional photos)

Spans: `c×r` under All (12 columns, row unit `--bento-row`), `c×r` under the tile's own filter,
mobile `c×r` (2 columns, row unit 7.5rem). Packing check: All rows: [7×4 | 5×2 + 5×2] = band 1;
[4+4+4]×2; [6+3+3]×2; [3+3+3+3]×2; [4+4+4]×2; [4+4+4]×1 → 19 tiles, no holes. Current (7):
[6+6]×2, [4+4+4]×2, [6+6]×2. Signature (3): [12]×2, [6+6]×2. Results (5): [6+6]×2, [4+4+4]×2.
Under 64rem (mobile and tablet) the grid has 2 columns (row unit 7.5rem, 9rem from 48rem), no
`dense` flow (visual order = DOM order): Amberstone 2×3; Taj, Lambo 2×2 each; 12 standard tiles
1×2 (rows 4 to 9 of pairs: Geethanjali, Natura, Makuta, Sterlitee, Cradle, Endeavour, Earth,
Swasya, Sanghavi, Pura Vida, Vibez, Lifestyle); HomeBee 2×2; Elements 1×1 + Olympia 1×1; Artha &
Axiom 2×1. No holes. The table encodes that. In filtered views under 64rem, `cases.js` sets
`data-lead` on the first visible tile when the visible count is odd (current 7, results 5), and
`.case[data-lead]` spans 2×2, so filtered views have no hole either.

Optional photo (build-time, only if the file exists): `assets/img/projects/<slug>.webp`,
**1600×1200 (4:3)**, subject centred (tiles crop with `object-fit: cover`), ≤ 250 KB; the alt text
below is used as written. Without the file nothing is emitted and the maquette tile is the design.

| # | slug | Project | Filter | Typology / maquette | Mesh | All | Filter | Mobile | Plate facts (CONTENT.md) | Photo alt (if supplied) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `amberstone` | Amberstone | signature | desk (dark) | dark | 7×4 | 12×2 | 2×3 | 2025 · "5 projects in 8 months" · ₹360 Cr in 5 months | Amberstone project by its developer, the site STORIES sold ₹360 Cr of in 5 months |
| 2 | `taj-skyview` | Taj Skyview | signature | branded (dark) | dark | 5×2 | 6×2 | 2×2 | 2024 · branded residence concept | Taj Skyview branded residences, exterior view |
| 3 | `lamborghini-residences` | Lamborghini Residences | signature | branded (dark) | dark | 5×2 | 6×2 | 2×2 | 2024 · ultra-luxury inventory | Lamborghini Residences, exterior view |
| 4 | `geethanjali-urban-x` | Geethanjali Urban X | results | villa | villa | 4×2 | 6×2 | 1×2 | Sold out · 140 villas and Block A's 60 apartments | Geethanjali Urban X villas and Block A apartments |
| 5 | `natura` | Natura | results | villa | villa | 4×2 | 6×2 | 1×2 | 221 villas · team of just 6 | Villas at Natura Atavi |
| 6 | `makuta` | Makuta | results | pavilion | pavilion | 4×2 | 4×2 | 1×2 | 20% at launch · experience centre | Makuta experience centre |
| 7 | `sterlitee-regal-park` | Sterlitee Regal Park | current | villa | villa | 6×2 | 6×2 | 1×2 | Live · Villa project · Electronic City | Sterlitee Regal Park villas, Electronic City |
| 8 | `cradle-of-life` | Cradle of Life | current | senior | senior | 3×2 | 6×2 | 1×2 | Live · Senior living · Talegaon, Pune | Cradle of Life senior living, Talegaon |
| 9 | `endeavour-groups` | Endeavour Groups (Endeavour Evara) | current | desk | desk | 3×2 | 4×2 | 1×2 | Live · Electronic City Phase I, Bengaluru | Endeavour Evara, Electronic City Phase I |
| 10 | `earth-aroma` | Earth Aroma | current | plots | plots | 3×2 | 4×2 | 1×2 | Live · Villa plots | Earth Aroma villa plots |
| 11 | `swasya-living` | Swasya Living | current | desk | desk | 3×2 | 4×2 | 1×2 | Live · Sales & funding support | Swasya Living project |
| 12 | `sanghavi-eshan` | Sanghavi Eshan | current | desk | desk | 3×2 | 6×2 | 1×2 | Live · Sales & marketing mandate | Sanghavi Eshan project |
| 13 | `pura-vida-villas` | Pura Vida Villas | current | villa | villa | 3×2 | 6×2 | 1×2 | Live · Villa project | Pura Vida Villas |
| 14 | `vibez-estates` | Vibez Estates | results | desk | desk | 4×2 | 4×2 | 1×2 | 2024 · 3 projects launched in quick succession | Vibez Estates project |
| 15 | `lifestyle-housing` | Lifestyle Housing | results | desk | desk | 4×2 | 4×2 | 1×2 | 2024 · positioning strategy | Lifestyle Housing project |
| 16 | `homebee-stays` | HomeBee Stays | legacy | resort | resort | 4×2 | (All only) | 2×2 | 2022 · 45,000 guests across 18 resorts | A HomeBee Stays resort |
| 17 | `elements` | Elements | legacy | none (strip) | desk | 4×1 | (All only) | 1×1 strip | 2025 · award-winning brand positioning | Elements project |
| 18 | `olympia-group` | Olympia Group | legacy | none (strip) | desk | 4×1 | (All only) | 1×1 strip | 2008 · award-winning brand positioning | Olympia Group project |
| 19 | `artha-axiom` | Artha & Axiom | legacy | none (strip) | desk | 4×1 | (All only) | 2×1 strip | 2014 · positioning strategy | Artha & Axiom project |

(The `·` above is table shorthand only; visible plate text uses separate elements, never a
middle-dot string.)

DOM order = table order (bands pack in this order). Check the "All" band arithmetic once more in
Integration with the browser's grid inspector at 1024 and 1440; if a hole appears, adjust spans in
the partial, not the CSS.

**Other photo slots (same build-time mechanism):** `founder-portrait` →
`assets/img/photos/sudeep-swaroop-800.webp` (800×1000, 4:5; alt "Sudeep Swaroop, founder and CEO of
STORIES Realty"); `hero-photo` → `assets/img/photos/hero-1920.webp` (1920×2400, 4:5; alt to be
written with the photo). All three kinds live in `src/photo-slots.json` (§ 10 F0.1).

---

## 9. Global acceptance criteria (Integration verifies all)

- [ ] `node build.mjs` exits 0 (placeholder warning printed); `node build.mjs --check` exits 0;
      `node build.mjs --release` exits 1 while testimonials are placeholders (expected; recorded).
- [ ] `node tools/figures/build.mjs --check` exits 0; `--audit` prints `audit passed` for Fig 1 and
      Fig 2; `anatomy/scripts/lines.mjs` prints `line ends: 0` on all 3 figure previews and the 7
      maquette previews.
- [ ] No horizontal scroll at 320, 360, 390, 414, 768, 1024, 1280, 1440, 1920, 2560 and both
      landscape phones.
- [ ] Hallmark sloplint: 0 FAIL; every REFLEX fixed or waived in the stamp (§ 3.10).
- [ ] taste copy-lint 0 FAIL; taste consistency at 1440 and 390: no `no-visual`, `text-only`,
      `empty-area`, `marquee`, `card-family` or `nav-covers` FAIL; remaining FAILs triaged and
      waived with reasons in `.taste-skill/waivers.json`-style notes in the Integration report (the
      checker's service rules forbid scroll-linked motion and phone numbers; those are client
      requirements and are waived on the record).
- [ ] Every section at 390 and 1440 has a picture or a moving element in its first screen.
- [ ] Mobile page ≤ 32 screens at 390x844; no section over 4.5 screens.
- [ ] Motion on: after a full scroll, nothing left at opacity < 1 or with a leftover transform
      outside running loops; sticky figures end on their last step; stacked cards end readable.
- [ ] Reduced motion: no running animation, figures finished, all captions visible, marquees
      static, `data-active-stage="all"`, `data-active-step="all"`.
- [ ] JS off: all text visible, figures finished, gallery details expanded, FAQ native.
- [ ] Zero console errors or page errors at load, after a full scroll, after opening and swiping
      the viewer and after toggling FAQ items (liquid-glass `console.log` allowed).
- [ ] Performance (ADR-011 as amended by ADR-021): initial JS ≤ 100 KB gzip (vendor ≤ 67, own
      ≤ 33), CSS ≤ 40 KB gzip, HTML ≤ 95 KB gzip, first-load images ≤ 200 KB, requests ≤ 18 at
      390 before scrolling, CLS ≤ 0.05, Lighthouse mobile Performance ≥ 85 (was 90; the inline
      figures cost parse time), A11y ≥ 95.
- [ ] Contrast AA everywhere (§ 3.1 values; muted never on paper-3).
- [ ] Copy: no dashes, arrows, bracket placeholders, middle-dot strings (legal line excepted);
      drafts marked `data-draft`; placeholders marked `data-placeholder`.
- [ ] `ATTRIBUTIONS.md` lists Watermelon UI, Anatomy, GSAP, Lucide, liquid-glass-js, html2canvas,
      Anek Latin, Figtree.

---

## 10. Task breakdown

Schedule: **F0** (one developer, about half a day) → **WS-A, WS-B, WS-C, WS-D in parallel** →
**I** (integration and tests). File ownership is exclusive; a needed change in someone else's
file goes to "Requests for Integration" (HANDOFF § 2 rule), using a section-scoped custom property
meanwhile.

Every task's Definition of Done is HANDOFF § 7, plus: the section checked at 390 and 1440 with
motion, reduced motion and JS off; its motion rows in § 7 implemented with the listed values;
`node build.mjs` passes.

### F0 · Foundation (one developer, first; blocks the four workstreams)

**Owns:** `build.mjs`, `src/index.template.html`, `src/photo-slots.json` (new),
`css/tokens.css`, `css/base.css`, `css/layout.css`, `css/components.css`, `css/utilities.css`,
`js/main.js`, `js/core/env.js`, `js/core/motion.js`, `js/core/ui.js` (new), `js/core/dom.js`,
`assets/vendor/` (adds only), `assets/icons/sprite.svg`, `ATTRIBUTIONS.md` (new), stubs of every
new file in § 10 A to D, `docs/HANDOFF.md` (v2 delta section only).

- [ ] **F0.1 build.mjs.** SECTIONS = `home proof about mandate founder catalysts services model
      cases capital nri alliances testimonials why team faq contact` (+ footer); CSS order:
      tokens, base, layout, components, **figure**, chrome, the 17 section files + footer, liquid,
      utilities. Emit the Hallmark stamp block (all comment lines starting `/* Hallmark ·` at the
      top of `css/tokens.css`) as the **first lines of `css/site.css`**, before the first
      `/* ---- … ---- */` banner (fixes sloplint FAIL 20). Allow `core/ui.js` and `core/figure.js`
      in `ALLOWED_IMPORT` and bundle them after the other core files. **Vendor bundle:**
      concatenate, unmodified and in order, `gsap.min.js, ScrollTrigger.min.js, SplitText.min.js,
      Flip.min.js, Observer.min.js, DrawSVGPlugin.min.js` into generated `js/vendor.js` (one
      deferred request; licence banners kept). **Photo slots:** replace each
      `<!-- @photo <slot> -->` marker with the markup from `src/photo-slots.json` (`{ "case-natura":
      { "file": "assets/img/projects/natura.webp", "width": 1600, "height": 1200, "alt": "…",
      "sizes": "…", "class": "case__media" } }`) **only if the file exists**, else with nothing;
      when injected, also add `has-photo` to the closest `[data-slot-host]` ancestor via a
      `data-has-photo` attribute on the marker's parent (implementation: the marker sits inside
      the host; build adds the attribute by string replace on the host's opening tag, which carries
      `data-slot-host`). Fill the JSON with all 21 slots of § 8.7. **Placeholders:** count
      `data-placeholder` in the output; print `PLACEHOLDER: N elements (testimonials). Replace
      before launch.`; `--release` exits 1 when N > 0. **Lint additions:** each
      `<!-- @include figures/*.html -->` exists; `data-draft` count printed; existing lint kept.
- [ ] **F0.2 Template.** Includes in § 2.1 order; `<script defer src="js/vendor.js">` replaces the
      three vendor tags; `theme-color` `#f6f5f1`.
- [ ] **F0.3 Vendor.** Copy `Flip.min.js`, `Observer.min.js`, `DrawSVGPlugin.min.js` (3.15.1)
      from `scratchpad/gsap/package/dist/` into `assets/vendor/` unmodified; note in
      `ATTRIBUTIONS.md` (GSAP standard licence, all plugins free since 3.13).
- [ ] **F0.4 Tokens** (§ 3.1 to § 3.10): palette, tile tints, derived rgba, anatomy light + navy
      sets, type scale, rail/stage/bento tokens, glass and mesh tokens, micro-interaction tokens,
      shadows, the v2 stamp. Remove v1 marigold/peacock tokens (search the CSS for leftovers;
      sections are rewritten by their owners anyway).
- [ ] **F0.5 Shared CSS.** Grounds incl. `champagne`, `steel`, `navy-mesh`, `grid` (layout.css);
      glass G1 to G5 with fallbacks; `.bezel`, `.bezel--navy`; `.btn` v2 with press, lift and arrow
      nudge (§ 3.8); `.chip` v2; `.icon` sizes and `.icon-ring`; `.wordmark--caps/title/wide/ruled`;
      `.marquee` (track, copy, edge masks, paused state, toggle, reduced-motion static wrap);
      `.rail` (snap list, buttons, counter slot, JS-off plain scroll); `.stack` (P5 base);
      `.progress-ring`; `[data-mesh]` meshes; `.section-head` v2. Delete the v1 tower styles.
      Indicators visible at rest unless `html.js` (fixes FAIL 62); `.card` padding uses tokens (24a);
      tabular numerals on every figure class (F6); glass uses one edge treatment (F24).
- [ ] **F0.6 Core JS.** `env.mq` adds `desk`, `wide`, `mob`; `motion.js` registers Flip,
      Observer, DrawSVGPlugin, sets `ScrollTrigger.config({ ignoreMobileResize: true })`, and adds
      `rise`, `unmask`, `parallax`, `draw` (P2, P3, P4, P9) on top of `media`, `inView`, `countUp`,
      `refresh`, the automatic heading reveal and counters; `ui.js` exports `marquee`, `indicator`,
      `rail`, `stack` (P5, P7, P11 and the rail counter/buttons). `main.js` registry adds `about`,
      `mandate`, `founder`, `catalysts`, `alliances`, `testimonials`, `team` (keeps the rest);
      `js/core/figure.js` stub exporting `figure()` that leaves the static figure (WS-A replaces).
- [ ] **F0.7 Sprite.** Add the § 3.6 icons; keep the rest.
- [ ] **F0.8 Stubs.** `src/partials/{mandate,founder,testimonials}.html`, `src/partials/figures/{storeys,mandate}.html`
      (a placeholder `<svg>` with `role="img"`), `css/figure.css`, `css/sections/{mandate,founder,testimonials}.css`,
      `js/sections/{about,mandate,founder,catalysts,alliances,testimonials,team}.js`: section shell,
      h2 and an empty `init`. Remove `src/partials/shared/tower.html` from the hero include (WS-A
      deletes the file).
- [ ] **F0.9 `ATTRIBUTIONS.md`** at `stories-realty/`:
      Watermelon UI (Watermelon Platform Contributors, MIT, 2026, ui.watermelon.sh): list W1 to W14
      with source paths and what was adapted; Anatomy (MIT): kit vendored in `tools/figures/kit`,
      figures built with it; GSAP 3.15.1 (GreenSock standard licence; core, ScrollTrigger,
      SplitText, Flip, Observer, DrawSVGPlugin); Lucide (ISC); liquid-glass-js (MIT);
      html2canvas 1.4.1 (MIT); Anek Latin and Figtree (SIL OFL 1.1); 60fps.design (inspiration only,
      no code or assets).
- [ ] **F0.10 HANDOFF v2 delta.** A short section at the end of `docs/HANDOFF.md`: new ownership
      map (this § 10), new tokens and primitives with signatures, the photo-slot marker, the
      placeholder rule, the motion tiers, and "v1 Don'ts lifted by ADR-017".

**Acceptance (F0):** build, `--check` pass; sloplint FAIL 20, 24a, 62 cleared on the stub page;
`js/site.js` bundles `ui.js` and `figure.js`; `js/vendor.js` exists and GSAP plus the 5 plugins
are registered (`gsap.plugins` check in the console); every stub section renders its h2; a test
photo placed at `assets/img/projects/natura.webp` is injected on rebuild and removed again when the
file is deleted; `--release` fails with the stub testimonials marked; no token literal outside
`tokens.css` (`grep` from HANDOFF § 4).

### WS-A · Figures, model and mandate (one developer)

**Owns:** `tools/figures/**`, `assets/figures/**`, `src/partials/figures/**`,
`src/partials/model.html`, `src/partials/mandate.html`, `src/partials/shared/tower.html`
(delete), `css/figure.css`, `css/sections/model.css`, `css/sections/mandate.css`,
`js/core/figure.js`, `js/sections/model.js`, `js/sections/mandate.js`.

- [ ] **A1** Vendor the kit into `tools/figures/kit/` (unmodified, with its LICENSE); write
      `palette.mjs` (§ 3.1 anatomy sets) and the `build.mjs` CLI (`--only`, `--audit`, `--check`,
      `--preview` writing `tools/figures/out/*.html` with `pageHtml`).
- [ ] **A2** Fig 1 storeys (§ 6.3): truth table (7 stages, storeys), parts list written first
      (≥ 110), camera, geometry once, painter's order, step groups with `data-step`, `data-enter`,
      `data-m`, `data-lit-at`, `data-exit`; output the inline partial (navy set) and the hero still
      `storeys-finished.svg` (light, final pose, crane removed). Run `date` at start and per step;
      have a preview page within the first hour (skill workflow).
- [ ] **A3** Fig 2 mandate desk (§ 6.4) with tube conduits; `A.recorder`/`settle`/`auditOrExit`;
      `--audit` → `audit passed`.
- [ ] **A4** Maquettes ×7 + 2 dark variants (§ 6.6), standalone, transparent ground.
- [ ] **A5** `js/core/figure.js` (§ 6.5): timeline from data attributes, `goTo`, caption
      triggers per tier, readout, debounced live region, `data-active-*`, flow pause off-screen,
      reduced-motion/no-GSAP no-op, caption click scroll.
- [ ] **A6** `css/figure.css`: `.iso` token mapping to `--anatomy-*` (light) and `.iso--navy`;
      the kit's structural rules from `iso.css` rewritten with tokens (no literals), plate corners
      per § 6.2 (no uppercase, no mono), `.story` diptych (desktop, tablet, mobile stage),
      `.story__step` states, `.story__dots`, `.progress-ring` placement, reduced-motion and no-JS
      static layout, `data-flow` animation pause.
- [ ] **A7** `#model` (§ 7.8): partial, CSS, JS; comparison lanes and mobile lane toggle.
- [ ] **A8** `#mandate` (§ 7.4): partial (captions § 8.2), CSS, JS.
- [ ] **A9** Verification: captures at 1440 and 390 of each step (`anatomy/scripts/capture.mjs`
      or Playwright), 4x close-ups of junctions, `lines.mjs` = 0 on all previews, sizes within
      § 6.1 budgets; report numbers.

**Acceptance (WS-A):** § 7.4 and § 7.8 acceptance; § 6 budgets; Anatomy checks; the hero still
and 9 maquette files exist at the contracted paths and sizes; at 4x CPU throttle on 390 the figure
sections scroll without long frames over 50 ms.

### WS-B · Chrome, hero, proof, about, founder, catalysts (one developer)

**Owns:** `src/partials/{header,dock,sheet,hero,proof,about,founder,catalysts}.html`,
`css/chrome.css`, `css/sections/{hero,proof,about,founder,catalysts}.css`, `js/chrome/nav.js`,
`js/sections/{hero,proof,about,founder,catalysts}.js`.

- [ ] **B1** Chrome v2 (§ 7.0): pill + progress hairline, mobile top bar hide/show, dock label
      "Projects", 10-link sheet grid, P11 indicators, press tokens.
- [ ] **B2** Hero (§ 7.1): glass stage (W11) with `storeys-finished.svg` (until WS-A delivers it,
      use the v1 tower SVG copied inline as a temporary stand-in **inside the hero partial only**,
      removed before hand-off), two cards, entrance timeline, scroll-out parallax (card 1 static
      when liquid is on), magnetic CTA kept.
- [ ] **B3** Proof (§ 7.2): wordmark marquee with `ui.marquee`, toggle, reduced-motion grid.
- [ ] **B4** About (§ 7.3, copy § 8.1 with `data-draft`): bento, numbers, differentiators, mobile
      stack.
- [ ] **B5** Founder (§ 7.5): quote composition, associations, `@photo founder-portrait` marker
      inside a `data-slot-host`.
- [ ] **B6** Catalysts (§ 7.6): sticky head diptych, bezel cards, mobile stack.

**Acceptance (WS-B):** § 7.0 to § 7.3, § 7.5, § 7.6 acceptance lists; hero CTAs above the fold
at 320x568; no CLS from the top bar hiding.

### WS-C · Services, project gallery, capital, NRI (one developer)

**Owns:** `src/partials/{services,cases,capital,nri}.html`, `css/sections/{services,cases,capital,nri}.css`,
`js/sections/{services,cases,capital,nri}.js`.

- [ ] **C1** Services (§ 7.7): W10 glow tiles, icon rings, lead-strip draw, mobile rail with counter
      and buttons.
- [ ] **C2** Gallery (§ 7.9, table § 8.7): 19 tiles with spans, meshes, maquettes (use
      `assets/figures/type-*.svg`; until WS-A delivers them the tile shows its mesh + wordmark plate,
      which is already a complete design), `@photo` markers, plates, hover choreography (W9),
      reveal and parallax, filters with Flip and the W6 indicator.
- [ ] **C3** Viewer (§ 7.9): dialog, Flip open/close (W8), keyboard, counter, slides (W7), Observer
      swipe, scroll lock, focus management, reduced-motion crossfades.
- [ ] **C4** Capital (§ 7.10).
- [ ] **C5** NRI (§ 7.11): DrawSVG arcs, node pops, HTML label plates, W6 tabs, offices rail.

**Acceptance (WS-C):** § 7.7, § 7.9 to § 7.11 acceptance; no empty grid cell in any filter view;
viewer passes keyboard, swipe and focus-return checks; INP ≤ 200 ms on filter and viewer at 4x CPU.

### WS-D · Alliances, testimonials, why, team, FAQ, contact, footer, liquid glass (one developer)

**Owns:** `src/partials/{alliances,testimonials,why,team,faq,contact,footer}.html`,
`css/sections/{alliances,testimonials,why,team,faq,contact,footer}.css`, `css/liquid.css`,
`js/sections/{alliances,testimonials,why,team,faq,contact}.js`, `js/core/liquid.js`.

- [ ] **D1** Alliances (§ 7.12): wordmark wall, offers strip, scrubbed statement, HomeBee navy card.
- [ ] **D2** Testimonials (§ 7.13, copy § 8.4): placeholder markup and comment, two marquee rows,
      shared toggle, visible sample note, reduced-motion rails.
- [ ] **D3** Why (§ 7.14): statement, 4×2 grid with CTA cell, mobile rail.
- [ ] **D4** Team (§ 7.15): credits rows, years count, no initials.
- [ ] **D5** FAQ (§ 7.16, § 8.5): groups, sticky intro and chips, numbering, height animation with
      the progressive `::details-content` path and the JS grid-rows path.
- [ ] **D6** Contact (§ 7.17): layout, mobile quick actions; all v1 behaviour unchanged.
- [ ] **D7** Footer (§ 7.18): live-text wordmark, credits line, sign-off.
- [ ] **D8** Liquid glass (§ 7.19): retarget to the hero card 1 and contact card; G2 recipe; scroll
      gating kept; `data-liquid-state` contract kept.

**Acceptance (WS-D):** § 7.12 to § 7.19 acceptance; all v1 FORM tests pass unchanged;
`--release` fails because of testimonials (expected).

### I · Integration (one developer, last; the test author works from V2-TEST-NOTES in parallel once F0 lands)

- [ ] Merge seams: section order, grounds rhythm, spacing between sheets, nav and sheet hrefs,
      scroll-spy with the new sections, `motion.refresh()` timing after figures and fonts.
- [ ] Replace the hero stand-in with `storeys-finished.svg`; confirm gallery tiles use the
      maquettes.
- [ ] Run and record: `node build.mjs`, `--check`, `--release` (expected exit 1);
      `node tools/figures/build.mjs --check --audit`; `lines.mjs` on every figure preview;
      Hallmark `sloplint.mjs index.html css/site.css --genre editorial` (and `--render` if
      puppeteer is available); taste `copy-lint` and `consistency --widths 1440,390`; the updated
      Playwright suite (`node tests/site.spec.mjs`).
- [ ] Screens: capture 390 and 1440 for every section into `scratchpad/v2-audit/` and compare
      with `v1-audit/`; count screens at 390 (§ 9 target).
- [ ] Performance: budgets in § 9 (JS, CSS, HTML, requests, CLS, Lighthouse mobile), 4x CPU
      throttle checks on figures, gallery, viewer, marquees.
- [ ] Update the stamp with any further waiver; write the client list (§ 11) into the final report
      with every `data-draft` and `data-placeholder` item.

**Acceptance (I):** every box in § 9; the test suite green; a written report listing waivers,
remaining risks and client inputs.

---

## 11. Client input needed

1. **Approve or rewrite** the draft lines, each marked in the HTML with its `data-draft` value:
   `mission`, `vision`, `about-h2`, `about-lead`, `mandate-h2`, `mandate-lead`, `step0-model`,
   `step0-mandate` (its h3 "One agreement, one owner"), `mandate-steps` (the six step h3s of
   § 8.2, on the `ol`), `testimonials-h2`.
2. **Testimonials:** supply real, approved quotes (with the attribution style the client prefers),
   or decide to remove the section before launch. Decide whether the visible "Sample quotes" note
   stays on the preview site (default: yes).
3. **Photographs (optional, any time):** project photos at `assets/img/projects/<slug>.webp`
   (1600×1200), founder portrait, hero photo; usage rights confirmed. Nothing depends on them.
4. **Confirm** that showing client and partner names as typographic wordmarks (proof marquee,
   alliances wall) is approved by those clients and partners.
5. **Confirm** the email address (CONTENT.md data issue 6) and LinkedIn/Instagram URLs (still
   omitted).
6. **Typology mapping:** confirm the maquette types in § 8.7 (for example Geethanjali Urban X as
   villas; Amberstone, Endeavour, Swasya, Sanghavi, Vibez and Lifestyle Housing shown with the
   neutral "desk" model because their type is not stated).
