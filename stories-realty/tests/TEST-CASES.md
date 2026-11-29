# STORIES Realty: test case catalogue

Runner: `node tests/site.spec.mjs` (no dependencies; it uses the global Playwright install and starts
its own static server). It runs `node build.mjs`, serves `stories-realty/` at `/` and at the
production subpath `/equinox-erp/stories/`, and prints one `PASS` / `FAIL` / `SKIP` line per case
plus a summary. The exit code is 1 if any case fails.

| Flag | Effect |
|---|---|
| `--only=NAV,FORM-0` | run only IDs starting with one of the prefixes |
| `--section=faq,contact` | run only cases that depend on these parts (section ids, or `header`, `dock`, `sheet`, `footer`, `form`, `ticker`) |
| `--no-build` | serve what is on disk, skip `node build.mjs` |
| `--list` | print every case ID and title |
| `--verbose` | print notes (budgets measured, CLS) for passing cases too |

**Starter detection (SKIP vs FAIL).** PLAN/HANDOFF define no starter marker. Task 1 stubs are a
section shell, its h2 and an empty `.container`. Before the cases run, the runner loads the page
with JS off and gives every part a status. A part is `stub` if it carries `data-stub`,
`data-starter` or `data-status="stub"`. It is also `stub` if it has fewer than 3 meaningful
elements (`p, li, h3, img, svg, input, button, a, table, figure, details, article, address` …)
outside its title and fewer than 60 characters of text outside the title. Chrome parts need their
working pieces: the dock needs `.dock__item`, the header needs nav links or the CTA, the sheet
needs links, and the form needs `#f-name`. A case lists the parts it depends on. It reports SKIP
while any of them is missing or a stub, and runs once all of them are built. Global cases (errors,
overflow, contrast, budgets) always run against whatever exists.

**Text matching.** Whitespace is collapsed and typographic quotes and apostrophes are normalised to
`'` and `"`, so a developer may use curly apostrophes. Addresses are compared alphanumerically
(line breaks inside `<address>` are fine). Headings and labels must match exactly. Paragraphs must
contain the plan's sentence.

**Hangs.** Every case has a 90s timeout (some longer). A timed-out case restarts the browser, so a frozen renderer cannot poison the cases after it. Clicks in navigation cases use a 5s timeout and report what covers or moves the element.

**Console policy.** `pageerror` and `console.error` fail. `log`, `info`, `debug` and `warn` are
ignored: this covers the liquid-glass "Capturing page snapshot..." lines and html2canvas debug
output, as ADR-007 and PLAN §8.4 allow. `console.error` from the vendor (`WebGL not supported`,
`html2canvas error`) is not exempt, because ADR-007 says our guards must never reach it.

---

## BUILD: build script and static output (no browser)

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| BUILD-01 | `node build.mjs` exits 0 and writes `index.html` + `css/site.css` | HANDOFF §3, PLAN §5 | The Pages workflow runs the same command; a lint failure blocks deploys. |
| BUILD-02 | `node build.mjs --check` exits 0 straight after a build | ADR-001, PLAN §8.4 | Catches a non-deterministic build (timestamps, map ordering): `--check` would then fail in CI forever. |
| BUILD-03 | `<!doctype html>` then the GENERATED banner | HANDOFF §3 | The banner stops people hand-editing a generated file. |
| BUILD-04 | `main#main` holds the 14 section ids in plan order; header before, footer/dock/sheet after | PLAN §1.1, §8.2 | The order drives scroll-spy, tab order and the rhythm of grounds; the dock after the footer keeps it last in the tab order. |
| BUILD-05 | No `oklch( oklab( color-mix( color( lab( lch(` in any CSS source, in site.css or in inline styles (comments stripped) | ADR-003, ADR-007, PLAN §2.1 | One such call makes html2canvas throw, and liquid glass silently falls back for the whole page. Sources are scanned so the report names the file and line. |
| BUILD-06 | No `transition: all` / `transition-property: all` | HANDOFF §3 lint 7, §4 | Animating layout properties causes jank and CLS. |
| BUILD-07 | Visible text and `alt/aria-label/title/placeholder` have no em/en dash, no `→`, no `[Placeholder]`, no "Learn more / Click here / Get started", no `!`, no "sent" / "thank you", no "within the day", no `5000+` / `1000+`, no space after ₹, no counter start values ("0 + Cr"), no LinkedIn/Instagram, no uppercase eyebrow, no title-case draft labels, no `undefined/NaN/TODO`; middle dot only in the legal line | ADR-015, HANDOFF §6, CONTENT data issues 1, 7, 9, 10, 16 | These are the exact regressions the draft site had. `undefined` and `NaN` catch template or JS leaks into the HTML. |
| BUILD-08 | No root-relative `src="/"`, `href="/"`, `url(/`; no bare `href="#"`; every `href="#x"` has `id="x"` | ADR-013, HANDOFF §3 | Root-relative URLs break on the `/equinox-erp/stories/` subpath; dead anchors break the dock. |
| BUILD-09 | Every local `href/src/srcset`, CSS `url()`, JS `import`, `import()` and `new URL(…, import.meta.url)` resolves to a file on disk | PLAN §5 | Dynamic imports and lazily injected liquid-glass scripts never show up as 404s in a normal phone load, so they are checked statically. |
| BUILD-10 | No duplicate ids; exactly one `<h1>`; every `<use href="#i-…">` has a sprite symbol | HANDOFF §3 lint 1, 2, 6 | The tower partial is included twice, so an id inside it duplicates. A missing symbol renders an empty icon with no error. |
| BUILD-11 | Every `<img>` has `alt`, `width`, `height` | PLAN §5, ADR-011 | Missing dimensions cause layout shift; a missing alt makes screen readers read the file name. |

## PAGE: integrity, errors, network, metadata

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| PAGE-01-390 / -1440 | No pageerror or console.error at load | PLAN §5, §8.4 | Module failures are reported as `console.error('[stories] …')` by design, so a broken section fails here. |
| PAGE-02-390 / -1440 | Same after scrolling to the bottom and back | PLAN §5 | Lazy work (IO counters, ScrollTrigger callbacks, liquid init) only runs after scrolling. |
| PAGE-03 | Every response < 400, no failed request, no third-party origin, including the lazy liquid path at 1440 | PLAN §5, ADR-011 | Checks every network request, not only the ones in the HTML; fonts and vendors must be local. |
| PAGE-04 | The site works from `/equinox-erp/stories/` (no 404s, `data-ready`, no errors) | ADR-013 | Production is a subpath. `import.meta.url` resolution and relative CSS urls are what break here. |
| PAGE-05 | `html.js`, `data-ready="1"`, `html.enter` gone ≤ 2.5s, `data-hero="entered"`, `stories:hero-entered` fired exactly once, `html.motion-ok` | PLAN §8.1 | A second dispatch would start liquid glass twice; a stuck `enter` class keeps the hero invisible. |
| PAGE-06 | Exactly one h1, id `home-title`, exact text | PLAN §4.1 | The hero panel and the sheet use h2s; a second h1 is easy to add by mistake. |
| PAGE-07 | First heading is h1; no level skips anywhere; each section's `aria-labelledby` points to `#<id>-title` inside it (h1 for home, h2 otherwise) | ADR-012, PLAN §8.3 | Cards with h4 under h2, or footer columns using h4, are common skips. |
| PAGE-08 | Section shell: `class="section <id>"` (`section hero` accepted for `#home`, whose BEM block is `.hero`), `data-ground` per the plan table, `data-module` where listed, `.container` (not required in `#proof`, a full-bleed band), `data-reveal="heading"` on every h2 except proof, why and hero | PLAN §1.1, §4, §8.3 | A missing `data-module` silently disables a section's JS. `data-reveal` on the visually hidden h2 would animate an invisible heading. |
| PAGE-09 | Every rendered `<img>` has alt, width and height and is not broken (after a full scroll, so lazy images load) | PLAN §5 | Lazy images only fail once they are requested. |
| PAGE-10 | Every link, button, summary and tab has a non-empty, non-generic accessible name (`aria-labelledby`, `aria-label`, text minus `aria-hidden`, img alt) | ADR-012, HANDOFF §5.8 | Icon-only buttons (sheet close, ticker toggle) and tiles named through `aria-labelledby` are the usual misses. |
| PAGE-11 | Every form control has a visible `<label for>`; no label equals its placeholder | ADR-010, PLAN §4.14 | A placeholder disappears on input, so it cannot serve as a label. |
| PAGE-12 | `lang="en-IN"`, UTF-8, viewport `width=device-width, initial-scale=1, viewport-fit=cover`, zoom not blocked | PLAN T1, ADR-012 | Without `viewport-fit=cover`, `env(safe-area-inset-*)` is always 0 and the dock padding is a no-op on iPhones. |
| PAGE-13 | Exact title and description, `theme-color #f3f8fa`, page-type/site-kind, `data-type`, og and twitter tags, absolute og:url, icon links | PLAN T1 | The title has to use the colon form (the draft had an em dash). |
| PAGE-14 | First Tab focuses the skip link, which is visible and follows `#main` | PLAN §8.2, ADR-012 | A skip link hidden under the fixed header, or not first in the DOM, is useless. |
| PAGE-15 | Landmarks exist; every `a[href^="#"]` resolves at runtime | ADR-012, PLAN §5 | JS could rename or remove ids after the build lint has run. |

## RESP: responsive matrix

Viewports: 320x568, 360x740, 390x844, 414x896, 844x390, 667x375 (landscape), 768x1024,
1024x768, 1280x800, 1440x900, 1920x1080, 2560x1440. All families below run at every viewport.
TAP, SAFE and COVER run only under 1024.

| ID pattern | Checks | Ref | Why the edge matters |
|---|---|---|---|
| RESP-OVF-<vp> | `scrollWidth ≤ innerWidth` (html and body) at the top and after a full scroll, and the window cannot scroll sideways. On failure it lists unclipped elements that stick out | PLAN §5, HANDOFF §7 | Overflow often appears only further down (the ticker track, the filter rail, the corridor SVG, long emails at 320). `overflow-x: clip` can hide the scrollbar while content is still cut off, so offenders are listed. |
| RESP-FONT-<vp> | Under 1024: running paragraphs (> 60 chars, excluding labels, chips, errors, `*hint*`, legal) ≥ 16px. Everywhere: no rendered text < 13px. Corridor SVG labels ≥ 13px after scaling (`getScreenCTM`) | PLAN §2.2, §4.9, §5 | SVG text shrinks with its viewBox; at 320 the corridor labels can render at about 8px. |
| RESP-NAV-<vp> | Under 1024: dock shown, fixed, anchored to the bottom, desktop links hidden. From 1024: dock `display: none`, 7 links in order, visible, on one line, not wrapping, not overlapping each other, the brand or the CTA. CTA visible, "Work with us", on one line | PLAN §1.2, §4.0 T2, §8.2 | 1024 is the tightest width for seven links plus the CTA. |
| RESP-CARD-<vp> | No text range or child (img, svg, input, button, link) sits outside its `.card, .panel, .glass, .services__tile, .case, .office, .member, .faq__item, .btn, .chip, .filter, .dock__item, .stat, [role=tab]` box. Text is checked horizontally (glyph boxes legitimately exceed tight line-heights); child elements in both axes; collapsed `<details>` content is ignored | Brief, hallmark | Uses text range rects, so long unbreakable strings (hello@storiesrealty.in, "Chikkamagaluru", ₹ figures) are caught even when the block element itself fits. |
| RESP-TAP-<vp> | Dock: 5 items, each ≥ 48x48, equal widths, labels on one line and not clipped. Every other visible control ≥ 44px tall (≥ 44 wide for buttons, inputs and tabs; ≥ 24 wide for links); links inline in running text are exempt | PLAN §4.0, ADR-012 | Footer link lists and filter chips are usually too short. The plan's own floor is 48 in the dock. |
| RESP-SAFE-<vp> | With **emulated safe-area insets** (CDP `Emulation.setSafeAreaInsetsOverride`: 34px bottom in portrait; 21px bottom plus 47px left/right in landscape): dock bottom gap ≥ inset, dock clear of the left/right insets, sheet `padding-bottom` ≥ inset, sheet bottom-anchored and not taller than the viewport | PLAN §4.0, ADR-008 | Tests that `env(safe-area-inset-*)` is actually used, not just written in the CSS. |
| RESP-COVER-<vp> | With a 34px inset, at the very bottom of the page the footer's last text line is above the dock top, and body/main/footer reserve bottom padding ≥ the dock height | PLAN §4.0 T2, §4.15, ADR-008 | The legal line ends up under the dock if the padding forgets the safe area. |
| RESP-NAV-BOUNDARY | Dock at 1023px, pill nav at 1024px (live resize) | PLAN §2.3 | Catches `min-width: 64.01rem` or px-vs-rem mismatches between chrome.css and nav.js. |

## NAV: navigation

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| NAV-01 | Dock hrefs, labels Services/Model/Cases/NRI/More, More is `button[type=button][aria-haspopup=dialog][aria-controls=more-sheet][aria-expanded=false]` (JS off) | PLAN §4.0, §8.2 | The no-JS markup must already be correct. |
| NAV-02 | Tapping each dock link sets the hash and lands the section top within 64px below the top bar (or the page bottom) | PLAN §2.3 scroll-padding | Without `scroll-padding-top`, section heads land under the header. |
| NAV-03 | Desktop: 7 links in order; each click lands its section below the pill; the CTA lands on `#contact` | PLAN §1.2 | Same issue with the 80px desktop header. |
| NAV-04 | Each of the 7 sheet links closes the sheet (`open` gone, `aria-expanded="false"`) and then lands; Call/WhatsApp/Email actions have the right hrefs (WhatsApp prefill decoded) | PLAN §4.0 behaviour | Following the hash while the modal is still open keeps the page inert and scrolls the wrong layer. |
| NAV-05 | Dock scroll-spy: for each dock section exactly one `aria-current="true"` on the right item; ≤ 1 in the hero | PLAN §4.0 T2 | Two IO entries intersecting at once often produce two current items. |
| NAV-06 | Desktop scroll-spy: the right link and only one | PLAN §8.2 | Same as NAV-05 for the pill nav. |
| NAV-07 | `.is-scrolled` set after leaving the hero, removed back at the top | PLAN §4.0 | The sentinel observer must work in both directions. |
| NAV-08 | More opens a real modal (`:modal`), bottom-anchored, `aria-expanded="true"`, focus inside, title "All sections", close label "Close menu" | PLAN §4.0, ADR-008 | `show()` instead of `showModal()` gives no focus trap and no inert background. |
| NAV-09 / 10 / 11 | Closes by close button / Escape / backdrop tap: `open` removed, `aria-expanded="false"`, focus back on More; then re-opens | PLAN §4.0 | A native Escape close skips custom close code, so `aria-expanded` stays `true`. The re-open check catches a stuck state flag. |
| NAV-12 | 16 Tabs and 16 Shift+Tabs never focus anything outside the sheet; ≥ 8 stops inside | PLAN §4.0 T2 | Focus can escape to the browser chrome (`body`), which is allowed, but never to page content. |
| NAV-13 | With the sheet open, wheel and PageDown over the backdrop do not scroll the page; closing does not jump the scroll position | Brief (body scroll lock) | **Not in PLAN.** A native modal does not lock scroll by itself, so this needs explicit code. The jump check catches the `position: fixed` lock pattern done wrong. |
| NAV-14-390 / -1440 | Loading `/#faq` lands `#faq` below the header and it is still there 1.5s later | PLAN §2.3 | ScrollTrigger refresh, font swap and the hero entrance all change layout after the browser has jumped to the anchor. |

## SEC: sections (PLAN §4; copy from CONTENT.md with ADR-015 fixes)

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| SEC-HOME-01 | h1, lead, CTA texts and hrefs, panel h2 and 3 items, hero-stat "₹1,000+ Cr …since 2023.", tower with 7 floors `data-stage` 1 to 7, `role=img` + label | §4.1, §4.2.1 | Data issue 9: the draft dropped the ₹. |
| SEC-HOME-02 | Both CTAs above the fold (and above the dock) at 320x568, 390x844, 768x1024, 1280x800, 1440x900 | §4.1 T3 | At 320x568 a tall h1 plus a 64px dock pushes the CTAs below the fold. |
| SEC-PROOF-01 | Visually hidden h2; 8 exposed ticker items in plan order (figure + label); duplicates `aria-hidden` (8, or 0 if generated) | §4.2 | Screen readers must not read the marquee twice. |
| SEC-PROOF-02 | Running in view; toggle flips `aria-pressed` and the name "Pause numbers" / "Play numbers" and pauses the animation; paused when off-screen | §4.2, WCAG 2.2.2 | The pointer is moved away before checking, so a hover pause cannot hide a broken toggle. Also checks keyboard use: tabIndex ≥ 0, Enter flips `aria-pressed` (and back). |
| SEC-PROOF-03 | Reduced motion: no running ticker animation, copies hidden, all 8 items inside the viewport (wrapped grid) | §4.2 | A paused marquee still clips items off-screen; they must wrap instead. |
| SEC-ABOUT-01 | h2, blockquote quote (em dash turned into a comma), cite, bio, 8 plain-text associations, monogram plate `role=img` "Sudeep Swaroop monogram" and not collapsed | §4.3, ADR-015 | Never an empty photo frame. |
| SEC-CAT-01 | h2, lead, `<ol>` of 3 with exact h3s; numerals come from a CSS counter, not "01" in the HTML | §4.4 | Literal numerals get read twice. |
| SEC-SERV-01 | 10 tiles in pillar order, each `a[href=#contact]` with a `data-interest` that exists in the form's options, h3 text = accessible name, sales steps, 6 practice chips, channel tile writes "5,000+" (never "5000+") and "Partners" | §4.5, data issue 10 | A `data-interest` without a matching option makes the preselect do nothing. |
| SEC-SERV-02 | Bento: no overlapping tiles at 768/1024/1280/1440; from 1024 the sales tile spans rows 1-2 beside brand and leadgen | §4.5 bento | Explicit grid placements overlap silently when the column count changes. |
| SEC-MODEL-01 | h2, lead, 7 stages (name, description, `data-stage`, valid `data-state`), navy tower with 7 floors, comparison caption, heads, 4 row pairs | §4.6, CONTENT §6 | |
| SEC-MODEL-02 | At 1440 with motion: 41 scroll steps through the track; `data-active-stage` never goes backwards and visits 1 to 7; stage states at 7; scrolling back up returns to 1-2; no `.pin-spacer` | §4.6 | Fast scrolling skips stages if the stage is set only on enter or leave instead of from progress. |
| SEC-MODEL-03 / 04 | 1440 reduced motion / 390: `data-active-stage="all"`, every stage and each of the 7 model tower floors carries `data-state="done"` and fully opaque, no pin | §4.6 | The desktop-only code must revert (matchMedia) and must not dim stages on phones. |
| SEC-CASES-01 | h2, lead, 19 cards with exact h3 names, categories, hidden `case-<slug>` slots, `.case--featured` only on signature cases; 4 filters (`type=button`, labels), group role and label, "All" pressed, "Showing 19 projects", `aria-live=polite`, no "[Add" text | §4.7, data issues 2-5 | |
| SEC-CASES-02 | Each filter shows 7/3/5/19 cards of the right category, exactly one pressed, count text "Showing N projects", legacy cards only under All, no card left semi-transparent after its entering animation (waits for a settled state instead of a fixed sleep) | §4.7 | The entering animation is capped at 12 cards; cards beyond the cap must still end at opacity 1. |
| SEC-CASES-03 | **Empty-state edge:** re-clicking the active filter never unpresses it or empties the grid; Enter and Space activate filters; 7 synchronous clicks settle on the last one (count and cards); the filter rail never overflows the page at 390; no errors | §4.7, ADR-012 | Toggle buttons often toggle themselves off, leaving zero pressed and zero cards. Overlapping GSAP tweens can leave a stale card list after rapid switching. |
| SEC-CAP-01 | h2, lead, total "₹365 Cr" + label, caption; 6 rows with exact deal, type and amount; `data-amount` sum 365; `--share` = amount/122 rounded to 3 decimals; bars `aria-hidden`; caption text | §4.8, CONTENT §10 | |
| SEC-CAP-02 / 03 | The bar fill (the bar, or its `::before`/`::after`, or a width ratio) ends at `scaleX(--share)`: at once under reduced motion / after animating in view | §4.8 | A `gsap.from(scaleX:0)` that is killed early leaves bars at 0. |
| SEC-NRI-01 | h2, lead, 4 figures, method bar label, corridor `aria-label` naming every country and both desks, 7 nodes, 10 India cities, 7 countries, DXB and KL offices with exact addresses | §4.9, CONTENT §12 | The KL address's "·" becomes ";" (ADR-015). |
| SEC-NRI-02 | Tabs: selection and panels at rest; ArrowRight/Left wrap, Home/End, click; roving tabindex; focus follows; `aria-controls` / `aria-labelledby` | §4.9, ADR-012 | Wrap-around and Home/End are the usual misses in hand-written tabs. |
| SEC-ALL-01 | h2, lead, 8 partner cells with every brand name, no logos (img or non-icon svg), no "·", 4 offers, statement line, HomeBee h3, 3 figures and caption | §4.10 | |
| SEC-WHY-01 | Statement h2 (`data-testid=statement`, id `why-title`), lead, 7 benefit h3s | §4.11 | |
| SEC-WHY-02 / 03 | Every text node of the statement ends ink (`--color-ink`, resolved live): after scrolling past with motion at 390 / immediately under reduced motion | §4.11 | A scrub that ends at 99% progress leaves the last words muted. The plan runs this on phones too. |
| SEC-TEAM-01 | h2, lead, group h3s, 5 + 4 members with exact names, initials (`aria-hidden`), roles (the "·" becomes ":" or ","), years; no portrait slots | §4.12 | |
| SEC-FAQ-01 | h2, lead "within 24 hours", 7 exact questions and answers (CONTENT §16), only the first open, Call tel link and WhatsApp prefill | §4.13, data issue 16 | |
| SEC-FAQ-02 | Clicking item 2 opens it with a visible answer; Enter opens item 3, Space closes it; `aria-expanded` matches `open` when present; Space on a summary does not scroll the page; no errors | §4.13 | The plan uses native `<details>` and does not ask for exclusive opening, so "one at a time" is not enforced. If `name` is used for exclusivity it still passes. Space scrolling the page means a `div` was used instead of `<summary>`. |
| SEC-CONT-01 | h2, lead; direct card (`.glass.panel`, `data-liquid`, ignore attribute, aria-label, tel, mailto, WhatsApp prefill, brand mark `alt=""`, HSR address); form attributes (novalidate, mailto action, post, text/plain); 6 fields' names, labels, required, autocomplete, inputmode, placeholders, maxlength; 9 options exactly; error containers; submit, hint, status role; result hidden | §4.14, ADR-010 | |
| SEC-FOOT-01 | data-testid/ground; logo src, alt, 420x435, lazy; tagline; column heads; Careers → `#contact`; no social links; locations (no Mumbai); 3 legal lines; footer link set | §4.15, data issues 7, 11, 15 | |
| SEC-SLOT-01 | `hero-photo`, `founder-portrait`, 19 `case-<slug>` slots exist; every slot without an image is hidden (except the founder plate) | §8.3, HANDOFF §9 | Photos will be swapped into these slots later without layout changes. |
| SEC-COUNT-01 | JS off: every `[data-count]` already reads `prefix + en-IN(value) + suffix` | §8.3, data issue 1 | The draft shipped "0 + Cr". |
| SEC-COUNT-02 | Motion on, scrolled through slowly: every counter ends at its final value; hero stat ends at "₹1,000+ Cr" | §3 counters | Counters whose IO fires during a fast scroll often stop mid-way. |
| SEC-COUNT-03 | Reduced motion: final values at load, before any scroll | §3, ADR-006 | Catches code that zeroes every counter on init and only restores on intersection. |
| SEC-COUNT-04 | Each counter exposes a stable final value (aria-label, or the counting text is `aria-hidden`) | ADR-012 | Otherwise screen readers announce "1, 37, 412…". |

## FORM: contact form (PLAN §4.14, ADR-010)

| ID | Checks | Why the edge matters |
|---|---|---|
| FORM-01 | Empty submit: name and phone `aria-invalid`, `aria-describedby` includes `f-<field>-error`, exact error texts, optional email not invalid, focus on `#f-name`, status "Please add your name and phone number.", no result, no navigation to mailto | `novalidate` plus a missing `preventDefault` would open the mail client. |
| FORM-02 | Name 2 to 80 after trim: `"A"`, `"   "`, `" A "`, 81 chars rejected; `"Al"`, 80 chars, `"  Asha  "` accepted | Off-by-one at both bounds; trimming before counting. |
| FORM-03 | Phone rejects 9 digits, 16 digits, letters, digits mixed with a letter, separators only, a `+` in the middle, 5 digits, each with the exact error; the status is not the "missing" text | "Remove separators then count digits" must still reject stray characters. |
| FORM-04 | Phone accepts `+91 9876543210`, `9876543210`, `98765 43210`, `+91 98765 43210`, `+91-98765-43210`, `(+91) 98765 43210`, `+919876543210`, `098765 43210`, `+971 50 123 4567`, and surrounding spaces | Indian formats with spaces, hyphens and brackets, a trunk 0, and NRI numbers from the UAE. |
| FORM-05 | Email optional: `foo`, `foo@`, `a@b c`, `@x.io` rejected with the exact text; `a@b.co` and empty accepted | |
| FORM-06 | Valid full submit: one result, focus moves into it, WhatsApp href equals `https://wa.me/919108877007?text=` + `encodeURIComponent(message)` exactly; decoded text uses the option text ("NRI sales desk"), not the value; `target=_blank rel=noopener`; result copy; no "sent" / "thank you"; only one filled primary button in `#contact` | Exact string equality catches `%20` vs `+`, `\r\n`, missing lines and field order. |
| FORM-07 | Name + phone only: message has 3 lines (empty fields omitted); mailto href exactly `mailto:hello@storiesrealty.in?subject=<enc("Consultation request from " + name)>&body=<enc(message)>` | "Company: " lines left empty; `URLSearchParams` would encode spaces as `+`, which mail clients show literally. |
| FORM-08 | Double submit: two clicks plus `requestSubmit()` in one tick, then Enter: one result, unchanged href, no duplicated status, no popup or new tab, URL unchanged, no errors | Re-entrant submit handlers append a second result or a second status sentence, or call `window.open`. |
| FORM-09 | Emoji, ZWJ sequences, Devanagari, `& # ? + = % / ' "` ₹, a newline, and a 1000-unit textarea whose last emoji straddles unit 1000: `maxlength` holds; no raw space, `#`, `&` or `+` in the text param; decoded text equals the composed message; no lone surrogate; mailto body is valid percent-encoding | A JS `slice(0, 1000)` can cut a surrogate pair, and then `encodeURIComponent` throws `URIError`. An unencoded `#` truncates the WhatsApp text. |
| FORM-10 | Live validation clears a fixed field's error while an untouched invalid one stays; editing after a result hides it; resubmitting includes the edit | ADR-010 "live on input for fields already touched". |
| FORM-11 | Clicking the sales, funding, practices and hospitality tiles preselects mandate, funding, digital and alliance, focuses `#f-name`, and the field is in view below the header | The delegate must survive the hash jump; focus must not scroll the field under the header. |
| FORM-12 | Keyboard only: Enter in Company with empty required fields shows the status and focuses Name; typing valid values and pressing Enter shows the result | |
| FORM-13 | 390px with a 34px inset: after a valid submit, the focused "Send on WhatsApp" is above the dock and below the top bar | The result appears at the bottom of the form, which is exactly where the dock sits. |

## MOT: motion and reduced motion

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| MOT-01-390 / -1440 | Reduced motion: no content element (own text, img, control, `svg[role=img]`) with effective opacity < 0.99 or `visibility: hidden`, and no element with an inline non-identity transform, at load and after a full scroll (SplitText lines, `data-enter`, cards included) | PLAN §5, ADR-006 | Effective opacity multiplies ancestors, so a hidden wrapper is caught too. Indicators, the magnetic button and ledger bars are exempt by design. |
| MOT-02 | Reduced motion: no `html.motion-ok`, no `html.enter`, no `.pin-spacer`, no infinite running animation, model "all", `data-hero="entered"` | PLAN §8.1, §8.4 | |
| MOT-03-390 / -1440 | Motion on, slow scroll through, then back to the top: every `[data-reveal]`, `[data-enter]`, h2 and `.section-head__lead` at opacity 1 with no displaced descendant; no stuck element anywhere in main and footer | PLAN §3 | The classic stuck `opacity: 0` from a `once` trigger that never fired. |
| MOT-04 | Load `/#contact` (skipping every trigger), then jump to the top: every heading revealed | PLAN §3 | Triggers that are passed without a scroll through them must still fire (ScrollTrigger `once` with a jump). |
| MOT-05 | Hero entrance at 1280x800: `data-hero="entered"` soon after load, zero layout shift in the first 4s, h1, lead, CTAs and stat fully visible above the fold | §4.1 T3 | |
| MOT-06 | Magnetic offset ≤ 6.5px (6px clamp plus rounding; GSAP's inline transform overrides the hover lift) for four pointer positions, returns on leave; no movement under reduced motion | §3, §4.1 | |

## A11Y: keyboard, focus, contrast, liquid glass

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| A11Y-01 | Full Tab walk at 390: skip link first; reaches header CTA, hero CTA, filters, exactly one NRI tab (roving), 7 summaries (the ticker toggle is not required: this walk uses reduced motion, where the ticker is a static grid), form fields in order then submit, dock items in order; nothing invisible (opacity 0, `visibility: hidden`, zero size) is focusable; no positive tabindex | ADR-012 | Desktop links hidden by opacity instead of `display: none` stay focusable on phones. |
| A11Y-02 | Keyboard reaches the sheet: Enter on More opens it with focus inside; Tab reaches the 7 links, the close button and 3 actions; Escape closes and returns focus | PLAN §4.0 | |
| A11Y-03-390 / -1440 | Every focus stop matches `:focus-visible` and shows an outline ≥ 2px (1.5 tolerance) or a box-shadow | ADR-012, HANDOFF §4 | `outline: none` on tiles, summaries or inputs. |
| A11Y-04 | No focused control is under the top bar or the dock (390) | ADR-008, ADR-012, WCAG 2.4.11 | Needs `scroll-padding-bottom` for the dock as well. |
| A11Y-05-390 / -1440 | Contrast of every visible text node from computed colours, alpha-composited over the ancestor background chain: ≥ 4.5:1, or 3:1 for ≥ 24px or ≥ 18.66px bold. Also flags unparseable (non-sRGB) colours | ADR-005, PLAN §4.10 | Marigold-soft sheets, muted text, chips and glass over paper are the risky pairs. |
| A11Y-06 | `svg.icon` `aria-hidden`; tower and corridor `role=img` + label; no ids inside the tower partial | ADR-012, §4.2.1 | |
| A11Y-07 / 08 / 09 / 10 | Liquid guard at 390 with touch / 1440 reduced motion / `?liquid=off` / reduced transparency: state `off`, no canvas, no `.is-liquid`, html2canvas never requested, no errors | ADR-007, PLAN T14 | Checks that the guard runs before the 58 KB download, not after it. |
| A11Y-11 | Two `[data-liquid]` panels, both `.glass` with `data-html2canvas-ignore`, blurred or opaque, not transparent; site.css has the `@supports not (backdrop-filter)` and reduced-transparency blocks; under emulated `prefers-reduced-transparency: reduce` every visible glass surface is opaque with no backdrop filter | PLAN §2.6 | `.is-liquid` makes the background transparent; if that class sticks with no canvas, the panel loses its glass. |
| A11Y-12 | 1440 fine pointer: state settles to `on` (both panels `.is-liquid` with a canvas) or `off` (WebGL guard), never `failed` or stuck `pending`; no console.error | ADR-007 | `failed` almost always means a non-sRGB colour reached html2canvas. |

## PERF: budgets (ADR-011)

| ID | Checks | Why the edge matters |
|---|---|---|
| PERF-01 | Initial JS at 390 ≤ 75 KB gzip, own `js/` ≤ 25 KB; liquid path (html2canvas, container, button, liquid.js) ≤ 66 KB (about 58 budgeted) and never loaded on phones | Gzip sizes are computed from the served files; the test server does not compress. |
| PERF-02 | Exactly one stylesheet `css/site.css`, ≤ 30 KB gzip | |
| PERF-03 | Anek and Figtree latin preloaded with `type=font/woff2` and `crossorigin`; ≤ 3 font files, ≤ 80 KB; no double fetch; no "preloaded but not used" warning | A preload without `crossorigin` downloads the font twice. |
| PERF-04 | Every img has width/height; images in the first viewport are not lazy; images more than 2 screens down are lazy (tiny `assets/icons/` marks exempt); first-load images ≤ 150 KB | A lazy LCP image or eager footer logo. |
| PERF-05 | ≤ 20 requests on first load at 390 | |
| PERF-07 | With liquid glass `on` at 1440, clicking through the desktop nav (smooth scroll) keeps the renderer responsive: every rAF probe answers within 2s (hard stop at 8s); SKIP if WebGL is unavailable and the state is not `on` | Each `Container` re-renders on every scroll event (ADR-007); a long smooth scroll can freeze the page. NAV-03/NAV-06 run with `?liquid=off` so they test navigation alone. |
| PERF-06-390 / -1440 | CLS ≤ 0.05 (session windows: 1s gap, 5s cap) from a buffered `PerformanceObserver('layout-shift')` over load plus a slow full scroll; reports the shifting nodes | Counters without reserved width, font swap, and filter or tab height changes. |

## ROB: robustness

| ID | Checks | Why the edge matters |
|---|---|---|
| ROB-01-390 / -1440 | `javaScriptEnabled: false`: no `html.js`; every section title visible; no content hidden (`stuckScan`); 19 cases visible and filters hidden; both NRI panels visible and tablist hidden; form and direct card visible | ADR-006 no-JS parity: hiding only under `html.js`. |
| ROB-02 | 4x CPU throttle plus a slow network (150ms latency, 200 KB/s): `data-ready` within 40s, `html.enter` removed, nothing stuck after a slow scroll, no errors | Race between the 1.6s failsafe and a slow hero.js. |
| ROB-03 | Sheet open at 390 → resize to 1440: sheet closed (not an invisible modal keeping the page inert), `aria-expanded="false"`, dock hidden, 7 links, no scroll lock left, a desktop link works; back to 390: dock back, sheet closed and re-openable | With `display: none` from 64rem, an open modal becomes invisible but keeps everything inert. |
| ROB-04 | `gsap.min.js` blocked: `data-ready` set, failsafe removes `html.enter`, no `motion-ok`, nothing hidden, no `[stories]` module errors | HANDOFF §5.1: "if a vendor file failed … the page stays static and complete". |
| ROB-05 | Rotation 390x844 → 844x390 → 390x844: no horizontal scroll, dock visible, landscape dock ≤ 60px | Landscape layout switching. |
