# STORIES Realty v1: Hallmark and taste audit

Status: input to `docs/V2-PLAN.md` · Date: 2026-11-29 · Target: v1 at commit `86ea3e7` (built
with `node build.mjs`, served with `python3 -m http.server`, `?liquid=off` for the captures).

Client verdict on v1: *"not as good as expected, maybe 20% of the website. The mobile view is not
great. It looks a little AI-generated. It needs good interactive animations and motion design,
elements should look good while scrolling (on mobile too), cleaner and more premium,
glassmorphism, better layouts and grid patterns, better icons."*

This audit explains why v1 reads that way, with evidence, and ranks the fixes. Read it before
`V2-PLAN.md`.

---

## 0. Evidence

### 0.1 Screenshots (look at them; the findings cite them by file name)

Folder: `/tmp/claude-0/-home-user-equinox-erp/73f70644-23b2-562b-acce-3bf68999749f/scratchpad/v1-audit/`
(session scratchpad; regenerate with the script below if it has been cleared).

| Prefix | Viewport | Files |
|---|---|---|
| `m-` | 390x844, `isMobile`, touch | `m-00-first-screen.png`, then `m-NN-<section>.png` (element) and `m-NN-<section>-viewport.png` (what the phone shows at the section top), `m-15-footer.png` |
| `d-` | 1440x900 | the same set with `d-` |

Section numbers: 01 home, 02 proof, 03 about, 04 catalysts, 05 services, 06 model, 07 cases,
08 capital, 09 nri, 10 alliances, 11 why, 12 team, 13 faq, 14 contact, 15 footer. (Element
captures that show the header or the "Skip to content" pill floating mid-section are capture
artefacts: Playwright stitches the fixed chrome into tall element shots. Ignore those.)

Capture script: `scratchpad/scripts/shoot.cjs` (Playwright, Chromium, scrolls the page in 0.6
screen steps first so every reveal has fired).

Page heights: **25,722 px at 390 (30.5 screens)** and **18,434 px at 1440 (20.5 screens)**.
No horizontal overflow at either width.

### 0.2 Tools run

| Tool | Command (run on a copy in the scratchpad, so no `.hallmark/` or `.taste-skill/` landed in the repo) | Result |
|---|---|---|
| Hallmark sloplint, static tier | `node hallmark/scripts/sloplint.mjs index.html css/site.css --genre editorial --render` | **5 FAIL, 3 REFLEX, 10 WARN, 5 WAIVED, 3 NOTE.** The render tier did not run (no `puppeteer-core` here). Full output: `scratchpad/sloplint-v1.txt`. |
| taste-skill copy-lint | `node taste-skill/scripts/copy-lint.mjs index.html --kind service` | 0 FAIL, 1 WARN (`copy-stat-strip` x3); INFO: 17 lists of three, a two-fragment heading, an `-ing` rider. |
| taste-skill consistency (browser) | `consistency.mjs index.html --quick --widths 1440,390 --page service …` | **1440: 72 FAIL, 27 WARN (24 screens). 390: 23 FAIL, 16 WARN (36 screens).** Full output: `scratchpad/taste-consistency-v1.txt`. |
| Anatomy `scripts/lines.mjs` | run on the skill's own `dial-indicator` example to prove the tool works offline | `line ends: 0 of 367`, console clean. v1 has no Anatomy figure to check; v2 will. |

Top taste-checker ids by count: `no-visual` 13, `off-grid` 12 (+8 WARN), `container-edges` 9,
`section-height` 8, `heading-scale` 7 (+3), `split-pair` 6, `text-only` 4, `section-air` 4,
`row-lines` 4, `one-section` 4, `card-visual` 4, `scroll-reveal` 3, `section-tile` 3, `marquee` 2,
`card-family` 2, `nav-covers` 2, `empty-area` 1 (model: **58 % of the section is empty**).

Sloplint findings, verbatim ids: FAIL 20 (stamp not on line 1 of `site.css`: build.mjs writes
`/* ---- css/tokens.css ---- */` first), FAIL 24a (`.card` padding clamp where `--space-lg`
exists), FAIL 62 ×3 (`html.enter [data-enter]`, `.nav__indicator`, `.dock__indicator` hidden at
rest), REFLEX 38iii (accented chip inside a heading), REFLEX 68 ×2 (19 hidden photo slots in one
grid, 20 on the page), WARN F6 ×4 (display figures without tabular numerals), WARN F7 (pill radius
on 16 non-control selectors), WARN F24 (`.glass` hairline border under a wide shadow), WARN F1
(16 straight quotes), WARN 25 (quote measure 28 to 30ch), NOTE 58 (2,003 visible words; hero
paragraph 26 words).

### 0.3 The read (Hallmark redesign § Before, four lines)

1. **For:** real-estate developers in Bengaluru, Pune and Chennai who might hand STORIES a sales
   and marketing mandate. One action: get in touch (form that composes a WhatsApp message).
2. **Works and stays:** accurate, client-verbatim content; the IA covers everything; the build,
   lint and 197-test harness; the form and its WhatsApp composition; accessibility basics; the
   bottom dock; the funding ledger and the NRI corridor diagram as ideas; Anek Latin with Figtree.
3. **Reads as generated:** a pale, single-temperature page of identical white rounded cards and
   hairline lists, an icon top-left and an arrow top-right in every tile, one rise-in heading
   pattern on every section, chips everywhere, monogram discs instead of people, and almost no
   pictures (13 sections with no visual at all).
4. **Broken:** mobile length (30 screens; services alone is 3.7 screens of identical cards, cases
   6.1 screens), the model section's empty navy (58 %), the stats ticker cut off under its own
   pause button, the footer logo pasted on a white tile.

---

## 1. Why v1 looks AI-generated (the tells, with rules and screenshots)

Each tell names the rule it breaks: Hallmark gate numbers (`gates.md`), taste-skill checks
(`[id]`) or house rules, and the screenshot that shows it.

### T1. The SaaS feature grid, ten times (services)
- **See:** `d-05-services.png`, `m-05-services.png`.
- Ten white rounded cards, same radius, same shadow, same anatomy: a 20 px stroke icon top-left,
  an `arrow-up-right` top-right, a title, a grey paragraph. This is the shadcn "features" block
  every generator emits.
- **Rules:** Hallmark craft § 3 surface ladder ("never white cards on a tinted page": the cards sit
  on the `paper-2` sheet); Hallmark imagery § 8 and gate 3 (icon as decoration); taste
  `[card-visual]`, `[card-family]`, `[no-visual]` (services has no picture); taste house rule 7
  (small diagram visuals in cards, not bare icons).
- On mobile the grid collapses to **3,092 px of identical cards** (3.7 screens) with nothing to
  break the rhythm.

### T2. A text-only page with one weak drawing
- **See:** `d-00-first-screen.png`, `m-01-home.png` (tower below the fold, small and alone),
  `d-06-model.png`.
- 13 sections fail `[no-visual]`/`[text-only]`. The one picture, the "Storeys tower", is seven
  rounded rectangles with dash mullions. It reads as a stack of pills, which is exactly the Anatomy
  skill's first anti-pattern ("Abstract stacks. Floating plates, slabs or tiles standing for
  layers are too abstract to read as anything", `anatomy/references/craft.md` § 2).
- **Rules:** Hallmark imagery § 1 ("a page looks generated when it shows a gradient box, a drawing
  of a loaf, or a heading with nothing under it"); taste house rule 2 ("every visual renders,
  never an empty ground"); Hallmark 81 (empty picture: the founder's navy "SS" plate,
  `d-03-about.png`, is a frame with nothing in it).

### T3. One temperature, low contrast, the wrong gold
- **See:** every `d-` shot. Paper `#f3f8fa`, paper-2 `#e8f1f3`, peacock-soft chips, surface cards
  `#fafdfe`: four near-identical cool tints. The eye finds no ground changes except the one navy
  block and the marigold alliances sheet.
- The logo is **steel blue and champagne gold** (`assets/img/source-1.webp`); v1's accent pair is
  teal (peacock `#007092`) and saffron (marigold `#efb146`). The marigold reads as a sticker next
  to the logo's soft gold, and hue 215 porcelain reads clinical (SaaS dashboard), not premium
  property.
- **Rules:** Hallmark craft § 2 (four layers, tinted neutrals with a purpose; one accent as a
  signal); Hallmark redesign "the brand stays at every depth, its values read from the project's
  files" (the logo is the brand file, and v1 drifted from it); taste `[grounds]`.

### T4. Mobile is a long scroll of stacked boxes
- **See:** `m-05-services.png` (3.7 screens), `m-07-cases.png` (19 cards, 5,169 px, 6.1 screens),
  `m-12-team.png` (9 list rows, 1.7 screens), `m-14-contact.png`, `m-00-first-screen.png` (the
  hero ends on a glass panel cut by the dock; the visual is a screen and a half down).
- Nothing on the phone moves sideways: no snap rail, no stacked deck, no sticky figure. Every
  section is "heading, paragraph, N stacked cards".
- **Rules:** taste checklist "820, 768, 390 and 320" (`[section-height]` 8 FAIL, `[one-section]`);
  taste house rule 3 (one section per screen: 36 screens at 390 for 15 sections); Hallmark
  responsive (body-adjacent UI larger on a phone; a desktop grid must recompose, not just stack).

### T5. Motion is a single repeated gesture, then nothing
- **See:** compare `d-06-model-viewport.png` with `d-06-model.png`.
- The only scroll motion is the heading rise on every `h2` (taste-skill names this exact
  pattern as a tell: "a section heading that rises on every section"), plus the ticker and two
  dealt moments. Cards, figures and pictures never respond to the scroll; on phones the model
  sequence does not run at all.
- The model's sticky track (260 svh) leaves **58 % of the section as empty navy** at 1440
  (`[empty-area]` FAIL, `[scroll-reveal]`, `[pinned]`).
- The client asks for the opposite: "good interactive animations and motion design, elements
  should look good while scrolling (on mobile too)". v1's ADR-006 budget ("no card fades in on
  scroll, no parallax, no overshoot") was right for the skills but is now overruled by the
  client's words (ADR-017).

### T6. Chips and pills as decoration
- **See:** `d-07-cases.png` ("Live", "2026 to now", "5 projects in 8 months", "Legacy client"),
  `d-12-team.png` (a years chip under every name), `d-05-services.png` (practices chips),
  `d-09-nri.png` (city chips).
- **Rules:** Hallmark F7 (pill radius on 16 non-control selectors), REFLEX 38iii (an accented
  chip inside a heading), Floor 10 spirit (meta as decoration). Chips are what a generator does
  when it has metadata and no layout idea.

### T7. Template avatars: monograms instead of people
- **See:** `d-12-team.png`, `m-12-team.png` (peacock-soft discs with initials), `d-03-about.png`
  (a navy "SS" plate as the founder's portrait).
- `AvatarFallback` initials are the most recognisable shadcn tell. With no photographs, the honest
  move is to set the team in type (Hallmark imagery § 3: "never a set of frames for things the page
  has no pictures of (a team …): set those in type", REFLEX 68).

### T8. Every section uses one of two skeletons
- "Head on the left, list on the right" (catalysts `d-04`, FAQ `d-13`, capital `d-08`, founder
  `d-03`) or "head on top, grid below" (services, cases, team, alliances, why). Sections differ
  in content but not in composition, so the page reads as one template repeated.
- **Rules:** Hallmark layout § 7 rhythm (no two neighbours on one skeleton), taste `[off-grid]`
  12 FAIL and `[split-pair]` 6 FAIL (splits whose halves do not align), `[row-lines]`,
  `[container-edges]` 9.

### T9. The proof ticker is cramped and cut off
- **See:** `d-02-proof.png`, `m-02-proof.png`. The pause button sits on top of "Channel
  partners"; 14 px labels wrap under 40 px figures; at 390 the band shows one and a half items.
- **Rules:** taste `[marquee]` FAIL ×2, `[section-air]` (content fills 38.5 % of the band);
  Hallmark F6 (figures without tabular numerals).

### T10. Icons: small, thin, generic, and once a sparkle
- **See:** `d-05-services.png`, `d-11-why.png`. Lucide at 20 px, stroke 1.75, `ink-2`, floating in
  large empty tiles, with no size relationship to the 26 px titles. "New practices" uses
  `sparkles` (the AI-feature glyph). The why grid repeats icon-over-title seven times.
- **Rules:** Hallmark imagery § 8 (icons at 16/20/24/32 on the set's grid, one weight, aligned to
  the first line; never decoration), taste house rule 7.

### T11. Alliances reads as a spreadsheet; offers as half-empty cards
- **See:** `d-10-alliances.png`, `m-10-alliances.png`. Brand names in hairline table cells; then
  four cards of which two hold three words each ("Sell fractionals"), bottom-aligned in empty
  space (`[card-visual]`, `[section-air]` on the partner grid).

### T12. Glass that nobody can see
- **See:** `d-00-first-screen.png`. The hero panel is translucent white over a near-white mesh:
  it renders as a white card with a shadow. Hallmark F24 flags its border plus wide shadow. The
  client asked for "glassmorphism"; v1 has the recipe but nothing coloured or textured behind the
  glass, so it never reads as glass.

### T13. The footer logo is pasted on
- **See:** `d-15-footer.png`, `m-15-footer.png`. `source-1.webp` has a white background, so it
  sits in a white rounded tile on navy. It looks like a placeholder.

### T14. Too many words, flat type hierarchy
- 2,003 visible words (Hallmark NOTE 58: 450), a 26-word hero paragraph, and section heads all at
  one size. `[heading-scale]` 7 FAIL: catalysts h3s, the why statement and the ₹365 Cr total fight
  the h2 scale. The copy is the client's (stamp `copy: verbatim`), so v2 fixes this with
  composition (scale contrast, progressive disclosure in the gallery and FAQ, rails on mobile), not
  by cutting the client's facts.

### T15. Hallmark Floor and Reflex failures to clear
- FAIL 20 (stamp must be line 1 of the shipped CSS: `build.mjs` must emit it before the first file
  banner), FAIL 24a, FAIL 62 ×3 (indicators at `opacity: 0` at rest; scope the hidden state under
  `html.js`), REFLEX 68 (19 hidden case photo slots; v2 replaces them with maquettes that always
  render, and a build-time photo injection that leaves no empty slot in the HTML), F6, F7, F24, F1.

---

## 2. What v1 got right (keep)

- The facts: every figure matches CONTENT.md (₹1,000+ Cr, ₹365 Cr ledger summing exactly, 1 in 60,
  5,000+, ₹250 Cr NRI, 45,000 guests). No invented numbers.
- The build (`build.mjs`): includes, sprite, lint, bundle, `--check`. Extend it, do not replace it.
- The test contract (`data-testid`s, `data-ready`, `data-hero`, `data-liquid-state`) and the
  197-case suite.
- The form: validation, WhatsApp/mailto composition, interest preselect from services.
- The mobile dock and sheet pattern (ADR-008), safe-area handling, scroll-spy.
- Funding ledger and NRI corridor as real-data visuals; the comparison table's content.
- Reduced-motion parity and no-JS visibility (except the three FAIL 62 items).
- Liquid-glass guards and the scroll gating from FIX-PLAN § 5.

---

## 3. Prioritised fixes

P0 blocks the "premium" read; P1 is the mobile and motion brief; P2 is finish. Each line names the
v2 plan section that delivers it.

| # | Priority | Fix | Answers | Plan |
|---|---|---|---|---|
| 1 | P0 | Real pictures without photographs: two Anatomy isometric figures (the STORIES Model building, the mandate desk) and seven architectural maquettes for the project gallery, all built from the kit at build time | T2, T1, T5 | § 6, ADR-019/020 |
| 2 | P0 | Palette re-anchored on the logo: warm porcelain, star-steel blue, champagne gold, deep navy; two dark grounds for rhythm | T3, T12 | § 3.1, ADR-018 |
| 3 | P0 | Glass that reads: every glass surface sits over a mesh, a figure or a dark ground (five recipes G1 to G5), double-bezel cards for content | T12, T1 | § 3.4 |
| 4 | P0 | Recompose every section with distinct skeletons: bento gallery, sticky figures, sticky stacked deck, rails, marquee rows, wordmark wall, grouped FAQ with a sticky column | T8, T1, T11 | § 7 |
| 5 | P1 | Mobile recomposition: snap rails (services, benefits, offices), sticky stacked cards (catalysts, differentiators), figure pinned at the top third with captions below, 2-column bento gallery, compact team rows. Target ≤ 22 screens at 390 | T4 | § 7, § 9 |
| 6 | P1 | A motion system the client can feel, on phones too: clip-mask reveals, batched rises, maquette parallax, figure assembly per step, marquee rows, Flip lightbox, spring micro-interactions; transform/opacity/clip-path only, matchMedia tiers, full reduced-motion parity | T5 | § 4, ADR-017 |
| 7 | P1 | New sections the client asked for: About (mission, vision, mandate, difference), Anatomy of a mandate, bento gallery with lightbox, testimonials marquee (placeholders, flagged), wordmark marquee, grouped FAQ (13 questions) | brief | § 7, § 8 |
| 8 | P1 | Team and founder set in type (no initials discs, no empty portrait plate); the founder's quote becomes the picture | T7, T2 | § 7.6, § 7.16 |
| 9 | P2 | Icons used with care: Lucide kept as the one family, three sizes on its grid (20 UI, 24 nav, 32 feature) with matched strokes, a hairline ring container for feature icons, `sparkles` retired | T10 | § 3.6, ADR-025 |
| 10 | P2 | Chips cut to real status only (Live mandates, the filter control); years and metadata become type | T6 | § 7 |
| 11 | P2 | Hallmark floor: stamp on line 1, FAIL 62 fixed, 24a, F6 tabular numerals, F24 one edge treatment, curly quotes in copy | T15 | § 10 F0 |
| 12 | P2 | Footer rebuilt on navy with the star mark and a live-text wordmark, plus a large wordmark sign-off | T13 | § 7.20 |
