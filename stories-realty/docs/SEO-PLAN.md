# STORIES Realty: SEO, AEO, GEO and agentic-reach plan

Status: plan only (no site files changed). Written 2 December 2026 against `claude/stories-realty-site` at `81edc00`.
Read with `docs/HANDOFF.md` §§ 12 and 13, `docs/V3-PLAN.md`, `docs/CONTENT.md` and `docs/BRAND-PASS.md`. Where this plan
changes a v3 contract (bundles, fonts, test budgets), it says so explicitly and names the test that moves with it.

Production: home `https://buckleson.github.io/equinox-erp/`, `…/cases.html`, `…/gallery.html`. The same Pages site serves
the unrelated ERP demo at `…/erp/` from `claude/tender-ritchie-7ncuj0`.

---

## 1. Lighthouse baseline

**Method.** `node build.mjs` (clean, `--check` ok), Lighthouse 13.6 (npm, scratchpad) with
`CHROME_PATH=/opt/pw-browsers/chromium`, `--chrome-flags="--headless=new --no-sandbox"`, default simulated throttling
(mobile = Moto G Power / slow 4G; desktop = `--preset=desktop`). Two servers:

- **Raw:** `python3 -m http.server` from `stories-realty/`, as briefed. It sends no compression and no cache headers, so it
  overstates transfer cost (index.html 229 KB, site.css 204 KB, vendor.js 166 KB go over the simulated wire uncompressed).
- **Pages-like:** a scratch static server that gzips text types and sends `Cache-Control: max-age=600`, which is what
  GitHub Pages does. This is the closer proxy for production. (The live site could not be measured: the sandbox proxy
  blocks `buckleson.github.io`. Re-measure with PageSpeed Insights after the first deploy.)

Another test run was using CPU (load average 1.4 to 3.9 on 4 cores), so every page and form factor was run **twice per
server and the better run is reported**. The noisy one is home on mobile (TBT swung 830 to 1,670 ms). Reports (JSON + HTML):
`/tmp/claude-0/-home-user-equinox-erp/73f70644-23b2-562b-acce-3bf68999749f/scratchpad/lh/` (`r1-*`, `r2-*` raw;
`gz-*`, `gz2-*` Pages-like; e.g. `gz-index-mobile.report.html`).

### 1.1 Scores (best of two)

| Page | Form factor | Server | Perf | A11y | BP | SEO | LCP | TBT | CLS | FCP | SI |
|---|---|---|---|---|---|---|---|---|---|---|---|
| index | mobile | raw | **48** (43) | **93** | 100 | 100 | 7.0 s | 1,100 ms | 0 | 2.9 s | 3.7 s |
| index | desktop | raw | 92 (88) | 97 | 100 | 100 | 1.3 s | 160 ms | 0 | 0.6 s | 0.9 s |
| cases | mobile | raw | **77** (77) | 100 | 100 | 100 | 5.9 s | 30 ms | 0 | 2.0 s | 2.4 s |
| cases | desktop | raw | 98 (97) | 100 | 100 | 100 | 1.1 s | 0 ms | 0 | 0.4 s | 0.5 s |
| gallery | mobile | raw | **76** (76) | 100 | 100 | 100 | 6.1 s | 30 ms | 0 | 2.0 s | 2.3 s |
| gallery | desktop | raw | 98 (98) | 100 | 100 | 100 | 1.2 s | 0 ms | 0 | 0.4 s | 0.6 s |
| index | mobile | Pages-like | **66** (54) | **93** | 100 | 100 | 4.3 s | 830 ms | 0 | 1.1 s | 2.5 s |
| index | desktop | Pages-like | 97 (96) | 97 | 100 | 100 | 1.0 s | 130 ms | 0 | 0.4 s | 0.7 s |
| cases | mobile | Pages-like | 93 (92) | 100 | 100 | 100 | 3.3 s | 50 ms | 0 | 0.9 s | 1.5 s |
| cases | desktop | Pages-like | 100 | 100 | 100 | 100 | 0.7 s | 0 ms | 0 | 0.3 s | 0.5 s |
| gallery | mobile | Pages-like | 93 (93) | 100 | 100 | 100 | 3.2 s | 20 ms | 0 | 0.9 s | 1.3 s |
| gallery | desktop | Pages-like | 100 | 100 | 100 | 100 | 0.7 s | 0 ms | 0 | 0.2 s | 0.4 s |

(The other run in brackets.) **Below the 90 floor today:** home mobile Performance (66 Pages-like, 48 raw). Below the
95 target: home mobile Accessibility (93), cases and gallery mobile Performance (92 to 93). Best Practices and SEO are 100
everywhere, but Lighthouse's SEO category only checks basics (title, description, status, crawlable links, `lang`); it
does not see the missing canonical, structured data, sitemap or OG gaps listed in § 2.

### 1.2 Failing and weak audits

| Audit | Where | Finding | Cause |
|---|---|---|---|
| Largest Contentful Paint | home mobile 4.3 to 7.0 s, desktop 1.0 to 1.4 s | LCP element is `p.hero__lead`; LCP breakdown is ~100% **element render delay** (1.3 s mobile, 2.2 s desktop) | `html.js.enter [data-enter] { opacity: 0 }` holds the h1, lead, CTAs, card and stages until `hero.js` runs (after `vendor.js` + `site.js`), then SplitText masks the h1 lines. LCP text is gated on 250 KB of JS. |
| LCP | cases/gallery mobile 3.2 to 3.3 s (raw 6 s) | LCP element is the first tile's `img.case__maquette` (`type-desk-dark.svg`) with `loading="lazy"`; `lcp-discovery-insight` fails (lazy, no `fetchpriority`) | PERF-04 makes every maquette lazy |
| Total Blocking Time | home mobile 830 to 1,670 ms; max potential FID 1,070 ms | one `vendor.js` task of 1,068 ms at ~5.7 s, plus 8 more long tasks; bootup 1.5 s; main thread 7.5 s (Style & Layout 3.1 s, Other 2.2 s, Script 1.5 s) | every module inits at load and creates its ScrollTriggers at once; forced reflows inside GSAP (260 ms in one call site); a 3,195-element DOM, of which ~2,000 nodes are the inline mandate figure (118 KB) |
| Render-blocking requests | all pages | `css/site.css` (204 KB raw / 40 KB gz) blocks render: est. 1,050 ms mobile raw, 160 to 200 ms desktop | one stylesheet for three pages |
| Reduce unused CSS | cases/gallery 100 KB, home 13 KB | ~50% of site.css unused on subpages | home section CSS shipped to subpages |
| Reduce unused JS | 103 to 141 KB | vendor.js 41% unused, site.js 43% unused on home; more on subpages | all six GSAP files and every module on every page |
| Minify CSS / JS | all | 58 KB CSS, 26 KB JS savings (raw) | build concatenates only |
| Document request latency | home | 150 KB savings (raw server, no compression) | resolves under gzip; index.html is still 43 KB gz, half of it the mandate SVG |
| Improve image delivery | all | header logos are 480 px WebP (44 KB dark, 26 KB light) shown at 160 to 176 px; both are downloaded on every page; `compass-star-256.webp` (31 KB) shown at 126 px | no 1x/2x derivatives |
| Broken asset | home | `assets/img/brand/compass-star-720.webp` is **0 bytes in git** (blob `e69de29`), referenced by the hero star | lost in the brand-pass commit |
| Use efficient cache lifetimes | all | 671 to 894 KB at TTL 0 locally; Pages sends 600 s | not fixable on github.io (see § 6.9) |
| Avoid non-composited animations | home 14, cases 1 | skyline `stroke-dashoffset`, figure paths, stage rings | paint-bound animations (informative) |
| `color-contrast` | home, both form factors | `.story__step h3` 2.44:1 and `p` 2.07:1 (inactive steps) | `.motion-ok .story__step { opacity: 0.38 }` in `css/sections/mandate.css` |
| `aria-prohibited-attr` | home mobile | `div.contact__quick[aria-label="Quick contact"]` | `aria-label` on a role-less `div` |
| `label-content-name-mismatch` | home mobile | `a.pillar--band` (Channel partner network) | `aria-labelledby` gives a name that omits the visible text |
| CLS, font-display, tap targets, viewport, meta, crawlability | all | pass (CLS 0, `font-display: swap`, one h1, descriptions present) | keep these passing |

---

## 2. Findings: SEO, AEO, GEO and agentic readiness

### 2.1 Head and page metadata

| Item | Today | Verdict / fix |
|---|---|---|
| `<title>` | home "STORIES Realty: Transforming projects into legacy"; cases "Case studies and mandates: STORIES Realty"; gallery "Project gallery: STORIES Realty" | Home title carries no service or place keyword. Replace (§ 4). |
| Meta description | present on all three; home 196 chars (truncated in SERPs) | Rewrite to 140 to 160 chars, one intent each (§ 4). |
| Canonical | **missing** on all pages | Add absolute self-canonical. `index.html` is also served at `/equinox-erp/index.html`, so home needs it. |
| Robots meta | missing (defaults to index) | Add `index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1` so Google and AI Overviews may use large images and full snippets. |
| hreflang | none; `<html lang="en-IN">` is right | Add self `hreflang="en-IN"` and `x-default` (single-locale site, harmless, removes ambiguity for en-IN targeting). Add `og:locale` `en_IN`. |
| Open Graph | title, description, type, url, image | Missing `og:site_name`, `og:locale`, `og:image:width/height/type/alt`. `og:description` on subpages falls back to the description (fine). |
| Twitter | only `twitter:card` | Add `twitter:title`, `twitter:description`, `twitter:image`, `twitter:image:alt`. |
| Share image | `assets/img/share.jpg` 1200x630 progressive JPEG, 42 KB, navy with brand lockup | Good. Add width/height/alt tags. Optional later: per-page variants (cases: headline results). |
| Favicons | 16, 32, 192 PNG and apple-touch 180 (star on navy tile) | Good. Keep manifest-free per BRAND-PASS. |
| Non-standard meta | `page-type`, `site-kind` | Harmless; tests assert them; keep. |
| Structured data | **none** | Add the JSON-LD in § 5. |
| Sitemap / robots | **none** | § 2.3. |
| `llms.txt` | none | § 7. |

### 2.2 Content, headings, links, images

- **Heading outline.** One h1 per page (lint enforces). Home h1 "Transforming projects into legacy." is a brand line with no
  entity or service term; the first keyword-bearing heading is an h2 deep in the page. The case viewer `<h2 id="viewer-title">`
  is **empty** in the HTML on all three pages (filled by JS); crawlers see an empty h2. FAQ questions are `summary` text,
  not headings (acceptable: Google reads `details/summary`; keep for a11y).
- **Cannibalisation.** The home `#cases` h2 and the `cases.html` h1 are the **same text** ("Signature case studies &
  mandates.") with the same lead. `gallery.html` renders the **same 19 tiles** as `cases.html`, including every outcome
  and fact list, so the two subpages are near-duplicates (only the h1 and lead differ). See § 3.
- **Landmarks.** `header`, `nav[aria-label=Primary]`, `main#main`, `footer` with three labelled `nav`s, `aside`s, skip link:
  good. Subpages have no visible breadcrumb.
- **Images.** Every `img` has `alt`. Maquettes use `alt=""` inside `aria-hidden` visuals, which is right on `cases.html`
  (the tile's h3 names it) but wrong on `gallery.html`, whose whole intent is the visuals. Each maquette SVG already has a
  good description in its own `aria-label` ("Architect's maquette of three two-storey villas with a pool…"); reuse it.
- **Internal links and anchor text.** Home to cases: "More case studies" (weak); home to gallery: "Open the project gallery"
  (fine, but `data-draft`). Cross-page links go to `index.html#id` (consolidated by the canonical; keep, since `file://`
  rehearsal relies on it). Footer "Careers" points to `#contact` (fine). No link from tiles to their own case anchor.
- **URL structure.** Flat and short (`/`, `/cases.html`, `/gallery.html`). Keep `.html` URLs: changing to folders now would
  need redirects that Pages cannot do. Tile ids (`#case-<slug>`) are stable fragment targets: use them in structured data.
- **Facts and consistency.** Hero stat shows "1,000+ Cr" without ₹ while the ticker shows "₹1,000+ Cr" (CONTENT data
  issue 9, still open): fix to "₹1,000+ Cr" so extractors read one figure. NAP: phone and email are in the footer on all
  pages, the **address only on the home contact card**; add it to the footer so every page carries the same NAP.
- **Placeholder testimonials are live.** `testimonials.html` holds 10 sample quotes "written for layout review" and is
  deployed (`--release` blocks, but CI deploys with plain `node build.mjs`). For GEO this is the most serious content
  risk: answer engines can quote invented praise as fact. Remove the section from `pages/index.html` until real quotes
  exist, or at minimum mark it `data-nosnippet`. Never mark it up as `Review`.
- **Freshness.** No visible "updated" date anywhere; case years exist. Add a footer "Updated <time>" matched to
  `dateModified` and the sitemap `lastmod`.

### 2.3 Crawl control on a GitHub Pages project site

- `robots.txt` is only read at the **host root**. `buckleson.github.io/robots.txt` belongs to the user site repository
  (`buckleson/buckleson.github.io`); if that repo does not exist the URL is a 404, which crawlers treat as "allow all".
  A `robots.txt` placed in this project is served at `/equinox-erp/robots.txt` and **ignored** by every crawler. So: no
  `Disallow`, no `Sitemap:` line, no per-bot AI-crawler rules from this repo.
- What still works:
  1. **`sitemap.xml` at `/equinox-erp/sitemap.xml`.** A sitemap may list URLs under its own path, so this is valid for
     all three pages. Submit it in **Google Search Console** (URL-prefix property `https://buckleson.github.io/equinox-erp/`,
     verified by an HTML file `google<token>.html` at the project root, which the `*.html` deploy glob already copies, or by
     a meta tag in the template) and in **Bing Webmaster Tools** (import from GSC; Bing's index feeds ChatGPT search and
     Copilot). Add `<link rel="sitemap" type="application/xml" href="sitemap.xml">` as a discovery hint (non-standard,
     harmless) and link the sitemap and `llms.txt` from the footer.
  2. **IndexNow** (Bing, Yandex, Seznam, Naver): host the key file at `/equinox-erp/<key>.txt` and submit with
     `keyLocation` pointing there; IndexNow then accepts URLs under that path. Ping on each deploy (a CI step, optional).
  3. **Per-page `<meta name="robots">`** is the only indexing control available (used for the ERP noindex, § 8).
  4. Optional: the account owner can create the user-site repo `buckleson/buckleson.github.io` with a `robots.txt` that
     contains only `User-agent: *`, `Allow: /` and `Sitemap: https://buckleson.github.io/equinox-erp/sitemap.xml`.
     Do **not** add `Disallow: /equinox-erp/erp/` there while relying on `noindex`: a blocked page cannot show its noindex.
- **Recommendation: move to a custom domain** (e.g. `storiesrealty.in`, which matches `hello@storiesrealty.in`; confirm
  ownership). It gives a real root `robots.txt` (with explicit `Allow` for `Googlebot`, `Bingbot`, `OAI-SearchBot`,
  `GPTBot`, `ChatGPT-User`, `PerplexityBot`, `ClaudeBot`, `Claude-SearchBot`, `Google-Extended`, `Applebot-Extended`, and the
  `Sitemap:` line), root `/llms.txt` where agents look first, a Domain property in GSC, and brand-consistent URLs for
  citations. Before cutover, move the ERP demo to its own repository (otherwise it moves to `storiesrealty.in/erp/`).
  GitHub Pages then 301-redirects the github.io URLs to the domain. Because `/equinox-erp/` is a path, GSC's Change of
  Address tool does not apply; the 301s plus updated canonicals and a resubmitted sitemap carry the move. `SITE_URL` in
  `build.mjs` is the only code change.

### 2.4 AEO and GEO content patterns

| Pattern | Today | Action |
|---|---|---|
| Entity definition near the top ("STORIES Realty is…") | Hero lead starts "India's premium real estate professional services firm…" with no subject; no sentence names the brand, the category and the place together | Rewrite the hero lead to open with the definition (§ 4.1). Repeat a one-line version as the first sentence of `#about`. |
| Answer-first Q&A | Six FAQs, each answer leads with the answer ("Yes.", "Against agreed monthly targets…") | Good. Mark up exactly (FAQPage). Note: Google shows FAQ rich results only for government and health sites since 2023, so the value is AEO/GEO extraction and Bing, not a SERP feature. |
| Quotable fact statements | Figures sit in a marquee as fragments ("₹100 Cr / Monthly streak, 4 months") | Add a static "STORIES Realty at a glance" list of full sentences with figures (§ 4.1), visible, not in the marquee. |
| Consistent NAP | Name consistent; address only on the home contact card; ₹ missing on hero stat | Footer `<address>` on all pages; fix ₹. |
| Dates and freshness | None site-level | Footer "Updated" `<time>`; `dateModified` in WebPage; sitemap `lastmod`; keep case years in `<time datetime>` (already). |
| Author / organization signals | Founder block with bio and quote; team with titles; legal entity in footer | `Person` for the founder, `employee` for the CxOs, `legalName`; link the founder name to `#about`. `sameAs` must wait for real LinkedIn/Instagram URLs (CONTENT issue 7). |
| "Not a brokerage" disambiguation | Removed with the 7th FAQ in v3 | Client option: restoring "Are you a brokerage? No…" helps answer engines classify the firm (it is why the schema type is `ProfessionalService`, not `RealEstateAgent`). Not required by this plan. |

### 2.5 Agentic readiness

- **Actions.** `tel:+919108877007`, `mailto:hello@storiesrealty.in` and `https://wa.me/919108877007?text=…` links exist in the
  FAQ, contact card, quick actions, footer and FAB. Good. Keep one canonical WhatsApp URL form.
- **Form.** Every control has a `<label for>`; `autocomplete` is set for `name`, `organization`, `tel`, `email`; `required`
  on name and phone; `action="mailto:…"` gives a no-JS path; the JS path builds a WhatsApp message. Add
  `aria-describedby` from each control to its `.field__error` and `aria-invalid` on error (also helps agents that read
  validation state). The quick-contact group needs `role="group"` (Lighthouse fail).
- **Nothing hidden behind JS.** FAQ answers are in closed `details` (in the DOM), NRI tab panels are not `hidden` in the
  HTML, case filters show all 19 without JS, the marquee is a static list without JS. Good: protect with SEO-18.
  The case viewer's text is copied from the tiles (no unique content behind the dialog): fine.
- **Machine-readable summaries.** Add `llms.txt` and `llms-full.txt` (§ 7), generated by the build from the same partials
  so they cannot drift. `<link rel="alternate" type="text/markdown" href="llms.txt" title="llms.txt">` in the head.
- **potentialAction.** Valid and useful: `ReadAction` on each WebPage, a `CommunicateAction` (WhatsApp) on the
  organization. Do **not** add `SearchAction` (the site has no search). WebMCP (`navigator.modelContext`) is too early to
  ship; revisit in 2027.

### 2.6 The ERP demo at `/erp/`

`https://buckleson.github.io/equinox-erp/erp/` is a mock ERP ("Sterlitee ERP … for Sterlitee developments in Bengaluru")
with fake records on the same host and path prefix. It is indexable, it competes for "Sterlitee" (a real STORIES mandate,
Sterlitee Regal Park) and "real estate … Bengaluru", and its mock data can be crawled into answer engines. Recommend
`noindex, nofollow` (exact change in § 8) and, before any custom-domain move, a separate repository for it.

---

## 3. Cannibalisation map

| Page | Primary intent | Keyword cluster (owner) | Must not target |
|---|---|---|---|
| `/` home | Who the firm is and what it does: hire a real estate sales and marketing partner | real estate sales and marketing mandates; real estate professional services for developers; sales management, lead generation, channel partners, NRI sales, brand GTM, funding, CRM and collections; Bengaluru / India; founder Sudeep Swaroop; FAQs | "case studies", "sales results", "project gallery / portfolio" as headings or title terms |
| `/cases.html` | Proof: track record, results, current mandates | real estate case studies; sales results (₹360 Cr in 5 months, 221 villas, sold out, 20% at launch); live mandates 2026; project names | service-definition copy; gallery / visual terms |
| `/gallery.html` | Visual browsing of the portfolio | project gallery; portfolio; maquettes / illustrations; project types (villas, plotted, senior living, branded residences, hospitality) | outcome figures and fact lists (they belong to cases) |

**De-duplication, cases vs gallery.**
1. The gallery renders a **visual variant** of each tile: maquette (with descriptive alt), name, type/location chip and year,
   and a "Read the case" link to `cases.html#case-<slug>`. It does **not** render `.case__outcome` or `.case__more`
   (the outcome and fact list). Mechanism: the build drops any element whose `data-pages` attribute does not list the
   current page (`<p class="case__outcome" data-pages="index cases">`, `<div class="case__more" data-pages="index cases">`,
   `<a class="case__read" data-pages="index gallery">`), then strips the attribute (§ 10, WS-A builds it, WS-B marks tiles).
2. On the gallery the viewer shows the large maquette, name, status and a "Read the full case study" link
   (`.viewer__case-link`) instead of the facts list.
3. Gallery H1, lead and title use visual words only. Its canonical is **self** (its intent differs). Fallback if the client
   rejects the visual variant: keep the duplicate tiles but set the gallery to `noindex, follow` and drop it from the sitemap.

**Home `#cases` block links instead of competing.** Rename the block to the live mandates it actually shows
(Earth Aroma, Cradle of Life, Endeavour Groups, all "Live since 2026"): kicker "Current mandates", h2 "Live mandates,
2026." Lead: "Three of the seven mandates we are running now. The full track record, with results, is on the case
studies page." Each tile gets a "Read the case" link to `cases.html#case-<slug>`. Primary CTA anchor: "All 19 case studies
and sales results" (to `cases.html`); secondary: "See the project gallery" (to `gallery.html`). The home page no longer uses
the phrase "case studies" as a heading.

**Self-canonicals:** home `https://buckleson.github.io/equinox-erp/`, cases `…/cases.html`, gallery `…/gallery.html`.

---

## 4. Titles, descriptions and H1s

Every value below passes the build lint (no em/en dash, no arrow). Lengths in characters.

| Page | `<title>` | Meta description | H1 |
|---|---|---|---|
| home | `STORIES Realty | Real Estate Sales & Marketing for Developers` (61) | `STORIES Realty is a Bengaluru real estate professional services firm that runs sales and marketing mandates for developers, from pricing to collections.` (152) | `Real estate sales & marketing mandates for developers.` as a small visible line inside the h1, then the existing `Transforming projects into <em>legacy.</em>` (see 4.1) |
| cases | `Real Estate Sales Case Studies & Results | STORIES Realty` (57) | `Sales results by STORIES Realty: ₹360 Cr sold in 5 months at Amberstone, 221 villas at Natura Atavi, 20% sold at launch at Makuta, plus 7 live mandates.` (151) | `Case studies & sales results.` |
| gallery | `Project Gallery: 19 Projects as Maquettes | STORIES Realty` (58) | `A visual portfolio of 19 STORIES Realty projects drawn as architect’s maquettes: villas, plots, senior living, branded residences and hospitality.` (147) | `Project gallery.` (keep), lead below |

`og:title` = `<title>`. `og:description` home stays the hero line ("India's premium real estate professional services firm,
built to drive exponential growth and fast revenues for developers."); subpages use their description.

### 4.1 Copy changes (visible; client sign-off, mark `data-draft` until approved)

- **Home h1** (keeps the client's hero design; the pre-line is real visible text in the eyebrow position, styled small caps):
  ```html
  <h1 id="home-title" class="hero__title" data-enter><span class="hero__title-pre">Real estate sales &amp; marketing mandates for developers.</span> Transforming projects into <em>legacy.</em></h1>
  ```
  Fallback if the client refuses: keep the h1 as is; the title, description, lead and JSON-LD still carry the intent.
- **Home hero lead (entity definition, also the LCP text):** "STORIES Realty is India's premium real estate professional
  services firm, based in Bengaluru and built to drive exponential growth and fast revenues for developers. We activate
  markets and build developer brands that last."
- **Hero stat:** `₹1,000+ Cr` (add ₹).
- **"At a glance" fact list** (new, end of `#about`, a static `<ul>` of sentences; all figures already on the page):
  - STORIES Realty has enabled ₹1,000+ Cr of growth and revenues for developers each year since 2023.
  - It sustained a ₹100 Cr monthly sales streak for 4 months.
  - It works with 5,000+ active channel partners across Pune, Mumbai and Bengaluru.
  - Its NRI desk delivered ₹250 Cr of NRI revenues in 2 years, across 7 countries and 30+ USA cities, with desks in Dubai and Kuala Lumpur.
  - It has facilitated ₹365 Cr of project funding, M&A and partnerships.
  - It hires 1 in 60 applicants for its sales teams.
  - Founder and CEO Sudeep Swaroop has 20+ years in Indian real estate.
- **Cases page lead:** "Current mandates, signature cases and sales results across ultra-luxury, villas, plotted
  developments, branded residences and hospitality, including ₹360 Cr sold in 5 months at Amberstone and 221 villas at
  Natura Atavi."
- **Gallery lead (keep, approve):** "Nineteen projects, drawn as architect’s maquettes. Open any tile for the story behind it."
- **Breadcrumbs (visible, subpages):** `<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="index.html">Home</a></li><li aria-current="page">Case studies</li></ol></nav>` (gallery: "Project gallery").
- **Footer:** add `<address>` with the head-office line, `Updated <time datetime="2026-12-02">December 2026</time>`, and
  small links "Sitemap" (`sitemap.xml`) and "llms.txt".
- **Viewer title default:** `<h2 id="viewer-title" …>Project</h2>` (JS overwrites; no empty heading in HTML).
- **Testimonials:** remove `<!-- @include testimonials.html -->` from `pages/index.html` until real, approved quotes exist.

### 4.2 Head template (replace the meta block in `src/page.template.html`)

New slots: `{{canonical}}` (= `{{url}}`), `{{ogImageAlt}}`, `{{jsonld}}`, `{{css}}`, `{{vendor}}`, `{{app}}`, `{{preloads}}`.

```html
<title>{{title}}</title>
<meta name="description" content="{{description}}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<link rel="canonical" href="{{url}}">
<link rel="alternate" hreflang="en-IN" href="{{url}}">
<link rel="alternate" hreflang="x-default" href="{{url}}">
<link rel="sitemap" type="application/xml" href="sitemap.xml">
<link rel="alternate" type="text/markdown" title="llms.txt" href="llms.txt">
<meta name="page-type" content="service">
<meta name="site-kind" content="other">
<meta name="theme-color" content="#f6f5f1">
<meta property="og:site_name" content="STORIES Realty">
<meta property="og:locale" content="en_IN">
<meta property="og:type" content="website">
<meta property="og:title" content="{{title}}">
<meta property="og:description" content="{{ogDescription}}">
<meta property="og:url" content="{{url}}">
<meta property="og:image" content="https://buckleson.github.io/equinox-erp/assets/img/share.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="STORIES Realty logo on a navy background">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{{title}}">
<meta name="twitter:description" content="{{ogDescription}}">
<meta name="twitter:image" content="https://buckleson.github.io/equinox-erp/assets/img/share.jpg">
<meta name="twitter:image:alt" content="STORIES Realty logo on a navy background">
<!-- favicons unchanged -->
{{preloads}}            <!-- home: Playfair 500 + Roboto 400 only; subpages: Playfair 500 only -->
{{css}}                 <!-- <link rel="stylesheet" href="css/core.css"> + <link rel="stylesheet" href="css/<page>.css"> -->
<!-- head script unchanged except the entrance hold (§ 6.1) -->
{{vendor}}              <!-- <script defer src="js/vendor-<page>.js"> -->
{{app}}                 <!-- <script type="module" src="js/<page>.js"> -->
<script type="application/ld+json">{{jsonld}}</script>
```

`og:image:alt` must match what `share.jpg` shows (navy card with the stacked lockup, per commit `81edc00`); adjust the
wording if the image changes. `{{jsonld}}` is emitted raw (JSON, with `<` escaped as `<`), not attribute-escaped.

---

## 5. JSON-LD per page (ready to paste)

Rules: one `<script type="application/ld+json">` per page with an `@graph`; stable `@id`s under the canonical URL; every
string is copied from visible content (`docs/CONTENT.md` and the partials); nothing invented (no geo coordinates, opening
hours, founding date, ratings, prices or `sameAs`, because the site does not state them). The build should **generate**
the case and FAQ parts from the partials (WS-A) so they cannot drift; the blocks below are that output for today's
content (`dateModified` = the `UPDATED` constant in `build.mjs`). Google resolves `@id` references per page only, so each
subpage repeats a short organization node.

Type choice: `ProfessionalService` (a LocalBusiness, so the address, phone and area served are used) rather than
`RealEstateAgent`, because the firm says it is not a brokerage. Testimonials get no `Review` markup.

### 5.1 `index.html`

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ProfessionalService",
      "@id": "https://buckleson.github.io/equinox-erp/#organization",
      "name": "STORIES Realty",
      "alternateName": "STORIES",
      "legalName": "Mandala Academia Pvt Ltd",
      "description": "India's premium real estate professional services firm for developers: sales leadership, lead generation, brand GTMs, channel partners, NRI sales, hospitality brand alliances, funding and CRM.",
      "slogan": "Transforming projects into legacy.",
      "url": "https://buckleson.github.io/equinox-erp/",
      "logo": {
        "@type": "ImageObject",
        "@id": "https://buckleson.github.io/equinox-erp/#logo",
        "url": "https://buckleson.github.io/equinox-erp/assets/img/brand/stories-stacked-light.png",
        "contentUrl": "https://buckleson.github.io/equinox-erp/assets/img/brand/stories-stacked-light.png",
        "width": 814,
        "height": 735,
        "caption": "STORIES Realty"
      },
      "image": "https://buckleson.github.io/equinox-erp/assets/img/share.jpg",
      "telephone": "+91 91088 77007",
      "email": "hello@storiesrealty.in",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "L-148, 5th Main Rd, Sector 6, HSR Layout",
        "addressLocality": "Bengaluru",
        "addressRegion": "Karnataka",
        "postalCode": "560102",
        "addressCountry": "IN"
      },
      "areaServed": [
        {
          "@type": "Country",
          "name": "India"
        },
        {
          "@type": "City",
          "name": "Bengaluru"
        },
        {
          "@type": "City",
          "name": "Chennai"
        },
        {
          "@type": "City",
          "name": "Pune"
        },
        {
          "@type": "City",
          "name": "Hyderabad"
        },
        {
          "@type": "Country",
          "name": "United States"
        },
        {
          "@type": "Country",
          "name": "United Arab Emirates"
        },
        {
          "@type": "Country",
          "name": "United Kingdom"
        },
        {
          "@type": "Country",
          "name": "Canada"
        },
        {
          "@type": "Country",
          "name": "Malaysia"
        },
        {
          "@type": "Country",
          "name": "Singapore"
        },
        {
          "@type": "Country",
          "name": "Australia"
        }
      ],
      "founder": {
        "@id": "https://buckleson.github.io/equinox-erp/#founder"
      },
      "employee": [
        {
          "@id": "https://buckleson.github.io/equinox-erp/#founder"
        },
        {
          "@type": "Person",
          "name": "Arnab B",
          "jobTitle": "Co-founder: Land, Finance, CPs"
        },
        {
          "@type": "Person",
          "name": "Kruthi I G",
          "jobTitle": "HR, Recruitment, Training"
        },
        {
          "@type": "Person",
          "name": "Sudhir Padhy",
          "jobTitle": "Director Projects, PMC"
        },
        {
          "@type": "Person",
          "name": "Devaki S",
          "jobTitle": "Recruitment Manager"
        }
      ],
      "knowsAbout": [
        "Real estate sales management",
        "Real estate pricing strategy",
        "Brand go-to-market for real estate",
        "Real estate lead generation",
        "Channel partner networks",
        "NRI real estate sales",
        "Branded residences",
        "Hospitality brand alliances",
        "Real estate project funding",
        "Mergers and acquisitions",
        "Real estate CRM and collections"
      ],
      "contactPoint": [
        {
          "@type": "ContactPoint",
          "contactType": "sales",
          "telephone": "+91 91088 77007",
          "email": "hello@storiesrealty.in",
          "areaServed": "IN",
          "availableLanguage": [
            "en"
          ]
        },
        {
          "@type": "ContactPoint",
          "contactType": "sales",
          "name": "WhatsApp",
          "url": "https://wa.me/919108877007",
          "telephone": "+91 91088 77007",
          "availableLanguage": [
            "en"
          ]
        }
      ],
      "location": [
        {
          "@type": "Place",
          "name": "Head office, Bengaluru",
          "address": {
            "@type": "PostalAddress",
            "streetAddress": "L-148, 5th Main Rd, Sector 6, HSR Layout",
            "addressLocality": "Bengaluru",
            "addressRegion": "Karnataka",
            "postalCode": "560102",
            "addressCountry": "IN"
          }
        },
        {
          "@type": "Place",
          "name": "Dubai desk",
          "address": {
            "@type": "PostalAddress",
            "streetAddress": "Lake City Tower, near DMCC Metro, Jumeirah Lakes Towers",
            "addressLocality": "Dubai",
            "addressCountry": "AE"
          }
        },
        {
          "@type": "Place",
          "name": "Kuala Lumpur desk",
          "address": {
            "@type": "PostalAddress",
            "streetAddress": "Sentral Suites, Brickfields; 3 Towers, Ampang",
            "addressLocality": "Kuala Lumpur",
            "addressCountry": "MY"
          }
        }
      ],
      "hasOfferCatalog": {
        "@type": "OfferCatalog",
        "name": "Service delivery pillars",
        "itemListElement": [
          {
            "@type": "Offer",
            "itemOffered": {
              "@type": "Service",
              "name": "Sales management, high performance",
              "description": "Product development, pricing strategy, benchmarking, phased price appreciation and a sales roadmap built around your project's positioning.",
              "provider": {
                "@id": "https://buckleson.github.io/equinox-erp/#organization"
              }
            }
          },
          {
            "@type": "Offer",
            "itemOffered": {
              "@type": "Service",
              "name": "Brand GTMs, CX & storytelling",
              "description": "Distinctive real estate brands that earn trust and a strong online trust score, build recognition and hold long-term value. Launches are coordinated and synchronised.",
              "provider": {
                "@id": "https://buckleson.github.io/equinox-erp/#organization"
              }
            }
          },
          {
            "@type": "Offer",
            "itemOffered": {
              "@type": "Service",
              "name": "LeadGen & 360° marketing",
              "description": "We find the right audience and build a compelling market identity using data and advanced technology. We never stop until CPLs improve.",
              "provider": {
                "@id": "https://buckleson.github.io/equinox-erp/#organization"
              }
            }
          },
          {
            "@type": "Offer",
            "itemOffered": {
              "@type": "Service",
              "name": "NRI relations",
              "description": "Three months to prepare, one month to execute. Focused campaigns and roadshows build NRI trust across 7 countries.",
              "provider": {
                "@id": "https://buckleson.github.io/equinox-erp/#organization"
              }
            }
          },
          {
            "@type": "Offer",
            "itemOffered": {
              "@type": "Service",
              "name": "Pure high-performance consulting & strategy",
              "description": "Even without a mandate, we are the developer's best friend. We structure, strategise, recruit, train, coach, monitor and run high-performance sales.",
              "provider": {
                "@id": "https://buckleson.github.io/equinox-erp/#organization"
              }
            }
          },
          {
            "@type": "Offer",
            "itemOffered": {
              "@type": "Service",
              "name": "Funding facilitation",
              "description": "We connect developers with the right financial partners, investors and funding structures to support delivery, and we handle M&A and strategic partnerships.",
              "provider": {
                "@id": "https://buckleson.github.io/equinox-erp/#organization"
              }
            }
          },
          {
            "@type": "Offer",
            "itemOffered": {
              "@type": "Service",
              "name": "Hospitality & brand partnerships",
              "description": "We broker collaborations with leading hospitality and lifestyle brands that add value and prestige to your project.",
              "provider": {
                "@id": "https://buckleson.github.io/equinox-erp/#organization"
              }
            }
          },
          {
            "@type": "Offer",
            "itemOffered": {
              "@type": "Service",
              "name": "Property, asset & CRM management",
              "description": "45,000 guests, 18 resorts and 21+ OTAs, all managed on simple tech with SOP-trained teams and 5-star reviews. A dedicated CRM desk handles bank APFs and collections.",
              "provider": {
                "@id": "https://buckleson.github.io/equinox-erp/#organization"
              }
            }
          },
          {
            "@type": "Offer",
            "itemOffered": {
              "@type": "Service",
              "name": "Channel partner network",
              "description": "Access to 5,000+ active channel partners across Pune, Mumbai and Bengaluru, driving real footfall to your project.",
              "provider": {
                "@id": "https://buckleson.github.io/equinox-erp/#organization"
              }
            }
          }
        ]
      },
      "potentialAction": {
        "@type": "CommunicateAction",
        "name": "Message STORIES Realty on WhatsApp",
        "target": "https://wa.me/919108877007"
      }
    },
    {
      "@type": "Person",
      "@id": "https://buckleson.github.io/equinox-erp/#founder",
      "name": "Sudeep Swaroop",
      "jobTitle": "Mentor, CEO & Founder",
      "worksFor": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      },
      "url": "https://buckleson.github.io/equinox-erp/#about",
      "description": "Sudeep has spent over 20 years working in India's most dynamic real estate markets. He founded STORIES to redefine what a professional strategic services firm could be. He is a strategist, part storyteller and part builder, and he leads mandates across Bengaluru, Chennai, Pune and international NRI corridors.",
      "knowsAbout": [
        "Real estate positioning",
        "Real estate sales leadership",
        "NRI sales"
      ]
    },
    {
      "@type": "WebSite",
      "@id": "https://buckleson.github.io/equinox-erp/#website",
      "url": "https://buckleson.github.io/equinox-erp/",
      "name": "STORIES Realty",
      "inLanguage": "en-IN",
      "publisher": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      }
    },
    {
      "@type": "WebPage",
      "@id": "https://buckleson.github.io/equinox-erp/#webpage",
      "url": "https://buckleson.github.io/equinox-erp/",
      "name": "STORIES Realty | Real Estate Sales & Marketing for Developers",
      "description": "STORIES Realty is a Bengaluru real estate professional services firm that runs sales and marketing mandates for developers, from pricing to collections.",
      "inLanguage": "en-IN",
      "isPartOf": {
        "@id": "https://buckleson.github.io/equinox-erp/#website"
      },
      "about": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      },
      "publisher": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      },
      "dateModified": "2026-12-02",
      "primaryImageOfPage": {
        "@type": "ImageObject",
        "url": "https://buckleson.github.io/equinox-erp/assets/img/share.jpg",
        "width": 1200,
        "height": 630
      },
      "potentialAction": {
        "@type": "ReadAction",
        "target": [
          "https://buckleson.github.io/equinox-erp/"
        ]
      },
      "mainEntity": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      }
    },
    {
      "@type": "FAQPage",
      "@id": "https://buckleson.github.io/equinox-erp/#faq",
      "url": "https://buckleson.github.io/equinox-erp/#faq",
      "isPartOf": {
        "@id": "https://buckleson.github.io/equinox-erp/#webpage"
      },
      "inLanguage": "en-IN",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "What does a STORIES mandate include?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "A full mandate covers positioning, pricing and the sales roadmap, brand GTM and lead generation, salesforce hiring and coaching, channel partner and NRI activation, and CRM with stage-wise collections. We take ownership of monthly revenue targets agreed with you."
          }
        },
        {
          "@type": "Question",
          "name": "Can you work with us without an exclusive mandate?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Yes. Without a mandate, we are still the developer's best friend. We structure, strategise, recruit and train your in-house teams, then coach and monitor them to high performance."
          }
        },
        {
          "@type": "Question",
          "name": "Which cities and project types do you cover?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "We cover Bengaluru, Chennai, Pune, Hyderabad and more than 10 geographies in India, plus NRI markets in the USA, UAE, UK, Canada, Malaysia, Singapore and Australia. Our work spans apartments, villas, plotted developments, senior living, branded residences and hospitality."
          }
        },
        {
          "@type": "Question",
          "name": "How do you track performance?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Against agreed monthly targets, with transparent dashboards for leads, CPLs, site visits, bookings and collections. You always know where your revenue stands."
          }
        },
        {
          "@type": "Question",
          "name": "Can you bring a hotel brand to our project?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Yes. We facilitate alliances with Taj/IHCL, Marriott, Hyatt, Wyndham, Radisson and 300+ brands for branded residences, sale-and-leaseback, fractionals and managed hospitality."
          }
        },
        {
          "@type": "Question",
          "name": "Do you help raise funding?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Yes. We connect developers with financial partners and investors for structured debt, equity and M&A. Our recent facilitations total ₹365 Cr."
          }
        }
      ]
    }
  ]
}
```

### 5.2 `cases.html`

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ProfessionalService",
      "@id": "https://buckleson.github.io/equinox-erp/#organization",
      "name": "STORIES Realty",
      "url": "https://buckleson.github.io/equinox-erp/",
      "logo": {
        "@type": "ImageObject",
        "@id": "https://buckleson.github.io/equinox-erp/#logo",
        "url": "https://buckleson.github.io/equinox-erp/assets/img/brand/stories-stacked-light.png",
        "contentUrl": "https://buckleson.github.io/equinox-erp/assets/img/brand/stories-stacked-light.png",
        "width": 814,
        "height": 735,
        "caption": "STORIES Realty"
      },
      "telephone": "+91 91088 77007",
      "email": "hello@storiesrealty.in",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "L-148, 5th Main Rd, Sector 6, HSR Layout",
        "addressLocality": "Bengaluru",
        "addressRegion": "Karnataka",
        "postalCode": "560102",
        "addressCountry": "IN"
      }
    },
    {
      "@type": "WebSite",
      "@id": "https://buckleson.github.io/equinox-erp/#website",
      "url": "https://buckleson.github.io/equinox-erp/",
      "name": "STORIES Realty",
      "inLanguage": "en-IN",
      "publisher": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      }
    },
    {
      "@type": "CollectionPage",
      "@id": "https://buckleson.github.io/equinox-erp/cases.html#webpage",
      "url": "https://buckleson.github.io/equinox-erp/cases.html",
      "name": "Real Estate Sales Case Studies & Results | STORIES Realty",
      "description": "Sales results by STORIES Realty: ₹360 Cr sold in 5 months at Amberstone, 221 villas at Natura Atavi, 20% sold at launch at Makuta, plus 7 live mandates.",
      "inLanguage": "en-IN",
      "isPartOf": {
        "@id": "https://buckleson.github.io/equinox-erp/#website"
      },
      "about": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      },
      "publisher": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      },
      "dateModified": "2026-12-02",
      "primaryImageOfPage": {
        "@type": "ImageObject",
        "url": "https://buckleson.github.io/equinox-erp/assets/img/share.jpg",
        "width": 1200,
        "height": 630
      },
      "potentialAction": {
        "@type": "ReadAction",
        "target": [
          "https://buckleson.github.io/equinox-erp/cases.html"
        ]
      },
      "breadcrumb": {
        "@id": "https://buckleson.github.io/equinox-erp/cases.html#breadcrumb"
      },
      "mainEntity": {
        "@id": "https://buckleson.github.io/equinox-erp/cases.html#projects"
      }
    },
    {
      "@type": "BreadcrumbList",
      "@id": "https://buckleson.github.io/equinox-erp/cases.html#breadcrumb",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": "https://buckleson.github.io/equinox-erp/"
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Case studies",
          "item": "https://buckleson.github.io/equinox-erp/cases.html"
        }
      ]
    },
    {
      "@type": "ItemList",
      "@id": "https://buckleson.github.io/equinox-erp/cases.html#projects",
      "name": "Case studies, mandates and sales results",
      "numberOfItems": 19,
      "itemListOrder": "https://schema.org/ItemListUnordered",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-amberstone",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-amberstone",
            "name": "Amberstone",
            "genre": "Signature case",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "headline": "₹360 Cr in 5 months",
            "description": "Delivered a blitz of ₹360 Cr in sales in 5 months. Built and scaled the SMC team. Helped establish award-winning brand positioning.",
            "temporalCoverage": "2025"
          }
        },
        {
          "@type": "ListItem",
          "position": 2,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-taj-skyview",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-taj-skyview",
            "name": "Taj Skyview",
            "genre": "Signature case",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Facilitated the branded residence concept. Created the positioning strategy. Developed the luxury customer journey and monitored sales.",
            "temporalCoverage": "2024"
          }
        },
        {
          "@type": "ListItem",
          "position": 3,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-lamborghini-residences",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-lamborghini-residences",
            "name": "Lamborghini Residences",
            "genre": "Signature case",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Marketed ultra-luxury inventory. Strong pre-launch traction.",
            "temporalCoverage": "2024"
          }
        },
        {
          "@type": "ListItem",
          "position": 4,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-geethanjali-urban-x",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-geethanjali-urban-x",
            "name": "Geethanjali Urban X",
            "genre": "Sales result",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "headline": "Sold out",
            "description": "140 villas and Block A’s 60 apartments sold out. Developed the luxury customer journey and monitored sales."
          }
        },
        {
          "@type": "ListItem",
          "position": 5,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-natura",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-natura",
            "name": "Natura",
            "genre": "Sales result",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "headline": "221 villas",
            "description": "221 villas sold through at Natura Atavi. With a team of just 6."
          }
        },
        {
          "@type": "ListItem",
          "position": 6,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-makuta",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-makuta",
            "name": "Makuta",
            "genre": "Sales result",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "headline": "20% at launch",
            "description": "Sold 20% of inventory at launch. Developed the entire experience centre."
          }
        },
        {
          "@type": "ListItem",
          "position": 7,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-sterlitee-regal-park",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-sterlitee-regal-park",
            "name": "Sterlitee Regal Park",
            "genre": "Current mandate",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Exclusive sales & marketing mandate. Villa project, Electronic City.",
            "temporalCoverage": "2026/.."
          }
        },
        {
          "@type": "ListItem",
          "position": 8,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-cradle-of-life",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-cradle-of-life",
            "name": "Cradle of Life",
            "genre": "Current mandate",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Senior living, Talegaon, Pune. Sales SOP, training & NRI campaigns.",
            "temporalCoverage": "2026/.."
          }
        },
        {
          "@type": "ListItem",
          "position": 9,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-endeavour-groups",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-endeavour-groups",
            "name": "Endeavour Groups",
            "genre": "Current mandate",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Sales & marketing mandate, Endeavour Evara. Electronic City Phase I, Bengaluru.",
            "temporalCoverage": "2026/.."
          }
        },
        {
          "@type": "ListItem",
          "position": 10,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-earth-aroma",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-earth-aroma",
            "name": "Earth Aroma",
            "genre": "Current mandate",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Villa plots. Sales & marketing mandate.",
            "temporalCoverage": "2026/.."
          }
        },
        {
          "@type": "ListItem",
          "position": 11,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-swasya-living",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-swasya-living",
            "name": "Swasya Living",
            "genre": "Current mandate",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Sales & funding support.",
            "temporalCoverage": "2026/.."
          }
        },
        {
          "@type": "ListItem",
          "position": 12,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-sanghavi-eshan",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-sanghavi-eshan",
            "name": "Sanghavi Eshan",
            "genre": "Current mandate",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Sales & marketing mandate.",
            "temporalCoverage": "2026/.."
          }
        },
        {
          "@type": "ListItem",
          "position": 13,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-pura-vida-villas",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-pura-vida-villas",
            "name": "Pura Vida Villas",
            "genre": "Current mandate",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Villa project. Sales & marketing mandate.",
            "temporalCoverage": "2026/.."
          }
        },
        {
          "@type": "ListItem",
          "position": 14,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-vibez-estates",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-vibez-estates",
            "name": "Vibez Estates",
            "genre": "Sales result",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Managed sales & growth. 3 projects launched in quick succession.",
            "temporalCoverage": "2024"
          }
        },
        {
          "@type": "ListItem",
          "position": 15,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-lifestyle-housing",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-lifestyle-housing",
            "name": "Lifestyle Housing",
            "genre": "Sales result",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Created the positioning strategy. Developed the luxury customer journey and monitored sales.",
            "temporalCoverage": "2024"
          }
        },
        {
          "@type": "ListItem",
          "position": 16,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-homebee-stays",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-homebee-stays",
            "name": "HomeBee Stays",
            "genre": "Signature case",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Hospitality & property management brand. 45,000 guests across 18 resorts.",
            "temporalCoverage": "2022"
          }
        },
        {
          "@type": "ListItem",
          "position": 17,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-elements",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-elements",
            "name": "Elements",
            "genre": "Sales result",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Helped establish award-winning brand positioning.",
            "temporalCoverage": "2025"
          }
        },
        {
          "@type": "ListItem",
          "position": 18,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-olympia-group",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-olympia-group",
            "name": "Olympia Group",
            "genre": "Signature case",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Helped establish award-winning brand positioning.",
            "temporalCoverage": "2008"
          }
        },
        {
          "@type": "ListItem",
          "position": 19,
          "item": {
            "@type": "CreativeWork",
            "@id": "https://buckleson.github.io/equinox-erp/cases.html#case-artha-axiom",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-artha-axiom",
            "name": "Artha & Axiom",
            "genre": "Signature case",
            "creator": {
              "@id": "https://buckleson.github.io/equinox-erp/#organization"
            },
            "description": "Created the positioning strategy. Developed the luxury customer journey and monitored sales.",
            "temporalCoverage": "2014"
          }
        }
      ]
    }
  ]
}
```

### 5.3 `gallery.html`

The maquettes are illustrations of project types (9 SVGs shared by 16 tiles; 3 legacy tiles have none), so the
`ImageObject`s describe them as such and list the projects that use each one. When real photos land in the photo slots,
switch each project to its own photo `ImageObject`.

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ProfessionalService",
      "@id": "https://buckleson.github.io/equinox-erp/#organization",
      "name": "STORIES Realty",
      "url": "https://buckleson.github.io/equinox-erp/",
      "logo": {
        "@type": "ImageObject",
        "@id": "https://buckleson.github.io/equinox-erp/#logo",
        "url": "https://buckleson.github.io/equinox-erp/assets/img/brand/stories-stacked-light.png",
        "contentUrl": "https://buckleson.github.io/equinox-erp/assets/img/brand/stories-stacked-light.png",
        "width": 814,
        "height": 735,
        "caption": "STORIES Realty"
      },
      "telephone": "+91 91088 77007",
      "email": "hello@storiesrealty.in",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "L-148, 5th Main Rd, Sector 6, HSR Layout",
        "addressLocality": "Bengaluru",
        "addressRegion": "Karnataka",
        "postalCode": "560102",
        "addressCountry": "IN"
      }
    },
    {
      "@type": "WebSite",
      "@id": "https://buckleson.github.io/equinox-erp/#website",
      "url": "https://buckleson.github.io/equinox-erp/",
      "name": "STORIES Realty",
      "inLanguage": "en-IN",
      "publisher": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      }
    },
    {
      "@type": "ImageGallery",
      "@id": "https://buckleson.github.io/equinox-erp/gallery.html#webpage",
      "url": "https://buckleson.github.io/equinox-erp/gallery.html",
      "name": "Project Gallery: 19 Projects as Maquettes | STORIES Realty",
      "description": "A visual portfolio of 19 STORIES Realty projects drawn as architect’s maquettes: villas, plots, senior living, branded residences and hospitality.",
      "inLanguage": "en-IN",
      "isPartOf": {
        "@id": "https://buckleson.github.io/equinox-erp/#website"
      },
      "about": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      },
      "publisher": {
        "@id": "https://buckleson.github.io/equinox-erp/#organization"
      },
      "dateModified": "2026-12-02",
      "primaryImageOfPage": {
        "@type": "ImageObject",
        "url": "https://buckleson.github.io/equinox-erp/assets/img/share.jpg",
        "width": 1200,
        "height": 630
      },
      "potentialAction": {
        "@type": "ReadAction",
        "target": [
          "https://buckleson.github.io/equinox-erp/gallery.html"
        ]
      },
      "breadcrumb": {
        "@id": "https://buckleson.github.io/equinox-erp/gallery.html#breadcrumb"
      },
      "associatedMedia": [
        {
          "@type": "ImageObject",
          "contentUrl": "https://buckleson.github.io/equinox-erp/assets/figures/type-desk.svg",
          "encodingFormat": "image/svg+xml",
          "width": 480,
          "height": 360,
          "caption": "An architect’s presentation table: a drawing board with a site plan, a scale ruler, rolled drawings and pegs.",
          "description": "Illustration used for: Amberstone, Endeavour Groups, Swasya Living, Sanghavi Eshan, Vibez Estates, Lifestyle Housing.",
          "creditText": "STORIES Realty",
          "copyrightHolder": {
            "@id": "https://buckleson.github.io/equinox-erp/#organization"
          }
        },
        {
          "@type": "ImageObject",
          "contentUrl": "https://buckleson.github.io/equinox-erp/assets/figures/type-branded.svg",
          "encodingFormat": "image/svg+xml",
          "width": 480,
          "height": 360,
          "caption": "Architect’s maquette of a slim tower on a podium with a porte-cochere canopy and a crown of fins.",
          "description": "Illustration used for: Taj Skyview, Lamborghini Residences.",
          "creditText": "STORIES Realty",
          "copyrightHolder": {
            "@id": "https://buckleson.github.io/equinox-erp/#organization"
          }
        },
        {
          "@type": "ImageObject",
          "contentUrl": "https://buckleson.github.io/equinox-erp/assets/figures/type-villa.svg",
          "encodingFormat": "image/svg+xml",
          "width": 480,
          "height": 360,
          "caption": "Architect’s maquette of three two-storey villas with a pool, a pergola, garden walls and trees.",
          "description": "Illustration used for: Geethanjali Urban X, Natura, Sterlitee Regal Park, Pura Vida Villas.",
          "creditText": "STORIES Realty",
          "copyrightHolder": {
            "@id": "https://buckleson.github.io/equinox-erp/#organization"
          }
        },
        {
          "@type": "ImageObject",
          "contentUrl": "https://buckleson.github.io/equinox-erp/assets/figures/type-pavilion.svg",
          "encodingFormat": "image/svg+xml",
          "width": 480,
          "height": 360,
          "caption": "Architect’s maquette of an experience-centre pavilion: a glass box under a roof overhang with a model table inside.",
          "description": "Illustration used for: Makuta.",
          "creditText": "STORIES Realty",
          "copyrightHolder": {
            "@id": "https://buckleson.github.io/equinox-erp/#organization"
          }
        },
        {
          "@type": "ImageObject",
          "contentUrl": "https://buckleson.github.io/equinox-erp/assets/figures/type-senior.svg",
          "encodingFormat": "image/svg+xml",
          "width": 480,
          "height": 360,
          "caption": "Architect’s maquette of a low-rise courtyard block with a ramp, benches and a garden.",
          "description": "Illustration used for: Cradle of Life.",
          "creditText": "STORIES Realty",
          "copyrightHolder": {
            "@id": "https://buckleson.github.io/equinox-erp/#organization"
          }
        },
        {
          "@type": "ImageObject",
          "contentUrl": "https://buckleson.github.io/equinox-erp/assets/figures/type-plots.svg",
          "encodingFormat": "image/svg+xml",
          "width": 480,
          "height": 360,
          "caption": "Architect’s maquette of a plotted layout with a road loop, an entrance arch, corner pegs and trees.",
          "description": "Illustration used for: Earth Aroma.",
          "creditText": "STORIES Realty",
          "copyrightHolder": {
            "@id": "https://buckleson.github.io/equinox-erp/#organization"
          }
        },
        {
          "@type": "ImageObject",
          "contentUrl": "https://buckleson.github.io/equinox-erp/assets/figures/type-resort.svg",
          "encodingFormat": "image/svg+xml",
          "width": 480,
          "height": 360,
          "caption": "Architect’s maquette of cottages around a pool with a deck and palms.",
          "description": "Illustration used for: HomeBee Stays.",
          "creditText": "STORIES Realty",
          "copyrightHolder": {
            "@id": "https://buckleson.github.io/equinox-erp/#organization"
          }
        }
      ],
      "mainEntity": {
        "@type": "ItemList",
        "@id": "https://buckleson.github.io/equinox-erp/gallery.html#projects",
        "numberOfItems": 19,
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Amberstone",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-amberstone"
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "Taj Skyview",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-taj-skyview"
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": "Lamborghini Residences",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-lamborghini-residences"
          },
          {
            "@type": "ListItem",
            "position": 4,
            "name": "Geethanjali Urban X",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-geethanjali-urban-x"
          },
          {
            "@type": "ListItem",
            "position": 5,
            "name": "Natura",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-natura"
          },
          {
            "@type": "ListItem",
            "position": 6,
            "name": "Makuta",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-makuta"
          },
          {
            "@type": "ListItem",
            "position": 7,
            "name": "Sterlitee Regal Park",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-sterlitee-regal-park"
          },
          {
            "@type": "ListItem",
            "position": 8,
            "name": "Cradle of Life",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-cradle-of-life"
          },
          {
            "@type": "ListItem",
            "position": 9,
            "name": "Endeavour Groups",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-endeavour-groups"
          },
          {
            "@type": "ListItem",
            "position": 10,
            "name": "Earth Aroma",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-earth-aroma"
          },
          {
            "@type": "ListItem",
            "position": 11,
            "name": "Swasya Living",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-swasya-living"
          },
          {
            "@type": "ListItem",
            "position": 12,
            "name": "Sanghavi Eshan",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-sanghavi-eshan"
          },
          {
            "@type": "ListItem",
            "position": 13,
            "name": "Pura Vida Villas",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-pura-vida-villas"
          },
          {
            "@type": "ListItem",
            "position": 14,
            "name": "Vibez Estates",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-vibez-estates"
          },
          {
            "@type": "ListItem",
            "position": 15,
            "name": "Lifestyle Housing",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-lifestyle-housing"
          },
          {
            "@type": "ListItem",
            "position": 16,
            "name": "HomeBee Stays",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-homebee-stays"
          },
          {
            "@type": "ListItem",
            "position": 17,
            "name": "Elements",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-elements"
          },
          {
            "@type": "ListItem",
            "position": 18,
            "name": "Olympia Group",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-olympia-group"
          },
          {
            "@type": "ListItem",
            "position": 19,
            "name": "Artha & Axiom",
            "url": "https://buckleson.github.io/equinox-erp/cases.html#case-artha-axiom"
          }
        ]
      }
    },
    {
      "@type": "BreadcrumbList",
      "@id": "https://buckleson.github.io/equinox-erp/gallery.html#breadcrumb",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": "https://buckleson.github.io/equinox-erp/"
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Project gallery",
          "item": "https://buckleson.github.io/equinox-erp/gallery.html"
        }
      ]
    }
  ]
}
```

Validation: Schema.org validator (0 errors, 0 warnings that matter) and Google Rich Results Test (Breadcrumb detected
on subpages; FAQ parsed on home; Organization/LocalBusiness parsed). Both are part of the acceptance in § 11.

---

## 6. Performance plan (target: 95+ mobile and desktop on all three pages)

Expected impacts are for mobile, Pages-like server, against the § 1 baseline. Existing contracts stay: no-JS readable,
reduced motion (authored HTML is the end state), ROB tests (vendor blocked = static, complete page), sloplint, CLS ≤ 0.05.

| # | Change | Pages | Expected impact |
|---|---|---|---|
| 6.1 | Hero entrance no longer hides LCP text | home | LCP 4.3 to 5.1 s → ~2.0 to 2.4 s; desktop render delay 2.2 s → ~0. **+15 to 20** |
| 6.2 | Idle-until-urgent module init, lazy mandate figure, ScrollTrigger batching | home | TBT 830 to 1,670 ms → ≤ 200 ms; DOM 3,195 → ~1,200; HTML 43 → ~22 KB gz. **+15 to 25** |
| 6.3 | Per-page JS: vendor and app bundles | all | home vendor 63.5 → 48.6 KB gz; cases/gallery vendor 60.5 KB gz and app −8 to −10 KB gz; unused JS −40 to −60 KB. **+1 to 3** |
| 6.4 | Per-page CSS + safe minify | all | render-blocking 40 KB gz → ~22 KB (subpages) / ~33 KB (home); unused CSS −100 KB on subpages; FCP −150 to −300 ms. **+2 to 4** |
| 6.5 | Font preloads: 2, not 4; metric-matched fallbacks | all | ~45 KB fewer early bytes competing with CSS; CLS stays 0 under swap. **+1 to 2** |
| 6.6 | LCP image eager + `fetchpriority="high"` on cases/gallery | cases, gallery | LCP 3.2 to 3.3 s → ~1.8 to 2.2 s. **92 to 93 → 97 to 100** |
| 6.7 | Image derivatives, one logo per page, star fix | all | −50 to −70 KB per page; fixes the broken hero star |
| 6.8 | Accessibility fixes | home | A11y 93 / 97 → 100 |
| 6.9 | Caching (out of scope on github.io) | all | none on Pages; see note |
| 6.10 | Contingency: inline critical CSS on home | home | only if home mobile < 95 after 6.1 to 6.5; FCP/LCP −200 to −400 ms |

Predicted result: home mobile ~94 to 97, desktop 99 to 100; cases and gallery 97 to 100 both form factors.
(Score model: LCP ≤ 2.3 s ≈ 0.92, TBT ≤ 150 ms ≈ 0.94, CLS 0, FCP ~1.0 s, SI ~2 s → ~95 to 96.)

### 6.1 Hero LCP (WS-C: `css/base.css`, `css/sections/hero.css`, `js/sections/hero.js`)

- Remove the opacity hold from the hero copy: `html.js.enter [data-enter] { opacity: 0 }` must not match `.hero__title`,
  `.hero__lead`, `.hero__card` or `.hero__stages` (anything above the fold that can be the LCP candidate). Keep the hold
  only for small, non-LCP parts (tagline, CTA row) if wanted.
- Replace the JS/SplitText entrance with a **CSS-only** entrance under `html.motion-ok` (or the head-script `.enter` class):
  `@keyframes hero-rise { from { transform: translateY(12px) } }` on the copy, staggered with `animation-delay`, transform
  only, no opacity, no line masks. It starts at first paint, so the text paints immediately and LCP is not tied to JS.
- `hero.js` keeps the ticker, the count-up (authored final text, so no layout or LCP change), the scroll-out parallax, and
  dispatches `stories:hero-entered` on `animationend` or at once. SplitText is no longer used by the hero.
- Reduced motion and no-JS: unchanged end state (the CSS animation is inside the motion-ok condition).

### 6.2 Main-thread work on home (WS-C: `js/main.js`, `js/core/motion.js`, `js/core/figure.js`, `js/sections/mandate.js`, `src/partials/figures/mandate.html`)

- **Idle-until-urgent boot.** `main.js` starts `nav`, `hero`, `fab` immediately; every other `[data-module]` starts when its
  root comes within one viewport (`IntersectionObserver`, `rootMargin: '100% 0px'`) or on idle (`requestIdleCallback`,
  timeout 2 s), whichever is first, yielding between modules (`scheduler.yield()` where available, else `setTimeout 0`).
  `html[data-ready]` is set when all modules on the page have started (tests wait on it; keep the attribute's meaning, add
  a 4 s idle fallback so tests do not wait for scrolling).
- **ScrollTrigger hygiene.** `ScrollTrigger.config({ ignoreMobileResize: true, autoRefreshEvents: 'visibilitychange,DOMContentLoaded,load' })`;
  create triggers inside one `gsap.context` per module; use `ScrollTrigger.batch` for `motion.rise` groups; call
  `ScrollTrigger.refresh()` once after the first idle batch, not per module. Read layout (`getBoundingClientRect`) before
  any `gsap.set` in the same frame (the 260 ms forced reflow in gsap core is triggered by interleaved reads and writes).
- **Lazy mandate figure.** Move the 118 KB inline SVG to `assets/figures/mandate.svg`. The partial ships a static
  `<img src="assets/figures/mandate.svg" width="640" height="560" alt="…" loading="lazy">` (no-JS and reduced motion see the
  finished figure, same as today's end state). Near the viewport, `figure.js` fetches the SVG text and swaps it inline so
  the step-driven animation still works. HTML −118 KB raw / −21 KB gz; DOM −~2,000 nodes; Style & Layout roughly halves.
  PERF-08 budget for index.html tightens to ≤ 30 KB gz.
- **Paint-bound animations.** Keep the skyline draw, but run it once (it already does) and remove `will-change` leftovers;
  stage rings animate `transform`/`opacity` only.

### 6.3 Per-page JS (WS-A: `build.mjs`, template slots)

Plugin use measured in the code (correcting the brief): `Flip` and `Observer` are used only by `cases.js`
(cases and gallery); `DrawSVGPlugin` only by home modules (`model`, `nri`, `team`, `figure`); `SplitText` by `hero` and
`why` (home), and after 6.1 only by `why` (below the fold).

| Output | Contents | gzip |
|---|---|---|
| `js/vendor-home.js` | gsap, ScrollTrigger, DrawSVGPlugin | 48.6 KB |
| `js/vendor-cases.js` (cases and gallery) | gsap, ScrollTrigger, Flip, Observer | 60.5 KB |
| `assets/vendor/SplitText.min.js` | loaded on demand by `why.js` via `motion.load('SplitText')` (dynamic `<script>`), or `why.js` drops SplitText for a CSS line reveal | 3.7 KB, off the critical path |
| `js/home.js`, `js/cases.js`, `js/gallery.js` | core + only the modules whose `[data-module]` appears in that page's built HTML (the build already knows) | home ~21 KB, subpages ~12 KB |

`motion.js` must treat every plugin as optional (it already filters with `Boolean`); `main.js`'s registry stays one list,
the build drops entries whose module is absent. Strip block comments as well as line comments. Tests that name
`js/vendor.js` / `js/site.js` move to the new names (§ 9.3).

### 6.4 Per-page CSS (WS-A: `build.mjs`)

- `css/core.css`: tokens, base, layout, components, chrome, footer, fab, liquid, utilities (shared chrome).
- `css/home.css`: figure + the home sections; `css/cases.css`: cases, gallery and viewer styles (both subpages).
- Two same-origin render-blocking requests over HTTP/2 cost less than one 40 KB file with 50% unused.
- Safe in-build minify (no dependencies): strip comments, collapse whitespace outside strings, drop the space around
  `{};:,` and before `!important`; keep the Hallmark stamp lines first in `core.css`. Keep the `oklch/color-mix` and
  `transition: all` lints per bundle. PERF-02 becomes "≤ 2 stylesheets per page, ≤ 40 KB gz combined".
- 6.10 contingency only: inline the hero and header critical rules (≤ 14 KB) in a `<style>` on home and load `home.css`
  with `media="print" onload="this.media='all'"` plus `<noscript>` fallback.

### 6.5 Fonts (WS-A template, WS-C `css/tokens.css`)

- Preload only the LCP fonts: home `playfair-display-latin-500-normal.woff2` (h1) and `roboto-latin-400-normal.woff2`
  (lead); subpages Playfair 500 only. Playfair italic and Montserrat 600 load on use (`font-display: swap` already).
- Add fallback faces with metric overrides so swap does not shift layout:
  `@font-face { font-family: "Playfair Fallback"; src: local("Georgia"); size-adjust: 112%; ascent-override: 92%; descent-override: 22%; }`
  and `"Roboto Fallback"` from `local("Arial")` (`size-adjust: 100.3%`, `ascent-override: 92.5%`, `descent-override: 24.3%`, the values Next.js generates);
  put them second in each font stack. Tune the Playfair values against a screenshot diff.
- PERF-03 changes from "4 preloaded" to "2 on home, 1 on subpages"; ≤ 5 font files and ≤ 130 KB stay.

### 6.6 LCP image on cases and gallery (WS-B: `src/partials/tiles/amberstone.html`)

The first tile on both subpages is Amberstone. Its maquette gets `loading="eager" fetchpriority="high"`; all other
maquettes stay lazy (PERF-04 gets this one documented exception). The home includes other tiles, so nothing changes there.
Maquette SVGs are already 29 to 37 KB raw / ~6 KB gz with one-decimal paths: further SVGO gains are under 10%, skip.

### 6.7 Images (WS-B: `assets/img/brand/`, `src/partials/{header,footer,about,hero}.html`)

- Header logos: add `stories-horizontal-compact-{light,dark}-352.webp` (2x of 176 px, quality 80, ~8 to 12 KB each) and use
  `srcset="…-176.webp 1x, …-352.webp 2x"` or `sizes="176px"` with 176/352 widths. The **dark** logo is needed only on home
  (hero band): mark it `data-pages="index"` so subpages do not download it.
- Footer logo: the 352 derivative, lazy.
- `compass-star-256.webp` in `#about` (126 px): add a 256 px quality-80 re-encode (~6 to 8 KB) or a 128/256 srcset.
- `compass-star-720.webp` is **0 bytes**: re-export from `compass-star` artwork at 720 px (≤ 40 KB, quality 80) and keep
  `fetchpriority="low" decoding="async"`; it is decorative and must never become the LCP element (it is in `.hero__bg`,
  opacity-reduced; verify with LH-06).
- Do not deploy unused sources: the 160 to 390 KB PNG/WebP masters are not requested, so no score impact; optional CI
  exclusion.

### 6.8 Accessibility (WS-C CSS, WS-B markup)

- `.story__step` inactive state: keep text colour at full contrast and dim only the counter, rule and transform
  (`opacity` on `::before`/the number), or raise the inactive opacity so contrast stays ≥ 4.5:1 for 16 px text
  (on `#f3f1ec`, ink-2 needs opacity ≥ ~0.8). (`css/sections/mandate.css`, WS-C)
- `div.contact__quick`: add `role="group"` (keeps the label). (`contact.html`, WS-B)
- `a.pillar--band` and `a.pillar--practices`: remove `aria-labelledby` so the name comes from the content, or make the
  label include the visible text. (`services.html`, WS-B)

### 6.9 Caching

GitHub Pages always sends `Cache-Control: max-age=600` and cannot be configured, so `cache-insight` stays flagged (it is
diagnostic and not scored). With a custom domain behind a CDN that can set headers, use hashed bundle names and
`max-age=31536000, immutable` for `css/`, `js/`, `assets/`.

### 6.10 Layout-shift guards (keep CLS 0)

Counters keep authored final text (no width change); the ticker is a static grid until the loop runs and the loop must not
change its height (MARQ tests); the gallery/cases grid keeps explicit tile sizes; fallback font metrics (6.5) protect swap.

---

## 7. `sitemap.xml`, `llms.txt`, `llms-full.txt`

All three are **generated by `build.mjs`** at the project root and copied by the deploy step (§ 8). `lastmod` comes from
the `UPDATED` constant (not the clock, so `--check` stays deterministic).

### 7.1 `sitemap.xml`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>https://buckleson.github.io/equinox-erp/</loc>
    <lastmod>2026-12-02</lastmod>
    <image:image><image:loc>https://buckleson.github.io/equinox-erp/assets/img/share.jpg</image:loc></image:image>
  </url>
  <url>
    <loc>https://buckleson.github.io/equinox-erp/cases.html</loc>
    <lastmod>2026-12-02</lastmod>
  </url>
  <url>
    <loc>https://buckleson.github.io/equinox-erp/gallery.html</loc>
    <lastmod>2026-12-02</lastmod>
    <image:image><image:loc>https://buckleson.github.io/equinox-erp/assets/figures/type-villa.svg</image:loc></image:image>
    <image:image><image:loc>https://buckleson.github.io/equinox-erp/assets/figures/type-branded.svg</image:loc></image:image>
    <image:image><image:loc>https://buckleson.github.io/equinox-erp/assets/figures/type-plots.svg</image:loc></image:image>
    <image:image><image:loc>https://buckleson.github.io/equinox-erp/assets/figures/type-senior.svg</image:loc></image:image>
    <image:image><image:loc>https://buckleson.github.io/equinox-erp/assets/figures/type-resort.svg</image:loc></image:image>
    <image:image><image:loc>https://buckleson.github.io/equinox-erp/assets/figures/type-pavilion.svg</image:loc></image:image>
    <image:image><image:loc>https://buckleson.github.io/equinox-erp/assets/figures/type-desk.svg</image:loc></image:image>
  </url>
</urlset>
```

No `/erp/` URL. No `changefreq`/`priority` (Google ignores them).

### 7.2 `llms.txt` (served at `/equinox-erp/llms.txt`; at the domain root after a custom-domain move)

```markdown
# STORIES Realty

> STORIES Realty is India's premium real estate professional services firm for developers, with its head office in Bengaluru. It runs sales and marketing mandates end to end: positioning and pricing, brand launch, lead generation, salesforce hiring and coaching, channel partner and NRI activation, hospitality brand alliances, funding facilitation, and CRM with stage-wise collections, against monthly revenue targets agreed with the developer.

Legal entity: Mandala Academia Pvt Ltd. Founder, Mentor and CEO: Sudeep Swaroop (20+ years in Indian real estate).

Key facts (all stated on the site):
- ₹1,000+ Cr of growth and revenues enabled for developers each year since 2023 (2023 to 2025).
- A ₹100 Cr monthly sales streak for 4 months.
- 5,000+ active channel partners across Pune, Mumbai and Bengaluru.
- ₹365 Cr of project funding, M&A and partnerships facilitated.
- ₹250 Cr of NRI revenues in 2 years; 30+ USA cities; 7 countries; desks in Dubai and Kuala Lumpur.
- 1 in 60 applicants hired; 300+ hospitality brands available; 10 brands for sale and leaseback.
- Property management through HomeBee Stays: 45,000 guests, 18 resorts, 21+ OTAs.
- Results: ₹360 Cr sold in 5 months (Amberstone, 2025); 221 villas sold with a team of 6 (Natura Atavi); 140 villas and Block A's 60 apartments sold out (Geethanjali Urban X); 20% of inventory sold at launch (Makuta).

Contact:
- Phone and WhatsApp: +91 91088 77007 (tel:+919108877007, https://wa.me/919108877007)
- Email: hello@storiesrealty.in
- Head office: L-148, 5th Main Rd, Sector 6, HSR Layout, Bengaluru, Karnataka 560102, India
- The leadership team responds within 24 hours.

## Pages

- [Home](https://buckleson.github.io/equinox-erp/): who STORIES Realty is, the mandate, nine service pillars, the STORIES Model, funding, the NRI desk, hospitality alliances, team, FAQ and contact.
- [Case studies and sales results](https://buckleson.github.io/equinox-erp/cases.html): 19 projects: current mandates (2026), signature cases and sales results.
- [Project gallery](https://buckleson.github.io/equinox-erp/gallery.html): the same 19 projects as architect's maquette illustrations, by project type.

## Services

- [Sales management, high performance](https://buckleson.github.io/equinox-erp/#services): product, pricing strategy, benchmarking, phased price appreciation and a sales roadmap.
- [Brand GTMs, CX and storytelling](https://buckleson.github.io/equinox-erp/#services): coordinated, synchronised launches and a strong online trust score.
- [LeadGen and 360° marketing](https://buckleson.github.io/equinox-erp/#services): data-led audience targeting until CPLs improve.
- [NRI relations](https://buckleson.github.io/equinox-erp/#nri): three months to prepare, one month to execute; campaigns and roadshows in 7 countries.
- [Consulting and strategy](https://buckleson.github.io/equinox-erp/#services): recruit, train, coach and run high-performance sales without a mandate.
- [Funding facilitation](https://buckleson.github.io/equinox-erp/#capital): structured debt, equity partners, M&A and strategic partnerships.
- [Hospitality and brand partnerships](https://buckleson.github.io/equinox-erp/#alliances): Taj/IHCL, Marriott, Hyatt, Wyndham, Radisson and 300+ brands for branded residences, sale-and-leaseback and fractionals.
- [Property, asset and CRM management](https://buckleson.github.io/equinox-erp/#services): CRM desk for bank APFs and stage-wise collections.
- [Channel partner network](https://buckleson.github.io/equinox-erp/#services): 5,000+ active channel partners.

## FAQ

- [Questions developers ask](https://buckleson.github.io/equinox-erp/#faq): what a mandate includes, working without an exclusive mandate, cities and project types, performance tracking, hotel brands, funding.

## Optional

- [Full site content as Markdown](https://buckleson.github.io/equinox-erp/llms-full.txt)
- [Sitemap](https://buckleson.github.io/equinox-erp/sitemap.xml)
```

### 7.3 `llms-full.txt`

Generated Markdown of the three built pages' visible `main` text plus the footer NAP, in page order, with `#`/`##`/`###`
from the heading levels, lists as `-`, the capital table as a Markdown table, the six FAQs as `### Question` + answer, and
each case as `### Name (year, category)` + outcome + facts. Excluded: the sprite, `aria-hidden` decoration, marquee clones,
the case viewer, `[data-placeholder]` content (testimonials) and `[data-draft]` text until approved (or include drafts,
the client's call). Header line: `# STORIES Realty: full site content (updated 2026-12-02)`. Target ≤ 40 KB.

---

## 8. Deploy and the ERP `noindex` change

### 8.1 ERP demo: branch `claude/tender-ritchie-7ncuj0`, file `index.html`

Insert one line after the description meta (line 7):

```diff
   <title>Sterlitee ERP</title>
   <meta name="description" content="Sterlitee ERP — real estate sales, CRM, projects and accounts for Sterlitee developments in Bengaluru." />
+  <meta name="robots" content="noindex, nofollow" />
   <link rel="icon" href="data:image/svg+xml,…" />
```

That is the whole required change (the ERP is a hash-routed single page, so one document covers it). Do not block it in
any robots.txt (crawlers must fetch the page to see the noindex). Verify after deploy with GSC URL Inspection; use the
Removals tool if it is already indexed.

### 8.2 Pages workflow (both branches; the ERP branch's copy is the one that runs)

```diff
           if [ -f index.html ]; then
             cp -r ./*.html assets ../../_site/
+            for f in sitemap.xml llms.txt llms-full.txt; do if [ -f "$f" ]; then cp "$f" ../../_site/; fi; done
             for f in css js; do if [ -d "$f" ]; then cp -r "$f" ../../_site/; fi; done
```

`./*.html` already covers a `404.html` (optional: a branded 404 with `noindex`) and a `google<token>.html` verification file.
Optional later: `node build.mjs --release` in CI once testimonials are resolved, so placeholders can never deploy again.

---

## 9. Tests to add and update

New static cases go in `tests/site.spec.mjs` / `tests/TEST-CASES.md` (no browser unless noted). Lighthouse lives in a
separate runner, `tests/lighthouse.mjs`, because it is slow and needs the `lighthouse` package.

### 9.1 SEO-* (site.spec.mjs)

| ID | Check |
|---|---|
| SEO-01 | Each page: one `<title>` equal to § 4, 30 to 65 chars, unique; one meta description equal to § 4, 120 to 160 chars, unique |
| SEO-02 | One `link[rel=canonical]`, absolute, equal to `SITE_URL + path`; `og:url` equals it; `hreflang` en-IN and x-default equal it |
| SEO-03 | `meta[name=robots]` contains `index`, `follow`, `max-image-preview:large`; no `noindex` anywhere on the three pages |
| SEO-04 | OG/Twitter complete: `og:site_name`, `og:locale=en_IN`, `og:image` absolute and the file exists, is JPEG 1200x630 ≤ 300 KB, `og:image:width/height/alt`, `twitter:card=summary_large_image`, `twitter:title/description/image/image:alt` |
| SEO-05 | Exactly one JSON-LD script per page; it parses; `@graph` has: home `ProfessionalService`, `Person`, `WebSite`, `WebPage`, `FAQPage`; cases `CollectionPage`, `BreadcrumbList`, `ItemList` (19); gallery `ImageGallery`, `BreadcrumbList`; every `@id` starts with `SITE_URL`; no `Review`, `AggregateRating`, `SearchAction` |
| SEO-06 | FAQ parity: 6 `Question`s, `name` equals the visible `.faq__q-text` and `acceptedAnswer.text` equals the visible answer (whitespace-normalised), same order |
| SEO-07 | Case parity: `ItemList` names equal the visible `h3.case__name` in order; each `url` fragment is an id on `cases.html`; each `headline` / `description` string occurs in the page text |
| SEO-08 | No invented facts: every number token (`₹…`, `…Cr`, `…%`, digits ≥ 2) in any JSON-LD string occurs in the visible text of that page or of home |
| SEO-09 | NAP: the organization `telephone`, `email` and address strings appear in visible text on every page (footer `<address>`); `tel:+919108877007` and `https://wa.me/919108877007` links exist on every page |
| SEO-10 | Headings: h1 text per § 4; no empty `h1`-`h3` in the served HTML (viewer title has default text); no level skips inside `main` |
| SEO-11 | Cannibalisation: the three titles and h1s differ; no home heading contains "case stud"; gallery has no `.case__outcome` or `.case__more`; every gallery tile has a link to `cases.html#case-<slug>` that resolves |
| SEO-12 | Internal links: home links to `cases.html` and `gallery.html` with the § 3 anchor texts; no anchor text in {"click here", "more", "read more"} alone; subpages have `nav[aria-label=Breadcrumb]` whose items match `BreadcrumbList` |
| SEO-13 | Images: every `img` has `alt`; gallery maquettes have non-empty alt from the SVG description; the LCP candidate image on cases/gallery is not `loading=lazy` and has `fetchpriority=high` |
| SEO-14 | `sitemap.xml` is well-formed, has exactly the 3 canonical `<loc>`s, `lastmod` = `dateModified`, no `/erp/` |
| SEO-15 | `llms.txt` starts with `# STORIES Realty`, has a `>` summary, links the 3 canonicals and `llms-full.txt`; `llms-full.txt` contains every FAQ question and answer verbatim, the NAP, every case name, and none of the testimonial placeholder text |
| SEO-16 | Deploy copy: `.github/workflows/pages.yml` copies `sitemap.xml`, `llms.txt`, `llms-full.txt`; a staged `_site` (run the copy step into a temp dir) contains them at the root |
| SEO-17 (browser) | No-JS parity: with JS off, all 6 FAQ answers, all 19 case names and facts (cases), the NRI India and International lists, phone, email and address are in `document.body.innerText` |
| SEO-18 | Freshness: footer `<time datetime>` equals JSON-LD `dateModified` and sitemap `lastmod` |
| SEO-19 | Placeholders: no `[data-placeholder]` in any served page (testimonials removed) |
| SEO-20 | Agentic form: every `input/select/textarea` has a label; autocomplete tokens `name`, `organization`, `tel`, `email`; each control's `aria-describedby` points at its error; `.contact__quick` has `role=group` |
| SEO-21 (ERP branch, CI or manual) | `git show claude/tender-ritchie-7ncuj0:index.html` contains `<meta name="robots" content="noindex` |

### 9.2 LH-* (`tests/lighthouse.mjs`)

Runner: builds, serves `stories-realty/` with gzip and `Cache-Control: max-age=600` (Pages-like), runs Lighthouse for
3 pages x {mobile, desktop} with `CHROME_PATH` and `--headless=new --no-sandbox`, **best of 2 runs** (median of 3 in CI),
writes JSON and HTML to `tests/out/lh/` (git-ignored). FAIL below the floor, WARN below the target.

| ID | Check |
|---|---|
| LH-01 | Performance ≥ 90 (FAIL) and ≥ 95 (WARN) for each page and form factor |
| LH-02 | Accessibility ≥ 90 / ≥ 95 (expected 100) |
| LH-03 | Best Practices ≥ 90 / ≥ 95 |
| LH-04 | SEO ≥ 90 / ≥ 95 |
| LH-05 | Mobile budgets: LCP ≤ 2.5 s, TBT ≤ 200 ms, CLS ≤ 0.05, FCP ≤ 1.8 s; desktop LCP ≤ 1.2 s, TBT ≤ 100 ms |
| LH-06 | Named audits pass: `color-contrast`, `aria-prohibited-attr`, `label-content-name-mismatch`, `lcp-discovery-insight`, `font-display-insight`; LCP element on home is in `.hero__copy` (never the star) and on cases/gallery is the first tile |

### 9.3 Existing tests that change with this plan

- Titles/h1s: `PAGE_TITLE`, `PAGES[].title/desc`, the h1 map (`site.spec.mjs` lines ~72 to 109), MP-01.
- Bundles: BUILD-01, BUILD-09, PAGE-03 allow-list, PAGE-04, ROB-04, ROB-v3-* (`js/vendor.js` / `js/site.js` names → per-page names).
- PERF-01 (per page: vendor ≤ 61 KB gz, app ≤ 22 KB gz, total ≤ 83 KB gz), PERF-02 (≤ 2 stylesheets, ≤ 40 KB gz combined),
  PERF-03 (preloads 2 / 1), PERF-04 (first-tile maquette exception), PERF-08 (index.html ≤ 30 KB gz; mandate SVG moves to `assets/figures/`).
- HERO entrance cases that assume SplitText or the opacity hold; MAND/FIG cases for the lazily mounted figure (static `img` without JS).
- TESTI-* become SKIP (section not on the page) until real testimonials return; GAL-* and VIEW-* for the gallery visual variant.

---

## 10. Workstreams (3 parallel Sonnet developers, non-overlapping files)

Shared contracts (fixed before start, do not change without the owner):
- **Build attributes** (WS-A implements, WS-B uses): `data-pages="index cases gallery"` on any element limits it to those
  pages (removed elsewhere, attribute stripped). Template slots of § 4.2. `UPDATED` constant in `build.mjs`.
- **Class hooks the generators read** (WS-B keeps them): `.faq__q-text`, `.faq__answer-inner p`, `h3.case__name`,
  `.case__outcome`, `.case__list li`, `time[datetime]` in `.case__status`, `article.case[id][data-category]`, `.hero__lead`,
  the footer `<address>`.
- **Viewer link** (WS-B markup, WS-C behaviour): `a.viewer__case-link` in `shared/case-viewer.html`, `hidden` by default;
  `cases.js` sets `href="cases.html#case-<slug>"` and shows it on the gallery page only.
- **Hero** (WS-B markup, WS-C styles/JS): `.hero__title-pre` inside the h1; no new `data-enter` on LCP elements.

| WS | Owns (exclusive) | Delivers |
|---|---|---|
| **WS-A Build, head, machine-readable, deploy** | `build.mjs`, `src/page.template.html`, new `src/seo/site.json` (organization facts: names, NAP, areaServed, services, founder, team) , generated `sitemap.xml`, `llms.txt`, `llms-full.txt`, `css/core.css`, `css/home.css`, `css/cases.css`, `js/vendor-*.js`, `js/{home,cases,gallery}.js` (generated), `.github/workflows/pages.yml` on this branch, the ERP-branch commit (§ 8.1 + § 8.2), `docs/HANDOFF.md` new § 14 | § 4 titles/descriptions in `PAGES`; § 4.2 head; JSON-LD generated from partials + `site.json` matching § 5 byte-for-byte for today's content; `data-pages` filter; per-page CSS/JS bundles and minify (§ 6.3, 6.4); font preloads (§ 6.5); sitemap and llms files (§ 7); build lints: title 30 to 65, description 120 to 160, one canonical, JSON-LD parses, FAQ count 6; removes the old `css/site.css`, `js/site.js`, `js/vendor.js` outputs |
| **WS-B Content, markup, images** | `src/partials/{hero,about,cases,cases-all,gallery,header,footer,contact,services}.html`, `src/partials/tiles/*.html`, `src/partials/shared/case-viewer.html`, `src/partials/pages/index.html`, `css/sections/{about,cases,gallery,footer,services,contact}.css`, `assets/img/brand/*` (new derivatives, star fix), `docs/CONTENT.md` (data issues closed) | § 4.1 copy (as `data-draft` until the client approves), h1 pre-line, entity lead, ₹ fix, at-a-glance list, breadcrumbs, footer NAP/updated/links, home cases block rename and links, gallery visual variant via `data-pages`, gallery alts, viewer link and default title, Amberstone eager + `fetchpriority`, logo derivatives and `data-pages="index"` on the dark logo, `role=group`, pillar `aria-labelledby` fix, testimonials include removed |
| **WS-C Runtime performance, a11y CSS, tests** | `js/main.js`, `js/core/*.js`, `js/sections/*.js`, `js/chrome/nav.js`, `css/base.css`, `css/tokens.css`, `css/sections/{hero,mandate,model,nri,team,why}.css`, `src/partials/figures/mandate.html`, `assets/figures/mandate.svg` (new), `tests/site.spec.mjs`, `tests/TEST-CASES.md`, `tests/lighthouse.mjs` (new) | § 6.1 CSS hero entrance, § 6.2 idle-until-urgent boot, ScrollTrigger batching, lazy mandate figure, SplitText on demand for `why.js`, `.hero__title-pre` styles, fallback font faces, story-step contrast, viewer link behaviour in `cases.js`; all SEO-* and LH-* tests and the § 9.3 updates |

Order: all three start together on the contracts above. WS-C writes tests against this spec first (they fail red until
WS-A/WS-B land). Integration (one person, last): merge, `node build.mjs && node build.mjs --check`, full test run,
Lighthouse runner, Rich Results Test, then deploy; then GSC/Bing verification and sitemap submission (owner action).

### Acceptance

Per workstream:
- **WS-A:** build exits 0 with the new lints; `--check` clean; § 5 JSON-LD reproduced exactly for today's content; SEO-01 to
  SEO-07, SEO-14 to SEO-16, SEO-18, SEO-21 pass; PERF-01/02/03 (updated) pass; ERP-branch commit pushed and the deployed
  `/erp/` shows the noindex meta.
- **WS-B:** SEO-08 to SEO-13, SEO-17, SEO-19, SEO-20 pass; no em/en dash or arrow (build lint); sloplint no new FAIL;
  every new copy line carries `data-draft` until approved; BRAND-01 to BRAND-05 still pass.
- **WS-C:** LH-01 to LH-06 pass; existing suite green after § 9.3 updates (ROB, RM, MOT, MARQ, PERF-06 CLS ≤ 0.05 included);
  reduced motion and no-JS end states unchanged.

Global (Integration), measured with `tests/lighthouse.mjs` (Pages-like server, best of 2), then confirmed on production
with PageSpeed Insights:

| Page | Form factor | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|---|
| index, cases, gallery | mobile | ≥ 95 target, ≥ 90 hard floor | ≥ 95 target (expect 100), ≥ 90 floor | ≥ 95 / ≥ 90 | ≥ 95 / ≥ 90 |
| index, cases, gallery | desktop | ≥ 95 target, ≥ 90 hard floor | ≥ 95 / ≥ 90 | ≥ 95 / ≥ 90 | ≥ 95 / ≥ 90 |

Any page and form factor under 90 in any category blocks the deploy. Under 95 is allowed only with a written reason in
HANDOFF § 14 and the 6.10 contingency tried. Plus: Rich Results Test and Schema.org validator report 0 errors on all three
pages; GSC shows the sitemap read with 3 URLs discovered; `/erp/` reported "Excluded by noindex".
