# STORIES Realty v3: restructure plan

Status: plan only (lead architect, 2026-12-02). Contract for the v3 workstreams. Everything in `docs/HANDOFF.md`
§§ 1 to 12, `docs/V2-PLAN.md` and ADR-001 to ADR-026 still holds unless this file says otherwise. Copy rules: ADR-015
(no em or en dashes, no arrow glyphs, curly quotes, Indian grouping, `₹` with no space) and the build lint win over the
reference text everywhere.

Reference: the client's draft page (`scratchpad/hero-src/artifact.html`, `all.css`). It was parsed with `python3 -I` and
rendered with Playwright with the network blocked. It is design and content data only. The copy quoted below was
extracted from it and checked against `docs/CONTENT.md`.

Parallel work in progress: the hero port (HERO-SPEC, HANDOFF § 12.10). It owns `src/partials/hero.html`,
`css/sections/hero.css`, `js/sections/hero.js`, `src/partials/{header,dock,sheet}.html`, `css/chrome.css`,
`js/chrome/nav.js`, `js/core/liquid.js` and its own test edits. **No v3 workstream edits those files.** Their link
changes are task F (§ 8). It runs after the hero port lands.

---

## 0. Client decisions → what changes

| # | Decision | v3 result |
|---|---|---|
| 1 | Remove our `#about` | `about.*` rewritten (decision 2 takes its id); mission/vision/numbers/differentiators gone |
| 2 | Reference "Who We Are" right after hero, ticker, proof; replaces `#founder` | New `section#about` (Who we are). `founder.*` deleted. Designed portrait placeholder; `founder-portrait` photo slot kept |
| 3 | Remove `#catalysts` | `catalysts.*` deleted |
| 4 | New services from the reference pillars, premium bento | `services.*` rewritten: 8 pillars, the channel partner band and new practices |
| 5 | Model = reference 7 stages + comparison; drop the storeys figure from the page; keep `#mandate` | `model.*` rewritten without the figure. `tools/figures/**`, `src/partials/figures/storeys.html`, `assets/figures/storeys-finished.svg` stay on disk but are not included. `#mandate`, `css/figure.css` and `js/core/figure.js` are unchanged |
| 6 | Home cases = 3 tiles + "More case studies" → `cases.html` with all cases, filters and the viewer | Tile markup moves to 19 tile partials shared by 3 pages. Categories follow the reference (§ 2.6) |
| 7 | FAQ = 6 listed questions, reference answers | One list of 6 `details`; groups and chips removed |
| 8 | `gallery.html` bento collage of every project | Same tile partials and the same viewer, with a collage layout |
| 9 | Team modelled on reference "The Enablers" | `team.*` rewritten as leadership and middle-management cards on navy |
| 10 | Keep the rest | proof, mandate, capital, nri, alliances, testimonials, why, contact and footer are unchanged (only footer links change, § 9.1) |
| + | Floating WhatsApp button on every page (coordinator addition) | New `shared/fab.html` + `css/sections/fab.css` + `js/sections/fab.js` (§ 3.10) |

---

## 1. Final homepage order (`index.html`)

| # | id | Ground | Module | Notes |
|---|---|---|---|---|
| 0 | chrome | header, dock, sheet (hero dev) | `nav` | unchanged in v3, links in task F |
| 1 | `home` + `div.ticker` | navy, gold ticker | `hero` | hero dev; the ticker is not a section |
| 2 | `proof` | `paper` | `proof` | unchanged |
| 3 | `about` (Who we are, **new**) | `champagne` | `about` | replaces about + founder |
| 4 | `mandate` | `paper-2` | `mandate` | unchanged (Anatomy of a mandate, Fig 2) |
| 5 | `services` (**new**) | `grid` | `services` | bento; rail under 48rem |
| 6 | `model` (**new**) | `navy` (sheet) | `model` | 7 stages + comparison, no figure |
| 7 | `cases` (**3 tiles**) | `paper` | `cases` | + "More case studies" CTA, viewer |
| 8 | `capital` | `steel` | `capital` | unchanged |
| 9 | `nri` | `paper` | `nri` | unchanged |
| 10 | `alliances` | `champagne` | `alliances` | unchanged |
| 11 | `testimonials` | `navy-mesh` | `testimonials` | unchanged |
| 12 | `why` | `paper` | `why` | unchanged |
| 13 | `team` (**new**) | `navy` (sheet) | `team` | was `paper-2` |
| 14 | `faq` (**6 items**) | `paper` | `faq` | |
| 15 | `contact` | `mesh` mirror | `contact` | unchanged |
| 16 | footer | navy | none | links only (§ 9.1) |
| | `a.wa-fab` | fixed | `fab` | every page |

15 sections in `main`. Ground rhythm: no two neighbours share a ground (navy at 1, 6, 13 and the footer; champagne at 3
and 10). Removing about, founder, catalysts and the 4.5-screen storeys diptych brings the page to roughly 22 screens at 390
(v2 target ≤ 32 stays as the cap).

`cases.html`: chrome, `section#cases` (h1, filters, count, 19 tiles, viewer, page CTA), footer, FAB.
`gallery.html`: chrome, `section#gallery` (h1, lead, 19-tile collage, viewer, page CTA), footer, FAB.

---

## 2. Content mapping (from the reference, with fixes)

Fixes applied everywhere: em dash to a comma or colon; `"…"` to curly quotes; "5000+" to "5,000+" (Data issue 10);
counters authored at their final values (issue 1); bracket placeholders removed (issues 2 to 5, 8); unknown fields
omitted (issue 14); "within the day" to "within 24 hours" (issue 16). The reference's italic `<em>` half-headings become
`<em class="accent">`: same family as the rest of the heading, colour `--color-champagne-deep` on light grounds and
`--color-champagne` on navy, **not italic** (Cormorant is reserved for the hero, HANDOFF § 12.10). Tracked uppercase
eyebrows above h2s stay banned (ABOUT-02). Where the reference has one, it becomes a sentence-case label
(`p.kicker`, Figtree 600, 14 px, `--color-muted`, no tracking).

### 2.1 `#about` Who we are (reference `section#about`)

- Kicker: `Who we are`
- h2 `#about-title`: `Built by someone who has <em class="accent">lived it.</em>`
- Quote: `<blockquote><p>“Real estate is not sold. It is carefully positioned, to highlight locations, establish
  narratives, foster cultures, enabling communities.”</p><footer><cite>Sudeep Swaroop</cite></footer></blockquote>`
  (reference "positioned — to" and "— Sudeep Swaroop" fixed)
- Bio (verbatim): "Sudeep has spent over 20 years working in India's most dynamic real estate markets. He founded STORIES
  to redefine what a professional strategic services firm could be. He is a strategist, part storyteller and part builder,
  and he leads mandates across Bengaluru, Chennai, Pune and international NRI corridors."
- `h3` `Career associations` + `ul` of 8: CBRE, Puravankara, Taj, IL&FS, Cushman & Wakefield, Axiom Estates, DLF, Lamborghini
- Portrait card tag: role `Mentor, CEO & Founder`, name `Sudeep Swaroop`. No "[Founder portrait]" text.

### 2.2 `#services` (reference "What We Do")

- Kicker `What we do`; h2 `Our service <em class="accent">delivery pillars.</em>`; lead "One accountable team, from product
  and pricing through to the final collection."
- Pillars (h3 text as v2, which is the reference with ADR-015 casing; body verbatim from the reference; icon; `data-interest`):

| # | h3 | Body | Icon | interest |
|---|---|---|---|---|
| 1 | Sales management, high performance | Product development, pricing strategy, benchmarking, phased price appreciation and a sales roadmap built around your project's positioning. | `trending-up` | mandate |
| 2 | Brand GTMs, CX & storytelling | Distinctive real estate brands that earn trust and a strong online trust score, build recognition and hold long-term value. Launches are coordinated and synchronised. | `badge-check` | mandate |
| 3 | LeadGen & 360° marketing | We find the right audience and build a compelling market identity using data and advanced technology. We never stop until CPLs improve. | `target` | leadgen |
| 4 | NRI relations | Three months to prepare, one month to execute. Focused campaigns and roadshows build NRI trust across 7 countries. | `plane` | nri |
| 5 | Pure high-performance consulting & strategy | Even without a mandate, we are the developer's best friend. We structure, strategise, recruit, train, coach, monitor and run high-performance sales. | `graduation-cap` | consulting |
| 6 | Funding facilitation | We connect developers with the right financial partners, investors and funding structures to support delivery, and we handle M&A and strategic partnerships. | `landmark` | funding |
| 7 | Hospitality & brand partnerships | We broker collaborations with leading hospitality and lifestyle brands that add value and prestige to your project. | `hotel` | alliance |
| 8 | Property, asset & CRM management | 45,000 guests, 18 resorts and 21+ OTAs, all managed on simple tech with SOP-trained teams and 5-star reviews. A dedicated CRM desk handles bank APFs and collections. | `building-2` | crm |
| 9 (band) | Channel partner network | Access to 5,000+ active channel partners across Pune, Mumbai and Bengaluru, driving real footfall to your project. Figure `5,000+` (`data-count="5000" data-suffix="+"`), label `Partners` | `handshake` | mandate |
| 10 (practices) | New practices | chips: Digital Transformation, AI Integrations, Branding & Website Creation, Online Product Launches, Hospitality Marketing, Destination, Escape & Retreat Marketing | `lightbulb` | digital |

### 2.3 `#model` (reference "The STORIES Model")

- Kicker `The STORIES Model`; h2 `From first story <em class="accent">to last collection.</em>`; lead "One accountable thread
  through every stage of a project's revenue journey, run against monthly targets that we set with you."
- `ol.model__stages`, 7 `li.stage`, numerals by CSS counter (`decimal-leading-zero`, none in the HTML): Position, "Story,
  product & pricing" · Launch, "Synchronised brand GTM" · Generate, "High-intent leads, lower CPLs" · Activate, "CPs, NRI &
  alliances" · Convert, "Coached, classy selling" · Collect, "CRM, APFs & stage-wise MIS" · Advocate, "Communities &
  referrals". (The `·` here is table shorthand only.)
- Comparison: two cards, h3 `Typical developer journey` and h3 `STORIES-led journey`, each with a `ul` of 4 (CONTENT.md § 6,
  identical to the reference).

### 2.4 `#cases` on the home page

- Kicker `Cases`; h2 `Signature case studies <em class="accent">&amp; mandates.</em>`; lead "Proven sales results across
  ultra-luxury, villas, plotted developments, branded residences and hospitality."
- Tiles, in this order: Earth Aroma, Cradle of Life, Endeavour Groups (the tile partials of § 2.6).
- CTA row: `a.btn.btn--primary[href="cases.html"][data-testid="cases-more"]` "More case studies" with `icon--arrow`;
  `a.link[href="gallery.html"][data-testid="gallery-link"]` "Open the project gallery" (**draft**, `data-draft`).

### 2.5 `cases.html`

- `<title>` "Case studies and mandates: STORIES Realty"; description "Current mandates, signature cases and sales results
  from STORIES Realty, India's premium real estate professional services firm for developers."
- Same kicker, h1 (not h2) and lead as § 2.4. Filters: All, Current mandates, Signature cases, Sales results. Count line
  "Showing 19 projects". Page CTA (§ 3.9).

### 2.6 Case data (19 projects, reference categories)

The reference data is the source of truth for the filters. The v2 "legacy only under All" rule goes. Counts
**All 19 / Current 7 / Signature 6 / Sales results 6**.

| Slug | Category (was) | Status line (fixes) | Facts in `.case__more` |
|---|---|---|---|
| sterlitee-regal-park | current | `Live` chip + "Since 2026" (ref "2026 — NOW") | Exclusive sales & marketing mandate; Villa project, Electronic City |
| endeavour-groups | current | Live, Since 2026 | Sales & marketing mandate, Endeavour Evara; Electronic City Phase I, Bengaluru |
| cradle-of-life | current | Live, Since 2026 | Senior living, Talegaon, Pune; Sales SOP, training & NRI campaigns |
| earth-aroma | current | Live, Since 2026 | Villa plots; Sales & marketing mandate (issue 2) |
| swasya-living | current | Live, Since 2026 | Sales & funding support (issue 3) |
| sanghavi-eshan | current | Live, Since 2026 | Sales & marketing mandate (issue 4) |
| pura-vida-villas | current | Live, Since 2026 | Villa project; Sales & marketing mandate (issue 5) |
| amberstone | signature | 2025, chip "5 projects in 8 months" | as v2 (3 facts) |
| taj-skyview | signature | 2024 | as v2 |
| lamborghini-residences | signature | 2024 | as v2 |
| geethanjali-urban-x | results | "Sold out" | as v2 |
| natura | results | "221 villas" | as v2 |
| makuta | results | "20% at launch" | as v2 |
| vibez-estates | results | 2024 | as v2 |
| lifestyle-housing | results | 2024 | as v2 |
| elements | **results** (legacy) | 2025, "Legacy client" text | Helped establish award-winning brand positioning |
| olympia-group | **signature** (legacy) | 2008, "Legacy client" | as v2 |
| artha-axiom | **signature** (legacy) | 2014, "Legacy client" | as v2 |
| homebee-stays | **signature** (legacy) | 2022, "Legacy client" | Hospitality & property management brand; 45,000 guests across 18 resorts |

The status chip stays only for real status (Live, the Amberstone tag), as in v2. The reference's "Signature" and "Sales
Result" badges are not repeated: the filter says it.

### 2.7 `gallery.html`

- `<title>` "Project gallery: STORIES Realty"; description "Every STORIES Realty project as a designed tile: villas,
  plotted developments, senior living, branded residences and hospitality."
- h1 `#gallery-title` "Project gallery." (**draft**, `data-draft`); lead "Nineteen projects, drawn as architect's
  maquettes. Open any tile for the story behind it." (**draft**, `data-draft`; only counts, no new facts).

### 2.8 `#team` (reference "The Enablers")

- Kicker `The enablers`; h2 `Behind every story <em class="accent">we build.</em>`; lead (verbatim) "This team recruits,
  refines and strengthens our salesforce across every project site. We hire one in sixty and coach them to an ultra-luxury
  standard."
- h3 `Leadership (CxOs)` (ref "Leadership · CxOs"): Sudeep Swaroop, Founder & CEO, 20+ · Arnab B, Co-founder: Land,
  Finance, CPs, 16+ · Kruthi I G, HR, Recruitment, Training, 13+ · Sudhir Padhy, Director Projects, PMC, 30+ · Devaki S,
  Recruitment Manager, 35+.
- h3 `Middle management`: Ayaan Sahu, Head Marketing, 16+ · Nisha D'Souza, Backend CRM Ops Lead, 12+ · Kalpajit
  Choudhury, Sourcing & Channels, 5+ · Sushma Y, CP Activation Manager, 5+.
- Each card: years figure `20+` (`data-count="20" data-suffix="+"`, final in HTML) with caption "years experience". **No
  initials discs** (v2 AUDIT T7 stands): the reference's avatar ring holds the years figure instead.

### 2.9 `#faq`

- Kicker `FAQs`; h2 `Questions developers <em class="accent">ask us.</em>`; lead "Don't see yours? Call us or message us on
  WhatsApp and we'll answer within 24 hours." The two existing actions (Call, WhatsApp) stay.
- Q1 to Q6, answers verbatim from the reference (identical to CONTENT.md § 16): What does a STORIES mandate include? · Can
  you work with us without an exclusive mandate? · Which cities and project types do you cover? · How do you track
  performance? · Can you bring a hotel brand to our project? · Do you help raise funding?
- Removed: "Are you a brokerage?", the six v2 additions, the three groups, the chips.

---

## 3. Per-section layout and motion

Tiers as V2-PLAN § 4.1: desktop ≥ 64rem, tablet 48 to 64rem, mobile < 48rem. Primitives are named by their V2-PLAN § 4.2
ids (P1 heading reveal, P2 rise, P3 unmask, P4 parallax, P7 marquee, P8 count, P9 draw, P11 indicator, P12 Flip).
Micro-interactions use the `--mi-*` tokens (ADR-022) inside `@media (hover: hover)`. Every motion is set up inside
`motion.media()`, uses only transform, opacity, clip-path or colour, and its end state is the authored HTML/CSS. Reduced
motion and no-JS show that end state. Every `h2`/`h1` keeps `data-reveal="heading"` (P1).

### 3.1 `#about` Who we are (WS-2)

Markup: `section#about.section.section--sheet.about[data-ground="champagne"][data-module="about"]` > `.container.about__grid`
> `figure.about__portrait#founder[data-slot-host]` (the `id="founder"` keeps the sheet's legacy `#founder` link resolving
until task F) + `.about__copy`.

- **Portrait (designed placeholder):** `div.about__frame` (4:5, radius `--radius-lg`, navy gradient `--color-navy` →
  `--color-navy-2`, the 80 px architectural grid at `--color-on-navy-a08`), a centred star `img` (`assets/img/source-2.webp`,
  `alt=""`, 128 px, lazy, opacity .9) in `span.about__mark[aria-hidden]`, and `figcaption.about__tag` at the bottom over a
  navy scrim: role (Figtree 600, 13 px, tracked .12em, `--color-champagne`) and name (Anek 600, `--text-title`,
  `--color-on-navy`). Offset frame: `::before`, 1 px `--color-champagne`, inset `18px -18px -18px 18px`, behind.
  `<!-- @photo founder-portrait -->` sits inside the frame; `[data-has-photo]` hides the mark and keeps the tag.
- **Desktop:** 12 columns, portrait columns 1 to 5 (max 30rem), copy 7 to 12, `align-items: center`. Quote at
  `--text-display-s`, a champagne 2 px left rule. Associations: a wrapped row (gap `--space-xs` / `--space-lg`),
  `.wordmark--ruled`, above a top hairline.
- **Tablet:** 2 columns 5/7, portrait max 22rem, quote at `--text-title`.
- **Mobile:** one column: portrait (max 20rem, the offset frame shrinks to 10 px so nothing overflows at 320), kicker,
  h2, quote, bio, associations wrapped (no rail).

| Motion | Trigger | Targets | Values | Mobile |
|---|---|---|---|---|
| portrait | in view | P3 unmask from bottom, `[data-unmask-media]` star `scale 1.12 → 1` | .9 s `expo.out` | .7 s, top-down |
| frame | with portrait | `::before` is a real `span.about__offset`: `x/y -18 → 0` (it starts under the card) | .9 s `expo.out`, delay .15 | `-10 → 0` |
| star | transit | P4 parallax, amount 6 | scrub | ×0.6; off on saveData |
| copy | in view | P2 on quote, bio, assoc block | y 24, stagger .08 | y 16 |
| assoc | in view | P2 on each `li` | y 8, stagger .04 | same |
| hover (desk) | portrait | offset `translate(4px, 4px)` (`--mi-nudge`), mark `scale 1.03` | `--dur-tap` `--ease-spring` | none |

`js/sections/about.js` is rewritten to these few calls (about 30 lines).

### 3.2 `#services` premium bento (WS-2)

Markup: `section#services[data-ground="grid"]`, `.section-head` with kicker, h2, lead (lead right-aligned at the
bottom of the head on desktop, as the reference's `.svc-head`). `div.services__bento` holds 8 `a.card.pillar[href="#contact"][data-interest]`
(icon ring, h3, body, `arrow-up-right`), then `a.pillar.pillar--band[data-interest="mandate"]` (navy ground, h3, body, the
`5,000+` stat), then `a.pillar.pillar--practices[data-interest="digital"]` (h3 + 6 static `.chip` spans).

- **Desktop (12 columns, `grid-auto-rows: minmax(13rem, auto)`, gap `--space-md`):**
  row 1 to 2: Sales 6×2 (lead tile: W10 45° stripes at `--color-ink-a04`, icon `--xl`, body at `--text-lead`) | Brand,
  LeadGen 3×1 each | NRI, Consulting 3×1 each; row 3: Funding, Hospitality, Property 4×1 each; row 4: channel band 8×1
  (navy, numeral `--text-numeral` champagne, right-aligned) | practices 4×1. No holes (12+12, 12, 12).
- Each tile is a W10 glow well (v2 § 7.7): 2 px well `--color-rule`, pointer-following `::before` glow
  (`--color-steel-a35`; champagne on the lead and band), inner surface radius `--radius-lg` minus 2 px, plus the reference's
  3 px champagne bottom rule as `::after` `scaleX 0 → 1` on hover (transform, origin left).
- **Tablet:** 2 columns: Sales 2-wide, then Brand to Hospitality as 3 pairs, Property 2-wide, band 2-wide, practices 2-wide.
- **Mobile:** the 8 pillars in a `.rail[data-rail]` (`min-height: 20rem` cards, 44 px prev/next, counter
  `p.services__count[data-testid="services-count"]` "1 / 8", the v2 `[data-active]` dimming). The band and the practices
  tile follow as full-width tiles under the rail. With JS off the rail is a plain horizontal scroll list.

| Motion | Trigger | Targets | Values | Mobile |
|---|---|---|---|---|
| tiles | bento in view (batch) | P3 unmask + icon ring `scale .8 → 1` | .9 s `expo.out`, stagger .06 | rail track `x 40 → 0`, autoAlpha, .7 s |
| band figure | band in view | P8 count to 5,000+ | v1 | same |
| practices | tile in view | chips P2 y 8 | stagger .04 | same |
| glow | pointermove (fine) | `--mx/--my` (rAF), glow opacity | 300 ms | none |
| hover / press | tile | lift `--mi-lift`, arrow `--mi-nudge`, bottom rule scaleX | `--dur-tap` `--ease-spring`; rule 450 ms `--ease-out` | press `--mi-press` only |

Tile clicks keep the FORM-11 contract (preselect the interest, focus Name).

### 3.3 `#model` stages and comparison (WS-2)

Markup: `section#model.section.section--sheet.model[data-ground="navy"][data-module="model"]`, head, `ol.model__stages`
(7 `li.stage` > `span.stage__ring[aria-hidden]` (CSS-counter numeral in Anek 600 `--text-title`, tabular; the
reference's italic serif is hero-only) + `h3.stage__name` + `p.stage__desc`), `div.model__line`
(decorative, `aria-hidden`), then `div.compare[data-testid="compare"]` > `div.compare__card[data-lane="typical"]` and
`div.compare__card.compare__card--win[data-lane="stories"]` (h3 + `ul` of 4 + `svg.icon` x / check per row).

- **Desktop:** 7 equal columns. 56 px rings (1 px champagne border on navy) centred; a 1 px champagne hairline through
  the ring centres from 7 % to 93 % (`div.model__line`, gradient fading at both ends). Name: Figtree 600, 14 px, tracked .1em,
  uppercase (a label inside a card, allowed); description 15 px `--color-on-navy-muted`. Comparison: 2 columns, gap
  `--space-md`, margin-top `--space-3xl`; typical card: 1 px `--color-on-navy-a12` border, muted text, x icons
  `--color-on-navy-muted`; win card: 1 px `--color-champagne` border, wash `linear-gradient(160deg, --color-champagne-a12,
  --color-champagne-a0)`, text `--color-on-navy`, champagne checks. Rows separated by dashed `--color-on-navy-a08`.
- **Tablet:** stages in 4 + 3 columns, no hairline; comparison 2 columns.
- **Mobile:** stages as a vertical timeline: ring left (48 px), name and description right, the line is vertical through
  the ring centres (`div.model__line` rotated layout: `inset-block`, `left: 24px`, `width: 1px`). Comparison stacked, typical first.

| Motion | Trigger | Targets | Values | Mobile |
|---|---|---|---|---|
| line | stages in view | `scaleX 0 → 1` from the left | 1.2 s `power2.inOut` | `scaleY` scrubbed to the list's transit (`top 70%` → `bottom 70%`, `scrub: true`) |
| rings | with line | `scale 0.6 → 1`, autoAlpha, `back.out(1.7)` | .5 s, stagger .1 | each ring gets `data-lit` as it crosses 70 % (one ScrollTrigger per stage, 7 total): fill champagne, numeral navy (colour 150 ms) |
| text | in view | P2 on name + desc | y 16, stagger .06 | y 12 |
| compare | cards in view | P2 on cards; then win checks P9 draw (stagger .12) and typical rows opacity 1 → .55 | .6 s / 1.0 s | same |
| hover (desk) | stage | ring fill champagne + numeral navy (colour), ring `scale` `--mi-pop` | `--dur-tap` `--ease-spring` | none |
| hover (desk) | win card | lift `--mi-lift-sm` | | none |

Reduced motion and no-JS: line full, all rings lit (`data-lit` authored on every ring), typical rows at 1 (the dim is
motion-only). `js/sections/model.js` no longer imports `figure.js`. No `data-active-stage`.

### 3.4 `#cases` home (WS-3)

`section#cases.section.cases.cases--home[data-ground="paper"][data-module="cases"]`: head, `div.cases__grid` with 3
included tiles, the CTA row, the shared viewer include. No filters and no count.

- **Desktop:** 3 columns, each tile 4×3 rows of `--bento-row` (`.cases--home .case { grid-column: span 4; grid-row: span 3 }`,
  overriding the tiles' `--c/--r`).
- **Tablet:** 2 columns: Earth Aroma 2×2, then Cradle and Endeavour 1×2 each.
- **Mobile:** 1 column, each tile 2 rows (15rem).
- CTA row under the grid: the primary button left, the gallery link beside it (stacked and full-width under 48rem).
- Motion: v2 tile reveal (P3, maquette scale), P4 maquette parallax, W9 hover, viewer as v2 (counter "1 of 3"), CTA P2.

### 3.5 `cases.html` (WS-3)

`section#cases.section.cases.cases--page[data-ground="paper"][data-module="cases"]` with h1 `#cases-title`, the v2 filter
group with the W6/P11 indicator, `p.cases__count[aria-live="polite"]`, the grid of 19 tiles, the viewer and the page CTA.
Layout, filters (P12 Flip .6 s `power3.inOut`), viewer (W7/W8, swipe, keyboard, focus return) exactly as V2-PLAN § 7.9,
with these changes:

- Categories per § 2.6. Under Signature and Sales results the legacy tiles now show.
- Span changes (in the tile partials): HomeBee `--c-f: 4; --r-f: 2`; Olympia and Artha `--c-f: 8; --r-f: 1`; Elements
  `--c-f: 12; --r-f: 1`; Elements, Olympia and Artha `--cm: 2; --rm: 1`. Packing (12 columns): Signature [12]×2,
  [6+6]×2, [HomeBee 4×2 | Olympia 8×1 / Artha 8×1]; Results [6+6]×2, [4+4+4]×2, [12]×1; Current and All unchanged
  from v2 § 8.7. Under 64rem (2 columns), All: Amberstone 2×3, Taj and Lambo 2×2, 12 one-wide tiles in pairs, HomeBee
  2×2, three 2×1 strips.
- `cases.js` `updateLead`: count only visible tiles whose `--cm` is 1 (Results has 5 one-wide + Elements 2-wide). When
  that count is odd, the first of them gets `data-lead` (2×2). No holes at 390, 768, 1024, 1440.
- The viewer counter counts the filtered set ("1 of 6" under Signature).

### 3.6 `gallery.html` collage (WS-3)

`section#gallery.section.cases.gallery[data-ground="paper-2"][data-module="cases"]` (same module, no filter group): h1,
lead, `div.cases__grid.gallery__grid` with the 19 tile partials in § 8.7 order, the viewer, the page CTA.

- **Desktop (12 columns, row unit `--bento-row`, no `dense`):** spans from new per-tile `--gc/--gr`:
  band 1 (rows 1 to 4): Amberstone 6×4 | Taj, Lambo, Geethanjali, Natura 3×2 each;
  band 2 (rows 5 to 8): Makuta 4×2 | Sterlitee 4×4 | Cradle 4×2 | Endeavour 4×2 | Earth Aroma 4×2;
  band 3: Swasya 3×2, Sanghavi 3×2, Pura Vida 6×2; band 4: Vibez, Lifestyle, HomeBee 4×2 each; band 5: Elements,
  Olympia, Artha 4×1 each. 19 tiles, no holes, DOM order = § 8.7 order.
- **Tablet and mobile:** 2 columns with the tiles' `--cm/--rm` (as cases.html All).
- **Collage treatment:** visual-first. The plate shrinks to the name only: status and outcome are `display: none` in
  `.gallery` (the viewer shows them, cloned from the tile). `.case__more` never expands. Gutter `--space-xs`. Wordmarks
  (`.case__word`) at 1.25× size. Signature tiles keep the dark mesh. Optional photos work through the same
  `@photo case-<slug>` markers.
- **Motion:** tiles P3 in batches per band (stagger .05, max 8); maquettes P4 amount 6 (3.6 mobile); hover (desk): maquette
  `scale 1.03, y -4` (700 ms), plate `y -2`; lightbox = the shared viewer (Flip from the tile, swipe, keys), counter "n of 19".

### 3.7 `#team` cards (WS-4)

`section#team.section.section--sheet.team[data-ground="navy"][data-module="team"]`, head, two `div.team__tier` each with
`h3.team__tier-title` (a ruled heading: title, then a 1 px `--color-on-navy-a12` line filling the row) and `ul.team__grid`
of `li.member` (`span.member__ring` > `span.member__years[data-count][data-suffix="+"]` + `p.member__name`,
`p.member__role`, `p.member__exp` "years experience").

- **Desktop:** leadership 5 columns, vertical cards (ring 64 px top centre, name Anek 600 `--text-title`, role Figtree 600
  14 px champagne, exp 14 px `--color-on-navy-muted`); middle management 4 columns, horizontal cards (ring left). Card:
  1 px `--color-on-navy-a12` border, radius `--radius-md`, padding `--space-lg`.
- **Tablet:** both tiers 2 columns, horizontal cards; the fifth leadership card spans 2.
- **Mobile:** one column of horizontal cards (about 88 px each, 9 cards ≈ 1.2 screens).

| Motion | Trigger | Targets | Values | Mobile |
|---|---|---|---|---|
| cards | tier in view (batch) | P2 | y 16, stagger .05 | y 12 |
| ring | card in view | `svg circle` stroke P9 draw, years P8 count | 1.0 s `power2.inOut` / .8 s | same |
| tier rule | in view | `scaleX 0 → 1` | .8 s `power3.out` | same |
| hover (desk) | card | border to champagne (colour 150 ms), `::before` wash opacity 0 → 1 (`--color-champagne-a12`), lift `--mi-lift-sm` | `--dur-tap` `--ease-spring` | press only |

### 3.8 `#faq` six questions (WS-4)

- **Desktop:** intro columns 1 to 4 sticky (`top: calc(var(--header-h) + var(--space-xl))`): kicker, h2, lead, Call and
  WhatsApp actions. List columns 6 to 12: 6 `details.faq__item` (Q1 open), summary ≥ 64 px with
  `span.faq__num[aria-hidden="true"]` "Q1"… and the 36 px plus ring. Question in Figtree 600 18 px. No groups, no chips,
  no scroll-spy.
- **Tablet:** the same grid at 4/8 columns without sticky.
- **Mobile:** stacked; the actions as two full-width buttons.
- Motion: as v2 § 7.16 (height animation by `::details-content` or the 0fr → 1fr wrapper, 420/280 ms, icon rotate 45°
  `--ease-spring`, items P2 stagger .04, `motion.refresh()` after each toggle). `faq.js` drops the chip and spy code.

### 3.9 Page CTA on `cases.html` and `gallery.html` (WS-3)

`div.page-cta` at the end of the page section: line "Let's write your project's next story." (CONTENT.md § 17 heading,
here a `p`), `a.btn.btn--primary[href="#contact"]` "Work with us" (the build rewrites it to `index.html#contact`, § 4.3) and a
cross link (`cases.html` ⇄ `gallery.html`). Motion: P2.

### 3.10 Floating WhatsApp button (WS-1)

Partial `src/partials/shared/fab.html`, included once by the template after `sheet.html`:

```html
<a class="wa-fab" href="https://wa.me/919108877007?text=Hi" target="_blank" rel="noopener"
   aria-label="Chat with us on WhatsApp" data-testid="wa-fab" data-module="fab" data-html2canvas-ignore>
  <span class="wa-fab__ring" aria-hidden="true"></span>
  <img class="wa-fab__mark" src="assets/icons/whatsapp.svg" width="56" height="56" alt="" decoding="async">
</a>
```

- `css/sections/fab.css`: `position: fixed; z-index: var(--z-sticky)` (under header and dock; dialogs are in the top
  layer). 56 px round (tap target ≥ 48). `right: calc(var(--space-md) + env(safe-area-inset-right))`.
  `bottom: calc(var(--space-lg) + env(safe-area-inset-bottom))` from 64rem. **Under 64rem:**
  `bottom: calc(var(--space-xs) + var(--dock-h) + var(--space-sm) + env(safe-area-inset-bottom))`, which is the dock's own
  offset (`chrome.css`), plus its height, plus a gap, so the button never overlaps the dock. Shadow `--shadow-2`.
  Section-scoped `--fab-ring: rgba(37, 211, 102, .45)`.
- Hidden (`opacity 0; visibility hidden; pointer-events none; transform scale(.8)`, 200 ms) when
  `html:has(dialog[open])` (the sheet, the case viewer and the lightbox are all dialogs), `html[data-scroll-lock]`, or
  `.wa-fab[data-hidden]`.
- `js/sections/fab.js` (about 20 lines): an IntersectionObserver on `#contact` (when the page has one; threshold 0) sets
  `data-hidden` while it is in view, at every width. This covers the form submit and quick actions on phones and the
  submit on desktop. Without JS the button is a plain link, always shown (the `:has` rule still hides it under dialogs).
- Motion (CSS, under `html.motion-ok` only): entrance `scale .6 → 1, opacity 0 → 1`, 500 ms `--ease-spring`, 1.2 s after
  load; the ring pulses `scale 1 → 1.6, opacity .6 → 0`, 2.4 s `ease-out`, **3 iterations then stops** (no infinite loop,
  so no pause control is needed). Hover (desk): `scale` `--mi-pop`; press `--mi-press`. Reduced motion: no entrance, no
  pulse, opacity-only states.

---

## 4. Multi-page build

### 4.1 Files

```
src/page.template.html        (git mv from src/index.template.html) shared shell: head, sprite, header, <main>, footer, dock, sheet, fab
src/partials/pages/index.html  hero, proof, about, mandate, services, model, cases, capital, nri, alliances, testimonials, why, team, faq, contact
src/partials/pages/cases.html  <!-- @include cases-all.html -->
src/partials/pages/gallery.html <!-- @include gallery.html -->
src/partials/tiles/<slug>.html 19 tile partials (§ 2.6, V2 § 7.9 markup, + --gc/--gr)
src/partials/shared/case-viewer.html  the dialog (moved out of cases.html)
src/partials/shared/fab.html
```

### 4.2 `build.mjs` changes (WS-1)

- `const PAGES = [{ file: 'index.html', page: 'home', body: 'pages/index.html', title, description, path: '' },
  { file: 'cases.html', page: 'cases', … , path: 'cases.html' }, { file: 'gallery.html', page: 'gallery', …,
  path: 'gallery.html' }]` (titles and descriptions from §§ 2.5 and 2.7; the home ones are the current template's).
- The template carries `{{title}}`, `{{description}}`, `{{url}}` (`https://buckleson.github.io/equinox-erp/` + `path`,
  for `og:url`), `{{page}}` (on `<html data-page>`) and `<!-- @main -->`. Values are attribute-escaped. Lint: no `{{`
  is left in the output.
- Head script: the dark-band line becomes `if (h.getAttribute('data-page') === 'home' && !window.pageYOffset) …`, so
  sub-pages never start with the transparent header (nav.js already clears the attribute when there is no
  `.hero__band-end`).
- `MAX_INCLUDE_DEPTH` 3 → 4 (template → page → section → tile).
- `SECTIONS` is replaced by an explicit `CSS_FILES` list: tokens, base, layout, components, figure, chrome, then
  `css/sections/{hero, proof, about, mandate, services, model, cases, gallery, capital, nri, alliances, testimonials, why,
  team, faq, contact, footer, fab}.css`, then liquid and utilities. `founder.css`, `catalysts.css` leave the list.
- One CSS bundle (`css/site.css`) and one JS bundle (`js/site.js`) shared by the three pages. Modules start only when
  their `[data-module]` is on the page (main.js already works this way). Per-page modules: home `nav hero proof about
  mandate services model cases capital nri alliances testimonials why team faq contact fab`; cases and gallery
  `nav cases fab`.
- **Cross-page links** (pages other than home): every `href="#id"` whose id is not on that page becomes
  `href="index.html#id"`. Shared chrome and footer partials therefore need no per-page copies. Then the build adds
  `aria-current="page"` to any `<a href="<this file>">`.
- Lint runs per page (ids, hash links, exactly one `h1`, dashes, arrows, bracket placeholders, root-relative URLs, sprite
  symbols). Added: every `href="<name>.html(#id)?"` names a built page and, with a hash, an id on that page.
- `--check` and the write loop cover `index.html`, `cases.html`, `gallery.html`, `css/site.css`, `js/site.js`,
  `js/vendor.js`. Photo injection runs per page (a tile's photo appears on all three pages). The draft and placeholder
  counts are summed, and `--release` still fails on any `data-placeholder`. The summary prints sections per page.
- `js/main.js` registry: remove `founder`, `catalysts`; add `fab: () => import('./sections/fab.js')`. (The gallery uses
  `data-module="cases"`, so `cases.js` is bundled once.)

### 4.3 URLs and GitHub Pages

All URLs stay relative (`css/site.css`, `cases.html`, `index.html#contact`, `assets/…`). Production serves the site at
`/equinox-erp/`, so `cases.html` resolves to `/equinox-erp/cases.html`. The subpath rehearsal (`/equinox-erp/stories/`)
and `file://` work the same way. No `<base>`.

### 4.4 CI copy step

`.github/workflows/pages.yml` copies only `index.html` today (`cp -r index.html assets ../../_site/`). **It must change**
to `cp -r ./*.html assets ../../_site/` (only generated pages live at the project root), with the `if [ -f index.html ]`
guard unchanged. The `css` and `js` loop already covers the shared bundles. The deploy runs the copy of this workflow on
the ERP branch `claude/tender-ritchie-7ncuj0` (see the header comment in the file), so the same one-line change has to
land there too. WS-1 makes the change on this branch and lists the ERP-branch edit under "Requests for Integration" for
the owner. Until that lands, production shows `index.html` with "More case studies" leading to a 404.

---

## 5. File changes

**Deleted (git rm):** `src/partials/founder.html`, `css/sections/founder.css`, `js/sections/founder.js`,
`src/partials/catalysts.html`, `css/sections/catalysts.css`, `js/sections/catalysts.js` (WS-2), `src/index.template.html`
(renamed by WS-1).

**Kept but no longer built:** `src/partials/figures/storeys.html`, `tools/figures/{storeys,storeys-out}.mjs`,
`assets/figures/storeys-finished.svg` (`node tools/figures/build.mjs --check` still covers them, BUILD-14).

**Rewritten:** about, services, model (WS-2); cases partial, cases.css, cases.js (WS-3); team, faq (WS-4); footer links
(WS-1).

**New:** see § 4.1, plus `css/sections/gallery.css`, `css/sections/fab.css`, `js/sections/fab.js`, outputs
`cases.html`, `gallery.html`.

**Clean-up checks:** `grep -rn "catalysts\|founder" src/ css/ js/main.js` finds only `id="founder"` on the portrait and
the `founder-portrait` slot. `grep -rn "data-active-stage\|story--mirror" src/partials/model.html` finds nothing.
`i-sparkles` stays unused.

---

## 6. Test updates (WS-4; `tests/site.spec.mjs`, `tests/TEST-CASES.md`)

Runner: add `--page=index|cases|gallery` and the parts `cases-page`, `gallery`, `fab`. Shared helpers (`load`,
`overflow`, `noLeftoverMotion`, `stuckScan`, contrast) take a page path. "390" / "1440" as before.

### 6.1 Remove

SEC-CAT-01; SEC-FOUNDER-01; ABOUT-01, -02 and -03 (replaced in 6.3); SEC-MODEL-01 to -04, MODEL-05, MODEL-06; the storeys
halves of FIG-01 to -05, MOT-01/02 (`#model all`), MSCROLL-02/03/05 and RM-01 (model parts); FAQ-03, -05, -06, -07;
the `@v2` signatures for founder-in-about, model tower, `.model__track` and the FAQ group check.

### 6.2 Update

| ID | Change |
|---|---|
| BUILD-01/02 | build writes and `--check` covers the 3 pages |
| BUILD-04 | 15 ids: `home proof about mandate services model cases capital nri alliances testimonials why team faq contact` |
| BUILD-07, -09, -11, HALL-* | run on all three pages |
| PAGE-01, -03, -04, -08, -12 | per page; allow-list adds `cases.html`, `gallery.html`, `assets/img/source-2.webp` (about), `assets/icons/whatsapp.svg`; grounds per § 1 |
| PAGE-05 | home only (`data-hero="entered"`); sub-pages: `html.enter` gone ≤ 2.5 s, `data-ready`, no `data-hero-band` at any time |
| NAV-04/05/06 | sheet still has `#founder` until task F; after F, the link set of § 9.5. Spy: about, mandate, testimonials never two |
| SEC-SERV-01/02, SERV-03, MI-03, ERGO-02 | 8 rail cards "1 / 8", band + practices tiles, bento packing at 768/1024/1440, rails = services, nri, why |
| SEC-CASES-01..03, GAL-*, VIEW-* | move to `cases.html`; counts 19 / 7 / 6 / 6; VIEW-04 "1 of 6" (Amberstone → Taj → Lamborghini → HomeBee → Olympia → Artha); GAL-02 includes the new filtered packings; GAL-08 checks the photo on all 3 pages |
| SEC-TEAM-01 | cards: 5 + 4, names, roles (§ 2.8), `data-count` years final in HTML, no `.member__initials`, navy ground |
| SEC-FAQ-01/02, FAQ-04 | 6 `details.faq__item`, Q1 open, exact questions and answers, no `.faq__group`, no chips |
| A11Y-01 | tab walk: header CTA, hero CTAs, services rail buttons, 3 home tile buttons, `cases-more`, gallery link, NRI tab, FAQ summaries, form, FAB |
| A11Y-06, PERF-08, ROB-01, FIG-* | one inline figure (mandate); ROB-01 15 sections; PERF-08 index ≤ 95 KB gzip, cases and gallery ≤ 60 KB gzip each |
| PERF-04 | maquettes lazy on all pages; first-load images ≤ 200 KB on each page |
| SEC-COUNT-* | adds the services band, team years; removes the about numbers |

### 6.3 Add

| ID | Case |
|---|---|
| MP-01 | `node build.mjs` writes `index.html`, `cases.html`, `gallery.html`; each has one `h1`, its own `<title>`, `og:url`, `data-page` |
| MP-02 | On cases and gallery every chrome/footer hash link is `index.html#…` and resolves; `href="cases.html"` on cases.html carries `aria-current="page"` |
| MP-03 | Both sub-pages load from `/` and `/equinox-erp/stories/`, every local request < 400, no third party |
| MP-04 | Sub-pages at load (top, 390 and 1440): no `data-hero-band`, header computed background not transparent |
| MP-05 | `pages.yml` copy step matches `*.html` (static read of the workflow) |
| HOME-ORDER-01 | `main` section ids in § 1 order; the ticker directly after `#home`; `#about` directly after `#proof` |
| ABOUT3-01 | Who we are: kicker, h2 text, curly-quoted blockquote with the § 2.1 text and `cite` "Sudeep Swaroop", bio, 8 associations, portrait `figure#founder` with tag role and name, star `img[alt=""]`, no "[" text, `[data-slot-host]` |
| ABOUT3-02 | 320 to 2560: the offset frame never causes overflow; portrait left of copy at 1440, above it at 390 |
| ABOUT3-03 | With a `founder-portrait` fixture (withPhotoFixture pattern) `figure#founder[data-has-photo]` shows the photo, tag still visible |
| SERV3-01 | 8 pillar links + band + practices, `data-interest` per § 2.2, h3 and body text exact, "5,000+" final in HTML, 6 chips |
| SERV3-02 | 1440 and 1024: no overlaps, lead tile 2 rows, band 8 columns, no empty cell; 768: 2 columns |
| MODEL3-01 | 7 `li.stage` names and descriptions exact, no "01" text in the HTML (CSS counter), compare: 2 cards, 4 + 4 items exact, `[data-testid="compare"]` |
| MODEL3-02 | Reduced motion and JS off: every ring `data-lit`, line at scale 1, typical rows opacity 1, no inline transform |
| MODEL3-03 | 390 motion: rings light in order while scrolling and all are lit at the section end; no `.figure-art` in `#model` |
| CASESH-01 | Home `#cases`: exactly 3 tiles in order earth-aroma, cradle-of-life, endeavour-groups; no filter group; `cases-more` href `cases.html`; gallery link href `gallery.html`; viewer "1 of 3", next wraps |
| CPAGE-01 | cases.html: h1, 19 tiles in § 8.7 order, category counts 7 / 6 / 6, filter buttons with one `aria-pressed="true"` |
| CPAGE-02 | Filters at 390 and 1440 with motion: counts, count text, no tile mid-opacity after 1 s, indicator under the pressed button |
| CPAGE-03 | No holes for every filter at 390, 768, 1024, 1440 (GAL-02 helper) |
| CPAGE-04 | Viewer: open by click, Enter, Space; arrows, Home/End, Escape, focus return; swipe at 390; counter respects the filter |
| CPAGE-05 | JS off: 19 tiles visible, details expanded, filters present but inert, viewer closed, no element at opacity 0 |
| CPAGE-06 | Reduced motion: filter change correct 100 ms later, viewer open/nav ≤ 200 ms, no transforms left |
| GPAGE-01 | gallery.html: h1, 19 tiles, no filter group, every tile a mesh + maquette or wordmark strip, no `<img>` under `assets/img/projects/` requested |
| GPAGE-02 | Collage packing: no holes at 1440 and 1024 (12 columns, § 3.6 spans) and at 768 and 390 (2 columns) |
| GPAGE-03 | Lightbox: opens from a tile, "n of 19", next/prev/close, Escape, focus return, swipe at 390 |
| GPAGE-04 | JS off and reduced motion: every tile visible, unclipped, no transform |
| GPAGE-05 | Photo slot: with the Natura fixture, the gallery tile shows the photo and the others are unchanged |
| FAQ3-01 | Exactly the 6 questions in § 2.9 order, answers exact, "Are you a brokerage?" absent, Q1 open, no `.faq__group`, no `nav.faq__chips` |
| TEAM3-01 | 1440: leadership in one row of 5, middle in one row of 4; 390: one column; card hover changes border colour within 250 ms (1440 only) |
| FAB-01 | On each page, `a.wa-fab` href is exactly `https://wa.me/919108877007?text=Hi`, `target="_blank"`, `rel` contains `noopener`, accessible name "Chat with us on WhatsApp" |
| FAB-02 | Visible at 390 and 1440 on each page (top of page); box ≥ 48×48; inside the viewport |
| FAB-03 | 390 (and 768, 1023): the FAB's rect does not intersect `#dock`'s rect; its bottom is above the dock's top by ≥ 8 px |
| FAB-04 | Hidden (`visibility: hidden` or opacity 0, and not hit-testable) while the More sheet, the case viewer (home, cases) and the gallery lightbox are open; back after close |
| FAB-05 | Home at 390 and 1440: hidden while `#contact` is in view; never intersects `#contact` quick actions or the submit button at any scroll position sampled |
| FAB-06 | JS off: visible plain link; reduced motion: no running animation on the button or ring; motion on: the ring's animation has a finite iteration count |
| RESP-OVF-v3 | Each page at 320, 360, 390, 768, 1024, 1280, 1440, 1920, 2560: no horizontal scroll at the top and after a full scroll |
| ROB-v3 | JS off and `js/vendor.js` blocked on each page: nothing hidden, no `[stories]` errors |
| RM-v3 | Reduced motion on each page: stuckScan clean after a full scroll, no running CSS or GSAP animation |

---

## 7. Global acceptance (Integration)

- `node build.mjs` exits 0 with lint ok for 3 pages. `--check` is clean. `--release` fails only on the testimonials
  placeholders.
- All tests in § 6 pass. The HERO/TICK cases are the hero dev's, and they must still pass after the merge.
- No horizontal overflow from 320 to 2560 on any page. Text ≥ 13 px, running text ≥ 16 px on phones. Contrast AA.
- sloplint (`--genre editorial`) on each page: no new FAIL compared with the v2 baseline.
- ScrollTriggers ≤ 50 on home (the storeys figure's triggers are gone, the model adds ≤ 9).
- Initial JS at 390 still ≤ 100 KB gzip. index.html shrinks (no storeys figure).

---

## 8. Workstreams (4 parallel Sonnet developers + task F)

**Gate G0** = the hero port is committed. WS-2 and WS-3 can start now. WS-1 starts now but rebases on G0 before it
commits the template rename and HANDOFF (the hero dev touched both). WS-4 drafts now and edits `tests/*` only after G0
(the hero dev is editing them). **S1** = WS-1's first commit: the multi-page build, `pages/*.html`, the CSS and registry
lists, and stubs (`STUB from WS-1` first line, owner shown) for `cases-all.html`, `gallery.html`,
`shared/case-viewer.html`, `css/sections/gallery.css`, `js/sections/fab.js`. Once S1 lands each stub belongs to its owner.

| WS | Owns (exclusive) | Must not touch |
|---|---|---|
| **WS-1 Shell, build, FAB, footer** | `build.mjs`, `src/page.template.html` (rename), `src/partials/pages/*.html`, `js/main.js`, `src/partials/shared/fab.html`, `css/sections/fab.css`, `js/sections/fab.js`, `src/partials/footer.html`, `css/sections/footer.css`, `/.github/workflows/pages.yml`, `docs/HANDOFF.md` (§ 13 "v3 delta"), generated outputs | section partials, hero/chrome files, tests |
| **WS-2 About, services, model** | `src/partials/{about,services,model}.html`, `css/sections/{about,services,model}.css`, `js/sections/{about,services,model}.js`; deletes `founder.*`, `catalysts.*` | `mandate.*`, `figure.*`, `tools/figures/**` |
| **WS-3 Cases, cases page, gallery** | `src/partials/cases.html`, `src/partials/cases-all.html`, `src/partials/gallery.html`, `src/partials/tiles/*.html`, `src/partials/shared/case-viewer.html`, `css/sections/{cases,gallery}.css`, `js/sections/cases.js` | `photo-slots.json` (unchanged; ask WS-1 if needed) |
| **WS-4 Team, FAQ, tests** | `src/partials/{team,faq}.html`, `css/sections/{team,faq}.css`, `js/sections/{team,faq}.js`, `tests/site.spec.mjs`, `tests/TEST-CASES.md` | other sections |
| **F Nav links (after G0 and WS-1..4)** | `src/partials/{header,sheet}.html`, `js/chrome/nav.js`, `css/chrome.css` if needed (hero dev's files, so it is the hero dev or a fresh Sonnet once the hero port is merged) | everything else |

### WS-1 acceptance

Build of § 4.2 with every lint. 3 pages written. `--check` clean. Head script guarded. Links rewritten. `aria-current`.
FAB per § 3.10 on all pages. Footer Company column: About `#about`, Our mandate `#mandate`, Team `#team`, Projects
`#cases`, Case studies `cases.html`, Gallery `gallery.html`, Careers `#contact`. `pages.yml` copies `*.html`. HANDOFF
§ 13 records the page model, ownership and the run commands. MP-01..05 and FAB-01..06 pass.

### WS-2 acceptance

§§ 2.1 to 2.3 and 3.1 to 3.3. `founder.*` and `catalysts.*` removed. ABOUT3-*, SERV3-*, MODEL3-*, updated SERV-03,
MI-03 and FORM-11 pass. No figure in `#model`. MAND-* and FIG-* (mandate) still pass.

### WS-3 acceptance

§§ 2.4 to 2.7 and 3.4 to 3.6, 3.9. 19 tile partials are the single source (no `<article class="case` outside `src/partials/tiles/`). CASESH-*, CPAGE-*, GPAGE-*, and the moved GAL/VIEW cases pass. No holes.

### WS-4 acceptance

§§ 2.8, 2.9, 3.7, 3.8. § 6 implemented (remove, update, add). `--list` shows the new IDs. The full run is green
against the merged tree, except NAV-04's post-F link set, which is marked to switch when F lands.

### Task F (small, last)

- Desktop pill (7): About `#about`, Services `#services`, Our model `#model`, Projects `#cases`, Gallery `gallery.html`,
  NRI desk `#nri`, Team `#team`. Alliances leaves the pill (it stays in the sheet and the footer).
- Sheet (10): replace Founder `#founder` with Case studies `cases.html` (`i-award`); replace Why STORIES `#why` with
  Gallery `gallery.html` (`i-gem`).
- Dock: unchanged (Projects `#cases`; on sub-pages the build rewrites it to `index.html#cases`).
- nav.js: on `data-page` ≠ home, skip the scroll-spy and keep the build's `aria-current="page"`. Check that the hidden
  top bar and progress hairline behave on the short pages.
- Then remove `id="founder"` from the about portrait (WS-2 file; a one-line follow-up by WS-2 or Integration) and flip
  NAV-04 to the § 9.5 set.

---

## 9. Re-test commands

```bash
cd stories-realty
node build.mjs && node build.mjs --check
node build.mjs --release            # expect: fails only on PLACEHOLDER (testimonials)
node tools/figures/build.mjs --check
node tests/site.spec.mjs --only=BUILD,MP,HOME-ORDER,FAB           # WS-1
node tests/site.spec.mjs --section=about,services,model,mandate   # WS-2
node tests/site.spec.mjs --page=cases; node tests/site.spec.mjs --page=gallery; node tests/site.spec.mjs --only=CASESH,GAL,VIEW   # WS-3
node tests/site.spec.mjs --section=team,faq                       # WS-4
node tests/site.spec.mjs --only=RESP,ROB,RM,MOT,A11Y,PERF,HALL    # Integration
node tests/site.spec.mjs                                          # full run
for p in index cases gallery; do node tools/hallmark/sloplint.mjs $p.html css/site.css --genre editorial; done
(cd .. && python3 -m http.server 8000)   # http://localhost:8000/stories-realty/{,cases.html,gallery.html}
```

### 9.5 Post-F sheet link set (for NAV-04)

`#about #mandate cases.html #capital #alliances #testimonials gallery.html #team #faq #contact`.

---

## 10. Open points for the client (non-blocking)

1. Filter categories follow the reference (Signature 6, Sales results 6, including the legacy names). v2 showed the
   legacy names only under All.
2. Team cards show the years in the ring instead of initials (v2 audit rule).
3. Gallery h1/lead and the "Open the project gallery" link are drafts (`data-draft`).
4. A real founder photo still drops into `assets/img/photos/sudeep-swaroop-800.webp`.
