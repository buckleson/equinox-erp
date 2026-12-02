# STORIES Realty: test case catalogue (v2)

Runner: `node tests/site.spec.mjs` (no dependencies; it uses the global Playwright install and starts
its own static server). It runs `node build.mjs`, serves `stories-realty/` at `/` and at the
production subpath `/equinox-erp/stories/`, and prints one `PASS` / `FAIL` / `SKIP` line per case
plus a summary. The exit code is 1 if any case fails.

Contract: `docs/V2-PLAN.md` (§§ 2, 3, 4, 6.5, 7, 8, 9, 10), `docs/V2-TEST-NOTES.md`, ADR-017 to
ADR-026 in `docs/ADR.md`, `docs/CONTENT.md`. v1 rows that are unchanged keep their v1 references
(`docs/PLAN.md`). 284 cases (197 in v1).

| Flag | Effect |
|---|---|
| `--only=NAV,FORM-0` | run only IDs starting with one of the prefixes |
| `--section=faq,contact` | run only cases that depend on these parts (section ids, or `header`, `dock`, `sheet`, `footer`, `form`, `marquee` (alias `ticker`), `viewer`) |
| `--no-build` | serve what is on disk, skip `node build.mjs` |
| `--list` | print every case ID and title |
| `--verbose` | print notes (budgets measured, CLS, screens, long tasks) for passing cases too |

**Starter detection (SKIP vs FAIL).** Before the cases run, the runner loads the page with JS off
and gives every part a status. A part is `stub` if it carries `data-stub`, `data-starter` or
`data-status="stub"`, or if it has fewer than 3 meaningful elements (`p, li, h3, img, svg, input,
button, a, table, figure, details, article, address` …) outside its title and fewer than 60
characters of text outside the title (the F0 stubs: section shell, h2, empty `.container`). Chrome
parts need their working pieces: the dock needs `.dock__item`, the header nav links or the CTA, the
sheet links, the form `#f-name`, the `marquee` part (`[data-testid="proof-marquee"]`) a
`.marquee__item`, the `viewer` part (`dialog#case-viewer`) a `#viewer-title`. A case lists the
parts it depends on and reports SKIP while any of them is missing or a stub. Global cases (errors,
overflow, contrast, budgets, motion integrity) always run against whatever exists.

**v1 markup detection (`@v2`).** During the transition a section may still be the v1 version. A case
whose contract changed lists the part as `name@v2` (for example `faq@v2`); it reports SKIP with
"still has v1 markup (…)" while the part shows a v1-only signature: hero tower or the hero stand-in
inline SVG (`home`), the stat ticker (`proof`), founder content inside `#about`, the v1 model tower
or `.model__track`, case cards without `.case__open` or with hidden photo slots, the sparkles icon
in services, `.alliances__partners`, `.member__initials`, a FAQ without `.faq__group`, a contact
section without quick actions, the `source-1.webp` footer logo, the nav label "Case studies", the
dock label "Cases", a sheet without `#mandate`. **V2-00 fails while any part still shows one**, so
the SKIPs cannot hide a leftover at Integration. The part list printed at start marks these `(v1)`.

**Text matching.** Whitespace is collapsed and typographic quotes and apostrophes are normalised to
`'` and `"`, so a developer may use curly apostrophes. Addresses are compared alphanumerically.
Headings and labels must match exactly. Paragraphs must contain the plan's sentence.

**Hangs.** Every case has a 90 s timeout (some longer). A timed-out case restarts the browser.
Cases marked *isolate* (PERF-07, GAL-08, MSCROLL-05) get a fresh browser afterwards.

**Console policy.** `pageerror` and `console.error` fail. `log`, `info`, `debug` and `warn` are
ignored (liquid-glass and html2canvas debug output, ADR-007). Vendor `console.error` is not exempt.

**Helpers (V2-TEST-NOTES).** `scrollThrough` now defaults to half-screen steps with a 120 ms settle
so every caption trigger fires. `visibleScreens` = `scrollHeight / innerHeight`. `noLeftoverMotion`
lists elements whose inline (GSAP) opacity, visibility or transform did not return to rest (CSS resting
states such as centring transforms or the FAQ icon's rotation are not motion), excluding running loops (`.marquee__track`,
`.marquee__row`, `[data-flow]`) and designed states (idle captions at .38, inactive rail cards (.6, only while `html.motion-ok`: reduced motion and no-GSAP never dim a rail), `aria-disabled` rail buttons, the dimmed typical compare lane,
collapsed `.case__more`, stack cards, scrubbed parallax targets, the hiding top bar, indicators).
`figProblems(fig)` compares every `[data-step]` part of a live inline figure with the authored
(finished) SVG fetched from the server: opacity, position (screen CTM relative to the root `svg`)
and line drawing; parts with `data-exit` are skipped. `withPhotoFixture(slug)` draws a 1600x1200
WebP in the browser (no binary fixture is committed), writes `assets/img/projects/<slug>.webp`,
rebuilds, and removes the file and rebuilds again in `finally`; it never overwrites a real photo.
Rails are read through their scroller (`.rail__track` when present, else `.rail`) and `.rail__item` children. `landedOn` accepts the reserved header height while the mobile top bar is hidden. Touch cases drive CDP `Input.dispatchTouchEvent` with intermediate moves. Marquee play state is read
from the marquee's animated element (Foundation animates `.marquee__row`, the track's parent).
"390" means 390x844 `isMobile` + `hasTouch`; "1440" means 1440x900.

---

## BUILD: build script and static output (no browser)

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| BUILD-01 | `node build.mjs` exits 0 and writes `index.html` + `css/site.css` | HANDOFF §3 | The Pages workflow runs the same command. |
| BUILD-02 | `node build.mjs --check` exits 0 straight after a build | ADR-001 | Catches a non-deterministic build. |
| BUILD-03 | `<!doctype html>` then the GENERATED banner | HANDOFF §3 | Stops hand edits of a generated file. |
| BUILD-04 | `main#main` holds the **17** section ids in V2 order (`home proof about mandate founder catalysts services model cases capital nri alliances testimonials why team faq contact`); header before, footer/dock/sheet after | V2-PLAN §2.1, ADR-026 | The order drives scroll-spy, tab order and the ground rhythm. |
| BUILD-05 | No `oklch( oklab( color-mix( color( lab( lch(` in CSS sources, site.css or inline styles | ADR-003, ADR-007 | One such call makes html2canvas throw. |
| BUILD-06 | No `transition: all` | HANDOFF §3 | Animating layout properties causes jank. |
| BUILD-07 | Visible text and text attributes: no dashes, `→`, `[Placeholder]`, banned phrases, `!`, "sent"/"thank you", `5000+`, space after ₹, counter start values, LinkedIn/Instagram, uppercase eyebrow text, title-case draft labels, `Lorem/TODO/undefined/NaN`; middle dot only in the legal line. The testimonials sample note passes these rules as written | ADR-015, V2-TEST-NOTES §1 | The draft site's exact regressions. |
| BUILD-08 | No root-relative URLs; no bare `href="#"`; every `href="#x"` has `id="x"` | ADR-013 | Subpath deploys and dead anchors. |
| BUILD-09 | Every local `href/src/srcset`, CSS `url()`, JS import resolves on disk (now incl. `js/vendor.js` and `assets/figures/*.svg`); index.html loads `js/vendor.js`; no unresolved `<!-- @photo` / `@include` marker | ADR-020/021, F0.1 | Lazy images and figures only 404 when scrolled to; a leftover marker means the slot logic did not run. |
| BUILD-10 | No duplicate ids; one `<h1>`; every `<use href="#i-…">` has a symbol | HANDOFF §3 | Missing symbols render empty icons silently. |
| BUILD-11 | Every `<img>` has `alt`, `width`, `height` (also hidden ones, e.g. the viewer photo) | ADR-011 | Layout shift and file-name announcements. |
| BUILD-12 | The first non-empty line of `css/site.css` starts with `/* Hallmark · v2.0.0` | V2-PLAN §3.10, F0.1 | sloplint FAIL 20 in v1: the file banner came first. |
| BUILD-13 | While `data-placeholder` exists: `node build.mjs --release` exits 1 and prints `PLACEHOLDER:`; the plain build exits 0 and prints the same warning (outputs restored afterwards). SKIP until a placeholder exists | ADR-023 | Sample testimonials must never ship by accident. |
| BUILD-14 | `node tools/figures/build.mjs --check` exits 0 | V2-PLAN §6.1 | Committed figures must match their sources. |

## PAGE: integrity, errors, network, metadata

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| PAGE-01-390 / -1440 | No pageerror or console.error at load | PLAN §5 | Module failures log `console.error('[stories] …')`. |
| PAGE-02-390 / -1440 | Same after a full scroll and back | PLAN §5 | Lazy work only runs after scrolling. |
| PAGE-03 | Every response < 400, no failed request, no third party; every local request is in the **v2 allow-list** (index, `css/site.css`, `js/site.js`, `js/vendor.js`, `js/core/liquid.js`, `assets/{fonts,icons,img,figures}/`, html2canvas, liquid-glass); `js/vendor.js` requested; the three old vendor `<script>` tags are gone; no request to `assets/img/projects/` | ADR-020/021 | One bundle instead of three; no runtime photo probing. |
| PAGE-04 | The site works from `/equinox-erp/stories/` (incl. `js/vendor.js`) | ADR-013 | Production is a subpath. |
| PAGE-05 | `html.js`, `data-ready`, `html.enter` gone ≤ 2.5 s, `data-hero="entered"`, one `stories:hero-entered`, `html.motion-ok` | PLAN §8.1 | A second dispatch starts liquid glass twice. |
| PAGE-06 | One h1 `#home-title`, exact text | PLAN §4.1 | |
| PAGE-07 | No heading level skips; each section labelled by `#<id>-title` (17 sections) | ADR-012 | |
| PAGE-08 | Section shells: `section <id>`, `data-ground` per V2-PLAN §2.1 (new values `grid`, `champagne`, `steel`, `navy-mesh`), `data-module` on **every** section (adds about, mandate, founder, catalysts, alliances, testimonials, team), `.container`, `data-reveal="heading"` on h2s except proof/why/hero | V2-PLAN §2.1, F0.6 | A missing `data-module` silently disables a section's JS. |
| PAGE-09 | Rendered images have alt, width, height and load | PLAN §5 | |
| PAGE-10 | Every link, button, summary, tab has a non-generic accessible name | ADR-012 | |
| PAGE-11 | Form controls have visible labels (checked after the form is scrolled in and its entrance has run) | ADR-010 | Fields enter on scroll (ADR-017); the check waits 1 s. |
| PAGE-12 | `lang`, charset, viewport incl. `viewport-fit=cover`, zoom allowed | ADR-012 | |
| PAGE-13 | Title, description, **`theme-color #f6f5f1`**, page-type, og/twitter, icons | ADR-018 | |
| PAGE-14 | Skip link first, visible, follows `#main` | ADR-012 | |
| PAGE-15 | Landmarks; every `a[href^="#"]` resolves at runtime | ADR-012 | |

## RESP: responsive matrix

Viewports: 320x568, 360x740, 390x844, 414x896, 844x390, 667x375, 768x1024, 1024x768, 1280x800,
1440x900, 1920x1080, 2560x1440. TAP, SAFE and COVER run only under 1024.

| ID pattern | Checks | Ref | Why the edge matters |
|---|---|---|---|
| RESP-OVF-<vp> | No horizontal scroll at the top and after a full scroll; lists unclipped offenders | V2-PLAN §9 | Rails, marquees and the gallery are the new risks. |
| RESP-FONT-<vp> | Running text ≥ 16 px under 1024; nothing < 13 px; corridor labels ≥ 13 px rendered | PLAN §2.2 | |
| RESP-NAV-<vp> | Dock under 1024; from 1024 seven pill links on one line, CTA visible | V2-PLAN §2.2 | |
| RESP-CARD-<vp> | No text or child outside its card/tile/button box. v2: marquee items are skipped (they scroll by design) and images/SVGs inside a clipping frame are allowed to bleed (maquettes, figures) | Hallmark | Long strings at 320. |
| RESP-TAP-<vp> | Dock items ≥ 48x48 and equal; other controls ≥ 44 px | ADR-012 | |
| RESP-SAFE-<vp> | Emulated safe-area insets honoured by the dock and sheet | ADR-008 | |
| RESP-COVER-<vp> | The dock never covers the footer's last line | ADR-008 | |
| RESP-NAV-BOUNDARY | Dock at 1023, pill nav at 1024 | PLAN §2.3 | |

## NAV: navigation

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| NAV-01 | Dock hrefs; labels **Services/Model/Projects/NRI/More** (`dock-cases` still `#cases`); More is a dialog button (JS off) | V2-PLAN §2.2 | "Cases" became "Projects". |
| NAV-02 | Each dock link lands its section below the top bar | PLAN §2.3 | |
| NAV-03 | Desktop: 7 links, labels About/Services/Our model/**Projects**/NRI desk/Alliances/Team; each lands; CTA → `#contact` | V2-PLAN §2.2 | |
| NAV-04 | Sheet: **10 links** `#about #mandate #founder #capital #alliances #testimonials #why #team #faq #contact`; each closes the sheet then lands; quick actions | V2-PLAN §2.2 | |
| NAV-05 | Dock scroll-spy: one `aria-current` per dock section; sections without a dock item (mandate, founder, testimonials, about, capital, faq) never show two | V2-TEST-NOTES §1 | More sections between dock targets. |
| NAV-06 | Desktop scroll-spy: the right link and only one; mandate/founder/testimonials never two | V2-TEST-NOTES §1 | |
| NAV-07 | `.is-scrolled` set after the hero, removed at the top | PLAN §4.0 | |
| NAV-08 | More opens a real modal sheet | ADR-008 | |
| NAV-09 / 10 / 11 | Sheet closes by button / Escape / backdrop; focus returns; re-opens | PLAN §4.0 | |
| NAV-12 | Focus trapped in the sheet | PLAN §4.0 | |
| NAV-13 | Page scroll locked while the sheet is open | Brief | |
| NAV-14-390 / -1440 | `/#faq` lands below the header and stays | PLAN §2.3 | |
| NAV-15 | Mobile top bar (390): hidden (`translateY < 0`) after scrolling down 2 screens, back after 100 px up; never hides while focus is inside it, the sheet is open or the viewer is open | V2-PLAN §7.0 | A hiding bar that takes focus or the open dialog's context with it. |
| NAV-16 | Progress hairline (1440): `.site-header__progress` scaleX ≈ 0 at the top, ≈ 1 at the bottom (± 0.02), origin left | V2-PLAN §7.0, W13 | Scrubs that end at 0.98. |

## SEC: sections (V2-PLAN §7; copy from CONTENT.md with ADR-015 fixes, drafts from §8)

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| SEC-HOME-01 | Hero (navy band, client design): h1 with gold italic "legacy.", tagline "New Age \| AI Powered \| Catalytical", lead, gold + outline CTAs (2px radius), card `h2` "A New Era of Mandates" + 3 items, figure "1,000+ Cr" + caption, four-stage strip, `source-2.webp` star and skyline inside an `aria-hidden` `.hero__bg`; no v1 stage, figure img, `[data-liquid]` or `.hero__panel` | Client hero port | Replaces the v1 glass-stage case. |
| SEC-HOME-02 | Both CTAs above the fold at 320x568 … 1440x900 | §7.1 | |
| SEC-PROOF-01 | Visually hidden h2 "Projects, developers and partners we have worked with"; **22 wordmarks** exposed to assistive tech (items not inside `aria-hidden`) in §8.6 order; copies aria-hidden | V2-PLAN §7.2, §8.6 | Screen readers must not read the loop twice. |
| SEC-PROOF-02 | Running in view; `proof-toggle` flips `aria-pressed` and its name "Pause the list" / "Play the list" and pauses the animated element; Enter works; paused off-screen | §7.2, WCAG 2.2.2 | |
| SEC-PROOF-03 | Reduced motion (390): no running animation, copies hidden, 22 wordmarks inside the viewport (wrapped grid), no overflow | §7.2 | A paused loop still clips items off-screen. |
| SEC-FOUNDER-01 | `#founder`: h2 "Built by someone who has lived it.", blockquote + cite, bio, 8 plain-text associations; **no** `role="img"` monogram; no `[data-slot="founder-portrait"]` unless the photo file exists; no founder quote left in `#about` | §7.5, AUDIT T7 | Was SEC-ABOUT-01; empty portrait plates read as template. |
| SEC-CAT-01 | Real `<ol>` of 3 with CSS-counter numerals (on the li or a descendant numeral such as `.catalysts__num::before`), no "01" in the HTML | §7.6 | |
| SEC-SERV-01 | 10 tile links, pillar order, `data-interest`, h3 names, "5,000+"; practices uses `#i-lightbulb`; no sparkles icon in use | §7.7, ADR-025 | |
| SEC-SERV-02 | Bento ≥ 48rem: no overlaps at 768/1024/1280/1440, sales spans two rows from 64rem; at 390 the 10 tiles sit in a horizontal `.rail` | §7.7 | |
| SEC-MODEL-01 | h2, lead; 8 captions `#model .story__step[data-step]` 0..7 (step 0 "An empty site", steps 1..7 the v1 names, descriptions and `data-label`s); `[data-testid="model-tower"]` is `.figure-art[data-figure="storeys"]` with `g.fig-part` steps 0..7 and a labelled `svg.iso-svg`; no v1 tower; comparison 4 rows, caption, heads | §7.8, §8.3 | |
| SEC-MODEL-02 | 1440, motion: `data-active-stage` walks 1→7 in order (half-screen sweep) and back down; stage sticky; no `.pin-spacer` | §7.8 | Stages set only on enter/leave skip under fast scrolls. |
| SEC-MODEL-03-1440 / -390 | Reduced motion: `all`, figure finished (figProblems), every caption opacity 1, stage not sticky | §6.5 | |
| SEC-MODEL-04 | **390 with motion: walks 1→7 and back** (v1 kept `all` on phones); stage sticky | §7.8 | v2 animates phones too. |
| SEC-CASES-01 | 19 `article.case` (`id="case-<slug>"`, `data-slug`, `data-type`, `data-category`, h3 names as v1, `button.case__open` in the h3 with `aria-haspopup="dialog"` and `aria-controls="case-viewer"`); 4 filters, group "Filter projects", "All" pressed, "Showing 19 projects" (polite); `dialog#case-viewer[data-testid][aria-labelledby="viewer-title"]` | §7.9 | |
| SEC-CASES-02 | Each filter shows 7/3/5/19 after Flip settles (no GSAP tween on any tile), one pressed, count text, `.cases__grid[data-filter]`, legacy only under All, no semi-transparent tile | §7.9 | Flip `absolute` leaves tiles mid-fade if killed. |
| SEC-CASES-03 | Re-clicking the active filter never empties the grid; Enter/Space; 7 synchronous clicks settle on the last; no overflow at 390 | §7.9 | |
| SEC-CAP-01 / 02 / 03 | Capital content; bars end at `scaleX(--share)` under reduced motion / after animating | §7.10 | Unchanged contract. |
| SEC-NRI-01 | NRI content (unchanged) | §7.11 | |
| SEC-NRI-02 | Tabs ARIA pattern; **each tab ≥ 48 px tall, ≥ 112 px wide** | §7.11 | v1 tabs were too narrow to tap. |
| SEC-ALL-01 | `#alliances .alliances__wall > li` = 12 brand cells in §8.6 order (Taj note "IHCL umbrella", Tonino Lamborghini "Branded living") + "+ 300 more / At your disposal" strip; no img/svg logos; no "·"; 4 offers (300+, 10, Fractionals, Branded real estate); statement; HomeBee | §7.12 | |
| SEC-WHY-01 | Statement h2, lead, 7 benefit h3s, plus an `a[href="#contact"]` CTA cell | §7.14 | |
| SEC-WHY-02 / 03 | Statement words end ink (motion at 390 / reduced motion) | §7.14 | |
| SEC-TEAM-01 | 5 + 4 members, exact names and roles; years "20+ yrs" etc. with `data-count` final values in the HTML; **no `.member__initials`**; no portrait slots | §7.15, AUDIT T7 | |
| SEC-FAQ-01 | h2, lead "within 24 hours", call/WhatsApp; 3 `.faq__group` (`#faq-mandates`, `#faq-sales`, `#faq-capital`; h3s of §8.5) with 5/4/4 `details.faq__item`; 13 exact Q&As (7 verbatim, 6 new); first open only; `span.faq__num` "Q1…Q13" `aria-hidden` (questions compared without it) | §7.16, §8.5 | |
| SEC-FAQ-02 | Animated path (390): click, Enter, Space toggle; 500 ms later `open` mirrors the state and the answer is visible (opacity 1, height > 0); closing removes `open` ≤ 500 ms; Space never scrolls; re-open works | §7.16 | JS height animations that set `open` late, or never remove it. |
| SEC-CONT-01 | v1 contract, plus at 390 the three quick actions (`quick-call`, `quick-whatsapp`, `quick-email`) visible, ≥ 48 px tall, hrefs equal to the direct card's; hidden at 1440 | §7.17 | |
| SEC-FOOT-01 | Footer brand `img[src$="stories-mark.png"]` + live text "STORIES" "Realty" (no `source-1.webp`); tagline; column heads; Company adds "Our mandate" → `#mandate`, "Projects" → `#cases`; Careers → `#contact`; locations; legal lines; credits line mentions Anatomy and Watermelon UI; `.footer__sign` aria-hidden; no social links | §7.18, AUDIT T13 | |
| SEC-SLOT-01 | Without photo files there is **no** `[data-slot]` or `img[data-photo]` element (no hidden empty frames); any slot that exists holds an image | ADR-020, REFLEX 68 | v1 had 20 hidden empty slots. |
| SEC-COUNT-01..04 | Every `[data-count]` (now incl. the 8 about numbers, team years) final in HTML, reaches its value, final under reduced motion, stable accessible value | §3 | Same rules, more counters. |

## FORM: contact form (unchanged; V2-PLAN §7.17 requires every v1 FORM test to pass)

| ID | Checks |
|---|---|
| FORM-01 | Empty submit: errors, aria-invalid/describedby, focus on Name, status line, no navigation |
| FORM-02 | Name 2 to 80 chars after trim |
| FORM-03 | Phone rejects bad formats with the exact error |
| FORM-04 | Phone accepts Indian and NRI formats |
| FORM-05 | Email optional; malformed rejected |
| FORM-06 | Valid submit: result, focus, exact WhatsApp href with option text |
| FORM-07 | Mailto fallback; empty fields omitted |
| FORM-08 | Double submit: one result, no popup, no navigation |
| FORM-09 | Emoji, Devanagari, reserved characters, 1000-unit textarea: exact encode/decode, no lone surrogate |
| FORM-10 | Live validation; editing hides the result; resubmit includes the edit |
| FORM-11 | Services tiles preselect the interest and focus Name |
| FORM-12 | Keyboard-only submit |
| FORM-13 | 390 with inset: the result buttons above the dock |

## MOT: motion and reduced motion

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| MOT-01-390 / -1440 | Reduced motion: nothing at opacity < 1 or displaced, at load and after a full scroll; **plus** both figures finished (figProblems) and `.case, .bezel, .stack > *, .story__step, .quote, .case__visual, .case__maquette` at opacity 1 with no computed transform or clip-path | ADR-017, V2-TEST-NOTES §1 | New primitives each need a reduced-motion end state. |
| MOT-02 | Reduced motion: no motion-ok/enter/pin-spacer/infinite animation; `#model` `all` **and `#mandate[data-active-step="all"]`** | §6.5 | |
| MOT-03-390 / -1440 | Motion on: after a slow scroll (at the bottom: opacity, clip-path and inline transforms; back at the top: opacity only, since scrubs rewind) every `[data-reveal]`, `[data-enter]`, h2, lead, `.case`, `.bezel`, the active and the last caption end at opacity 1 with no transform or clip; marquee tracks/rows and flow lines excluded; back at the top too | ADR-017 | Stuck `once` triggers. |
| MOT-04 | `/#contact` then jump to the top: every heading revealed | PLAN §3 | |
| MOT-05 | Hero entrance: no CLS, everything visible above the fold at 1280x800 | §7.1 | |
| MOT-06 | Hero primary button stays put: no magnetic pull (the code is gone), ≤ 6 px near the pointer, returns on leave, no movement under reduced motion | §7.1 | The magnetic button was removed with the v1 hero. |

## A11Y: keyboard, focus, contrast, liquid glass

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| A11Y-01 | 390 Tab walk: skip link first; header CTA, hero CTA, **about link to `#mandate`, services rail buttons, filters, 19 `.case__open` tile buttons**, one NRI tab, **3 FAQ chips and 13 summaries**, form in order, dock in order; the proof and quotes toggles when they are shown; nothing invisible focusable; no positive tabindex | V2-TEST-NOTES §1 | |
| A11Y-02 | Keyboard reaches the sheet and returns | PLAN §4.0 | |
| A11Y-03-390 / -1440 | Every focus stop shows a visible ring | ADR-012 | |
| A11Y-04 | No focused control under the top bar or dock | WCAG 2.4.11 | |
| A11Y-05-390 / -1440 | Text contrast AA from computed colours; `aria-hidden` subtrees (ghost wordmarks, footer sign-off) are decoration and skipped; the active item of an indicator group is measured over the shared pill's fill | ADR-018 | New palette, champagne and navy grounds. Includes "Fig 1" on the navy model stage (phones). |
| A11Y-06 | `svg.icon` aria-hidden; `svg.iso-svg[role="img"][aria-label]` for both figures; corridor `role="img"`; maquette `img` `alt=""`; no `svg.tower` | §6.5, §7.9 | |
| A11Y-07..10 | Liquid guard off on touch / reduced motion / `?liquid=off` / reduced transparency | ADR-007 | |
| A11Y-11 | The one `[data-liquid]` panel (the contact card) is `.glass` with blur or an opaque fallback; reduced transparency makes it opaque | §7.19 | The hero is a flat navy band; liquid glass is contact-only. |
| A11Y-12 | Liquid glass settles to on (contact panel `.is-liquid` with a canvas) or off at 1440 | ADR-007 | |

## PERF: budgets (ADR-011 as amended by ADR-021)

| ID | Checks | Why the edge matters |
|---|---|---|
| PERF-01 | Initial JS at 390 ≤ **100 KB gzip** (`js/vendor.js` ≤ 67, own ≤ 33); liquid path ≤ 66 KB and never on phones | Flip, Observer, DrawSVG added. |
| PERF-02 | One stylesheet, ≤ **40 KB** gzip | |
| PERF-03 | Fonts preloaded with crossorigin (Anek, Figtree, Cormorant Garamond 500 and 500 italic), ≤ 5 files (Figtree latin-ext serves the rupee sign), ≤ 130 KB | Hero serif adds two files |
| PERF-04 | Images: dimensions; below-the-fold lazy; **every maquette lazy**, the hero figure not; first-load images ≤ **200 KB** | |
| PERF-05 | ≤ **18** requests at 390 before scrolling | The vendor bundle saves requests. |
| PERF-06-390 / -1440 | CLS ≤ 0.05 | |
| PERF-07 | Liquid glass on: renderer stays responsive (isolate) | |
| PERF-08 | index.html ≤ 95 KB gzip; each inline figure partial ≤ 140 KB raw / 28 KB gzip; each of the 9 maquettes ≤ 40 KB raw; hero still ≤ 120 KB raw | V2-PLAN §6.1, ADR-021 |

## ROB: robustness

| ID | Checks | Why the edge matters |
|---|---|---|
| ROB-01-390 / -1440 | JS off: all 17 sections visible; nothing hidden; 19 tiles with `.case__more` expanded; both figures finished; every caption at opacity 1 and `data-active-*="all"`; both NRI panels; 13 native FAQ items, first open; form and direct card | No-JS parity. |
| ROB-02 | 4x CPU + slow network: ready, entered, nothing stuck | |
| ROB-03 | Sheet open at 390 → 1440 closes it | |
| ROB-04 | **`js/vendor.js` blocked**: ready, failsafe, nothing hidden, figures finished, the proof marquee still CSS-animated and pausable, no `[stories]` errors | |
| ROB-05 | Rotation keeps no overflow and a visible dock | |

---

# v2 cases (V2-TEST-NOTES § 2 and the v2 regression guards)

## V2-00

| ID | Checks | Why the edge matters |
|---|---|---|
| V2-00 | No part still shows v1-only markup (list above) | The `@v2` SKIPs must not hide a leftover at Integration. |

## ABOUT (`#about`, V2-PLAN §7.3, §8.1)

| ID | Checks | Why the edge matters |
|---|---|---|
| ABOUT-01 | h2 (`data-reveal`), lead; h3 cards "Our mission", "Our vision", "What is a mandate?", "Not a brokerage"; mission and vision `p[data-draft]` inside their cards; the mandate card lists the 5 components and links `#mandate`; 8 numbers whose text equals the formatted `data-count` (₹1,000+ Cr … 20+ yrs); 4 differentiators (h3 or h4 under the "Why STORIES is different" h3) | Draft copy must stay marked for the client. |
| ABOUT-02 | No uppercase or tracked label above the h2 | Hallmark: no eyebrows. |
| ABOUT-03 | 390, motion: the differentiator `.stack`'s last card is fully in view at some point, and at the section end has opacity 1 and scale 1 (dim on `::after`) | Stacked decks often end with the last card scaled or dimmed. |

## MAND and FIG (`#mandate`, the shared figure runtime; V2-PLAN §6.4, §6.5, §7.4)

| ID | Checks | Why the edge matters |
|---|---|---|
| MAND-01 | h2, lead, 7 captions (`data-step` 0..6, §8.2 h3s and `data-label`s, body text); `.figure-art[data-figure="mandate"]` holds an inline `svg.iso-svg[role=img][aria-label]` with `g.fig-part` steps 0..6 | |
| MAND-02 | 1440, motion: `data-active-step` walks 0→6 and back (fine sweep); at each caption's trigger line the step, the readout "Step N of 6, <label>" and the index of `.story__step[data-state="active"]` agree; stage `position: sticky`; no `.pin-spacer` | Desktop pinned figure and captions in sync. |
| MAND-03 | 390, motion: same walk; while captions scroll the stage top stays within 8 px of `calc(var(--header-h) + var(--space-xs))`; when a caption becomes active its top is not under the stage | The mobile top-third variant. |
| MAND-04-390 / -1440 | Reduced motion: `all`; every part visible at its authored place; every caption opacity 1; stage not sticky; no flow running | Finished figure and all captions. |
| MAND-05 | At the last caption: step-6 parts visible, `[data-lit-at="6"][data-lit]`, `[data-flow]` conduits running; scrolled away: flow paused (`[data-flow-paused]` or no running animation) | Loops must stop off-screen. |
| FIG-01 | `[data-story-live]` (polite) empty at load; written 700 to 1500 ms after a step change with that step's label; during a 2 s scroll it is written no more often than the step changes | A live region per scroll event floods screen readers. |
| FIG-02 | Both figures: no `<text>`/`<foreignObject>` in `.iso-svg`; every `[data-enter=drop|move]` has a two-number `data-m` | No words in the drawing (Anatomy craft); malformed offsets break the timeline. |
| FIG-03 | Both figures inline and valid: re-parsed as `image/svg+xml` without error; viewBox `0 0 640 720` / `0 0 640 560`; step groups 0..7 / 0..6 and `data-steps` 8 / 7; no script, `foreignObject`, `image` or external refs; readout, progress ring and dots `aria-hidden`; live region polite and visually hidden | Inline SVG valid and present. |
| FIG-04-390 / -1440 | JS off: both figures finished, captions at opacity 1, `data-active-*="all"`, stage not sticky, readouts "Storey 7 of 7, Advocate" / "Step 6 of 6, Report" | No-JS readable. |
| FIG-05-390 / -1440 | Motion, after a full scroll-through: both figures on their last step (or `all`), every non-exiting part visible at its authored place, last caption opacity 1 | Final state visible after scrolling through. |

## MODEL additions (V2-PLAN §7.8)

| ID | Checks | Why the edge matters |
|---|---|---|
| MODEL-05 | 390 lane toggle: two `aria-pressed` buttons "Typical journey" / "STORIES-led journey", STORIES pressed by default; pressing Typical sets `data-lane` on the table, shows the 4 typical cells and hides the STORIES cells visually, both lanes stay in the accessibility tree; exactly one pressed | `display: none` would remove a lane from screen readers. |
| MODEL-06 | 1440: the storey gauge rider (`[data-rider]`, `[data-gauge="rider"]`, `.gauge__rider` or a class containing `rider`) is at a new height at each stage 1..7 and moves monotonically | The rider is the step readout inside the drawing. |

## GAL and VIEW (`#cases` gallery and `dialog#case-viewer`, V2-PLAN §7.9, §8.7, ADR-020)

| ID | Checks | Why the edge matters |
|---|---|---|
| GAL-01 | 19 tiles in §8.7 DOM order; each `.case__visual`; 16 `img.case__maquette` `src="assets/figures/type-<type>[-dark].svg"` (dark on the 3 signature tiles), `loading="lazy"`, 480x360, `alt=""`, loaded; 3 legacy strip tiles without a maquette; `data-type` per table | |
| GAL-02 | No holes: for each filter at 390, 768, 1024 and 1440, every resolved grid cell (from computed `grid-template-columns/rows` and gaps) is covered by a visible tile, and the visible count is 19/7/3/5 | Span tables pack only for the counts they were designed for; exercises `data-lead` on odd filtered counts under 64rem. |
| GAL-03 | No `case-` `[data-slot]` in the HTML without photos; every `.case__visual` has a mesh `background-image`; the plate shows the name; no tile < 120 px tall (390, 1440) | The fallback is the design, not an empty frame. |
| GAL-04 | 1440 fine pointer: hover expands `.case__more` within 400 ms, so does focusing the tile button; 390: a tap opens the viewer and never expands the details | Hover-only details must not hijack touch. |
| GAL-05 | 1440 motion: after each filter click the count updates ≤ 1 s, one `aria-pressed`, the indicator moves, no tile between 0.01 and 0.99 opacity after 1 s; 4 clicks in 300 ms settle on the last | Overlapping Flip timelines. |
| GAL-06-390 / -1440 | Motion: after a scroll-through every tile and visual is unclipped (`clip-path` none or zero inset) and opaque; the Natura maquette's translateY changes while its tile crosses the viewport (parallax) | P3 reveals that stop early; parallax that never runs. |
| GAL-07 | Reduced motion: tiles, visuals and maquettes visible at load with no clip, transform or parallax; a filter change is correct 100 ms later | |
| GAL-08 | *Isolate.* Default load requests nothing under `assets/img/projects/`. With a Natura WebP fixture built in: `#case-natura[data-has-photo]`, exactly one `figure.case__media[data-slot="case-natura"] img` (V2-TEST-NOTES) or the build's `img.case__media[data-photo="case-natura"]` (alt "Villas at Natura Atavi", 1600x1200, lazy, loaded), maquette not rendered, no other slot or host; after removing the fixture and rebuilding no `[data-slot]` remains. SKIP until `src/photo-slots.json` has `case-natura`; never overwrites a real photo | Optional photo injection only when the file exists. |
| VIEW-01 | Click on a tile's `.case__open` opens `dialog#case-viewer[open]` as `:modal`; focus on `#viewer-title` (tabindex -1) whose text is the tile's h3; counter "6 of 19" for Makuta; Enter and Space on the button open it too | |
| VIEW-02 | ArrowRight 19 → 1, ArrowLeft 1 → 19, Home, End, ArrowLeft; Escape closes; focus returns to a `.case__open` (the opener's or the last shown project's) | Wrap-around and focus return are the usual misses. |
| VIEW-03-1440 / -390 | `viewer-next`, `viewer-prev`, `viewer-close` visible, work, ≥ 44 px (≥ 48 px at 390) | |
| VIEW-04 | Under "Signature cases" Amberstone reads "1 of 3"; next → Taj Skyview → Lamborghini Residences → Amberstone | The counter counts the filtered set. |
| VIEW-05 | 390 touch (CDP drag with intermediate moves): −120 px → next, +120 px → previous, −40 px springs back (stage transform identity), a vertical drag on `.viewer__info` keeps the project (and scrolls the pane when it overflows) | Swipe emulation on mobile. |
| VIEW-06 | Viewer facts equal the tile's `.case__more` items (Natura, Amberstone, Elements) | |
| VIEW-07 | Scroll lock: wheel and PageDown do not move `scrollY` while open; closing restores it | |
| VIEW-08 | Reduced motion: open and navigation complete within 200 ms (± 50) with no transform left on the stage; swipe still navigates (390) | |
| VIEW-09 | 390: open, navigate 5 times, swipe twice, close: zero console errors | |

## HERO and TICK (client's own hero design: navy band, gold stats ticker, dark-band header)

| ID | Asserts | Source | Notes |
|---|---|---|---|
| TICK-01 | Ticker directly under `#home`: gold ground, navy text, Cormorant figures, the 8 stats exposed once in order, running copies `aria-hidden` and `inert`, `aria-label="Performance highlights"`, no overflow | Client hero port | Uses `ui.marquee`. |
| TICK-02 | Pause: the toggle (44 px, `aria-pressed`, label swap) pauses and plays; hover, focus and off-screen pause | §4.2 P7 | |
| TICK-03 | Reduced motion (390): a static wrapping grid, 8 stats inside the viewport, nothing running, no copies, toggle hidden | §4.2 P7 | |
| TICK-04 | No JS (1440): same static grid | §4.2 P7 | |
| HERO-BAND-01 | `html[data-hero-band="dark"]` at the top (transparent bar, gold logo, light links, gold CTA), removed after the hero (light glass, mark and wordmark), back at the top; at 390 the dock stays at the bottom and the More sheet opens | Client hero port | |
| HERO-SKY-01 | Skyline draws over ~6 s with motion and ends at offset 0; fully drawn and static under reduced motion and without JS; the star spins only with motion, is `aria-hidden`, 8 % opacity | Client hero port | |
| HERO-COUNT-01 | The figure is authored as "1,000+ Cr" and reads that without JS and under reduced motion, counts up with motion and ends at "1,000+ Cr" | Client hero port | Never "0+". |
| HERO-OVF-01 | 320 to 2560: no horizontal scroll from the 720 px star or the skyline, hero width equals the viewport, `#home` clips | Client hero port | |

## MARQ and TESTI (proof wordmarks and testimonials; V2-PLAN §4.2 P7, §7.2, §7.13, ADR-023)

| ID | Checks | Why the edge matters |
|---|---|---|
| MARQ-01 | 1440: hovering `quotes-row-1` pauses both rows within ~100 ms; leaving resumes | |
| MARQ-02 | Focusing the toggle (or a focusable inside a row) pauses; blur resumes (proof and testimonials) | WCAG 2.2.2 for keyboard users. |
| MARQ-03 | 390 touch: touchstart on a row pauses both rows; still paused 2 s after touchend; running again by 3.5 s; a vertical swipe over a row scrolls the page | `touch-action` that blocks page scrolling. |
| MARQ-04 | `quotes-toggle` ("Pause quotes" / "Play quotes") and `proof-toggle` ("Pause the list" / "Play the list") flip `aria-pressed` and pause/resume; neither overlaps a card or wordmark (3 samples while running; item boxes are clipped to their `.marquee` first, so a wordmark scrolled out of the clip box does not count) | v1's toggle covered "Channel partners". |
| MARQ-05 | Both marquees pause off-screen and run again in view | |
| MARQ-06 | Reduced motion (390): nothing animates, copies hidden; testimonials rows are horizontally scrollable lists with all 10 quotes reachable inside the viewport; 22 proof wordmarks inside the viewport | |
| MARQ-07 | Proof: §8.6 wordmark style per name (`wordmark--caps/title/wide/ruled`), star separators hidden from assistive tech, no dot separators, a `mask-image` edge fade; no page overflow at 390 or 320 while running | |
| MARQ-08 | Two rows (`quotes-row-1/2`) of 5 exposed quotes, both running, opposite directions (`reverse` on one), copies `aria-hidden` (5 or generated), 10 unique quotes, row 2 below row 1 | Duplicated items hidden from assistive tech. |
| TESTI-01 | h2; `section#testimonials[data-placeholder]`; 10 exposed `figure.quote[data-placeholder="testimonial"]` each with blockquote and figcaption (`.quote__role`, `.quote__org`); `PLACEHOLDER CONTENT` comment in the partial and in index.html | Placeholder marking present. |
| TESTI-02 | No CONTENT.md person, project, developer or brand name in any attribution; no remaining capitalised two-word name once role words and cities are removed; no img, star glyph or rating icon in the section | |
| TESTI-03 | Every number in a quote is an allowed STORIES figure ("1 in 60", "one in sixty", "three months", "one month") or absent (digits and number words) | Invented figures. |
| TESTI-04 | `.testimonials__note` contains "Sample quotes", visible, ≥ 13 px, ≥ 4.5:1 on navy | |

The release gate itself is BUILD-13.

## FAQ v2 (V2-PLAN §7.16, §8.5)

| ID | Checks | Why the edge matters |
|---|---|---|
| FAQ-03 | 1440: a `position: sticky` intro column around `#faq-title`; `nav[aria-label="FAQ topics"]` (F0/WS-D use `nav.faq__chips`) with chips `#faq-mandates #faq-sales #faq-capital`; a chip click lands its group below the header; scrolling each group to 30 % of the viewport makes its chip the only current one (`aria-current`, `aria-pressed`, `data-active` or an active class) | |
| FAQ-04 | 1440: opening an item, the details height at 0 < 150 ms, never shrinking, stable from 450 to 900 ms, ends open; no inline `height` on `.faq__answer` and no CSS/WAAPI animation of `height` (grid rows or `::details-content` only) | Height animation ends open; layout-property animation is banned. |
| FAQ-05 | Each of the 6 new answers equals §8.5; every source fact listed for it exists in CONTENT.md; every figure it states appears in CONTENT.md | New answers only from CONTENT.md facts. |
| FAQ-06 | 390: with each group scrolled to just under the chip row (10 % of the viewport), the chip row is visible and stuck at `calc(var(--header-h) + var(--space-xs))` (± 4 px) and below the top bar; no focused summary (13) is under the chip row or the bar | |
| FAQ-07-390 / -1440 | Deep link `/#faq-sales` lands the group below the header (and the sticky chip row on mobile) and stays 1.5 s later | Deep links into groups. |

## SERV (services rail, 390)

| ID | Checks | Why the edge matters |
|---|---|---|
| SERV-03 | `.rail` scrolls horizontally with no page overflow; `services-count` "1 / 10" → "2 / 10" after next; prev/next ≥ 44 px; one `[data-active]` card at opacity 1, the others dimmer; JS off: a plain horizontal scroll list with all 10 cards | |

## MSCROLL (390, motion: "visible at the end"; V2-TEST-NOTES §2.9)

| ID | Checks | Why the edge matters |
|---|---|---|
| MSCROLL-01 | After a full scroll: `noLeftoverMotion` empty for main and footer; idle captions not below .35; figures finished; each `.stack`'s last card scale 1 and opacity 1 at its section end | Motion primitives ending visible on mobile. |
| MSCROLL-02 | From `/#contact`: the sheet link to `#mandate` and the dock link to `#model` land with the step of the caption at the 78 % trigger line (± 1); a direct jump to mandate caption 4 shows step 4; headings in view are revealed | Figures stuck at step 0 after a jump. |
| MSCROLL-03 | Wheel steps of a tenth of a screen through `#mandate` and `#model` never leave `scrollY` unchanged for more than one step | No scroll-jacking (ADR-017). |
| MSCROLL-04 | ≤ 32 screens at 390x844; no section over 4.5 screens (note lists every section) | V2-PLAN §2.1 hard target. |
| MSCROLL-05 | *Isolate*, 4x CPU: `longtask` entries while scrolling `#mandate`, `#model`, `#cases`, `#testimonials`: none over 120 ms, < 1.5 s in total per section | |

## RM (reduced motion parity) and MI (micro-interactions)

| ID | Checks | Why the edge matters |
|---|---|---|
| RM-01-390 / -1440 | After a scroll: stuckScan clean; figures finished; `data-active-stage`/`-step` `all`; no running marquee animation; no clipped tile; no `position: sticky` on `.stack > *`; the viewer is fully open 200 ms after a click with no stage tween; a FAQ toggle is final within 200 ms | |
| RM-02 | Pressing the hero `.btn` does not change its transform; no control has an overshoot timing function (`cubic-bezier(0.175, 0.885, 0.32, 1.275)` or the soft variant) | ADR-022 guard. |
| MI-01 | 1440: during mousedown the hero primary scales to 0.96..0.98; 250 ms after mouseup it is back at 1 | Press state. |
| MI-02 | 1440: after clicking `#tab-international` the `#nri` indicator is centred on it (± 2 px) within 450 ms | |
| MI-03 | Hovering a services tile lifts it by −2 px (± 0.5) within 250 ms at 1440; no lift at 390 | Hover effects must not fire on touch. |
| MI-04 | site.css defines `--ease-spring` (0.175, 0.885, 0.32, 1.275), `--ease-spring-soft`, `--ease-fade`, `--ease-color`, `--dur-tap/press-in/color/fade/indicator`, `--mi-press` .97, `--mi-press-sm`, `--mi-lift(-sm)`, `--mi-nudge`, `--mi-pop`; they resolve on `:root`; an `:active` rule uses `scale(var(--mi-press))`; `--ease-spring` is used | Overshoot easing tokens present. |

## HALL (Hallmark / taste regression guard; V2-AUDIT §1, §3; V2-PLAN §3.10, §9)

| ID | Checks | Why the edge matters |
|---|---|---|
| HALL-01 | Everything before the first `/* ---- ` banner in site.css is stamp lines, including v2.0.0, pre-emit critique, waive 29, waive 80, waive 12, answered 46a; `css/tokens.css` starts with the stamp | sloplint FAIL 20 and the recorded waivers. |
| HALL-02 | No `<use>` of a sparkles, wand or bot icon in index.html or any partial (the sprite may keep the symbol) | AUDIT T10. |
| HALL-03 | Visible text: no AI-marketing words (unlock, elevate, seamless, cutting-edge, world-class, …), no straight double quotes (curly quotes, F1; searched in the decoded text before `norm()`, which folds curly quotes to straight ones), no emoji (©®™ allowed); no uppercase/tracked label before any section h2 (wordmarks, nav and figure plates excepted); no generic label headings | AUDIT T14/T15. |
| HALL-04 | JS off: no `[class*="indicator"]` or `[data-enter]` element at opacity 0 or hidden | sloplint FAIL 62. |
| HALL-05 | Every `[data-count]` uses tabular numerals | Hallmark F6. |

## ERGO (mobile ergonomics)

| ID | Checks | Why the edge matters |
|---|---|---|
| ERGO-01 | 390: dock bottom in the last 72 px; hero CTAs ≥ 80 % of the width; form submit ≥ 90 % of its container's content width; viewer prev/next/close centred in the lower 45 % of the screen | Thumb-zone CTAs. |
| ERGO-02 | 390: services, why, nri and founder each have a `.rail` once built; every rail has `scroll-snap-type: x mandatory`, snap-aligned children, scrolls inside its container, stays inside the viewport; a touch swipe scrolls it and lands a card on a snap point; no page overflow | Swipe rails with snap. |
| ERGO-03 | 320x568: viewer and sheet fit with no horizontal overflow; rails and the FAQ chip row inside the viewport; the three quick actions on one row, each ≥ 44 px wide | No horizontal page overflow at 320. |

## DOC (build-time records)

| ID | Checks |
|---|---|
| DOC-01 | `ATTRIBUTIONS.md` mentions Watermelon, MIT, Anatomy, GSAP, Lucide, liquid-glass, html2canvas, Anek Latin, Figtree |
| DOC-02 | `tools/figures/kit/LICENSE` exists and is MIT |
| DOC-03 | Every `data-draft` value is one of the V2-PLAN §11 keys |
