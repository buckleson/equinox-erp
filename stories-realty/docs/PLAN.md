# STORIES Realty website: build plan

Read with `docs/ADR.md` (why) and `docs/HANDOFF.md` (how). `docs/CONTENT.md` is the only source
of copy and figures; every visible string below comes from it (with the punctuation changes that
ADR-015 requires). If a string is not in this plan or in CONTENT.md, do not write it: ask
Integration.

**Plan line 1 (taste-skill):** kind `service` (people are hired), site-kind `other`, page type
`service`. **What is sold:** sales and marketing mandates for real-estate developers.
**Main action:** Work with us (go to the lead form, which composes a WhatsApp message).
**Job (hallmark anatomy):** hire. **Idea:** seven storeys, seven stages: the STORIES Model drawn
as the building a mandate raises. **Signature:** the Storeys tower, built floor by floor in the
hero and walked stage by stage in `#model`.

---

## 1. Information architecture

### 1.1 Ordered sections

| # | id | Nav label (desktop / dock or sheet) | One idea | Composition (hallmark layout § 5) | Ground | Screens at 1440 |
|---|---|---|---|---|---|---|
| 0 | (chrome) | header, dock, sheet | Navigate with the thumb | Floating pill / bottom dock / bottom sheet | glass | fixed |
| 1 | `home` | logo link | What STORIES is, with the hard figure | Hero, Stage posture: text 6 cols, tower 6 cols, glass panel | paper + mesh | 1 |
| 2 | `proof` | (none) | The numbers, in motion | Band: one marquee row | paper-2 band | 0.15 |
| 3 | `about` | About / sheet | Built by a 20-year practitioner | Quote-led split | paper | 1 |
| 4 | `catalysts` | (none) | The three things that slow projects | Rows (head 1-5, rows 6-12) | paper | 1 |
| 5 | `services` | Services / dock | Nine pillars, one accountable team | Bento (10 tiles) | paper-2 sheet | 2 |
| 6 | `model` | Our model / dock "Model" | First story to last collection | Pinned chapters (sticky tower + 7 stages), then a comparison table | navy sheet | 3 |
| 7 | `cases` | Case studies / dock "Cases" | Proof by project | Index grid with filter toggles | paper | 2 |
| 8 | `capital` | sheet "Funding" | ₹365 Cr facilitated, deal by deal | Split: figure + ledger chart | paper-2 sheet | 1 |
| 9 | `nri` | NRI desk / dock "NRI" | The diaspora desk | Figures row, then split: corridor diagram / switcher + offices | paper | 1.5 |
| 10 | `alliances` | Alliances / sheet | Brands that make destinations | Grid of names, offers row, HomeBee figures | marigold-soft sheet | 1.5 |
| 11 | `why` | sheet "Why STORIES" | We build stories people buy into | Statement (word highlight), then a 7-item grid | paper | 1 |
| 12 | `team` | Team / sheet | The enablers, named | Two groups of monogram plates | paper-2 sheet | 1 |
| 13 | `faq` | sheet "FAQ" | Questions developers ask | Rows: head 1-4, accordion 6-12 | paper | 1 |
| 14 | `contact` | button "Work with us" everywhere, sheet "Contact" | Start the conversation | Form split with glass direct-contact card | mesh sheet | 1 |
| 15 | (footer) | (none) | The firm, its links, legal | Mast on navy | navy | 0.5 |

Rhythm check (hallmark layout § 7, taste-skill sections): dense sections (services bento, cases
index, team) are each followed by a quieter one (model statement-like pin, capital split, faq
rows); grounds alternate paper and sheet so no two neighbours share a skeleton and ground;
exactly one dark body section (`#model`) in the middle, plus the dark footer.

### 1.2 Navigation map

- **Desktop header (64rem and up):** About `#about`, Services `#services`, Our model `#model`,
  Case studies `#cases`, NRI desk `#nri`, Alliances `#alliances`, Team `#team`; primary button
  "Work with us" `#contact`.
- **Mobile top bar (under 64rem):** logo link `#home`; primary button "Work with us" `#contact`.
- **Dock (under 64rem):** Services `#services` (icon `layout-grid`), Model `#model` (`layers`),
  Cases `#cases` (`award`), NRI `#nri` (`globe`), More (`ellipsis`, opens the sheet).
- **Sheet "All sections":** About `#about` (`user-round`), Funding `#capital` (`landmark`),
  Alliances `#alliances` (`hotel`), Why STORIES `#why` (`sparkles`), Team `#team` (`users`),
  FAQ `#faq` (`circle-question-mark`), Contact `#contact` (`send`); quick actions: Call
  `tel:+919108877007` (`phone`), WhatsApp
  `https://wa.me/919108877007?text=Hi%20STORIES%2C%20I'd%20like%20to%20discuss%20a%20project.`
  (`message-circle`), Email `mailto:hello@storiesrealty.in` (`mail`).
- **Footer:** Company (About `#about`, Team `#team`, Case studies `#cases`, Careers `#contact`),
  Services (Sales leadership `#services`, LeadGen & marketing `#services`, NRI desk `#nri`,
  Brand alliances `#alliances`, Funding & M&A `#capital`), Connect (phone, WhatsApp, email).

---

## 2. Design system (Task 1 writes these tokens verbatim into `css/tokens.css`)

### 2.1 Colour

All tokens from ADR-005, declared with the **hex** value and the OKLCH value in a comment
(`--color-paper: #f3f8fa; /* oklch(97.6% 0.006 215) */`). **No `oklch()`, `color-mix()`,
`color()` or `lab()` anywhere in CSS** (html2canvas, ADR-003/ADR-007). Derived tokens, precomputed
in sRGB (ink = 9 33 47, surface = 250 253 254, peacock = 0 112 146, peacock-soft = 210 237 244,
marigold-soft = 253 239 210, on-navy = 238 245 247):

```
--color-highlight: rgba(255, 255, 255, 0.7);       /* glass top edge only */
--color-scrim: rgba(9, 33, 47, 0.45);              /* sheet backdrop */
--color-ink-a06: rgba(9, 33, 47, 0.06);            /* hairline rings in shadows */
--color-ink-a16: rgba(9, 33, 47, 0.16);            /* tower slab stroke */
--color-ink-a24: rgba(9, 33, 47, 0.24);            /* secondary button border */
--color-ink-hover: #072f41;                        /* primary hover: ink 82% + peacock 18% */
--color-on-navy-rule: rgba(238, 245, 247, 0.14);   /* hairlines on navy */
--color-on-navy-a20: rgba(238, 245, 247, 0.2);     /* tower slab stroke on navy */
--color-peacock-a35: rgba(0, 112, 146, 0.35);      /* tower mullions */
--color-spotlight: rgba(210, 237, 244, 0.7);       /* services tile spotlight */
--color-spotlight-0: rgba(210, 237, 244, 0);
--color-bloom-peacock: rgba(210, 237, 244, 0.9);   /* mesh */
--color-bloom-peacock-0: rgba(210, 237, 244, 0);
--color-bloom-marigold: rgba(253, 239, 210, 0.95); /* mesh */
--color-bloom-marigold-0: rgba(253, 239, 210, 0);
--glass-bg: rgba(250, 253, 254, 0.64);
--glass-bg-strong: rgba(250, 253, 254, 0.86);
--glass-bg-fallback: rgba(250, 253, 254, 0.94);
--glass-border: rgba(250, 253, 254, 0.6);
--color-selection: var(--color-peacock-soft);
```

Grounds (`data-ground` on a section; layout.css maps them): `paper` (bg paper, text ink),
`paper-2` (bg paper-2), `marigold-soft` (bg marigold-soft), `navy` (bg navy, text on-navy, links
marigold, focus marigold, rules on-navy-rule), `mesh` (bg paper plus the two blooms below).

Mesh recipe (static, gradients only so html2canvas can render it, never animated):

```
background:
  radial-gradient(48% 56% at 86% 18%, var(--color-bloom-peacock) 0%, var(--color-bloom-peacock-0) 70%),
  radial-gradient(40% 46% at 8% 92%, var(--color-bloom-marigold) 0%, var(--color-bloom-marigold-0) 72%),
  var(--color-paper);
```

(Each bloom fades to its own colour at alpha 0, not to `transparent`, to avoid grey fringes.)

The hero places the blooms behind the visual (right) and under the fold line (left bottom), never
behind the h1 or lead. The contact band mirrors them (peacock bottom-right, marigold top-left).

### 2.2 Type

```
--font-display: "Anek Latin", "Figtree", ui-sans-serif, system-ui, sans-serif;
--font-body: "Figtree", ui-sans-serif, system-ui, sans-serif;
--weight-body: 400;  --weight-display: 500;  --weight-strong: 600;
--text-display:   clamp(2.625rem, 1.55rem + 5.2vw, 5.75rem);   /* h1: 42 → 92px */
--text-display-s: clamp(2.125rem, 1.45rem + 3.2vw, 4rem);      /* statements: 34 → 64px */
--text-section:   clamp(2rem, 1.45rem + 2.6vw, 3.5rem);        /* h2 and big figures: 32 → 56px */
--text-figure-s:  clamp(1.75rem, 1.4rem + 1.4vw, 2.5rem);      /* figures in panels/rows: 28 → 40px */
--text-title:     clamp(1.25rem, 1.12rem + 0.55vw, 1.625rem);  /* h3: 20 → 26px */
--text-lead:      clamp(1.125rem, 1.06rem + 0.3vw, 1.3125rem); /* lead: 18 → 21px */
--text-md: 1rem;      /* body 16px; 1.0625rem from 120rem */
--text-sm: 0.875rem;  /* labels, meta, table heads */
--text-xs: 0.8125rem; /* dock labels, legal: the floor, nothing smaller */
--lh-display: 1.0;  --lh-section: 1.05;  --lh-title: 1.2;  --lh-tight: 1.3;  --lh-body: 1.6;
--track-display: -0.015em;  --track-section: -0.01em;
--measure: 65ch;  --measure-lead: 48ch;
```

Element defaults (base.css): `h1` display 500 at `--text-display`, max-width 14ch; `h2`
display 500 at `--text-section`, max-width 22ch; `h3` body 600 at `--text-title`; `p` 16px/1.6
max-width `--measure`; `.lead` at `--text-lead`, colour ink-2, max-width `--measure-lead`;
`.figure` display 600, tabular nums, `--text-section`; `small` and `.label` are body 600 at
14px (600 keeps the page at three weights), sentence case, untracked, colour muted. All heads
`text-wrap: balance; overflow-wrap: break-word; min-width: 0`.

### 2.3 Space, layout, breakpoints

```
--space-3xs: .125rem; --space-2xs: .25rem; --space-xs: .5rem; --space-sm: .75rem;
--space-md: 1rem; --space-lg: 1.5rem; --space-xl: 2rem; --space-2xl: 3rem;
--space-3xl: 4rem; --space-4xl: 6rem; --space-5xl: 8rem; --space-6xl: 10rem;
--section-pad: clamp(4.5rem, 2.75rem + 5.5vw, 9rem);        /* 72 → 144px block padding */
--section-pad-tight: clamp(3rem, 2rem + 3vw, 5.5rem);
--head-gap: clamp(2rem, 1.5rem + 2vw, 4rem);                 /* head block → body */
--gap: clamp(1rem, 0.75rem + 1vw, 2rem);                     /* grid gap */
--gutter: max(clamp(1rem, 4vw, 4rem), env(safe-area-inset-left), env(safe-area-inset-right));
--container: 82.5rem;                                         /* 1320px content, capped */
--sheet-inset: clamp(0.5rem, 1.5vw, 1.5rem);                  /* rounded sheets inset from viewport */
--header-h: 3.5rem;   /* 56px; 3rem landscape phones; 5rem from 64rem (pill + offsets) */
--dock-h: 4rem;       /* 64px; 3.5rem landscape phones */
```

Breakpoints (mobile first, literal values in media queries): base 0 (320 to 479), `30rem` (480),
`48rem` (768), `64rem` (1024: desktop nav, 12 columns), `80rem` (1280), `120rem` (1920).
Landscape phone: `(orientation: landscape) and (max-height: 30rem)`.

Grid: `.grid { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: var(--gap); }`
with `--cols: 4` (base), `6` (48rem), `12` (64rem). Container:
`.container { width: min(100% - 2 * var(--gutter), var(--container)); margin-inline: auto; }`.
At 1920 and 2560 the container stays 1320px and the gutters grow (hallmark Floor 14); the grounds
and meshes stay full width. `html { scroll-padding-top: calc(var(--header-h) + var(--space-md));
scroll-padding-bottom: calc(var(--dock-h) + var(--space-lg)); }` (dock part only under 64rem).

Section shell (every section): outer `<section>` owns ground and block padding
(`padding-block: var(--section-pad)`), inner `.container` owns width. Sheets
(`.section--sheet`) add `margin-inline: var(--sheet-inset); border-radius: var(--radius-xl);`
and `margin-block: var(--space-lg)` so they read as stacked, curved sheets.

### 2.4 Radii

```
--radius-xs: .5rem;  --radius-sm: .75rem;  --radius-md: 1.25rem;
--radius-lg: 1.75rem; /* cards, tiles, panels (1.5rem under 48rem) */
--radius-xl: 2.25rem; /* sheets, hero visual frame, contact band (1.75rem under 48rem) */
--radius-pill: 999px; /* buttons, chips, header pill, dock */
```

Concentric rule: inner radius = outer radius minus padding, never under `--radius-xs`.

### 2.5 Shadows (one per surface; never a border and a wide shadow together)

```
--shadow-1: 0 1px 2px rgba(9, 33, 47, 0.06), 0 0 0 1px var(--color-ink-a06);          /* resting card */
--shadow-2: 0 18px 40px -18px rgba(9, 33, 47, 0.22), 0 0 0 1px var(--color-ink-a06);  /* hover on linked cards, form card */
--shadow-glass: 0 24px 48px -24px rgba(9, 33, 47, 0.30), 0 0 0 1px var(--color-ink-a06), inset 0 1px 0 var(--color-highlight);
```

### 2.6 Glass recipe (`.glass`, components.css)

```
.glass {
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  backdrop-filter: blur(20px) saturate(1.4);
  border: 1px solid var(--glass-border);
  box-shadow: var(--shadow-glass);
}
.glass--strong { background: var(--glass-bg-strong); } /* dock, sheet, header when scrolled */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass, .glass--strong { background: var(--glass-bg-fallback); }
}
@media (prefers-reduced-transparency: reduce) {
  .glass, .glass--strong { background: var(--color-surface); backdrop-filter: none; -webkit-backdrop-filter: none; }
}
.glass.is-liquid { background: transparent; backdrop-filter: none; -webkit-backdrop-filter: none; } /* liquid layer paints */
```

Text on glass is always `--color-ink` or `--color-ink-2` (contrast in ADR-005).

### 2.7 Z-index scale

```
--z-base: 1; --z-raised: 10; --z-sticky: 200; --z-header: 300; --z-dock: 300;
--z-sheet: 400; --z-toast: 500; --z-skip: 600;
```

### 2.8 Motion tokens

```
--dur-micro: 120ms; --dur-short: 220ms; --dur-long: 420ms; --dur-enter: 700ms;
--ease-out: cubic-bezier(.2,.8,.2,1); --ease-enter: cubic-bezier(.22,1,.36,1);
--ease-in: cubic-bezier(.4,0,1,1); --ease-in-out: cubic-bezier(.65,0,.35,1);
```

### 2.9 Shared components (Task 1, `components.css`)

| Component | Markup | Spec |
|---|---|---|
| Primary button | `<a class="btn btn--primary" href="#contact">Work with us<svg class="icon icon--arrow" aria-hidden="true"><use href="#i-arrow-right"></use></svg></a>` | pill, min-height 48px (44px in the mobile top bar), padding-inline 24px, ink fill, surface text, 16px/600, `white-space: nowrap`. Hover: fill steps to `--color-ink-hover` and `translateY(-1px)`; arrow moves 3px right; active `translateY(1px) scale(.985)`; focus ring; disabled opacity .55 + `cursor: not-allowed` + native attribute. One filled button style on the page. |
| Secondary button | `.btn.btn--secondary` | same box, transparent fill, 1px `--color-ink-a24` border, ink text; hover fill paper-2. On navy: on-navy border/text. |
| Text link | `.link` | ink text, 1px underline in rule colour at rest, underline draws in peacock left to right on hover (background-size on a linear-gradient underline, transform-free), focus ring. |
| Chip | `<span class="chip">` / `.chip--live` | pill, 14px/600, padding 4px 12px, bg peacock-soft, text peacock-strong (6.25:1). `.chip--live` bg marigold-soft text ink. Not interactive. |
| Glass panel | `.glass` + `.panel` | `.panel { border-radius: var(--radius-lg); padding: var(--space-xl); }` (24px under 48rem). |
| Card | `.card` | surface bg, `--shadow-1`, radius-lg, padding `clamp(1.5rem, 1.2rem + 1vw, 2rem)`. Linked cards add `--shadow-2` on hover. Never a card in a card (hallmark Floor 11). |
| Section head | `<header class="section-head">` with `h2.section-head__title[data-reveal="heading"]` and optional `p.section-head__lead` | head block on cols 1-7 (desktop), gap h2→lead `--space-lg`, margin-bottom `--head-gap`. Variant `.section-head--split`: title cols 1-6, lead cols 8-12, baselines aligned (end). |
| Icon | `<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-NAME"></use></svg>` | 20px, `.icon--lg` 24px, stroke currentColor 1.75, `flex-shrink: 0`, aligned to the first text line. Never in a coloured tile. |
| Figure | `<p class="stat"><span class="stat__value figure" data-count="250" data-prefix="₹" data-suffix=" Cr">₹250 Cr</span><span class="stat__label">NRI revenues, 2 years</span></p>` | value display 600 tabular, label 14px/600 muted beneath; sibling stats part with vertical hairlines (top hairlines when stacked). |
| Visually hidden | `.visually-hidden` (utilities.css) | standard clip pattern. |
| Skip link | `<a class="skip-link" href="#main">Skip to content</a>` | hidden until focused, then top-left over the header at `--z-skip`. |

---

## 3. Motion choreography (whole page)

All GSAP inside `motion.media()` (a `gsap.matchMedia()` wrapper with
`(prefers-reduced-motion: no-preference)`). Reduced motion: every row below shows its end state.

| Where | Trigger | Targets and properties | Duration / ease | Stagger | Owner |
|---|---|---|---|---|---|
| Hero entrance | DOMContentLoaded (module init), once | `h1` SplitText `lines` with `mask: "lines"`: yPercent 100 → 0 | 0.7s `expo.out` | 0.08s | Dev A |
| | t = 0.35s | `.hero__lead`, `.hero__actions > *`: y 12 → 0, autoAlpha 0 → 1 | 0.52s `power3.out` | 0.06s | Dev A |
| | t = 0.10s | `.tower__floor` (1 → 7, bottom up): y 16 → 0, autoAlpha 0 → 1 | 0.5s `power3.out` | 0.06s | Dev A |
| | t = 0.80s | `.tower__crown`: scale .9 → 1, autoAlpha 0 → 1 (transform-origin centre) | 0.4s `expo.out` | | Dev A |
| | t = 0.75s | `.hero__panel`: y 12 → 0, autoAlpha 0 → 1; then `motion.countUp` on its figure | 0.5s `power3.out`; count 1.0s | | Dev A |
| | on complete | dispatch `stories:hero-entered` on `document`; set `html[data-hero="entered"]` | | | Dev A |
| Section headings | ScrollTrigger `start: "top 85%"`, once | every `[data-reveal="heading"]`: SplitText lines + mask, yPercent 100 → 0; following `.section-head__lead`: y 12 → 0, autoAlpha 0 → 1 | 0.6s `expo.out`; lead 0.5s delay 0.15s | 0.08s | T1 (motion.js, automatic) |
| Counters | in view (IO, `rootMargin: 0px 0px -15% 0px`), once | every `[data-count]` not `[data-count-manual]`: text from 0 to value via `Intl.NumberFormat("en-IN")` | 1.0s (≤ 4 digits) / 1.2s (more), `power2.out` on the value | | T1 (automatic) |
| Ticker | always (CSS) | `.ticker__track` translateX 0 → -50% | 45s linear infinite; paused on hover, focus-within, off-screen, or `[aria-pressed="true"]` | | Dev A |
| Hero primary magnetic | pointermove within 80px, fine pointer, 64rem+ | `.btn--magnetic`: x/y toward pointer, max 6px; returns on leave | `gsap.quickTo` 0.3s `power3.out` | | Dev A |
| Services spotlight | pointermove over a tile (fine pointer) | tile `--mx`/`--my` custom properties (rAF-throttled); `::before` radial-gradient opacity 0 → 1 on hover | opacity 220ms `--ease-out` | | Dev B |
| Model pinned chapters | ScrollTrigger on `.model__track`, `start: "top top+=" + headerH`, `end: "bottom bottom"`, `scrub: true` (64rem+ only) | sets `section#model[data-active-stage]` 1 → 7; CSS transitions floors and rows (opacity, colour, marker translateY) | CSS 420ms `--ease-out` | | Dev B |
| Cases filter | click a filter | entering cards: autoAlpha 0 → 1, y 8 → 0 (max 12 cards animated) | 0.3s `power3.out` | 0.03s | Dev C |
| Capital bars | in view, once | `.ledger__bar` scaleX 0 → 1 (transform-origin left) | 0.9s `power3.out` | 0.08s | Dev C |
| NRI corridors | in view, once | `.corridor__arc` stroke-dashoffset length → 0; `.corridor__node` autoAlpha 0 → 1 | 0.9s `power2.inOut` | 0.1s | Dev C |
| NRI tabs | click / arrow keys | `.tabs__indicator` translateX + scaleX to the active tab; panel autoAlpha 0 → 1 | 220ms `--ease-out` (CSS) | | Dev C |
| Why word highlight | ScrollTrigger on `#why` statement, `start: "top 80%"`, `end: "bottom 45%"`, `scrub: true` (all widths) | SplitText `words`: color `--color-muted` → `--color-ink` | scrub, ease `none` | 0.1 (in scrub time) | Dev D |
| FAQ | `toggle` event | `.faq__answer` autoAlpha 0 → 1, y -4 → 0; chevron rotate 0 → 180deg | 220ms `--ease-out` (CSS) | | Dev D |
| Contact result | valid submit | `[data-testid="contact-result"]`: autoAlpha 0 → 1, y 8 → 0 | 0.3s `power3.out` | | Dev D |
| Sheet | open / close | panel translateY(100%) → 0; backdrop opacity 0 → 1 | 320ms `--ease-enter` in, 220ms `--ease-in` out (CSS) | | Dev A |
| Nav indicators | scroll-spy change | `.nav__indicator` / `.dock__indicator` translateX + scaleX | 240ms `--ease-out` (CSS) | | Dev A |

Rules: one reveal pattern (headings), two dealt moments (model, why), one loop (ticker). Nothing
else moves on scroll. No card, row or tile fades in on scroll.

---

## 4. Section specifications

Conventions for every section: `<section id="X" class="section X" aria-labelledby="X-title"
data-ground="…" [data-module="X"]>` → `<div class="container">` → content. h2 id is `X-title`.
"Desktop" means 64rem and up, "tablet" 48 to 64rem, "mobile" under 48rem.

### 4.0 Chrome: header, dock, sheet (Dev A; T2)

**Header** `header#site-header.site-header[data-testid="site-header"][data-module="nav"][data-html2canvas-ignore]`
- Logo link `a.brand[href="#home"][aria-label="STORIES Realty, back to top"]`: `img` star mark
  (`assets/img/stories-mark.png`, 32x32 rendered, width/height 128, `alt=""`) + `span.brand__name`
  "STORIES" (Anek 600, 20px) + `span.brand__suffix` "Realty" (Figtree 600 14px, muted). Under
  22.5rem (360px) hide `.brand__suffix` visually (keep the link label).
- Desktop: `nav#primary-nav[aria-label="Primary"]` with `ul.nav__list > li > a.nav__link`
  (7 links, §1.2), `span.nav__indicator[aria-hidden="true"]` (peacock-soft pill under the active
  link), and `a.btn.btn--primary[data-testid="header-cta"]` "Work with us".
- Mobile: links hidden (`display: none` under 64rem), CTA stays, 44px tall, label never wraps.
- Layout: fixed, `inset-inline: 0`, top 0 (mobile, full-width glass--strong bar, 56px, hairline
  bottom ring) / top 12px (desktop: container-width pill, radius-pill, 56px, glass).
  `.is-scrolled` (set when the hero's top sentinel leaves the viewport) switches desktop glass to
  `glass--strong`; nothing else changes with scroll.

**Dock** `nav#dock.dock[aria-label="Sections"][data-testid="dock"][data-html2canvas-ignore]` (mobile only)
- `ul.dock__list` of 5 `li`; items are `a.dock__item[href="#services"][data-testid="dock-services"]`,
  `…dock-model`, `…dock-cases`, `…dock-nri`, and `button.dock__item[type="button"][data-testid="dock-more"]
  [aria-haspopup="dialog"][aria-controls="more-sheet"][aria-expanded="false"]`.
- Item: icon (24px) above `span.dock__label` (13px/600). Min 48x48px, equal widths.
- Active: `aria-current="true"`, ink label, `span.dock__indicator` (4px x 20px peacock bar above the
  icon) slides by transform. Inactive labels ink-2.
- Position: fixed; `left: calc(var(--space-xs) + env(safe-area-inset-left))`;
  `right: calc(var(--space-xs) + env(safe-area-inset-right))`;
  `bottom: calc(var(--space-xs) + env(safe-area-inset-bottom))`; height `--dock-h`; radius-pill;
  `glass glass--strong`; `z-index: var(--z-dock)`.

**Sheet** `dialog#more-sheet.sheet[aria-labelledby="sheet-title"][data-testid="more-sheet"][data-html2canvas-ignore]`
- Grab handle (decorative span), `h2#sheet-title` "All sections" (title size), close
  `button.sheet__close[data-testid="sheet-close"][aria-label="Close menu"]` (icon `x`, 44px).
- `ul.sheet__links` of 7 links (§1.2), each a 56px row: icon, label, `chevron-right` at the end.
- `div.sheet__actions`: three 48px buttons (Call, WhatsApp, Email) in a row (stack under 22.5rem).
- Bottom-anchored, `width: min(100%, 35rem)`, centred, top radius 28px, max-height 85dvh
  (90dvh landscape), `overflow: auto`, `padding-bottom: calc(var(--space-lg) + env(safe-area-inset-bottom))`,
  `glass--strong` on surface; `::backdrop` `--color-scrim`.
- Behaviour (nav.js): open with `showModal()`, set `aria-expanded="true"` on More; close on
  backdrop click, Escape (native), close button and any link (close first, then follow the hash);
  return focus to More.

**Acceptance (T2):**
- [ ] Under 64rem the dock is visible and fixed at the bottom with safe-area padding at 320, 360,
      390, 414 and 768 widths and in 844x390 landscape; above it, nothing is hidden: the footer's
      last line and every focused control stay above the dock.
- [ ] From 64rem the dock and sheet are not rendered (`display: none`) and the 7 desktop links plus
      the CTA fit on one line at 1024 without wrapping.
- [ ] Scroll-spy sets `aria-current="true"` on exactly one dock item / desktop link matching the
      section most in view (or none in the hero).
- [ ] Sheet opens upward, traps focus, closes by Escape, backdrop, close button and link; the More
      button's `aria-expanded` mirrors it; focus returns to More.
- [ ] All targets 44px or more (48 in the dock and sheet); labels never wrap.

### 4.1 `#home` Hero (Dev A; T3)

**Purpose.** Say what STORIES is, for whom, with one hard figure and the main action, in one screen.

**Content (verbatim except as noted):**
- h1 `#home-title.hero__title`: "Transforming projects into legacy."
- `p.hero__lead`: "India's premium real estate professional services firm, built to drive
  exponential growth and fast revenues for developers. We activate markets and build developer
  brands that last."
- Actions `div.hero__actions`: primary "Work with us" (`#contact`, `data-testid="cta-primary"`,
  class `btn--magnetic`), secondary "View our mandates" (`#cases`, `data-testid="cta-secondary"`).
- Glass panel `aside.hero__panel.glass.panel[data-liquid="hero-panel"][data-html2canvas-ignore][aria-labelledby="hero-panel-title"]`:
  `h2#hero-panel-title` "A new era of mandates" (title size; this h2 is legal: it names the panel),
  `ul` with `check` icons: "Work with you, for you, by you"; "Hand-off experience for developers";
  "Sure-shot closing within deadlines"; hairline; `p.hero__stat[data-testid="hero-stat"]`:
  `<span class="figure" data-count="1000" data-prefix="₹" data-suffix="+ Cr" data-count-manual>₹1,000+ Cr</span>`
  then "annual growth and revenues enabled, each year since 2023."
- Visual `div.hero__visual[data-testid="hero-tower"]`: includes `shared/tower.html` (§4.2.1).
  Optional future photo layer `figure.hero__photo[data-slot="hero-photo"][hidden]`.
- Top sentinel `span.hero__sentinel[aria-hidden="true"]` at the top (for header `.is-scrolled`).
- Ground `mesh`. `data-enter` on: `.hero__title`, `.hero__lead`, `.hero__actions`, `.hero__panel`,
  `.hero__visual` (so the inline head script can hold them for the entrance).

**Layout.**
- Mobile: padding-top `--header-h + --space-xl`; stack h1, lead, actions (buttons full width,
  stacked; side by side from 30rem if both fit), panel, tower (max-height 22rem, centred, labels
  hidden). Height = content.
- Tablet: h1 and lead on 5 of 6 columns; actions in a row; then a 2-column row: panel (cols 1-3)
  and tower (cols 4-6, 26rem tall).
- Desktop: `min-height: 100svh` (min 40rem), grid 12: text cols 1-6 vertically centred; visual
  cols 7-12, tower 70% of the viewport height (max 40rem), panel absolutely positioned over the
  tower's lower left (`left: -8%`, `bottom: 6%`, width min(22rem, 70%)). At 1280x800 the h1, lead,
  both buttons and the panel figure are all visible without scrolling (hallmark 44b).
- 1920/2560: container caps at 1320px; the mesh remains full-bleed.

**Acceptance (T3, hero part):**
- [ ] One `h1` on the page with the exact text; both CTAs above the fold at 320x568, 390x844,
      768x1024, 1280x800 and 1440x900.
- [ ] Entrance runs once, ends within 1.3s, dispatches `stories:hero-entered` and sets
      `html[data-hero="entered"]`; with reduced motion or with JS off everything is visible at once.
- [ ] `hero-stat` shows "₹1,000+ Cr" in the HTML source and after the count.
- [ ] Magnetic effect only on fine pointers from 64rem, never past 6px, absent under reduced motion.
- [ ] No layout shift during the entrance (CLS contribution 0).

### 4.2 `#proof` Ticker band (Dev A; T3)

**Content:** `h2#proof-title.visually-hidden` "STORIES in numbers". Eight items, in this order
(figure / label): "₹1,000+ Cr" / "Every year, 2023 to 2025"; "₹100 Cr" / "Monthly streak, 4
months"; "10+" / "Geographies"; "1/60" / "Selective hiring"; "5,000+" / "Channel partners";
"₹250 Cr" / "NRI revenues, 2 years"; "300+" / "Hospitality brands"; "20+ yrs" / "Leadership
experience".

**Markup:** `div.ticker[data-testid="ticker"][data-html2canvas-ignore]` → `ul.ticker__track` with
the 8 `li.ticker__item` (figure display 600 at `--text-figure-s`, label 14px/600 muted) followed by
an identical copy of the 8 items with `aria-hidden="true"` on each copy item. A decorative star
separator (`i-star`, 12px, marigold-deep, `aria-hidden`) between items. Pause control
`button.ticker__toggle[data-testid="ticker-toggle"][aria-pressed="false"]` with label "Pause
numbers" / "Play numbers" (icon pause/play, 44px, at the band's right edge).

**Layout:** full-bleed paper-2 band, 112px tall desktop / 96px mobile, hairline rings top and
bottom. Under reduced motion or `aria-pressed="true"`: animation paused; under reduced motion the
copy is hidden and the 8 items wrap into a static grid (2 columns mobile, 4 tablet, 8 desktop).

**Acceptance:** [ ] 8 unique items exposed to assistive tech (copies hidden);
[ ] pauses on hover, focus-within, toggle and when off-screen; [ ] static under reduced motion;
[ ] no horizontal page scroll at any width (the track is clipped inside the band).

### 4.2.1 Shared: the Storeys tower (Task 1 writes `src/partials/shared/tower.html`)

`<svg class="tower" viewBox="0 0 480 680" role="img" aria-label="The STORIES Model as a seven-storey
tower: 01 Position, 02 Launch, 03 Generate, 04 Activate, 05 Convert, 06 Collect, 07 Advocate">`.
No ids inside (it is included twice).

- Ground: `<line class="tower__ground" x1="16" y1="640" x2="464" y2="640"/>`.
- Floors, bottom up, `<g class="tower__floor" data-stage="N">` each containing:
  `<rect class="tower__slab" x y width height="64" rx="14"/>`,
  `<line class="tower__mullions" x1="x+16" x2="x+w-16" y1="y+44" y2="y+44"/>` (stroke-width 16,
  `stroke-dasharray: 2 14` draws vertical mullions),
  `<text class="tower__label" x="x+20" y="y+28"><tspan class="tower__num">0N</tspan> Name</text>`.

  | N | Name | x | y | width |
  |---|---|---|---|---|
  | 1 | Position | 40 | 576 | 400 |
  | 2 | Launch | 54 | 506 | 372 |
  | 3 | Generate | 68 | 436 | 344 |
  | 4 | Activate | 82 | 366 | 316 |
  | 5 | Convert | 96 | 296 | 288 |
  | 6 | Collect | 110 | 226 | 260 |
  | 7 | Advocate | 124 | 156 | 232 |

- Crown: `<g class="tower__crown"><image href="assets/img/stories-mark.png" x="204" y="72"
  width="72" height="72"/></g>`.
- Default styling (components.css, T1): slab fill surface, stroke `--color-ink-a16` (1.5);
  mullions `--color-peacock-a35`; label Figtree 600, font-size 17 (SVG units), fill ink; number
  fill peacock;
  floor 7's mullions marigold (the seal). `.tower__label { display: none }` under 48rem.
- States (used by `#model`): `[data-state="todo"]` opacity .35; `[data-state="done"]` normal;
  `[data-state="active"]` slab stroke marigold 2.5, mullions marigold, label weight 600 colour
  on-navy (navy variant). The navy variant (`.tower--navy` on a wrapper in `#model`) recolours:
  slab fill navy-2, stroke `--color-on-navy-a20`, label on-navy, number marigold.

### 4.3 `#about` Founder and positioning (Dev B; T4)

**Content:** h2 "Built by someone who has lived it."; quote (`blockquote.about__quote > p`):
"Real estate is not sold. It is carefully positioned, to highlight locations, establish narratives,
foster cultures, enabling communities." with `footer > cite`: "Sudeep Swaroop, Mentor, CEO and
Founder"; bio `p`: "Sudeep has spent over 20 years working in India's most dynamic real estate
markets. He founded STORIES to redefine what a professional strategic services firm could be. He
is a strategist, part storyteller and part builder, and he leads mandates across Bengaluru,
Chennai, Pune and international NRI corridors."; `h3` "Career associations" + `ul.about__assoc`:
CBRE, Puravankara, Taj, IL&FS, Cushman & Wakefield, Axiom Estates, DLF, Lamborghini (text only).

**Visual:** `figure.about__portrait[data-slot="founder-portrait"]` 4:5 navy panel (radius-xl)
showing the star mark (96px) and the monogram "SS" (Anek 500 at `--text-display`, marigold) with
`role="img" aria-label="Sudeep Swaroop monogram"`. When a photo arrives it becomes
`<img src="assets/img/photos/sudeep-swaroop.webp" …>` inside the figure (HANDOFF § 9).

**Layout:** mobile: h2, quote (title size), portrait (16:10, max 20rem tall), cite, bio,
associations (2 columns). Tablet: portrait cols 1-2 beside text cols 3-6. Desktop: portrait cols
1-5 (4:5, 36rem max), text cols 7-12; quote at `--text-title` (26px) Anek 500, hanging punctuation.

**Acceptance:** [ ] no visible eyebrow; [ ] quote is a `blockquote` with `cite`;
[ ] portrait slot shows the monogram plate (never an empty frame); [ ] associations are plain text.

### 4.4 `#catalysts` Pain points (Dev B; T4)

**Content:** h2 "We create the conditions that make customers want to buy."; lead "Whether you
sell hotcakes or niche luxury, revenue is the air you breathe. We go after the three things that
most often slow a project down."; `ol.catalysts__list` with 3 `li`:
1. h3 "Weak positioning", p "Projects launch without a story. That means generic pricing, generic
   leads and no reason to choose you. We fix this through brand storytelling and pricing strategy
   before launch."
2. h3 "Under-powered salesforce", p "Teams are hired in a hurry and left untrained. We hire just 1
   in 60 applicants, then deploy, coach and rehearse every sales flow until it closes."
3. h3 "Leaky funnels & collections", p "Leads are expensive, channel partners sit idle and payment
   stages slip. We bring tech-led lead generation, active CP engagement and a simple MIS that keeps
   stage-wise collections on time."

**Layout:** Rows. Desktop: head block cols 1-5 (`position: sticky` is not used); rows cols 6-12,
each row a 3-column sub-grid: CSS counter numeral "01" (display 500 at `--text-figure-s`, peacock),
title, text; rows parted by hairlines. Mobile/tablet: head, then rows stacked (numeral above title).

**Acceptance:** [ ] real `<ol>` with CSS `counter()` numerals (no "01" text in the HTML);
[ ] 3 rows; [ ] hairline separators, no cards.

### 4.5 `#services` Service delivery pillars (Dev B; T5)

**Content:** h2 "Our service delivery pillars."; lead "One accountable team, from product and
pricing through to the final collection."

Ten tiles, each `a.services__tile[href="#contact"][data-pillar="…"][data-interest="…"]`
(the whole tile is the link; accessible name = its h3 via `aria-labelledby`), each with an icon
before the h3 (inline), h3, p:

| # | data-pillar | Icon | h3 | p (verbatim) | data-interest |
|---|---|---|---|---|---|
| 1 | `sales` (lead) | trending-up | Sales management, high performance | Product development, pricing strategy, benchmarking, phased price appreciation and a sales roadmap built around your project's positioning. Plus `ol.services__steps`: 01 Strategy & Pricing; 02 Brand & LeadGen; 03 Sales Velocity; 04 CRM & Collections (numerals by CSS counter) | `mandate` |
| 2 | `brand` | badge-check | Brand GTMs, CX & storytelling | Distinctive real estate brands that earn trust and a strong online trust score, build recognition and hold long-term value. Launches are coordinated and synchronised. | `mandate` |
| 3 | `leadgen` | target | LeadGen & 360° marketing | We find the right audience and build a compelling market identity using data and advanced technology. We never stop until CPLs improve. | `leadgen` |
| 4 | `nri` | plane | NRI relations | Three months to prepare, one month to execute. Focused campaigns and roadshows build NRI trust across 7 countries. | `nri` |
| 5 | `consulting` | graduation-cap | Pure high-performance consulting & strategy | Even without a mandate, we are the developer's best friend. We structure, strategise, recruit, train, coach, monitor and run high-performance sales. | `consulting` |
| 6 | `funding` | landmark | Funding facilitation | We connect developers with the right financial partners, investors and funding structures to support delivery, and we handle M&A and strategic partnerships. | `funding` |
| 7 | `hospitality` | hotel | Hospitality & brand partnerships | We broker collaborations with leading hospitality and lifestyle brands that add value and prestige to your project. | `alliance` |
| 8 | `crm` | building-2 | Property, asset & CRM management | 45,000 guests, 18 resorts and 21+ OTAs, all managed on simple tech with SOP-trained teams and 5-star reviews. A dedicated CRM desk handles bank APFs and collections. | `crm` |
| 9 | `channel` | handshake | Channel partner network | Access to 5000+ active channel partners across Pune, Mumbai and Bengaluru, driving real footfall to your project. Big figure: `5,000+` with label "Partners" (`data-count="5000" data-suffix="+"`). Write "5,000+" in the p as well (data issue 10). | `mandate` |
| 10 | `practices` | sparkles | New practices | Chips: Digital Transformation; AI Integrations; Branding & Website Creation; Online Product Launches; Hospitality Marketing; Destination, Escape & Retreat Marketing | `digital` |

**Bento spans.** Desktop (12 columns, `grid-auto-rows: minmax(15rem, auto)`): sales cols 1-7 rows
1-2; brand 8-12 row 1; leadgen 8-12 row 2; nri 1-4 row 3; consulting 5-8 row 3; funding 9-12 row 3;
hospitality 1-5 row 4; crm 6-12 row 4; channel 1-6 row 5; practices 7-12 row 5.
Tablet (6 columns): sales 6; brand 3, leadgen 3; nri 3, consulting 3; funding 3, hospitality 3;
crm 6; channel 3, practices 3. Mobile: one column in table order.

**Tile style:** `.card` look (surface, `--shadow-1`, radius-lg, padding 32/24px), icon 24px ink-2,
h3 at `--text-title`, p 16px ink-2 (max 46ch). Lead tile: h3 at `--text-figure-s`. Channel tile:
figure at `--text-section`. Hover (fine pointer): spotlight `::before`
`radial-gradient(18rem circle at var(--mx) var(--my), var(--color-spotlight), var(--color-spotlight-0) 70%)`
fades in; `--shadow-2`; no lift, no scale. Focus: ring on the tile. Arrow icon (`arrow-up-right`,
20px) in the top-right corner of each tile signals the link.

**JS (services.js):** spotlight pointer tracking on fine pointers only (one rAF per frame,
`pointermove` passive); nothing else. The click preselect lives in contact.js (Dev D).

**Acceptance:** [ ] 10 tiles, 9 with `data-pillar` matching the table plus `practices`;
[ ] each tile is one link to `#contact` with a valid `data-interest`; [ ] bento spans as specified at
1024, 1280, 1440 with no empty cell; [ ] spotlight absent on touch and under reduced motion
(the hover colour still appears).

### 4.6 `#model` The STORIES Model (Dev B; T6)

**Content:** h2 "From first story to last collection."; lead "One accountable thread through every
stage of a project's revenue journey, run against monthly targets that we set with you."

`ol.model__stages` with 7 `li.model__stage[data-stage="N"]`: numeral (CSS counter), `h3` stage
name, `p` description: Position / Story, product & pricing; Launch / Synchronised brand GTM;
Generate / High-intent leads, lower CPLs; Activate / CPs, NRI & alliances; Convert / Coached,
classy selling; Collect / CRM, APFs & stage-wise MIS; Advocate / Communities & referrals.

Comparison `table.compare[data-testid="compare"]`: `caption` "Typical developer journey compared
with the STORIES-led journey" (visually styled as an h3-size line), `thead` columns "Typical
developer journey" | "STORIES-led journey", 4 `tbody tr` (verbatim pairs from CONTENT.md §6).
Typical cells prefixed with icon `x` (muted), STORIES cells with `check` (marigold).

**Structure:** `div.model__track` → `div.model__frame` (sticky) → `div.model__tower.tower--navy`
(includes `shared/tower.html`, `data-testid="model-tower"`) + `ol.model__stages`.

**Layout.**
- Desktop (64rem+, motion allowed): `.model__track { height: 260svh }`; `.model__frame
  { position: sticky; top: calc(var(--header-h) + var(--space-lg)); height: calc(100svh - var(--header-h) - 2 * var(--space-lg)); }`,
  grid: tower cols 1-5 (fits frame height), stages cols 7-12 (7 rows, each 56 to 72px, the active
  one at full on-navy, others on-navy-muted; a marigold marker bar slides to the active row).
- The HTML ships `section#model[data-active-stage="all"]` and `data-state="done"` on every floor
  and stage; JS changes them only in the desktop, motion-allowed case.
- Desktop with reduced motion, tablet and mobile: track height auto, frame static; tower 20rem tall
  centred above the list; every stage and floor `data-state="done"`;
  `section#model[data-active-stage="all"]`.
- Comparison below the track: desktop a 2-column table full width; under 48rem each row restacks
  as two labelled blocks (`td::before { content: attr(data-label) }`), keeping both visible (F25).

**JS (model.js):** inside `motion.media()` with `(min-width: 64rem)` and no reduced motion:
ScrollTrigger on `.model__track` (`start: "top top+=" + headerOffset`, `end: "bottom bottom"`,
`scrub: true`, `onUpdate`), stage = clamp(1, 7, floor(progress × 7) + 1); on change set
`section.dataset.activeStage = stage` and `data-state` on each floor and stage
(`done` below, `active` at, `todo` above). Revert function restores `all`/`done`.

**Acceptance:** [ ] at 1440 scrolling through the track moves `data-active-stage` from 1 to 7 in
order and back when scrolling up; [ ] at 390 and under reduced motion `data-active-stage="all"`
and all seven stages read at full contrast; [ ] no ScrollTrigger pin (no `.pin-spacer` in the DOM);
[ ] the comparison has 4 rows and both columns readable at 320.

### 4.7 `#cases` Signature case studies and mandates (Dev C; T7)

**Content:** h2 "Signature case studies & mandates."; lead "Proven sales results across
ultra-luxury, villas, plotted developments, branded residences and hospitality."

Filters `div.cases__filters[role="group"][aria-label="Filter case studies"]` with
`button.filter[type="button"][data-filter][aria-pressed]`: `all` "All" (pressed by default),
`current` "Current mandates", `signature` "Signature cases", `results` "Sales results". Live
count `p.cases__count[data-testid="cases-count"][aria-live="polite"]`: "Showing 19 projects" (or
7, 3, 5).

Cards `article.case[data-category]` (each `h3.case__name`; hidden photo slot
`figure.case__media[data-slot="case-<slug>"][hidden]` first):

| Category | Name (slug) | Status line | Outcome (`p.case__outcome`, display 600 at `--text-figure-s`) | Details |
|---|---|---|---|---|
| current | Sterlitee Regal Park (`sterlitee-regal-park`) | chip "Live" + "2026 to now" | | `dl`: Type Villa project; Location Electronic City; Scope Exclusive sales & marketing mandate |
| current | Endeavour Groups (`endeavour-groups`) | same | | Location Electronic City Phase I, Bengaluru; Scope Sales & marketing mandate, Endeavour Evara |
| current | Cradle of Life (`cradle-of-life`) | same | | Type Senior living; Location Talegaon, Pune; Scope Sales SOP, training & NRI campaigns |
| current | Earth Aroma (`earth-aroma`) | same | | Type Villa plots; Scope Sales & marketing mandate |
| current | Swasya Living (`swasya-living`) | same | | Scope Sales & funding support |
| current | Sanghavi Eshan (`sanghavi-eshan`) | same | | Scope Sales & marketing mandate |
| current | Pura Vida Villas (`pura-vida-villas`) | same | | Type Villa project; Scope Sales & marketing mandate |
| signature | Amberstone (`amberstone`) | `<time>2025</time>`, chip "5 projects in 8 months" | ₹360 Cr in 5 months | `ul`: Delivered a blitz of ₹360 Cr in sales in 5 months; Built and scaled the SMC team; Helped establish award-winning brand positioning |
| signature | Taj Skyview (`taj-skyview`) | `<time>2024</time>` | | Facilitated the branded residence concept; Created the positioning strategy; Developed the luxury customer journey and monitored sales |
| signature | Lamborghini Residences (`lamborghini-residences`) | `<time>2024</time>` | | Marketed ultra-luxury inventory; Strong pre-launch traction |
| results | Geethanjali Urban X (`geethanjali-urban-x`) | | Sold out | 140 villas and Block A's 60 apartments sold out; Developed the luxury customer journey and monitored sales |
| results | Natura (`natura`) | | 221 villas | 221 villas sold through at Natura Atavi; With a team of just 6 |
| results | Makuta (`makuta`) | | 20% at launch | Sold 20% of inventory at launch; Developed the entire experience centre |
| results | Vibez Estates (`vibez-estates`) | `<time>2024</time>` | | Managed sales & growth; 3 projects launched in quick succession |
| results | Lifestyle Housing (`lifestyle-housing`) | `<time>2024</time>` | | Created the positioning strategy; Developed the luxury customer journey and monitored sales |
| legacy | Elements (`elements`) | `<time>2025</time>`, chip "Legacy client" | | Helped establish award-winning brand positioning |
| legacy | Olympia Group (`olympia-group`) | `<time>2008</time>`, chip "Legacy client" | | Helped establish award-winning brand positioning |
| legacy | Artha & Axiom (`artha-axiom`) | `<time>2014</time>`, chip "Legacy client" | | Created the positioning strategy; Developed the luxury customer journey and monitored sales |
| legacy | HomeBee Stays (`homebee-stays`) | `<time>2022</time>`, chip "Legacy client" | | Hospitality & property management brand; 45,000 guests across 18 resorts |

Legacy cards show only under "All". Signature cards carry `.case--featured`.

**Layout:** grid `grid-auto-flow: dense`; mobile 1 column; 48rem 2 columns; 64rem 3 columns with
`.case--featured` spanning 2. Filters: one row; under 48rem a horizontal scroll rail
(`overflow-x: auto`, scroll-snap, the rail itself clipped inside the container so the page never
scrolls sideways), buttons 44px, `white-space: nowrap`. Cards: `.card` look, not links (no hover
effect, hallmark 11).

**JS (cases.js):** click → set `aria-pressed` (exactly one true), toggle `hidden` on cards whose
`data-category` does not match (`all` shows every card), update the count text, animate entering
cards (§3). Without JS all cards show and the filter group is hidden (`html:not(.js) .cases__filters { display: none }`).

**Acceptance:** [ ] counts: all 19, current 7, signature 3, results 5; [ ] exactly one
`aria-pressed="true"`; [ ] count text updates and is announced; [ ] no `[Add …]` text anywhere;
[ ] every card has an h3; [ ] filter rail never causes page overflow at 320.

### 4.8 `#capital` Capital and funding support (Dev C; T8)

**Content:** h2 "Capital & funding support."; lead "We help developers access funding at every
level and layer: structured debt, equity partners, mergers and acquisitions."; total
`p.capital__total[data-testid="capital-total"]`: `<span class="figure" data-count="365" data-prefix="₹" data-suffix=" Cr">₹365 Cr</span>`
+ label "Project funding, M&A & partnerships facilitated"; caption "Funding fulfilled, plus mergers
& acquisitions completed."

Ledger `table.ledger[data-testid="ledger"]` (`caption.visually-hidden` "Funding facilitated by
deal"), columns Deal | Type | Amount; 6 rows `tr.ledger__row[data-amount]`:
Storii by ITC × Vibez Estates | Brand partnership & funding | ₹122 Cr (122);
Soulstreet by Navavedam | Project funding | ₹120 Cr (120);
Cradle of Life | Project funding | ₹70 Cr (70);
Parisara Builders | Project funding | ₹30 Cr (30);
Swasya Living | Project funding | ₹14 Cr (14);
Kaira Inner Circle × Vibez Estates | Strategic partnership | ₹9 Cr (9).
Each Amount cell holds the value text and `span.ledger__bar[aria-hidden="true"]` with
`style="--share: <amount/122 rounded to 3 decimals>"` (bar width = share of the largest deal).

**Layout:** desktop split: text + total cols 1-5; ledger cols 6-12, rows 64px, bars peacock on a
paper-3 track, values right-aligned tabular. Mobile: stacked; each row restacks: deal (600) and
amount on one line, type below (muted), bar full width under them.

**Acceptance:** [ ] six rows whose amounts sum to 365; [ ] bars scale from 0 once in view and sit
at `--share` under reduced motion; [ ] total reads "₹365 Cr" in HTML.

### 4.9 `#nri` NRI desk (Dev C; T9)

**Content:** h2 "NRI sales journeys, solved fearlessly."; lead "We solve problems fearlessly and
resourcefully. Our NRI desk builds trust with the Indian diaspora through focused campaigns,
roadshows and on-ground offices: three months to prepare, one month to execute."
Figures row `div.nri__stats` (4 `.stat`): ₹250 Cr "NRI revenues, 2 years" (`data-count="250"`);
30+ "USA cities" (`data-count="30" data-suffix="+"`); 7 "Countries"; 2 "Overseas desks".

Method bar `figure.nri__method[aria-label="Three months to prepare, one month to execute"]`: a
4-segment bar, 3 segments peacock-soft labelled "Prepare, 3 months", 1 segment peacock labelled
"Execute, 1 month".

Corridor diagram `svg.corridor[role="img"][aria-label="NRI corridors from Bengaluru to the USA,
UAE, UK, Canada, Malaysia, Singapore and Australia, with desks in Dubai and Kuala Lumpur"]`,
`viewBox="0 0 560 360"`, schematic (not a map): hub `circle.corridor__hub` at (96, 260) labelled
"Bengaluru"; nodes `g.corridor__node[data-country]` with label text: USA (512, 120), Canada
(452, 48), UK (356, 76), UAE (300, 196, desk ring + "Dubai desk"), Malaysia (340, 288, desk ring +
"Kuala Lumpur desk"), Singapore (424, 318), Australia (516, 300); `path.corridor__arc` quadratic
curves from the hub to each node (control point 40% along, lifted 60 units), stroke peacock 1.5,
desk arcs marigold 2.

Switcher: `div.tabs[data-testid="nri-tabs"]` → `div[role="tablist"][aria-label="NRI coverage"]`
with `button[role="tab"]#tab-india[aria-controls="panel-india"][aria-selected="true"]` "India"
and `#tab-international[aria-controls="panel-international"][aria-selected="false"][tabindex="-1"]`
"International", `span.tabs__indicator`; panels `div[role="tabpanel"]#panel-india[aria-labelledby="tab-india"]`
(`ul` chips: Bengaluru, Chennai, Pune, Hyderabad, Vizag, Coimbatore, Mysuru, Goa, Sakleshpur,
Chikkamagaluru) and `#panel-international[hidden]` (USA, UAE, UK, Canada, Malaysia, Singapore,
Australia).

Offices `ul.nri__offices` → 2 `li.office[data-office="DXB"|"KL"]` cards: `h3` "Dubai" / "Kuala
Lumpur" with the code as a chip ("DXB", "KL"), icon `map-pin`, address `address`: "Lake City Tower,
near DMCC Metro, Jumeirah Lakes Towers, Dubai, UAE" / "Sentral Suites, Brickfields; 3 Towers,
Ampang, Kuala Lumpur, Malaysia".

**Layout:** head; figures row (4 across with vertical hairlines desktop, 2x2 mobile); then
desktop split: diagram + method bar cols 1-6, switcher + offices cols 7-12. Tablet/mobile stacked
in that order; diagram full width (min 18rem tall at 320, labels at least 13px rendered: use
`font-size` in SVG units scaled so labels stay readable, or hide secondary labels under 30rem and
keep the aria-label).

**JS (nri.js):** ARIA tabs (click, Left/Right, Home/End; roving tabindex; `hidden` on inactive
panels; indicator transform). Arcs draw in view (§3). Without JS: both panels visible (no
`hidden` until JS initialises; JS adds `hidden` to the inactive panel), tablist hidden.

**Acceptance:** [ ] tabs pass keyboard pattern; exactly one `aria-selected="true"`; [ ] 10 India
cities and 7 countries; [ ] both offices with full addresses; [ ] figures show final values in HTML.

### 4.10 `#alliances` Hospitality and brand alliances (Dev C; T10)

**Content:** h2 "Brands that turn projects into destinations."; lead "Branded residences,
sale-and-leaseback, fractionals and serviced studios. We bring the brand, the operator and the
buyer to the table."
Partner grid `ul.alliances__partners` (8 `li`, names in Anek 500 at `--text-title`, note line 14px
muted): Taj / IHCL umbrella; Marriott International; Hyatt Hotels; Tonino Lamborghini / Branded
living; Louvre, Sarovar, Radisson (as `ul` of three names); Wyndham, Cygnett, Ramada; Sayaji,
Best Western; "+ 300 more" / At your disposal.
Offers `ul.alliances__offers` (4): "300+" Brands at your disposal; "10" Brands for sale &
leaseback; Sell fractionals; Sell branded real estate. Statement `p.alliances__line`
(`--text-display-s`, Anek): "Name it: we will get it for you."
HomeBee `div.alliances__homebee.card`: h3 "HomeBee Stays"; 3 `.stat`: 45,000 Guests hosted
(`data-count="45000"`); 18 Resorts managed; 21+ OTAs integrated (`data-suffix="+"`); caption
"Property & asset management through HomeBee Stays. We run simple tech and SOP-trained teams, and
earn 5-star reviews."

**Layout:** marigold-soft sheet. Partner grid: desktop 4x2 cells parted by hairlines (no cards),
tablet 2x4, mobile 1 column list with hairlines. Offers: 4 across desktop, 2x2 mobile. Statement
full width. HomeBee card: desktop cols 1-12 with the 3 figures across; mobile stacked figures.
No logos; names are type (hallmark 46a; trademarks line in footer).

**Acceptance:** [ ] no drawn or raster partner logos; [ ] no middle-dot strings; [ ] HomeBee
figures final in HTML; [ ] contrast of all text on marigold-soft ≥ 4.5:1 (ink and ink-2 only).

### 4.11 `#why` Benefits statement (Dev D; T11)

**Content:** h2 `#why-title.why__statement[data-testid="statement"]` (no `data-reveal`; display
500 at `--text-display-s`, max-width 20ch): "We don't sell real estate. We build stories that
people buy into."; `p.lead`: "We enable the cultures and narratives that form communities. That is
why developers trust us with their monthly revenue goals."
`ul.why__benefits` (7 `li`, icon + `h3` + `p`): compass "Appealing project positioning" /
"Storytelling that sets you apart"; gauge "Faster sales velocity" / "Sharp pricing and in-depth
pitching"; heart-handshake "Better customer experience" / "Rehearsed, advisory sales flows"; gem
"Premium brand perception" / "A stronger trust score online and offline"; wallet "Access to
capital" / "Structured debt and equity partners"; waypoints "Strategic partnerships" / "M&A deals
and brand alliances"; piggy-bank "Marketing savings" / "Advanced tech for lower CPAs".

**Layout:** statement on 10 of 12 columns; benefits grid 4 columns desktop (4 + 3), 2 tablet, 1
mobile; items open (no cards), hairline top on each.

**JS (why.js):** word highlight (§3) at all widths when motion is allowed; SplitText `words`;
revert restores ink colour. Initial colour is muted (5.43:1), so the text is legible at every step.

**Acceptance:** [ ] statement words end in ink colour after scrolling past; [ ] under reduced
motion the statement is ink from the start; [ ] 7 benefits.

### 4.12 `#team` The enablers (Dev D; T11)

**Content:** h2 "Behind every story we build."; lead "This team recruits, refines and
strengthens our salesforce across every project site. We hire one in sixty and coach them to an
ultra-luxury standard."
`div.team__group[data-level="leadership"]` with h3 "Leadership (CxOs)" and `ul` of 5
`li.member`; `div.team__group[data-level="middle"]` with h3 "Middle management" and 4 members.
Member: `span.member__initials[aria-hidden="true"]` (48px peacock-soft disc, Anek 600, peacock-strong),
`p.member__name` (600), `p.member__role` (ink-2), `p.member__years` (chip). Data:
Sudeep Swaroop SS / Founder & CEO / 20+ years; Arnab B AB / Co-founder: Land, Finance, CPs / 16+
years; Kruthi I G KI / HR, Recruitment, Training / 13+ years; Sudhir Padhy SP / Director Projects,
PMC / 30+ years; Devaki S DS / Recruitment Manager / 35+ years; Ayaan Sahu AS / Head Marketing /
16+ years; Nisha D'Souza ND / Backend CRM Ops Lead / 12+ years; Kalpajit Choudhury KC / Sourcing &
Channels / 5+ years; Sushma Y SY / CP Activation Manager / 5+ years.

**Layout:** paper-2 sheet; leadership 5 across desktop (`repeat(5, minmax(0,1fr))`), 3 tablet,
1-column rows mobile (initials left, text right); middle 4 across desktop, 2 tablet, rows mobile.
Members are open plates (no card), hairline top.

**Acceptance:** [ ] 5 + 4 members with exact names; [ ] no portrait slots; [ ] initials hidden
from assistive tech.

### 4.13 `#faq` Questions developers ask us (Dev D; T12)

**Content:** h2 "Questions developers ask us."; lead "Don't see yours? Call us or message us on
WhatsApp and we'll answer within 24 hours."; actions: secondary "Call us" (`tel:+919108877007`,
icon phone), secondary "Message on WhatsApp" (prefill URL, icon message-circle).
`div.faq__list` of 7 `details.faq__item` (first has `open`), each `summary.faq__q` (question text +
`chevron-down` icon) and `div.faq__answer > p` (verbatim Q&A from CONTENT.md §16).

**Layout:** desktop head block cols 1-4 with actions, list cols 6-12; mobile stacked. Summary rows
min 56px, 18px/600 text, hairline separators.

**JS (faq.js):** optional only: add `data-state` for the fade (§3). Native behaviour works without
JS. No height animation.

**Acceptance:** [ ] 7 items, first open; [ ] keyboard Enter/Space toggles; [ ] answers text exact;
[ ] "within 24 hours" (not "within the day").

### 4.14 `#contact` Let's write your project's next story (Dev D; T13)

**Content:** h2 "Let's write your project's next story."; lead "Tell us about your project. Our
leadership team will respond within 24 hours."
Direct card `aside.contact__direct.glass.panel[data-liquid="contact-card"][data-html2canvas-ignore][aria-label="Contact details"]`
with rows (icon + label + link): Phone `+91 91088 77007` (`tel:+919108877007`); WhatsApp
(brand mark `assets/icons/whatsapp.svg`, 20px, `alt=""`) "Message us on WhatsApp" (prefill URL);
Email `hello@storiesrealty.in` (mailto); Head office (map-pin) `address`: "L-148, 5th Main Rd,
Sector 6, HSR Layout, Bengaluru, Karnataka 560102".

Form `form#contact-form.contact__form.card[data-testid="contact-form"][novalidate]
[action="mailto:hello@storiesrealty.in"][method="post"][enctype="text/plain"]`:

| Field | id / name | Element | Label | Placeholder | Rules |
|---|---|---|---|---|---|
| Name | `f-name` / `name` | input text, `autocomplete="name"`, `required` | Name | Your name | 2 to 80 chars trimmed |
| Company | `f-company` / `company` | input text, `autocomplete="organization"` | Company | Developer / Group | optional, 120 max |
| Phone | `f-phone` / `phone` | input `type="tel"`, `inputmode="tel"`, `autocomplete="tel"`, `required` | Phone | +91 | 10 to 15 digits after removing spaces, `-`, `(`, `)`, leading `+` |
| Email | `f-email` / `email` | input `type="email"`, `autocomplete="email"` | Email | you@company.com | optional; valid if present |
| Interest | `f-interest` / `interest` | select | I'm interested in | first option "Choose a service" (value "") | optional |
| Project | `f-project` / `project` | textarea, 4 rows, `maxlength="1000"` | Project details | Location, typology, inventory, launch timeline | optional |

Select options (value / text): `mandate` End-to-end sales & marketing mandate; `leadgen` LeadGen &
360° marketing; `consulting` Sales consulting & team building; `nri` NRI sales desk; `alliance`
Hospitality / brand alliance; `funding` Funding, M&A & partnerships; `crm` CRM & collections;
`digital` Digital, AI & website.

Each field: `<label for>`, control, `p.field__error#f-<field>-error` (reserved `min-height: 1lh`).
Error texts: name "Add your name."; phone "Add a phone number with 10 to 15 digits."; email "Write
an email address with an @, or leave it empty." Submit `button.btn.btn--primary[type="submit"]
[data-testid="contact-submit"]` "Schedule a consultation" + arrow icon; hint
`p.contact__hint` "We'll prepare a WhatsApp message with your details filled in."; status
`p.form__status[role="status"][data-testid="form-status"]`.
Result `div.contact__result[data-testid="contact-result"][hidden][tabindex="-1"]`: `h3` "Your
details are ready." + `p` "Tap below to send them to us on WhatsApp." + `a.btn.btn--primary
[data-testid="whatsapp-send"]` "Send on WhatsApp" (brand mark, `target="_blank" rel="noopener"`)
+ `a.btn.btn--secondary[data-testid="mailto-send"]` "Email instead".
(When the result shows, the form's submit button becomes secondary-styled to keep one filled
primary per view.)

Message format (lines joined with `\n`, empty fields omitted):
```
Hi STORIES, I'd like to schedule a consultation.
Name: <name>
Company: <company>
Phone: <phone>
Email: <email>
Interested in: <option text>
Project: <project>
```
WhatsApp href `https://wa.me/919108877007?text=` + `encodeURIComponent(message)`; mailto href
`mailto:hello@storiesrealty.in?subject=` + `encodeURIComponent("Consultation request from " + name)`
+ `&body=` + `encodeURIComponent(message)`.

**Layout:** mesh sheet. Desktop: head + direct card cols 1-5, form cols 6-12 (fields 2 columns:
name | company, phone | email, interest full, project full). Mobile: head, form, direct card.
Inputs 48px, 16px text, radius-sm, 1px muted border; focus ring inset outline (never a border
change); invalid border error colour.

**JS (contact.js):** validation and composition per ADR-010; `[data-interest]` click delegate on
`document` preselects the option (and focuses Name after scrolling); editing any field after a
result hides the result (details changed). No storage.

**Acceptance:** [ ] empty submit shows both name and phone errors, focuses Name, status reads
"Please add your name and phone number."; [ ] invalid email blocks; empty email allowed;
[ ] valid submit reveals the result with correct WhatsApp and mailto hrefs (encoded, empty fields
omitted, option text not value); [ ] no "sent" or "thank you" text appears anywhere;
[ ] clicking a services tile preselects the matching option.

### 4.15 Footer (Dev D; T13)

`footer.site-footer[data-testid="site-footer"][data-ground="navy"]`: radius-xl top corners, inset
like sheets. Row 1: `img` `assets/img/source-1.webp` (width 420 height 435 attributes, rendered
140px wide, `loading="lazy"`, alt "STORIES Realty: New Age, AI Powered, Catalytical") + tagline
"India's premium real estate professional services firm for developers." Row 2: three `nav`
columns with `h3`s "Company", "Services", "Connect" (§1.2). Row 3: `ul.footer__locations`:
Bengaluru, Chennai, Pune, Hyderabad, Dubai, Kuala Lumpur (spaced, no dots). Row 4 legal:
"© 2026 STORIES Realty · Mandala Academia Pvt Ltd. All rights reserved." / "Hotel and brand names
are trademarks of their owners." / "Icons: Lucide (ISC). Type: Anek Latin and Figtree (SIL OFL)."
Links on navy: on-navy, underline marigold on hover; focus ring marigold. Under 64rem the footer's
bottom padding adds `--dock-h + safe-area`.

**Acceptance:** [ ] no LinkedIn/Instagram links; [ ] Careers links to `#contact`; [ ] legal line
exact; [ ] last line visible above the dock at 320 to 768.

### 4.16 Icons used (Task 1 builds the sprite with exactly these; more via Integration)

arrow-right, arrow-up-right, check, x, chevron-down, chevron-right, layout-grid, layers, award,
globe, ellipsis, user-round, landmark, hotel, sparkles, users, circle-question-mark, send, phone,
message-circle, mail, map-pin, pause, play, star, trending-up, badge-check, target, plane,
graduation-cap, building-2, handshake, compass, gauge, heart-handshake, gem, wallet, waypoints,
piggy-bank, quote.

---

## 5. Global acceptance criteria (the Integration task verifies all)

- [ ] `node build.mjs` exits 0; `node build.mjs --check` exits 0 on a clean tree.
- [ ] No horizontal scroll at 320, 360, 390, 414, 768, 1024, 1280, 1440, 1920, 2560 widths and at
      844x390 and 667x375 landscape (`document.documentElement.scrollWidth <= innerWidth`).
- [ ] Body text 16px or more; nothing below 13px; tap targets 44px or more.
- [ ] Zero `pageerror`s and zero `console.error`s at load and after scrolling to the bottom
      (liquid-glass `console.log` lines are allowed).
- [ ] Every in-page link resolves to an element; every `<img>` has `alt`, `width`, `height` and a
      file that exists; all URLs relative (except og/canonical).
- [ ] Reduced motion: no element left with opacity below 1 or a non-identity transform from
      animations; marquee static; model `data-active-stage="all"`.
- [ ] JS disabled: every section's text visible; form and direct contacts visible.
- [ ] Copy: no em/en dashes, no `→` glyphs, no `[` placeholders, no middle-dot strings except the
      legal line; every figure as CONTENT.md (with data-issue fixes).
- [ ] Performance budgets of ADR-011; Lighthouse mobile scores as listed.
- [ ] Hallmark sloplint run with every FAIL fixed and every REFLEX fixed or waived in the stamp.

---

## 6. Task breakdown

### 6.0 Dependency graph and schedule

```
T1 Foundation (one developer, first; target small)
 ├─► Dev A: T2 Chrome ─► T3 Hero + Proof
 ├─► Dev B: T4 About + Catalysts ─► T5 Services ─► T6 Model
 ├─► Dev C: T7 Cases ─► T8 Capital ─► T9 NRI ─► T10 Alliances
 └─► Dev D: T11 Why + Team ─► T12 FAQ ─► T13 Contact + Footer ─► T14 Liquid glass
                                   all ─► T15 Integration (one developer, last)
```

Rules for everyone: work only in the files your task owns; run `node build.mjs` before checking
the page; never edit `index.html` or `css/site.css` by hand (generated); put needs for shared files
in your task's "Requests for Integration" note (in your final report), never edit them.

### T1 · Foundation (one developer; blocks everything; keep it lean)

**Owns:** `build.mjs`, `src/index.template.html`, `src/partials/shared/tower.html`, stub files
for every partial/CSS/JS listed in ADR-002, `css/tokens.css`, `css/base.css`, `css/layout.css`,
`css/components.css`, `css/utilities.css`, `js/main.js`, `js/core/env.js`, `js/core/motion.js`,
`js/core/dom.js`, `assets/icons/sprite.svg`, `assets/icons/whatsapp.svg`,
`assets/icons/LICENSE-lucide.txt`, `.gitignore` additions if any.
**Depends on:** nothing.

- [ ] `build.mjs` per ADR-001 and HANDOFF § 3 (includes, sprite inlining, CSS concat in the fixed
      order, lint rules, `--check`); prints a one-line summary; Node 18+ built-ins only.
- [ ] `src/index.template.html`: doctype, `<html lang="en-IN" data-type="service">`, head (meta
      charset, viewport with `viewport-fit=cover`, title "STORIES Realty: Transforming projects into
      legacy", description "STORIES Realty is India's premium real estate professional services
      firm: sales leadership, lead generation, brand GTMs, channel partners, NRI sales, hospitality
      brand alliances, funding and CRM for developers.", `meta[name=page-type]` "service",
      `meta[name=site-kind]` "other", theme-color `#f3f8fa`, og:title/description/type/url/image,
      twitter:card, icon and apple-touch-icon `assets/img/stories-mark.png`, font preloads,
      `css/site.css`, the inline head script (HANDOFF § 5.1), deferred vendor scripts in order
      gsap → ScrollTrigger → SplitText, `js/main.js` as module); body: skip link, `@sprite`,
      includes in section order (header, `main#main` with the 14 sections, footer, dock, sheet).
- [ ] Stub partials: each section partial contains its final `<section>` shell (id, classes,
      `aria-labelledby`, `data-ground`, `data-module` where listed) with its h2 (exact text from §4)
      and a `.container`, so anchors, headings and the build lint pass from day one.
- [ ] `css/tokens.css`: Hallmark stamp (HANDOFF § 10) as first lines, `@layer` order, `@font-face`
      for the 3 font files, every token from §2 (light theme only), mobile radius overrides,
      landscape and 64rem header/dock height overrides.
- [ ] `css/base.css`: modern reset, `overflow-x: clip` on html/body, element typography, links,
      focus-visible, selection/caret/scrollbar colours, reduced-motion defaults
      (`scroll-behavior`), `html.enter [data-enter] { opacity: 0 }`, images `max-width: 100%`.
- [ ] `css/layout.css`: `.container`, `.grid` with `--cols`, `.section`, `.section--sheet`,
      `.section--band`, grounds (`[data-ground]`), `.stack`, `.section-head` variants, body
      bottom padding for the dock under 64rem.
- [ ] `css/components.css`: buttons, link, chip, glass (+ fallbacks), panel, card, stat/figure,
      icon, tower default and navy styles + states, `.liquid-layer` positioning, skip link.
- [ ] `css/utilities.css`: `.visually-hidden`, `[hidden] { display: none !important }`.
- [ ] `js/core/env.js`, `js/core/dom.js`, `js/core/motion.js` (API in HANDOFF § 5), `js/main.js`
      (module registry for nav, hero, proof, services, model, cases, capital, nri, why, faq,
      contact, then liquid; sets `html[data-ready="1"]` after all inits settle).
- [ ] Icon sprite: extract the §4.16 icons from `tools/lucide/lucide-sprite.svg` (rename
      `icon-<n>` to `i-<n>`); copy the WhatsApp mark and Lucide licence into `assets/icons/`.
- [ ] Tower partial per §4.2.1.

**Acceptance:** [ ] `node build.mjs` produces `index.html` and `css/site.css` with all 14 sections,
header, dock, sheet and footer shells; lint passes; [ ] the page serves with no console errors and
shows headings on the correct grounds at 390 and 1440; [ ] headings reveal and counters count on a
test element; reduced motion disables both; [ ] tower renders in a scratch include; [ ] total own
CSS from T1 ≤ 12 KB gzipped, own JS ≤ 6 KB gzipped.

### Dev A (chrome, hero, proof)

**T2 · Chrome.** Owns `src/partials/header.html`, `dock.html`, `sheet.html`, `css/chrome.css`,
`js/chrome/nav.js`. Depends on T1.
- [ ] Header markup and styles (mobile bar, desktop pill), brand lockup, desktop nav, CTA.
- [ ] Dock markup and styles, safe-area handling, landscape variant, active indicator.
- [ ] Sheet as native dialog, links, quick actions, open/close behaviour, focus return.
- [ ] Scroll-spy (IntersectionObserver over `main > section[id]`), `aria-current`, indicators.
- [ ] Header `.is-scrolled` via sentinel observer.
- [ ] Acceptance: §4.0.

**T3 · Hero and proof.** Owns `src/partials/hero.html`, `proof.html`, `css/sections/hero.css`,
`css/sections/proof.css`, `js/sections/hero.js`, `js/sections/proof.js`. Depends on T1 (tower).
- [ ] Hero markup, layout at all breakpoints, mesh ground, panel (CSS glass), tower placement.
- [ ] Entrance timeline (§3), failsafe awareness (skip if `html.enter` already removed), event.
- [ ] Magnetic primary button (fine pointer, 64rem+, reduced motion off).
- [ ] Ticker markup, CSS marquee, pause button, IO pause off-screen, reduced-motion static grid.
- [ ] Acceptance: §4.1, §4.2.

### Dev B (about, catalysts, services, model)

**T4 · About and catalysts.** Owns `about.html`, `catalysts.html`, `css/sections/about.css`,
`css/sections/catalysts.css`. No JS. Depends on T1.
- [ ] Founder split with monogram plate and hidden-photo slot; quote; associations.
- [ ] Catalysts rows with CSS counters.
- [ ] Acceptance: §4.3, §4.4.

**T5 · Services.** Owns `services.html`, `css/sections/services.css`, `js/sections/services.js`.
- [ ] 10 linked tiles with `data-pillar`/`data-interest`; bento spans at 3 breakpoints.
- [ ] Spotlight pointer effect (fine pointer only), focus styles, reduced-motion behaviour.
- [ ] Acceptance: §4.5.

**T6 · Model.** Owns `model.html`, `css/sections/model.css`, `js/sections/model.js`.
- [ ] Navy sheet, sticky frame with included tower (`tower--navy`), stage list.
- [ ] ScrollTrigger progress → `data-active-stage` and `data-state` (desktop, motion allowed only).
- [ ] Static fallback for mobile/tablet/reduced motion; comparison table with mobile restack.
- [ ] Acceptance: §4.6.

### Dev C (cases, capital, NRI, alliances)

**T7 · Cases.** Owns `cases.html`, `css/sections/cases.css`, `js/sections/cases.js`.
- [ ] 19 cards from §4.7 with hidden photo slots; filters; live count; entering animation.
- [ ] Acceptance: §4.7.

**T8 · Capital.** Owns `capital.html`, `css/sections/capital.css`, `js/sections/capital.js`.
- [ ] Total figure, ledger table with share bars, mobile restack, bar animation.
- [ ] Acceptance: §4.8.

**T9 · NRI.** Owns `nri.html`, `css/sections/nri.css`, `js/sections/nri.js`.
- [ ] Figures row, method bar, corridor SVG, ARIA tabs, offices.
- [ ] Acceptance: §4.9.

**T10 · Alliances.** Owns `alliances.html`, `css/sections/alliances.css`. No JS (counters are
automatic).
- [ ] Partner grid, offers, statement line, HomeBee card.
- [ ] Acceptance: §4.10.

### Dev D (why, team, FAQ, contact, footer, liquid glass)

**T11 · Why and team.** Owns `why.html`, `team.html`, `css/sections/why.css`,
`css/sections/team.css`, `js/sections/why.js`.
- [ ] Statement with word highlight; benefits grid; team groups.
- [ ] Acceptance: §4.11, §4.12.

**T12 · FAQ.** Owns `faq.html`, `css/sections/faq.css`, `js/sections/faq.js`.
- [ ] Native details accordion, head actions, fade-only animation.
- [ ] Acceptance: §4.13.

**T13 · Contact and footer.** Owns `contact.html`, `footer.html`, `css/sections/contact.css`,
`css/sections/footer.css`, `js/sections/contact.js`.
- [ ] Direct-contact glass card; form with validation, composition, result, no-JS fallback.
- [ ] `data-interest` preselect delegate; footer mast on navy.
- [ ] Acceptance: §4.14, §4.15.

**T14 · Liquid glass.** Owns `js/core/liquid.js`, `css/liquid.css`. Depends on T3 (hero panel
markup) and T13 (contact card markup) for visual checks only; can be built against the stubs.
- [ ] Guards, URL overrides, lazy script injection, timing, mounting, teardown, state attribute
      per ADR-007.
- [ ] Acceptance: [ ] at 1440 with a fine pointer `html[data-liquid-state="on"]` within 6 s of load
      and both panels have `.is-liquid` with a canvas child; [ ] at 390, under reduced motion and
      with `?liquid=off` the state is `off` and no html2canvas script is requested; [ ] no
      `console.error`; [ ] the CSS glass looks complete when liquid is off.

### T15 · Integration (one developer, after T2 to T14)

**Owns:** the right to edit any file to fix seams; the Hallmark stamp waivers; `assets/img/share.jpg`.
- [ ] Merge "Requests for Integration" from every task (tokens, icons, shared CSS).
- [ ] Full build, `--check`, serve, walk every section at all widths in §5; fix overflow, spacing
      rhythm, ground alternation, and heading sizes.
- [ ] Verify the motion inventory (§3): nothing else moves; reduced motion and no-JS parity.
- [ ] Run hallmark sloplint (`node <hallmark>/scripts/sloplint.mjs index.html --render` if the
      skill folder is present) and taste-skill `copy-lint.mjs index.html --kind service`; fix FAILs,
      record waivers with reasons in the stamp.
- [ ] Performance pass against ADR-011 (Chrome DevTools/Lighthouse); check the liquid path cost.
- [ ] Create `assets/img/share.jpg` (1200x630 screenshot of the hero at 1200x630 via headless
      Chrome) and point og:image at it.
- [ ] Confirm the Pages workflow deploys (`build.mjs` runs in CI) and the subpath rehearsal works.
- [ ] Acceptance: §5 all checked.

---

## 7. Open decisions for the user (the build proceeds with the defaults in brackets)

1. Confirm `hello@storiesrealty.in` [used as given].
2. Supply real photographs (founder portrait, case covers, optional hero photo) [slots hidden].
3. Supply an SVG or dark-on-light logo [star mark + live text in the header, raster stacked logo
   on navy in the footer].
4. LinkedIn and Instagram URLs [omitted].
5. The uppercase tagline "NEW AGE | AI POWERED | CATALYTICAL" [shown only inside the footer logo
   image, not as hero text].
6. Showing the full head-office address with house number and PIN [shown as given].
7. A custom domain for canonical/og URLs [Pages URL].

---

## 8. Testing hooks (stable contract for the test author)

### 8.1 Document state

| Hook | Meaning |
|---|---|
| `html.js` | set by the inline head script |
| `html.enter` | present only before the hero entrance (removed by hero.js or the 1.6s failsafe) |
| `html.motion-ok` | GSAP loaded and reduced motion not requested |
| `html[data-ready="1"]` | all section modules initialised (wait for this) |
| `html[data-hero="entered"]` | hero entrance finished (or skipped) |
| `html[data-liquid-state]` | `off`, `pending`, `on`, `failed` |
| URL `?liquid=off` / `?liquid=on` | force liquid off / skip device guards |
| `document` event `stories:hero-entered` | fired once |

### 8.2 Landmarks and chrome

| Selector | Expectation |
|---|---|
| `a.skip-link[href="#main"]` | first focusable element |
| `main#main` | contains the 14 sections in order |
| `header#site-header[data-testid="site-header"]` | fixed; `a.brand[href="#home"]` |
| `nav#primary-nav[aria-label="Primary"] a.nav__link` | 7 links, hrefs `#about #services #model #cases #nri #alliances #team`; visible from 1024 only |
| `[data-testid="header-cta"][href="#contact"]` | text "Work with us"; visible at all widths |
| `nav#dock[data-testid="dock"][aria-label="Sections"]` | visible under 1024, hidden from 1024 |
| `[data-testid="dock-services"]`, `dock-model`, `dock-cases`, `dock-nri` | hrefs `#services #model #cases #nri` |
| `[data-testid="dock-more"][aria-controls="more-sheet"][aria-haspopup="dialog"]` | `aria-expanded` toggles |
| `dialog#more-sheet[data-testid="more-sheet"]` | `open` attribute when shown; 7 links `#about #capital #alliances #why #team #faq #contact` |
| `[data-testid="sheet-close"]` | closes the sheet |
| `[aria-current="true"]` | at most one inside `#dock` and one inside `#primary-nav` |
| `footer.site-footer[data-testid="site-footer"]` | legal text contains "© 2026 STORIES Realty" and "Mandala Academia Pvt Ltd." |

### 8.3 Sections (each `section#<id>[aria-labelledby="<id>-title"]` with `#<id>-title`)

Order: `home, proof, about, catalysts, services, model, cases, capital, nri, alliances, why, team,
faq, contact`. Section h2 texts as in §4 (exact). `[data-reveal="heading"]` on every section h2
except `#proof-title` (visually hidden), `#why-title` and the hero.

| Selector | Expectation |
|---|---|
| `h1#home-title` | "Transforming projects into legacy." (only h1) |
| `[data-testid="cta-primary"][href="#contact"]`, `[data-testid="cta-secondary"][href="#cases"]` | texts "Work with us", "View our mandates" |
| `[data-testid="hero-stat"]` | contains "₹1,000+ Cr" |
| `[data-testid="hero-tower"] svg.tower .tower__floor[data-stage]` | 7 floors, stages 1 to 7 |
| `[data-liquid="hero-panel"]`, `[data-liquid="contact-card"]` | exactly 2 `[data-liquid]` on the page, both `.glass` |
| `[data-testid="ticker"] .ticker__item:not([aria-hidden="true"])` | 8 items |
| `[data-testid="ticker-toggle"][aria-pressed]` | toggles `true`/`false` |
| `[data-count]` | text equals the formatted final value at rest (before or after counting) |
| `#catalysts ol.catalysts__list > li` | 3 |
| `#services .services__tile` | 10; `[data-pillar]` values `sales brand leadgen nri consulting funding hospitality crm channel practices`; every tile `a[href="#contact"][data-interest]` |
| `section#model[data-active-stage]` | `1`..`7` while scrolling at ≥1024 with motion; `all` otherwise |
| `#model .model__stage[data-stage]` | 7, each with `data-state` (`todo/active/done`) |
| `[data-testid="model-tower"] .tower__floor` | 7 |
| `[data-testid="compare"] tbody tr` | 4 |
| `#cases .filter[data-filter]` | 4: `all current signature results`; one `aria-pressed="true"` |
| `#cases article.case` | 19; visible counts per filter 19 / 7 / 3 / 5 |
| `[data-testid="cases-count"][aria-live="polite"]` | "Showing N projects" |
| `[data-testid="capital-total"]` | contains "₹365 Cr" |
| `[data-testid="ledger"] tbody tr[data-amount]` | 6 rows; amounts sum to 365 |
| `[data-testid="nri-tabs"] [role="tab"]` | `#tab-india`, `#tab-international`; arrow keys move selection |
| `#panel-india li`, `#panel-international li` | 10 and 7 |
| `#nri .office[data-office]` | `DXB`, `KL` |
| `svg.corridor[role="img"][aria-label]`, `svg.tower[role="img"][aria-label]` | labelled diagrams |
| `#alliances .alliances__partners > li` | 8 |
| `[data-testid="statement"]` | the why statement |
| `#team .team__group[data-level="leadership"] .member`, `[data-level="middle"] .member` | 5 and 4 |
| `#faq details.faq__item` | 7; first has `open` |
| `form#contact-form[data-testid="contact-form"][novalidate]` | fields `#f-name #f-company #f-phone #f-email #f-interest #f-project` with labels |
| `#f-interest option` | 9 (placeholder + 8) with values `"" mandate leadgen consulting nri alliance funding crm digital` |
| `#f-name-error`, `#f-phone-error`, `#f-email-error` | error text containers, linked via `aria-describedby` when invalid |
| `[data-testid="contact-submit"]` | submit button "Schedule a consultation" |
| `[data-testid="form-status"][role="status"]` | status line |
| `[data-testid="contact-result"]` | `hidden` until a valid submit |
| `[data-testid="whatsapp-send"]` | href starts `https://wa.me/919108877007?text=` |
| `[data-testid="mailto-send"]` | href starts `mailto:hello@storiesrealty.in?subject=` |
| `[data-slot]` | `hero-photo`, `founder-portrait`, `case-<slug>` ×19; hidden ones carry `hidden` |

### 8.4 Behavioural test matrix (suggested)

- Widths: 320, 360, 390, 414, 768, 1024, 1280, 1440, 1920, 2560 (height 900, phones 844) and
  landscape 844x390, 667x375: no horizontal overflow; dock/nav visibility; tap targets ≥ 44px on
  `a, button, summary, input, select, textarea` outside running text.
- Reduced motion emulation: content fully visible, no running animations, ticker static,
  `data-active-stage="all"`.
- JS disabled: all section headings and texts visible; `#contact-form` visible.
- Console: fail on `pageerror` and `console.error`; ignore `console.log`/`info`/`warn`.
- Build: `node build.mjs --check` exits 0.
