# STORIES Realty: test case catalogue (v3)

Runner: `node tests/site.spec.mjs` (no dependencies; it uses the global Playwright install and starts
its own static server). It runs `node build.mjs`, serves `stories-realty/` at `/` and at the
production subpath `/equinox-erp/stories/`, and prints one `PASS` / `FAIL` / `SKIP` line per case
plus a summary. The exit code is 1 if any case fails.

Contract: `docs/V3-PLAN.md` (§§ 1 to 6: three pages, new sections, test updates), on top of
`docs/V2-PLAN.md` (§§ 2, 3, 4, 6.5, 7, 8, 9, 10), `docs/V2-TEST-NOTES.md`, ADR-017 to ADR-026 in
`docs/ADR.md`, `docs/CONTENT.md`. v1 rows that are unchanged keep their v1 references
(`docs/PLAN.md`). `node tests/site.spec.mjs --list` prints every ID.

**Three pages (v3).** `index.html` (home, `data-page="home"`), `cases.html` and `gallery.html` come
from one shell and share `css/core.css` and a per-page `css/<page>.css`, `js/vendor-<kind>.js` and `js/<page>.js`. The runner builds once, serves the whole
folder, and loads `/`, `/cases.html` and `/gallery.html` (and the same under `/equinox-erp/stories/`).
Cases that cover a page other than the home page carry `pages: [...]` (default `['index']`);
cross-page cases loop over the pages `--page` selects. Static cases read `env.pageHtml[<id>]`.

| Flag | Effect |
|---|---|
| `--only=NAV,FORM-0` | run only IDs starting with one of the prefixes |
| `--section=faq,contact` | run only cases that depend on these parts (section ids, or `header`, `dock`, `sheet`, `footer`, `form`, `marquee` (alias `ticker`), `viewer`, and the v3 parts `cases-page` (`#cases` on cases.html), `gallery` (`#gallery` on gallery.html) and `fab` (`a.wa-fab`)) |
| `--page=cases` | run only the cases that cover that page (`index`, `cases`, `gallery`; comma list ok). Cases without a `pages` tag are home-page cases; BUILD, MP, FAB, PAGE-0x, RESP-OVF-v3, ROB-v3 and RM-v3 cover all three and loop over the selected pages |
| `--no-build` | serve what is on disk, skip `node build.mjs` |
| `--no-perf` | skip the timing cases V4-PERF-01 to -05 (4x CPU scroll, idle cost, tap latency; they take minutes and are noisy on a busy machine) |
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

**Old-markup detection (`@v2`).** During the transition a section may still be the previous version. A
case whose contract changed lists the part as `name@v2` (for example `faq@v2`); it reports SKIP with
"still has … markup (…)" while the part shows an old signature. v3 signatures: the hero tower or
stand-in inline SVG (`home`), the stat ticker (`proof`), no `blockquote` in `#about` (pre-v3 about),
no `ol.model__stages` in `#model`, no `[data-testid="cases-more"]` in the home `#cases`, no
`.services__bento`, no `.member__ring` in `#team`, a FAQ that still has `.faq__group`, `.faq__chips` or a
nav, `.alliances__partners`, a contact section without quick actions, the `source-1.webp` footer logo,
the nav label "Case studies", the dock label "Cases", a sheet without `#mandate`. **V2-00 fails while
any part still shows one**, so the SKIPs cannot hide a leftover at Integration. The part list printed
at start marks these `(v1)`. The sub-page parts `cases-page` and `gallery` are `stub` until the page
holds at least 10 `article.case`.

**Text matching.** Whitespace is collapsed and typographic quotes and apostrophes are normalised to
`'` and `"`, so a developer may use curly apostrophes. Addresses are compared alphanumerically.
Headings and labels must match exactly. Paragraphs must contain the plan's sentence.

**Designed resting states (v3).** `stuckScan` and `noLeftoverMotion` treat as designed, not stuck: the about star at opacity .9 and its parallax offset (`.about__mark`), and the typical comparison card dimmed to .55 while motion runs (`.compare__card[data-lane="typical"]`, motion-only).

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
`withFileFixture(rel, [w, h])` does the same for any slot file (the founder portrait). `gridHoles`
(any grid and tile selector), `overflowCheck`, `fabInfo`, `pageLinkLanded` (follow a page link, check
`html[data-page]`, go back) and `openPage({ path })` are the v3 helpers: every shared helper takes a
page path.
Rails are read through their scroller (`.rail__track` when present, else `.rail`) and `.rail__item` children. `landedOn` accepts the reserved header height while the mobile top bar is hidden. Touch cases drive CDP `Input.dispatchTouchEvent` with intermediate moves. Marquee play state is read
from the marquee's animated element (Foundation animates `.marquee__row`, the track's parent).
"390" means 390x844 `isMobile` + `hasTouch`; "1440" means 1440x900.

---

## BUILD: build script and static output (no browser)

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| BUILD-01 | `node build.mjs` exits 0 and writes `index.html`, `cases.html`, `gallery.html`, the per-page bundles (`css/core.css`, `css/home.css`, `css/cases.css`, `js/vendor-home.js`, `js/vendor-cases.js`, `js/home.js`, `js/cases.js`, `js/gallery.js`), `sitemap.xml`, `llms.txt`, `llms-full.txt`; and none of the old `css/site.css`, `js/site.js`, `js/vendor.js` | SEO-PLAN §6.3, §6.4, §7 | The Pages workflow runs the same command. |
| BUILD-02 | `node build.mjs --check` exits 0 straight after a build (the 3 pages and the bundles are fresh) | ADR-001 | Catches a non-deterministic build. |
| BUILD-03 | Every page starts with `<!doctype html>` then the GENERATED banner | HANDOFF §3 | Stops hand edits of a generated file. |
| BUILD-04 | `main#main` holds the **15** v3 section ids in plan order on index.html (`home proof about mandate services model cases capital nri alliances testimonials why team faq contact`), `#cases` on cases.html and `#gallery` on gallery.html; header before; footer, dock, sheet and `a.wa-fab` after | V3-PLAN §1 | The order drives scroll-spy, tab order and the ground rhythm. |
| BUILD-05 | No `oklch( oklab( color-mix( color( lab( lch(` in CSS sources, the bundles or inline styles | ADR-003, ADR-007 | One such call makes html2canvas throw. |
| BUILD-06 | No `transition: all` | HANDOFF §3 | Animating layout properties causes jank. |
| BUILD-07 | On every page: visible text and text attributes: no dashes, `→`, `[Placeholder]`, banned phrases, `!`, "sent"/"thank you", `5000+`, space after ₹, counter start values, LinkedIn/Instagram, uppercase eyebrow text, title-case draft labels, `Lorem/TODO/undefined/NaN`; middle dot only in the legal line. The testimonials sample note passes these rules as written | ADR-015, V2-TEST-NOTES §1 | The draft site's exact regressions. |
| BUILD-08 | On every page: no root-relative URLs; no bare `href="#"`; every `href="#x"` has `id="x"` on that page (the build rewrites the rest to `index.html#x`); every `href="<page>.html#id"` names a built page and an id on it | ADR-013, V3-PLAN §4.2 | Subpath deploys, dead anchors and dead cross-page links. |
| BUILD-09 | Every local `href/src/srcset`, CSS `url()`, JS import resolves on disk; every page links its own `css/core.css` + page sheet and loads its own `js/vendor-<kind>.js` and app bundle; no unresolved `<!-- @photo` / `@include` / `@main` marker and no `{{template}}` marker | SEO-PLAN §6.3 | |
| BUILD-10 | On every page: no duplicate ids; one `<h1>`; every `<use href="#i-…">` has a symbol | HANDOFF §3 | Missing symbols render empty icons silently. |
| BUILD-11 | Every `<img>` on every page has `alt`, `width`, `height` (also hidden ones, e.g. the viewer photo) | ADR-011 | Layout shift and file-name announcements. |
| BUILD-12 | The first non-empty line of `css/core.css` starts with `/* Hallmark · v2.0.0` | V2-PLAN §3.10, F0.1 | sloplint FAIL 20 in v1: the file banner came first. |
| BUILD-13 | While `data-placeholder` exists: `node build.mjs --release` exits 1 and prints `PLACEHOLDER:`; the plain build exits 0 and prints the same warning (outputs restored afterwards). SKIP until a placeholder exists | ADR-023 | Sample testimonials must never ship by accident. |
| BUILD-14 | `node tools/figures/build.mjs --check` exits 0 | V2-PLAN §6.1 | Committed figures must match their sources. |

## PAGE: integrity, errors, network, metadata

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| PAGE-01-390 / -1440, PAGE-01-cases-… , PAGE-01-gallery-… | No pageerror or console.error at load, per page | PLAN §5 | Module failures log `console.error('[stories] …')`. |
| PAGE-02-390 / -1440 | Same after a full scroll and back | PLAN §5 | Lazy work only runs after scrolling. |
| PAGE-03, PAGE-03-cases, PAGE-03-gallery | Per page: every response < 400, no failed request, no third party; every local request is in the **SEO allow-list** (the three pages, `css/{core,home,cases}.css`, `js/{vendor-home,vendor-cases,home,cases,gallery}.js`, `js/core/liquid.js`, `assets/{fonts,icons,img,figures}`, `assets/vendor/{SplitText.min.js,html2canvas.min.js,liquid-glass/*}`); the page requests its own bundle files and none of the old ones; no runtime photo probing | SEO-PLAN §9.3 | SplitText is the one on-demand plugin script. |
| PAGE-04, -cases, -gallery | Each page works from `/equinox-erp/stories/` (incl. its own `js/vendor-*.js`) | ADR-013 | Production is a subpath. |
| PAGE-05 | Home: `html.js`, `data-ready`, `html.enter` gone ≤ 2.5 s, `data-hero="entered"`, one `stories:hero-entered`, `html.motion-ok`. PAGE-05-cases / -gallery: `html.enter` gone ≤ 2.5 s, `data-ready`, `html[data-page]`, and no `data-hero-band` at any time | PLAN §8.1, V3-PLAN §6.2 | A second dispatch starts liquid glass twice; a sub-page must never start with the transparent hero-band header. |
| PAGE-06, -cases, -gallery | One h1, exact text: home `Real estate sales & marketing mandates for developers. Transforming projects into legacy.` (approved pre-line inside the h1), cases `Case studies & sales results.`, gallery `Project gallery.` | SEO-PLAN §4 | |
| PAGE-07, -cases, -gallery | No heading level skips; each section labelled by `#<id>-title` (15 sections on the home page; the h1 is the section title on the sub-pages) | ADR-012 | |
| PAGE-08, -cases, -gallery | Section shells: `section <id>`, `data-ground` per V3-PLAN §1 (about `champagne`, services `grid`, model `navy`, team `navy`, cases `paper`, gallery `paper-2`), `data-module` on **every** section (`gallery` uses `cases`), `.container`, `data-reveal="heading"` on h1/h2s except proof/why/hero | V3-PLAN §1, F0.6 | Ground rhythm: no two neighbours share a ground. |
| PAGE-09 | Rendered images have alt, width, height and load | PLAN §5 | |
| PAGE-10 | Every link, button, summary, tab has a non-generic accessible name | ADR-012 | |
| PAGE-11 | Form controls have visible labels (checked after the form is scrolled in and its entrance has run) | ADR-010 | Fields enter on scroll (ADR-017); the check waits 1 s. |
| PAGE-12, -cases, -gallery | `lang`, charset, viewport incl. `viewport-fit=cover`, zoom allowed | ADR-012 | |
| PAGE-13 | Title (`STORIES Realty \| Real Estate Sales & Marketing for Developers`), description, **`theme-color #f6f5f1`**, page-type, og/twitter, icons | SEO-PLAN §4, ADR-018 | |
| PAGE-14 | Skip link first, visible, follows `#main` | ADR-012 | |
| PAGE-15 | Landmarks; every `a[href^="#"]` resolves at runtime | ADR-012 | |

## RESP: responsive matrix

Viewports: 320x568, 360x740, 390x844, 414x896, 844x390, 667x375, 768x1024, 1024x768, 1280x800,
1440x900, 1920x1080, 2560x1440. TAP, SAFE and COVER run only under 1024.

| ID pattern | Checks | Ref | Why the edge matters |
|---|---|---|---|
| RESP-OVF-<vp> | No horizontal scroll at the top and after a full scroll (home page); lists unclipped offenders. The other two pages: RESP-OVF-v3 (v3 matrix) | V2-PLAN §9 | Rails, marquees and the gallery are the new risks. |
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
| NAV-03 | Desktop: 7 links, labels About / Services / Our model / **Projects** → `#cases` / **Gallery → `gallery.html`** / NRI desk / Team (post-F pill; Alliances left it); in-page links land below the pill, Gallery opens gallery.html (`html[data-page]`, then back); CTA → `#contact` | V2-PLAN §2.2, V3-PLAN §8 F | |
| NAV-04 | Sheet: **10 links** in the **post-F order** `#about #mandate cases.html #capital #alliances #testimonials gallery.html #team #faq #contact` (V3-PLAN §9.5); in-page links close the sheet then land, `cases.html` and `gallery.html` open that page; quick actions | V3-PLAN §9.5 | The sheet lost Founder and Why STORIES and gained Case studies and Gallery. |
| NAV-05 | Dock scroll-spy: one `aria-current` per dock section; sections without a dock item (mandate, testimonials, about, capital, faq) never show two | V2-TEST-NOTES §1 | More sections between dock targets. |
| NAV-06 | Desktop scroll-spy: the right link (in-page links only) and only one; about, mandate and testimonials never two | V2-TEST-NOTES §1 | |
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
| SEC-SERV-01 | h2, lead; 10 `a.pillar` links to `#contact` (8 pillars, the channel band `.pillar--band`, the practices tile `.pillar--practices`) in V3-PLAN §2.2 order, `data-interest` valid form options, exact h3 names, accessible name = h3; no sparkles icon in use. Body text, icons, chips and the 5,000+ figure: SERV3-01 | §2.2, ADR-025 | |
| SEC-SERV-02 | Bento ≥ 48rem: no overlaps at 768/1024/1280/1440, the sales tile spans two rows from 64rem; at 390 the **8 pillars** sit in a horizontal `.rail` (the band and the practices tile follow it as full-width tiles) | §3.2 | |
| SEC-CASES-01 | **cases.html**: h1, lead; 19 `article.case` (`id="case-<slug>"`, `data-slug`, `data-type`, `data-category` per V3-PLAN §2.6, h3 names, `button.case__open` in the h3 with `aria-haspopup="dialog"` and `aria-controls="case-viewer"`); 4 filters, group "Filter projects", "All" pressed, "Showing 19 projects" (polite); `dialog#case-viewer[data-testid][aria-labelledby="viewer-title"]` | §2.5, §2.6 | Moved from the home page. |
| SEC-CASES-02 | cases.html: each filter shows **7/6/6/19** after Flip settles (no GSAP tween on any tile), only that category, one pressed, count text, `.cases__grid[data-filter]`, no semi-transparent tile | §3.5 | Flip `absolute` leaves tiles mid-fade if killed. The legacy tiles now sit under Signature (Olympia, Artha, HomeBee) and Sales results (Elements). |
| SEC-CASES-03 | cases.html: re-clicking the active filter never empties the grid; Enter/Space (6 and 6 tiles); 7 synchronous clicks settle on the last ("Showing 6 projects"); no overflow at 390 | §3.5 | |
| SEC-CAP-01 / 02 / 03 | Capital content; bars end at `scaleX(--share)` under reduced motion / after animating | §7.10 | Unchanged contract. |
| SEC-NRI-01 | NRI content; v4: the corridor diagram and method bar are replaced by the globe (`svg.globe__svg[role=img]`, 5 routes, decorative spinning `.globe__star`) | §7.11 | |
| SEC-NRI-02 | Tabs ARIA pattern; **each tab ≥ 48 px tall, ≥ 112 px wide** | §7.11 | v1 tabs were too narrow to tap. |
| SEC-ALL-01 | `#alliances .alliances__wall > li` = 12 brand cells in §8.6 order (Taj note "IHCL umbrella", Tonino Lamborghini "Branded living") + "+ 300 more / At your disposal" strip; no img/svg logos; no "·"; 4 offers (300+, 10, Fractionals, Branded real estate); statement; HomeBee | §7.12 | |
| SEC-WHY-01 | Statement h2, lead, 7 benefit h3s, plus an `a[href="#contact"]` CTA cell | §7.14 | |
| SEC-WHY-02 / 03 | Statement words end ink (motion at 390 / reduced motion) | §7.14 | |
| SEC-TEAM-01 | Navy sheet (`#team.section--sheet[data-ground=navy]`), kicker "The enablers"; `.team__tier[data-level]` with `h3.team__tier-title` and `ul.team__grid > li.member`: 5 + 4 members with exact names, roles, **`.member__ring` holding the final years figure** (`.member__years[data-count][data-suffix="+"]`, "20+" … "5+" in the HTML) and an `svg circle` arc, caption "years experience"; **no `.member__initials`**; no portrait slots | §2.8, AUDIT T7 | The ring replaces the initials disc. |
| SEC-FAQ-01 | Kicker "FAQs", h2, lead "within 24 hours", call/WhatsApp; **exactly 6** `details.faq__item` in V3-PLAN §2.9 order with the exact answers; first open only; `span.faq__num` "Q1…Q6" `aria-hidden` (questions compared without it); no `.faq__group`, nav or chips; none of the removed questions | §2.9 | Groups and chips are gone. |
| SEC-FAQ-02 | Animated path (390): click, Enter, Space toggle; 500 ms later `open` mirrors the state and the answer is visible (opacity 1, height > 0); closing removes `open` ≤ 500 ms; Space never scrolls; re-open works | §7.16 | JS height animations that set `open` late, or never remove it. |
| SEC-CONT-01 | v1 contract, plus at 390 the three quick actions (`quick-call`, `quick-whatsapp`, `quick-email`) visible, ≥ 48 px tall, hrefs equal to the direct card's; hidden at 1440 | §7.17 | |
| SEC-FOOT-01 | Footer brand logo artwork `img[src$="stories-horizontal-compact-dark-480.webp"]` (no retyped wordmark, no giant sign-off); tagline; column heads; Company adds "Our mandate" → `#mandate`, "Projects" → `#cases`; Careers → `#contact`; locations; legal lines; credits line mentions Anatomy and Watermelon UI; `.footer__sign` aria-hidden; no social links | §7.18, AUDIT T13 | |
| SEC-SLOT-01 | Without photo files there is **no** `[data-slot]` or `img[data-photo]` element (no hidden empty frames); any slot that exists holds an image | ADR-020, REFLEX 68 | v1 had 20 hidden empty slots. |
| SEC-COUNT-01..04 | Every `[data-count]` (now incl. the services band and the 9 team years; the about numbers are gone) final in HTML, reaches its value, final under reduced motion, stable accessible value | §3 | Same rules, more counters. |
| SEC-COUNT-05 | JS off: the services band reads "5,000+" with `data-count="5000" data-suffix="+"` and the label Partners; the 9 team years read "20+" … "5+" with their `data-count`; no `[data-count]` left in `#about` | V3-PLAN §2.2, §2.8 | |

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
| MOT-01-390 / -1440 | Reduced motion: nothing at opacity < 1 or displaced, at load and after a full scroll; **plus** the mandate figure finished (figProblems) and `.case, .bezel, .stack > *, .story__step, .quote, .case__visual, .case__maquette` at opacity 1 with no computed transform or clip-path | ADR-017, V2-TEST-NOTES §1 | New primitives each need a reduced-motion end state. |
| MOT-02 | Reduced motion: no motion-ok/enter/pin-spacer/infinite animation; `#mandate[data-active-step="all"]` | §6.5 | |
| MOT-03-390 / -1440 | Motion on: after a slow scroll (at the bottom: opacity, clip-path and inline transforms; back at the top: opacity only, since scrubs rewind) every `[data-reveal]`, `[data-enter]`, h2, lead, `.case`, `.bezel`, the active and the last caption end at opacity 1 with no transform or clip; marquee tracks/rows and flow lines excluded; back at the top too | ADR-017 | Stuck `once` triggers. |
| MOT-04 | `/#contact` then jump to the top: every heading revealed | PLAN §3 | |
| MOT-05 | Hero entrance: no CLS, everything visible above the fold at 1280x800 | §7.1 | |
| MOT-06 | Hero primary button stays put: no magnetic pull (the code is gone), ≤ 6 px near the pointer, returns on leave, no movement under reduced motion | §7.1 | The magnetic button was removed with the v1 hero. |
| MOT-SPLIT-01 | SplitText is on demand: in no vendor bundle, requested (idle) only with motion on, never under reduced motion or without JS | SEO-PLAN §6.3 | |

## A11Y: keyboard, focus, contrast, liquid glass

| ID | Checks | Ref | Why the edge matters |
|---|---|---|---|
| A11Y-01 | 390 Tab walk: skip link first; header CTA, hero CTA, **services rail buttons, the 3 home `.case__open` tile buttons, `cases-more`, `gallery-link`**, one NRI tab, **6 FAQ summaries**, form in order, dock in order, **the WhatsApp button last**; no case filters on the home page; the proof and quotes toggles when they are shown; nothing invisible focusable; no positive tabindex | V3-PLAN §6.2 | |
| A11Y-02 | Keyboard reaches the sheet and returns | PLAN §4.0 | |
| A11Y-03-390 / -1440 | Every focus stop shows a visible ring | ADR-012 | |
| A11Y-04 | No focused control under the top bar or dock | WCAG 2.4.11 | |
| A11Y-05-390 / -1440 | Text contrast AA from computed colours (the about portrait frame, a navy gradient the probe cannot read, is treated as navy); `aria-hidden` subtrees (ghost wordmarks) are decoration and skipped; the active item of an indicator group is measured over the shared pill's fill | ADR-018 | New palette, champagne and navy grounds. Includes "Fig 1" on the navy model stage (phones). |
| A11Y-06 | `svg.icon` aria-hidden; `svg.iso-svg[role="img"][aria-label]` for the mandate figure (and no storeys figure on the page); corridor `role="img"`; maquette `img` `alt=""`; no `svg.tower` | §6.5, §7.9 | |
| A11Y-07..10 | Liquid guard off on touch / reduced motion / `?liquid=off` / reduced transparency | ADR-007 | |
| A11Y-11 | The one `[data-liquid]` panel (the contact card) is `.glass` with blur or an opaque fallback; reduced transparency makes it opaque | §7.19 | The hero is a flat navy band; liquid glass is contact-only. |
| A11Y-12 | Liquid glass settles to on (contact panel `.is-liquid` with a canvas) or off at 1440 | ADR-007 | |

## PERF: budgets (ADR-011 as amended by ADR-021)

| ID | Checks | Why the edge matters |
|---|---|---|
| PERF-01 | Per page at 390: vendor (+ SplitText) ≤ **61 KB gzip**, app ≤ **25 KB**, total ≤ **85 KB**; liquid path ≤ 66 KB and never on phones | SEO-PLAN §9.3 | Per-page bundles; the app budget is 25 KB (not 22) because the idle boot and lazy figure loader add about 1.4 KB. |
| PERF-02 | Per page: at most 2 stylesheets (`css/core.css` + the page sheet), ≤ **40 KB** gzip combined | SEO-PLAN §6.4 | |
| PERF-03 | Fonts: only the LCP fonts are preloaded (as=font, type, crossorigin): home Playfair 500 + Roboto 400, subpages Playfair 500; ≤ 5 files, ≤ 130 KB; no "preloaded but not used" warning; `Playfair Fallback` and `Roboto Fallback` faces with size-adjust / ascent-override sit second in `--font-display` / `--font-body` | SEO-PLAN §6.5 | CLS stays 0 under font swap. |
| PERF-04 | On every page: dimensions; below-the-fold lazy; every maquette lazy **except the first tile's on cases/gallery** (eager, `fetchpriority="high"`, the LCP image); first-load image bytes ≤ 200 KB on cases and gallery and **≤ 120 KB on home** (V4 audit F7; was 200) | SEO-PLAN §6.6 | The lazy mandate `img` is exempt from the above-the-fold rule. |
| PERF-05 | ≤ **18** requests at 390 before scrolling | The vendor bundle saves requests. |
| PERF-06-390 / -1440 | CLS ≤ 0.05 | |
| PERF-07 | Liquid glass on: renderer stays responsive (isolate) | |
| PERF-08 | **index.html ≤ 30 KB gzip, cases.html and gallery.html ≤ 20 KB gzip each**; the mandate figure is the lazy `assets/figures/mandate.svg` (≤ 140 KB raw / 28 KB gzip), not inline; no storeys figure; each of the 9 maquettes ≤ 40 KB raw | SEO-PLAN §6.2 | |
| PERF-09 | Home DOM ≤ 2,400 elements once booted (was 3,195); an inactive story step keeps its text at full opacity (contrast ≥ 4.5:1, only the number dims) | SEO-PLAN §6.2, §6.8 | |
| VIEW-LINK-01 | `a.viewer__case-link` is authored hidden; on gallery.html a tile's viewer shows it (`cases.html#case-<slug>`, "Read the full case study") with no outcome or facts, and it follows next; on home and cases.html it stays hidden | SEO-PLAN §10 | |
| TESTI-SEO-01 | `#testimonials` carries `data-nosnippet` (sample copy stays on the page, cannot be quoted) and is not repeated in the JSON-LD | lead override | |

## ROB: robustness

| ID | Checks | Why the edge matters |
|---|---|---|
| ROB-01-390 / -1440 | JS off: all **15** sections visible; nothing hidden; the **3 home tiles** with `.case__more` expanded; the mandate figure finished; every caption at opacity 1 and `data-active-step="all"`; both NRI panels; **6** native FAQ items, first open; form and direct card | No-JS parity. |
| ROB-02 | 4x CPU + slow network: ready, entered, nothing stuck | |
| ROB-03 | Sheet open at 390 → 1440 closes it | |
| ROB-04 | **`js/vendor-home.js` blocked**: ready, failsafe, nothing hidden, the mandate figure (lazy `img`) finished, the proof marquee still CSS-animated and pausable, no `[stories]` errors | |
| ROB-05 | Rotation keeps no overflow and a visible dock | |

---

# v2 cases (V2-TEST-NOTES § 2 and the v2 regression guards)

## V2-00

| ID | Checks | Why the edge matters |
|---|---|---|
| V2-00 | No part still shows old markup (list above: pre-v3 about, services, model, home cases, team, v2 FAQ, …) | The `@v2` SKIPs must not hide a leftover at Integration. |

## ABOUT3 (`#about`, Who we are; V3-PLAN §2.1, §3.1)

The v2 ABOUT-01 to -03 (mission and vision cards, numbers, differentiator stack) are removed with the
old section. The no-eyebrow rule lives on in HALL-03.

| ID | Checks | Why the edge matters |
|---|---|---|
| ABOUT3-01 | Kicker "Who we are"; h2 "Built by someone who has lived it." (`data-reveal`); blockquote text wrapped in **curly quotes** and exact (the dash fixed to a comma), `cite` "Sudeep Swaroop"; the bio verbatim; h3 "Career associations" + 8 plain-text associations; `figure.about__portrait[data-slot-host]` with `figcaption` role "Mentor, CEO & Founder" and name, a star `img[alt=""]` (`source-2.webp`) inside `.about__mark`; no "[" text; no `[data-count]`, cards or stack left | The reference text with ADR-015 fixes. |
| ABOUT3-02 | Page at 320, 360, 390, 768, 1024, 1280, 1440, 1920, 2560: no sideways scroll and the offset frame (`.about__offset`) stays inside the viewport; the portrait is left of the copy at 1440 and above it at 390 | The offset frame is the overflow risk. |
| ABOUT3-03 | *Isolate.* With a `founder-portrait` fixture (800x1000 WebP) built in: `figure.about__portrait[data-has-photo]` holds one `img` (slot alt, 800x1000, lazy, loaded), the star mark is hidden and the tag stays visible; the photo is gone after the rebuild | `withFileFixture`; a real photo must never be overwritten. |

## MAND and FIG (`#mandate`, the shared figure runtime; V2-PLAN §6.4, §6.5, §7.4)

| ID | Checks | Why the edge matters |
|---|---|---|
| MAND-01 | h2, lead, 7 captions (`data-step` 0..6, §8.2 h3s and `data-label`s, body text); `.figure-art[data-figure="mandate"]` holds a lazy `img[data-lazy-figure]` of `assets/figures/mandate.svg` (640x560, alt) or, once mounted, the inline `svg.iso-svg[role=img][aria-label]`; the file has `g.fig-part` steps 0..6 | SEO-PLAN §6.2 |
| MAND-02 | 1440, motion: `data-active-step` walks 0→6 and back (fine sweep); at each caption's trigger line the step, the readout "Step N of 6, <label>" and the index of `.story__step[data-state="active"]` agree; stage `position: sticky`; no `.pin-spacer` | Desktop pinned figure and captions in sync. |
| MAND-03 | 390, motion: same walk; while captions scroll the stage top stays within 8 px of `calc(var(--header-h) + var(--space-xs))` or of `var(--header-h)` (V4: the compact stage may sit flush under the header); when a caption becomes active its top is not under the stage | The mobile top-third variant. |
| MAND-04-390 / -1440 | Reduced motion: `all`; every part visible at its authored place; every caption opacity 1; stage not sticky; no flow running | Finished figure and all captions. |
| MAND-05 | At the last caption: step-6 parts visible, `[data-lit-at="6"][data-lit]`, `[data-flow]` conduits running; scrolled away: flow paused (`[data-flow-paused]` or no running animation) | Loops must stop off-screen. |
| FIG-01 | `[data-story-live]` (polite) empty at load; written 700 to 1500 ms after a step change with that step's label; during a 2 s scroll it is written no more often than the step changes | A live region per scroll event floods screen readers. |
| FIG-02 | Both figures: no `<text>`/`<foreignObject>` in `.iso-svg`; every `[data-enter=drop|move]` has a two-number `data-m` | No words in the drawing (Anatomy craft); malformed offsets break the timeline. |
| FIG-03 | Both figures inline and valid: re-parsed as `image/svg+xml` without error; viewBox `0 0 640 720` / `0 0 640 560`; step groups 0..7 / 0..6 and `data-steps` 8 / 7; no script, `foreignObject`, `image` or external refs; readout, progress ring and dots `aria-hidden`; live region polite and visually hidden | Inline SVG valid and present. |
| FIG-04-390 / -1440 | JS off: both figures finished, captions at opacity 1, `data-active-*="all"`, stage not sticky, readouts "Storey 7 of 7, Advocate" / "Step 6 of 6, Report" | No-JS readable. |
| FIG-05-390 / -1440 | Motion, after a full scroll-through: both figures on their last step (or `all`), every non-exiting part visible at its authored place, last caption opacity 1 | Final state visible after scrolling through. |
| FIG-LAZY-01 | The mandate figure is authored as `img[data-lazy-figure][loading=lazy]` (640x560, alt); no JS and reduced motion keep the loaded img; with motion it is swapped for the inline svg (no `<style>` left, aria-label kept) when near the viewport, with CLS ≤ 0.01 from the swap | SEO-PLAN §6.2 | |

## SERV3 and MODEL3 (V3-PLAN §2.2, §2.3, §3.2, §3.3)

MODEL-05 (lane toggle) and MODEL-06 (storey gauge) are removed with the storeys figure.

| ID | Checks | Why the edge matters |
|---|---|---|
| SERV3-01 | JS off: the 8 pillar bodies exact, icons (`trending-up badge-check target plane graduation-cap landmark hotel building-2`), `data-interest`; the band: h3, `data-interest="mandate"`, body, `data-count="5000" data-suffix="+"` with text "5,000+", label Partners, `#i-handshake`; the practices tile: "New practices", `digital`, 6 chips in order, `#i-lightbulb` | Reference copy and counters final in the HTML. |
| SERV3-02 | 1440 and 1024: 12 columns, no overlaps, the lead tile spans the height of Brand + NRI, the band is 8 of 12 columns wide, no empty grid cell; 768: 2 columns, no overlaps | The bento packing contract (12+12, 12, 12 per row). |
| MODEL3-01 | `ol.model__stages > li.stage` ×7 with exact `h3.stage__name` and `p.stage__desc`; the ring is empty, `aria-hidden`, its numeral comes from a CSS counter (no "01" in the HTML); `[data-testid="compare"]` holds 2 `.compare__card` (`data-lane` typical / stories, `--win`) with h3s, 4 + 4 items exact and an icon per row; no table; no `.figure-art`, `[data-active-stage]` or `.story__stage` in `#model` | Seven stages, no figure. |
| MODEL3-02-reduced / -nojs | Reduced motion and JS off: every `.stage__ring[data-lit]`, `.model__line` at scale 1, the typical rows at opacity 1, no inline transform in `#model` | The dim and the lighting are motion-only. |
| MODEL3-03 | 390, motion: the rings light as a growing prefix while scrolling, never all lit before the section is reached, all 7 lit at the section end; no `.figure-art` in `#model` | One ScrollTrigger per stage must end lit. |

## GAL and VIEW (`#cases` on **cases.html** and `dialog#case-viewer`, V2-PLAN §7.9, §8.7, ADR-020; V3-PLAN §3.5)

All GAL and VIEW cases open `/cases.html` (`pages: ['cases']`, part `cases-page`). The home page has 3 tiles (CASESH-01); the collage is `gallery.html` (GPAGE).

| ID | Checks | Why the edge matters |
|---|---|---|
| GAL-01 | 19 tiles in §8.7 DOM order; each `.case__visual`; 16 `img.case__maquette` `src="assets/figures/type-<type>[-dark].svg"` (dark on the 3 signature tiles), `loading="lazy"`, 480x360, `alt=""`, loaded; 3 legacy strip tiles without a maquette; `data-type` per table | |
| GAL-02 | No holes: for each filter at 390, 768, 1024 and 1440, every resolved grid cell (from computed `grid-template-columns/rows` and gaps) is covered by a visible tile, and the visible count is 19/7/6/6 | Span tables pack only for the counts they were designed for; exercises `data-lead` on odd filtered counts under 64rem. |
| GAL-03 | No `case-` `[data-slot]` in the HTML without photos; every `.case__visual` has a mesh `background-image`; the plate shows the name; no tile < 120 px tall (390, 1440) | The fallback is the design, not an empty frame. |
| GAL-04 | 1440 fine pointer: hover expands `.case__more` within 400 ms, so does focusing the tile button; 390: a tap opens the viewer and never expands the details | Hover-only details must not hijack touch. |
| GAL-05 | 1440 motion: after each filter click the count updates ≤ 1 s, one `aria-pressed`, the indicator moves, no tile between 0.01 and 0.99 opacity after 1 s; 4 clicks in 300 ms settle on the last | Overlapping Flip timelines. |
| GAL-06-390 / -1440 | Motion: after a scroll-through every tile and visual is unclipped (`clip-path` none or zero inset) and opaque; the Natura maquette's translateY changes while its tile crosses the viewport (parallax) | P3 reveals that stop early; parallax that never runs. |
| GAL-07 | Reduced motion: tiles, visuals and maquettes visible at load with no clip, transform or parallax; a filter change is correct 100 ms later | |
| GAL-08 | *Isolate.* On every page (V3-PLAN §6.2): Default load requests nothing under `assets/img/projects/`. With a Natura WebP fixture built in: `#case-natura[data-has-photo]`, exactly one `figure.case__media[data-slot="case-natura"] img` (V2-TEST-NOTES) or the build's `img.case__media[data-photo="case-natura"]` (alt "Villas at Natura Atavi", 1600x1200, lazy, loaded), maquette not rendered, no other slot or host; after removing the fixture and rebuilding no `[data-slot]` remains. SKIP until `src/photo-slots.json` has `case-natura`; never overwrites a real photo | Optional photo injection only when the file exists. |
| VIEW-01 | Click on a tile's `.case__open` opens `dialog#case-viewer[open]` as `:modal`; focus on `#viewer-title` (tabindex -1) whose text is the tile's h3; counter "6 of 19" for Makuta; Enter and Space on the button open it too | |
| VIEW-02 | ArrowRight 19 → 1, ArrowLeft 1 → 19, Home, End, ArrowLeft; Escape closes; focus returns to a `.case__open` (the opener's or the last shown project's) | Wrap-around and focus return are the usual misses. |
| VIEW-03-1440 / -390 | `viewer-next`, `viewer-prev`, `viewer-close` visible, work, ≥ 44 px (≥ 48 px at 390) | |
| VIEW-04 | Under "Signature cases" Amberstone reads "1 of 6"; next → Taj Skyview → Lamborghini Residences → HomeBee Stays → Olympia Group → Artha & Axiom → wraps to Amberstone | The counter counts the filtered set. |
| VIEW-05 | 390 touch (CDP drag with intermediate moves): −120 px → next, +120 px → previous, −40 px springs back (stage transform identity), a vertical drag on `.viewer__info` keeps the project (and scrolls the pane when it overflows) | Swipe emulation on mobile. |
| VIEW-06 | Viewer facts equal the tile's `.case__more` items (Natura, Amberstone, Elements) | |
| VIEW-07 | Scroll lock: wheel and PageDown do not move `scrollY` while open; closing restores it | |
| VIEW-08 | Reduced motion: open and navigation complete within 200 ms (± 50) with no transform left on the stage; swipe still navigates (390) | |
| VIEW-09 | 390: open, navigate 5 times, swipe twice, close: zero console errors | |

## HERO and TICK (client's own hero design: navy band, gold stats ticker, dark-band header)

| ID | Asserts | Source | Notes |
|---|---|---|---|
| TICK-01 | Ticker directly under `#home`: gold ground, navy text, Playfair Display figures, the 8 stats exposed once in order, running copies `aria-hidden` and `inert`, `aria-label="Performance highlights"`, no overflow | Client hero port | Uses `ui.marquee`. |
| TICK-02 | Pause: the toggle (44 px, `aria-pressed`, label swap) pauses and plays; hover, focus and off-screen pause | §4.2 P7 | |
| TICK-03 | Reduced motion (390): a static wrapping grid, 8 stats inside the viewport, nothing running, no copies, toggle hidden | §4.2 P7 | |
| TICK-04 | No JS (1440): same static grid | §4.2 P7 | |
| TICK-05 | Phone (390, motion allowed): the hero ticker is the same static grid, no loop, toggle hidden (V4: phones never run the ticker) | V4 | |
| TICK-06 | Phone (320, motion allowed): static grid, all 8 stats inside the viewport, no overflow | V4 | |
| HERO-BAND-01 | `html[data-hero-band="dark"]` at the top (transparent bar, gold logo, light links, gold CTA), removed after the hero (light glass, mark and wordmark), back at the top; at 390 the dock stays at the bottom and the More sheet opens | Client hero port | |
| HERO-SKY-01 | Skyline draws over ~6 s with motion and ends at offset 0; fully drawn and static under reduced motion and without JS; the star never spins, is `aria-hidden`, 8 % opacity | Client hero port | |
| HERO-COUNT-01 | The figure is authored as "₹1,000+ Cr" and reads that without JS and under reduced motion, counts up with motion (sampled from load: the count starts with the hero module) and ends at "₹1,000+ Cr" | SEO-PLAN §4.1 | |
| HERO-OVF-01 | 320 to 2560: no horizontal scroll from the 720 px star or the skyline, hero width equals the viewport, `#home` clips | Client hero port | |
| HERO-LCP-01 | Hero entrance is CSS only: no `html.js.enter [data-enter]{opacity:0}` in the CSS; with every script blocked the tagline, h1, lead, CTAs, card and stage items are at opacity 1 and visible while `html.enter` is set, each with a transform-only `hero-rise` animation; reduced motion has no animation; the LCP element is text in `.hero__copy`, never the star (it is repainted on a canvas); the h1 holds only the pre-line span and `em` (no SplitText wrappers); one `stories:hero-entered` | SEO-PLAN §6.1 | The LCP text must not wait for JS. |
| HERO-BOOT-01 | Idle-until-urgent boot: `nav`, `hero`, `fab` start first; all 17 modules start without scrolling and `html[data-ready]` is set (measures `stories:<name>`) | SEO-PLAN §6.2 | |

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

## FAQ (V2-PLAN §7.16, V3-PLAN §2.9, §3.8)

FAQ-03 (groups, chips), FAQ-05, FAQ-06 and FAQ-07 are removed: the groups, the chips and the scroll-spy are gone.

| ID | Checks | Why the edge matters |
|---|---|---|
| FAQ-04 | 1440: opening the 4th item, the details height at 0 < 150 ms, never shrinking, stable from 450 to 900 ms, ends open; no inline `height` on `.faq__answer` and no CSS/WAAPI animation of `height` (grid rows or `::details-content` only) | Height animation ends open; layout-property animation is banned. |
| FAQ3-01 | Exactly the 6 questions in §2.9 order with the exact answers; "Are you a brokerage?" and the 6 v2 additions absent; Q1 open, the rest closed; no `.faq__group`, no `nav.faq__chips`; every figure in the answers (₹365 Cr, 300+, 10 …) appears in CONTENT.md | The client's list, nothing added. |

## SERV (services rail, 390)

| ID | Checks | Why the edge matters |
|---|---|---|
| SERV-03 | `.rail` scrolls horizontally with no page overflow; `services-count` "1 / 8" → "2 / 8" after next; prev/next ≥ 44 px; one `[data-active]` card at opacity 1, the others dimmer; JS off: a plain horizontal scroll list with all 8 cards | |

## MSCROLL (390, motion: "visible at the end"; V2-TEST-NOTES §2.9)

| ID | Checks | Why the edge matters |
|---|---|---|
| MSCROLL-01 | After a full scroll: `noLeftoverMotion` empty for main and footer; idle captions not below .35; figures finished; each `.stack`'s last card scale 1 and opacity 1 at its section end | Motion primitives ending visible on mobile. |
| MSCROLL-02 | From `/#contact`: the sheet link to `#mandate` lands with the step of the caption at the 78 % trigger line (± 1); a direct jump to mandate caption 4 shows step 4; headings in view are revealed | Figures stuck at step 0 after a jump. |
| MSCROLL-03 | Wheel steps of a tenth of a screen through `#mandate` never leave `scrollY` unchanged for more than one step | No scroll-jacking (ADR-017). |
| MSCROLL-04 | ≤ 32 screens at 390x844; no section over 4.5 screens (note lists every section) | V2-PLAN §2.1 hard target. |
| MSCROLL-05 | *Isolate*, 4x CPU: `longtask` entries while scrolling `#mandate`, `#cases`, `#testimonials`: none over **100 ms** (V4-PERF-01's limit; was 120), < 1.5 s in total per section | |

## V4 (mobile hero, mandate figure and phone speed; `docs/V4-AUDIT.md` § 5)

Mobile emulation is `{ mobile: true, touch: true }` at DPR 1 (every viewport under 1280). "Desktop-site" is the 980x2178 layout of Chrome Android with "Desktop site" on: `t.open({ width: 980, height: 2178, deviceScaleFactor: 360 / 980, mobile: false, touch: true })`, wrapped by `v4Open(t, V4_DESKTOP_SITE)`. The ten viewports are 320x568, 360x800, 390x844, 412x915, 768x1024, 1024x768, 844x390, 1280x800, 1440x900 and 1920x1080. Cases carry a part tag so `--section=hero|mandate|fab|cases-page|alliances|marquee|dock|sheet` selects them (`hero` is the hero inside `#home`). The timing cases take the better of two runs where noise matters and skip under `--no-perf`. Some cases cover work in other streams and fail until it lands: WS-A (mandate figure and `#model`: MAND-*, PERF-03, the RM-01 additions), WS-B (hero, header, dock, sheet, FAB, marquee, images: HERO-*, FAB-01, PERF-02, -05, -06, RESP-02); WS-C owns CASE-01, ALLY-01, PERF-01, -04, -07 and RESP-01, -03.

| ID | Checks | Edge cases |
|---|---|---|
| V4-HERO-01 | 320x568, 360x800, 390x844, 412x915: `.hero__title` top ≤ 45 % of the window height and `.hero__tagline` top ≤ header height + 48 px, while `html.enter` runs (12 px entrance slack) and after it | Reduced motion; JavaScript off |
| V4-HERO-02 | 768x1024, 1280x800, 1920x1080, 2560x1440, desktop-site, 844x390: the empty band from the header to the tagline top ≤ 25 % of the hero height; when the content is shorter than 56rem the hero is ≤ 56rem + header tall | Landscape 844x390 (the `min-height: 0` path) |
| V4-HERO-03 | 360 and 1440: the `.hero__star` box intersects the vertical span of `.hero__copy` | |
| V4-HERO-04 | 360 on Slow 4G: the LCP element is the `.hero__title` or `.hero__lead` (no regression of HERO-LCP-01) | Slow 4G |
| V4-MAND-01 | 320, 360, 390, 412, 768x1024: `.bezel__inner` ≥ 90 % of the `.story` content width; the figure (`.iso-svg`, or the lazy `img` before the swap) ≥ 85 % of the card | Before the lazy SVG swap and after it |
| V4-MAND-02 | Same viewports: every `.story__step` left within 2 px of the stage left; no step to the right of the stage | 768x1024 takes the phone layout |
| V4-MAND-03 | Same: (top of the next `.story__num`) − (bottom of this step's `p`) ≤ 240 px for consecutive steps | The last step's bottom padding is not counted |
| V4-MAND-04 | All 10 viewports and desktop-site: stage height ≤ 1.25 × its width; while sticky also ≤ window height − header − dock | 844x390: the stage is not sticky |
| V4-MAND-05 | 320 to 412: `.progress-ring` not rendered; the readout, the dots and the "Fig 2" label boxes do not intersect | 320x568 |
| V4-MAND-06 | 360: scrolling the steps in 25 % steps, and by a 2-viewport fling, the strip between the header bottom and the stage top is a flat colour (pixel spread ≤ 8): no caption shows through | Fast fling |
| V4-MAND-07 | 360: step 0's `.story__num` has opacity 1 before the first step change | Load on `#mandate` |
| V4-PERF-01 | 360 at 4x CPU on Slow 4G, home, a full-page wheel scroll at 1,200 px/s: no long task > 100 ms, ≤ 5 frames > 50 ms, main thread busy ≤ 45 % of the scroll time | Two fresh runs, the better one counts; *isolate*; `--no-perf` |
| V4-PERF-02 | Home at 360 (4x CPU): the ticker is static on phones (no running animation, no data-running) and steady-state idle cost (after the one-shot entrance animations end) with it in view ≤ 60 ms/s | V4 | |
| V4-PERF-03 | 360, 4x: idle 4 s with the `#mandate` steps in view ≤ 120 ms/s; no running `iso-flow` animation under 48rem | Desktop: every `iso-flow` iteration count is finite |
| V4-PERF-04 | cases.html, 360, 4x: tap Signature, Results, Current, All: Event Timing worst duration ≤ 200 ms (target 150), the count text updates | Rapid double tap settles on the last filter; reduced motion; best of up to 3 taps per filter |
| V4-PERF-05 | 360, 4x: dock More: the sheet open event ≤ 150 ms; no `backdrop-filter` on `.sheet` or its backdrop under 64rem | Escape closes; focus returns to More |
| V4-PERF-06 | 360, home: image bytes before scroll ≤ 120 KB gzip, `compass-star-720.webp` ≤ 40 KB, every `assets/img/brand/*.webp` used on the page ≤ 40 KB | DPR 1, 2 and 3 |
| V4-PERF-07 | 360 and 1440, home: `ScrollTrigger.getAll().length` ≤ 50 at `data-ready` and 3 s later; 0 scrubbed triggers, no `liquid.js` and no SplitText request on a phone | Resize 1440 to 360 and back (matchMedia revert) |
| V4-FAB-01 | 360: after scrolling down 2 viewports the FAB is hidden (opacity 0 or off-screen); after 1.5 s idle or a scroll up it is visible, at least 48 px and hit-testable | Inside `#contact` it stays hidden; reduced motion: no transform, opacity only |
| V4-CASE-01 | 360, home block and cases.html: every `.case__maquette` box is inside its `.case__visual` box (±1 px, parallax transform cleared); a tile without a maquette has no empty band above or below its plate > 120 px | The Results and Current filters |
| V4-ALLY-01 | 320, 360, 390: no word of an `#alliances` wordmark, offer figure or offer label spans two line boxes (per-word `Range` rects) and no text box leaves its cell; 12 wordmarks | Web fonts blocked (fallback metrics) |
| V4-RESP-01 | 10 viewports and desktop-site, all 3 pages, walked in 85 % steps: `scrollWidth === innerWidth`; no visible text under 13 px; no image with `naturalWidth` 0 in view | Desktop-site (home only) |
| V4-RESP-02 | 844x390 and 667x375: header + dock ≤ 25 % of the window height once scrolled; at the top the hero lead is not partly under the dock | 667x375 |
| V4-RESP-03 | 10 viewports and desktop-site, after a full scroll-through: no visible text in the window with effective opacity < 0.5 | The last FAQ question; the footer |


## RM (reduced motion parity) and MI (micro-interactions)

| ID | Checks | Why the edge matters |
|---|---|---|
| RM-01-390 / -1440 | After a scroll: stuckScan clean; **no `iso-flow` animation, and under 48rem no sticky mandate stage (V4)**; the mandate figure finished; `data-active-step` `all`; no running marquee animation; no clipped tile; no `position: sticky` on `.stack > *`; the viewer is fully open 200 ms after a click with no stage tween; a FAQ toggle is final within 200 ms | |
| RM-02 | Pressing the hero `.btn` does not change its transform; no control has an overshoot timing function (`cubic-bezier(0.175, 0.885, 0.32, 1.275)` or the soft variant) | ADR-022 guard. |
| MI-01 | 1440: during mousedown the hero primary scales to 0.96..0.98; 250 ms after mouseup it is back at 1 | Press state. |
| MI-02 | 1440: after clicking `#tab-international` the `#nri` indicator is centred on it (± 2 px) within 450 ms | |
| MI-03 | Hovering a services pillar (`.pillar[data-pillar="funding"]`) lifts it by −2 px (± 0.5) within 250 ms at 1440; no lift at 390 | Hover effects must not fire on touch. |
| MI-04 | site.css defines `--ease-spring` (0.175, 0.885, 0.32, 1.275), `--ease-spring-soft`, `--ease-fade`, `--ease-color`, `--dur-tap/press-in/color/fade/indicator`, `--mi-press` .97, `--mi-press-sm`, `--mi-lift(-sm)`, `--mi-nudge`, `--mi-pop`; they resolve on `:root`; an `:active` rule uses `scale(var(--mi-press))`; `--ease-spring` is used | Overshoot easing tokens present. |

## HALL (Hallmark / taste regression guard; V2-AUDIT §1, §3; V2-PLAN §3.10, §9)

| ID | Checks | Why the edge matters |
|---|---|---|
| HALL-01 | Everything before the first `/* ---- ` banner in site.css is stamp lines, including v2.0.0, pre-emit critique, waive 29, waive 80, waive 12, answered 46a; `css/tokens.css` starts with the stamp | sloplint FAIL 20 and the recorded waivers. |
| HALL-02 | No `<use>` of a sparkles, wand or bot icon on any page or in any partial (the sprite may keep the symbol) | AUDIT T10. |
| HALL-03 | On every page, visible text: no AI-marketing words (unlock, elevate, seamless, cutting-edge, world-class, …), no straight double quotes (curly quotes, F1; searched in the decoded text before `norm()`, which folds curly quotes to straight ones), no emoji (©®™ allowed); no uppercase/tracked label before any section h2 (wordmarks, nav and figure plates excepted); no generic label headings | AUDIT T14/T15. |
| HALL-04 | JS off, every page: no `[class*="indicator"]` or `[data-enter]` element at opacity 0 or hidden | sloplint FAIL 62. |
| HALL-05 | Every `[data-count]` on every page uses tabular numerals | Hallmark F6. |

## ERGO (mobile ergonomics)

| ID | Checks | Why the edge matters |
|---|---|---|
| ERGO-01 | 390: dock bottom in the last 72 px; hero CTAs ≥ 80 % of the width; form submit ≥ 90 % of its container's content width; viewer prev/next/close centred in the lower 45 % of the screen | Thumb-zone CTAs. |
| ERGO-02 | 390: services, why and nri each have a `.rail` once built; every rail has `scroll-snap-type: x mandatory`, snap-aligned children, scrolls inside its container, stays inside the viewport; a touch swipe scrolls it and lands a card on a snap point; no page overflow | Swipe rails with snap. |
| ERGO-03 | 320x568: viewer and sheet fit with no horizontal overflow; rails inside the viewport; the three quick actions on one row, each ≥ 44 px wide | No horizontal page overflow at 320. |

## BRAND (brand pass, `docs/BRAND-PASS.md`)

| ID | Checks | Why the edge matters |
|---|---|---|
| BRAND-01 | Header logo is an `img` with alt "STORIES Realty": light colourway after the hero, dark colourway over the hero band, ≥ 160 px wide, natural aspect ratio kept; no typed wordmark, no separate star (390 and 1440) | The wordmark is artwork and must never be retyped or squashed |
| BRAND-02 | Hero star: `animation-name: none` on the image and every ancestor, no rotation in the computed transform after 2 s, no `hero-spin` keyframes, `compass-star-720.webp` | Brand rule: never rotate the mark |
| BRAND-03 | `favicon-32`, `favicon-16`, `icon-192` and `apple-touch-icon` links on all three pages, files exist, old `stories-mark.png` unlinked | Favicon is always the star on the navy tile |
| BRAND-04 | Computed `filter` and `box-shadow` are `none` on every brand image and its wrapper; no `drop-shadow(` in the CSS | No glows or effects on logos |
| BRAND-05 | `document.fonts.check` for Playfair Display, Montserrat and Roboto; the rupee sign is covered; h1, body, buttons and labels use them; no Anek, Figtree or Cormorant left; navy, gold and champagne tokens equal the brand hex values | Brand typography and palette via tokens |

## DOC (build-time records)

| ID | Checks |
|---|---|
| DOC-01 | `ATTRIBUTIONS.md` mentions Watermelon, MIT, Anatomy, GSAP, Lucide, liquid-glass, html2canvas, Playfair Display, Montserrat, Roboto |
| DOC-02 | `tools/figures/kit/LICENSE` exists and is MIT |
| DOC-03 | Every `data-draft` value (all pages) is one of the V2-PLAN §11 keys that remain (mandate-h2, mandate-lead, step0-mandate, mandate-steps, testimonials-h2) or the v3 gallery drafts | |

---

# v3 cases (V3-PLAN § 6.3)

## MP (multi-page build, V3-PLAN §4)

| ID | Checks | Why the edge matters |
|---|---|---|
| MP-01 | Static: the build writes the 3 pages; each has one `h1`, its own `<title>` (the three differ), meta description, `og:url` (`https://buckleson.github.io/equinox-erp/` + path) and `html[data-page]` | One shell, three sets of values. |
| MP-02 | On cases.html and gallery.html every header, dock, sheet and footer link is a `#id` that exists on that page or `index.html#id` with the id on index.html (or one of the three pages); `index.html#contact` exists; the link to the page itself carries `aria-current="page"` and no other link does | Shared chrome without per-page copies. |
| MP-03 | cases.html and gallery.html load from `/` and `/equinox-erp/stories/` at 390: every local request < 400, no third party, `data-ready`, vendor bundle loaded, no console errors | Production is a subpath. |
| MP-04-390 / -1440 | Sub-pages at load: no `html[data-hero-band]`, at the top, and a header bar with a non-transparent background | The head script only sets the band on the home page. |
| MP-05 | Static read of `.github/workflows/pages.yml`: the copy step matches `*.html` and no longer copies only `index.html` | Without it production shows a 404 for "More case studies". |

## HOME-ORDER

| ID | Checks | Why the edge matters |
|---|---|---|
| HOME-ORDER-01 | `main > section` ids equal V3-PLAN §1; the element after `#home` is the `.ticker` band (not a section); `#about` directly after `#proof` | The ticker is a band; about replaced founder. |

## CASESH, CPAGE and GPAGE (home block, cases.html, gallery.html; V3-PLAN §2.4 to §2.7, §3.4 to §3.6)

| ID | Checks | Why the edge matters |
|---|---|---|
| CASESH-01 | Home `#cases`: exactly 3 tiles in order earth-aroma, cradle-of-life, endeavour-groups; no filter group, count or `[data-testid="cases-count"]`; `cases-more` is `a.btn.btn--primary` "More case studies" → `cases.html`; `gallery-link` → `gallery.html`; viewer "1 of 3", next wraps (Earth Aroma → Cradle of Life → Endeavour Groups → Earth Aroma) | Three featured tiles, two exits. |
| CPAGE-01 | cases.html (JS off): one h1, 19 tiles in §8.7 order, `data-category` counts 7 / 6 / 6, 4 filter buttons with only "All" pressed, "Showing 19 projects", page CTA links (`page-cta-work` → `index.html#contact`, `page-cta-link` → `gallery.html`) | |
| CPAGE-02-390 / -1440 | Motion: each filter shows 7/6/6/19 tiles, count text, no tile between 0.01 and 0.99 opacity after 1 s, the indicator is under the pressed button | |
| CPAGE-03 | No empty grid cell for every filter at 390, 768, 1024, 1440 (`gridHoles`); under 64rem the first of an odd number of one-wide (`--cm: 1`) tiles carries `data-lead`, an even number none | V3-PLAN §3.5: Results has 5 one-wide tiles plus the 2-wide Elements. |
| CPAGE-04 | Viewer: opens by click, Enter and Space (modal); under "Current mandates" the counter is "n of 7"; Home → 1, End → 7, ArrowRight wraps; Escape returns focus to a tile button; at 390 a swipe under "Sales results" goes 1 of 6 → 2 of 6 | The counter counts the filtered set. |
| CPAGE-05 | JS off: 19 tiles visible with their details expanded, viewer closed, nothing hidden, 4 filter buttons present, a click changes nothing | Filters are inert without JS. |
| CPAGE-06 | Reduced motion: a filter change is correct 100 ms later; the viewer opens within 250 ms and navigates with no transform left; no clip-path or transform on any tile | |
| GPAGE-01 | gallery.html: one h1 and the lead, 19 tiles in §8.7 order, no filter group or count, every tile a mesh with a maquette or a wordmark strip and its name on the plate, no `assets/img/projects/` request, page CTA (`work` → `index.html#contact`, link → `cases.html`) | |
| GPAGE-02 | Collage packing: 12 columns at 1440 and 1024, 2 at 768 and 390; 19 visible tiles, no empty cell, no overlap | The §3.6 spans must tile the grid exactly. |
| GPAGE-03 | Lightbox: opens from a tile as a modal with focus on `#viewer-title`; "n of 19"; `viewer-next`, `viewer-prev`, `viewer-close`; End → 19 of 19, ArrowRight wraps to 1; Escape returns focus to a tile button; at 390 a swipe goes next and previous | One viewer for three pages. |
| GPAGE-04 | JS off and reduced motion: all 19 tiles visible, unclipped, opaque, with no transform | |
| GPAGE-05 | *Isolate.* With the Natura fixture the gallery tile shows the photo and it is the only `[data-has-photo]` tile; removed after the rebuild | |

## FAB (floating WhatsApp button, V3-PLAN §3.10)

| ID | Checks | Why the edge matters |
|---|---|---|
| FAB-01 | On each page one `a.wa-fab`: `href` exactly `https://wa.me/919008520509?text=Hi`, `target="_blank"`, `rel` contains `noopener`, accessible name "Chat with us on WhatsApp" | |
| FAB-02 | Visible (visibility, opacity, hit-testable) at 390 and 1440 on each page after the entrance; ≥ 48x48; inside the viewport | |
| FAB-03 | 390, 768, 1023 on each page (24 px bottom inset emulated): the button never intersects `#dock` and its bottom is ≥ 8 px above the dock top | The dock's own offset plus a gap. |
| FAB-04 | Hidden and not hit-testable while the More sheet (390), the case viewer (home, cases at 1440) or the gallery lightbox (1440) is open; visible again 600 ms after closing | Dialogs sit in the top layer; the button must not float over them. |
| FAB-05 | Home at 390 and 1440, sampled every 10 % of a screen around `#contact`: hidden in every sample with `#contact` in view; when visible it never covers a quick action or the submit button | The form lives there. |
| FAB-06 | JS off: visible plain link, also at the page bottom; reduced motion: no animation running on the button or ring, visible; motion on: the ring has an animation with a finite `animation-iteration-count` and no infinite animation | No loop without a pause control (WCAG 2.2.2). |

## TEAM3 (V3-PLAN §2.8, §3.7)

| ID | Checks | Why the edge matters |
|---|---|---|
| TEAM3-01 | 1440: leadership is one row of 5 (same top, 5 distinct columns), middle management one row of 4; a card hover changes `border-top-color` within 260 ms and it returns after the pointer leaves; 390: each tier is a single column and the page does not overflow | The card grid per tier. |

## v3 matrix (each page)

| ID | Checks | Why the edge matters |
|---|---|---|
| RESP-OVF-v3-index / -cases / -gallery | One page, resized through 320, 360, 390, 768, 1024, 1280, 1440, 1920 and 2560: no horizontal scroll at the top and after a full scroll (offenders listed) | The new pages are the new overflow risks. |
| ROB-v3-index / -cases / -gallery | JS off: `html.js` unset, nothing hidden, every h1/h2 visible; the page's `js/vendor-*.js` blocked: `data-ready`, nothing hidden after a scroll, no `[stories]` errors | |
| RM-v3-index / -cases / -gallery | Reduced motion: stuckScan clean after a full scroll, no `html.motion-ok`, no running CSS animation, no active GSAP tween | |

## SEO: head, structured data, content parity, machine-readable files (SEO-PLAN §9.1; static unless marked)

| ID | Checks | Notes |
|---|---|---|
| SEO-01 | Per page: one `<title>` (30 to 65 chars) and one meta description (120 to 160 chars) equal to §4; all three unique | |
| SEO-02 | One absolute self-canonical per page (`SITE_URL` + path); `og:url` and `hreflang` en-IN and x-default equal it | |
| SEO-03 | `robots` has `index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1`; no `noindex` | |
| SEO-04 | OG and Twitter complete; `og:image` absolute, exists, JPEG 1200x630 ≤ 300 KB, with width, height, type, alt | |
| SEO-05 | One JSON-LD script per page that parses; `@graph` types per page (home ProfessionalService, Person, WebSite, WebPage, FAQPage; cases CollectionPage, BreadcrumbList, ItemList of 19; gallery ImageGallery, BreadcrumbList); every `@id` under `SITE_URL`; no Review, AggregateRating, SearchAction | |
| SEO-06 | FAQ parity: 6 Questions equal the visible `.faq__q-text` and answers, in order | |
| SEO-07 | Case parity: ItemList names equal `h3.case__name` in order; url fragments are ids on cases.html; headline and description sentences occur in the page text | |
| SEO-08 | No invented facts: every number token in a JSON-LD string occurs in the visible text of that page or home | URLs are ignored |
| SEO-09 | NAP in the visible text and a footer `<address>` on every page; `tel:` and `wa.me` links on every page | |
| SEO-10 | h1 per §4; no empty h1 to h3 in the served HTML; no level skips in `main` | |
| SEO-11 | Titles and h1s differ; no home heading says "case studies"; gallery has no `.case__outcome`/`.case__more`; every gallery tile links to `cases.html#case-<slug>` | |
| SEO-12 | Home anchors "All 19 case studies and sales results" and "See the project gallery"; no "click here"/"more"/"read more" anchors; subpage breadcrumb nav matches BreadcrumbList | |
| SEO-13 | Every img has alt; gallery maquettes have the SVG description as alt; the first maquette on cases/gallery is eager with `fetchpriority="high"` | |
| SEO-14 | `sitemap.xml` well-formed, 3 canonical `<loc>`s, `lastmod` = UPDATED, no `/erp/` | |
| SEO-15 | `llms.txt` shape and links; `llms-full.txt` has every FAQ question and answer, the NAP, every case name, no placeholder text, ≤ 40 KB | |
| SEO-16 | `pages.yml` copies the three files; its copy step run into a temp dir puts them (and the bundles, `mandate.svg`, `SplitText.min.js`) at the `_site` root | |
| SEO-17 | (browser) JS off: FAQ answers, NRI lists, contact details on home; all 19 case names and facts on cases | innerText for cases, textContent for closed `details` |
| SEO-18 | Footer `<time datetime>` = JSON-LD `dateModified` = sitemap `lastmod` = UPDATED | |
| SEO-19 | **Lead override:** testimonials stay but `#testimonials` has `data-nosnippet`; the quotes are absent from llms.txt, llms-full.txt and the JSON-LD; no Review markup | replaces "no `[data-placeholder]`" |
| SEO-20 | Form controls have labels; autocomplete tokens; `aria-describedby` points at each `.field__error`; `.contact__quick` has `role="group"` | |
| SEO-21 | The ERP branch `index.html` carries `<meta name="robots" content="noindex…">` | SKIP when the branch is not in the checkout |

## LH: Lighthouse (`node tests/lighthouse.mjs`, separate runner; SEO-PLAN §9.2)

Builds, serves `stories-realty/` Pages-like (gzip, `Cache-Control: max-age=600`), runs Lighthouse (`CHROME_PATH`, `--headless=new --no-sandbox`) on 3 pages x {mobile, desktop}, best of 2 (`--runs=3` in CI), reports to `tests/out/lh/` (git-ignored). Flags: `--page`, `--form`, `--runs`, `--only=LH-01,..`, `--no-build`, `--prefix`, `--out`. FAIL below the floor, WARN below the target; exit 1 on any FAIL.

| ID | Checks | Floor / target |
|---|---|---|
| LH-01 | Performance for each page and form factor | 90 FAIL / 95 WARN |
| LH-02 | Accessibility | 90 / 95 (expect 100) |
| LH-03 | Best Practices | 90 / 95 |
| LH-04 | SEO | 90 / 95 |
| LH-05 | Mobile: LCP ≤ 2.5 s, TBT ≤ 200 ms, CLS ≤ 0.05, FCP ≤ 1.8 s; desktop: LCP ≤ 1.2 s, TBT ≤ 100 ms, CLS ≤ 0.05 | WARN |
| LH-06 | `color-contrast`, `aria-prohibited-attr`, `label-content-name-mismatch`, `lcp-discovery-insight`, `font-display-insight` pass; the LCP element on home is in `.hero__copy` (never the star), on cases/gallery the first tile | FAIL (WARN for the first-tile selector) |

## Changes from v3 (V4 audit; WS-C)

**Added:** V4-HERO-01 to -04, V4-MAND-01 to -07, V4-PERF-01 to -07, V4-FAB-01, V4-CASE-01, V4-ALLY-01, V4-RESP-01 to -03 (section "V4"); the `--no-perf` flag; the `hero` part alias; `deviceScaleFactor` on `openPage`.
**Updated:** MAND-03 (stage-top tolerance also accepts the stage flush under the header), MSCROLL-05 (long-task limit 120 to 100 ms), PERF-04 (home image budget 200 to 120 KB), RM-01 (no `iso-flow`, no sticky stage under 48rem).

## Changes from v3 (SEO, AEO, GEO and performance pass; WS-C)

**Added:** SEO-01 to SEO-21, LH-01 to LH-06 (runner), HERO-LCP-01, HERO-BOOT-01, MOT-SPLIT-01, FIG-LAZY-01, PERF-09, VIEW-LINK-01, TESTI-SEO-01.
**Updated:** BUILD-01, -05, -06, -07 (the footer `Updated … · Sitemap · llms.txt` line is the second allowed use of the middle dot), -09, -12, HALL-01, MI-04, PAGE-03, -04, -06, -13, SEC-HOME-01 (h1 with pre-line, entity lead, ₹ figure), HERO-COUNT-01, home cases (new heading and CTA), SEC-CASES-01 / CPAGE-01 (new h1 and lead), PERF-01 to PERF-04, PERF-08, ROB-04, ROB-v3, MP-03, MAND-01, FIG-02, FIG-03, figProblems (reads `assets/figures/mandate.svg` for the lazy figure), BRAND-04/05 (CSS bundles).

## Changes from v2 (v3 test update, V3-PLAN §6)

**Removed:** SEC-FOUNDER-01, SEC-CAT-01, SEC-MODEL-01, SEC-MODEL-02, SEC-MODEL-03-1440 / -390, SEC-MODEL-04, MODEL-05, MODEL-06, ABOUT-01, ABOUT-02, ABOUT-03, FAQ-03, FAQ-05, FAQ-06, FAQ-07-390 / -1440; the storeys halves of FIG-02 to FIG-05, MOT-02, MSCROLL-01 / -02 / -03 / -05, RM-01, ROB-01, ROB-04 and A11Y-06; the `@v2` signatures for founder-in-about, the model tower, `.model__track` and the FAQ group check.

**Updated:** BUILD-01 to BUILD-04, BUILD-07 to BUILD-11, PAGE-01, -03 to -08, -12 (per page), NAV-03 to NAV-06 (and NAV-04 flipped to the post-F sheet links), SEC-SERV-01/02, SERV-03, MI-03, FORM-11, ERGO-02, ERGO-03, SEC-CASES-01 to -03, GAL-01 to GAL-08, VIEW-01 to VIEW-09 (cases.html), SEC-TEAM-01, SEC-FAQ-01, FAQ-04, A11Y-01, A11Y-06, SEC-COUNT, PERF-04, PERF-08, ROB-01, V2-00, HALL-02 to HALL-05, DOC-03.

**Added:** MP-01 to MP-05, HOME-ORDER-01, ABOUT3-01 to -03, SERV3-01/02, MODEL3-01 to -03, CASESH-01, CPAGE-01 to -06, GPAGE-01 to -05, FAQ3-01, TEAM3-01, FAB-01 to FAB-06, SEC-COUNT-05, RESP-OVF-v3-*, ROB-v3-*, RM-v3-*, PAGE-05-cases / -gallery and the per-page PAGE-xx variants.


**Brand pass:** updated PAGE-02 (icons), SEC-FOOT-01, HERO-BAND-01, HERO-SKY-01, TICK-01, PERF-03, DOC-01, ABOUT3-01 (star src); added BRAND-01 to BRAND-05.
