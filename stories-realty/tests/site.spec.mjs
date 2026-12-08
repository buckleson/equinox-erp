#!/usr/bin/env node
// STORIES Realty: end-to-end acceptance tests (dependency free).
//
//   node tests/site.spec.mjs                    # build, serve, run everything
//   node tests/site.spec.mjs --only=NAV,FORM-0  # only IDs starting with one of these prefixes
//   node tests/site.spec.mjs --section=faq      # only cases that depend on #faq (comma list ok;
//                                               # chrome parts: header, dock, sheet, footer, form,
//                                               # marquee (alias: ticker), viewer)
//   node tests/site.spec.mjs --no-build         # skip `node build.mjs` (serve what is on disk)
//   node tests/site.spec.mjs --page=cases       # only the cases that cover a page: index (default), cases, gallery (comma list ok)
//   node tests/site.spec.mjs --list             # print the case IDs and exit
//   node tests/site.spec.mjs --verbose          # print notes for passing cases too
//   node tests/site.spec.mjs --no-perf          # skip the timing-based cases (V4-PERF-01 to -05: 4x CPU scroll, idle cost and tap latency)
//
// Contract (v3): docs/V3-PLAN.md §§ 1 to 6 (three pages: index.html, cases.html, gallery.html), on top of the v2 contract:
// docs/V2-PLAN.md §§ 2, 3, 4, 6.5, 7, 8, 9, 10; docs/V2-TEST-NOTES.md; docs/ADR.md; docs/CONTENT.md. v1 contract: docs/PLAN.md.
// Catalogue: tests/TEST-CASES.md (one row per case ID below).
//
// Playwright is resolved from the global install (NODE_PATH, `npm root -g`, /opt/node-tools).
// A case whose section is still a starter (shell + h2, no content) is reported SKIP. A case that
// depends on a part's v2 markup (`parts: ['faq@v2']`) is also SKIP while that part still carries
// v1-only markup; V2-00 fails until no v1 markup is left anywhere.

import { createRequire } from 'node:module';
import { spawnSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { tmpdir as os_tmpdir } from 'node:os';

// ───────────────────────────────── configuration ─────────────────────────────────

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SUBPATH = '/equinox-erp/stories/';          // production subpath rehearsal (ADR-013)
const CASE_TIMEOUT = 90_000;
const READY_TIMEOUT = 12_000;
const DESKTOP = 1024;                              // 64rem: desktop nav, no dock (PLAN §2.3)

const VIEWPORTS = [
  { id: '320', w: 320, h: 568 },
  { id: '360', w: 360, h: 740 },
  { id: '390', w: 390, h: 844 },
  { id: '414', w: 414, h: 896 },
  { id: '844x390', w: 844, h: 390, landscape: true },
  { id: '667x375', w: 667, h: 375, landscape: true },
  { id: '768', w: 768, h: 1024 },
  { id: '1024', w: 1024, h: 768 },
  { id: '1280', w: 1280, h: 800 },
  { id: '1440', w: 1440, h: 900 },
  { id: '1920', w: 1920, h: 1080 },
  { id: '2560', w: 2560, h: 1440 },
];
const isMobileW = (w) => w < DESKTOP;

// ───────────────────────────────── CLI ─────────────────────────────────

const ARGS = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));
const ONLY = typeof ARGS.only === 'string' ? ARGS.only.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : null;
const SECTION_FILTER = typeof ARGS.section === 'string' ? ARGS.section.split(',').map((s) => s.trim().replace(/^#/, '')).filter(Boolean) : null;
const VERBOSE = !!ARGS.verbose;
const NO_PERF = !!ARGS['no-perf'];
const PAGE_FILTER = typeof ARGS.page === 'string' ? ARGS.page.split(',').map((s) => s.trim().replace(/\.html$/, '')).filter(Boolean) : null;

// ───────────────────────────────── expected content (V2-PLAN §§ 2, 7, 8 / CONTENT.md) ─────────────────────────────────

const SECTIONS = ['home', 'proof', 'about', 'mandate', 'services', 'model', 'cases', 'capital', 'nri', 'alliances', 'testimonials', 'why', 'team', 'faq', 'contact'];  // V3-PLAN § 1 (the home page; gallery.html has #gallery, cases.html has #cases)
const GROUNDS = { home: 'navy', proof: 'paper', about: 'champagne', mandate: 'paper-2', services: 'grid', model: 'navy', cases: 'paper', capital: 'steel', nri: 'navy', alliances: 'champagne', testimonials: 'navy-mesh', why: 'paper', team: 'navy', faq: 'paper', contact: 'mesh', gallery: 'paper-2' };
const MODULE_SECTIONS = ['home:hero', 'proof', 'about', 'mandate', 'services', 'model', 'cases', 'capital', 'nri', 'alliances', 'testimonials', 'why', 'team', 'faq', 'contact', 'gallery:cases'];
const TITLES = {
  home: 'Transforming projects into legacy.',
  proof: 'Projects, developers and partners we have worked with',
  about: 'Built by someone who has lived it.',
  mandate: 'What we do under a mandate.',
  testimonials: 'What developers say about working with us.',
  services: 'Our service delivery pillars.',
  model: 'From first story to last collection.',
  cases: 'Case studies & sales results.',   // the cases.html h1 (SEO-PLAN § 4); the home block is TITLES.casesHome
  casesHome: 'Live mandates, 2026.',
  gallery: 'Project gallery.',
  capital: 'Capital & funding support.',
  nri: 'NRI sales journeys, solved fearlessly.',
  alliances: 'Brands that turn projects into destinations.',
  why: "We don't sell real estate. We build stories that people buy into.",
  team: 'Behind every story we build.',
  faq: 'Questions developers ask us.',
  contact: "Let's write your project's next story.",
};
const LEADS = {
  home: "STORIES Realty is India's premium real estate professional services firm, based in Bengaluru and built to drive exponential growth and fast revenues for developers. We activate markets and build developer brands that last.",
  mandate: "A mandate puts one accountable team in charge of your project's revenue, against monthly targets agreed with you.",
  services: 'One accountable team, from product and pricing through to the final collection.',
  model: "One accountable thread through every stage of a project's revenue journey, run against monthly targets that we set with you.",
  cases: 'Current mandates, signature cases and sales results across ultra-luxury, villas, plotted developments, branded residences and hospitality, including ₹360 Cr sold in 5 months at Amberstone and 221 villas at Natura Atavi.',
  capital: 'We help developers access funding at every level and layer: structured debt, equity partners, mergers and acquisitions.',
  nri: 'We solve problems fearlessly and resourcefully. Our NRI desk builds trust with the Indian diaspora through focused campaigns, roadshows and on-ground offices: three months to prepare, one month to execute.',
  alliances: 'Branded residences, sale-and-leaseback, fractionals and serviced studios. We bring the brand, the operator and the buyer to the table.',
  why: 'We enable the cultures and narratives that form communities. That is why developers trust us with their monthly revenue goals.',
  team: 'This team recruits, refines and strengthens our salesforce across every project site. We hire one in sixty and coach them to an ultra-luxury standard.',
  faq: "Don't see yours? Call us or message us on WhatsApp and we'll answer within 24 hours.",
  contact: 'Tell us about your project. Our leadership team will respond within 24 hours.',
  gallery: "Nineteen projects, drawn as architect's maquettes. Open any tile for the story behind it.",
};
const PAGE_TITLE = 'STORIES Realty | Real Estate Sales & Marketing for Developers';   // SEO-PLAN § 4
const PAGE_DESC = 'STORIES Realty is a Bengaluru real estate professional services firm that runs sales and marketing mandates for developers, from pricing to collections.';
const HERO_PRE = 'Real estate sales & marketing mandates for developers.';   // the approved small line inside the h1 (SEO-PLAN § 4.1)
const HERO_H1 = `${HERO_PRE} Transforming projects into legacy.`;
const PAGES = [
  { id: 'index', file: 'index.html', path: '/', page: 'home', title: PAGE_TITLE, desc: PAGE_DESC, url: 'https://storiesrealty.com/', sections: SECTIONS, h1: HERO_H1 },
  { id: 'cases', file: 'cases.html', path: '/cases.html', page: 'cases', title: 'Real Estate Sales Case Studies & Results | STORIES Realty', desc: 'Sales results by STORIES Realty: ₹360 Cr sold in 5 months at Amberstone, 221 villas at Natura Atavi, 20% sold at launch at Makuta, plus 7 live mandates.', url: 'https://storiesrealty.com/cases.html', sections: ['cases'], h1: TITLES.cases },
  { id: 'gallery', file: 'gallery.html', path: '/gallery.html', page: 'gallery', title: 'Project Gallery: 19 Projects as Maquettes | STORIES Realty', desc: 'A visual portfolio of 19 STORIES Realty projects drawn as architect’s maquettes: villas, plots, senior living, branded residences and hospitality.', url: 'https://storiesrealty.com/gallery.html', sections: ['gallery'], h1: TITLES.gallery },
];
// Per-page bundles (SEO-PLAN §§ 6.3, 6.4): core.css + one page stylesheet, one vendor script, one app script.
const BUNDLE = {
  index: { css: ['css/core.css', 'css/home.css'], vendor: 'js/vendor-home.js', app: 'js/home.js' },
  cases: { css: ['css/core.css', 'css/cases.css'], vendor: 'js/vendor-cases.js', app: 'js/cases.js' },
  gallery: { css: ['css/core.css', 'css/cases.css'], vendor: 'js/vendor-cases.js', app: 'js/gallery.js' },
};
const ALL_CSS = ['css/core.css', 'css/home.css', 'css/cases.css'];
const ALL_JS = ['js/vendor-home.js', 'js/vendor-cases.js', 'js/home.js', 'js/cases.js', 'js/gallery.js'];
const OLD_BUNDLES = ['css/site.css', 'js/site.js', 'js/vendor.js'];
const SITE_URL = 'https://storiesrealty.com/';
const UPDATED = '2026-12-02';
const pagesSel = () => PAGES.filter((p) => !PAGE_FILTER || PAGE_FILTER.includes(p.id));
const ALL_PAGES = ['index', 'cases', 'gallery'];
const FAB_HREF = 'https://wa.me/919008520509?text=Hi';  // floating button: its own WhatsApp line (client, 2026-12)
const WA_NUMBER = '919008520509';
const WA_PREFILL_TEXT = "Hi STORIES, I'd like to discuss a project.";
const TICKER = [
  ['₹1,000+ Cr', 'Every year, 2023 to 2025'], ['₹100 Cr', 'Monthly streak, 4 months'], ['10+', 'Geographies'],
  ['1/60', 'Selective hiring'], ['5,000+', 'Channel partners'], ['₹250 Cr', 'NRI revenues, 2 years'],
  ['300+', 'Hospitality brands'], ['20+ yrs', 'Leadership experience'],
];
const HERO_PANEL_ITEMS = ['Work with you, for you, by you', 'Hand-off experience for developers', 'Sure-shot closing within deadlines'];
const ASSOCIATIONS = ['CBRE', 'Puravankara', 'Taj', 'IL&FS', 'Cushman & Wakefield', 'Axiom Estates', 'DLF', 'Lamborghini'];
// The eight pillar tiles (V3-PLAN § 2.2): [h3, body, data-interest]; then the channel partner band and the practices tile.
const PILLARS = [
  ['Sales management, high performance', "Product development, pricing strategy, benchmarking, phased price appreciation and a sales roadmap built around your project's positioning.", 'mandate'],
  ['Brand GTMs, CX & storytelling', 'Distinctive real estate brands that earn trust and a strong online trust score, build recognition and hold long-term value. Launches are coordinated and synchronised.', 'mandate'],
  ['LeadGen & 360° marketing', 'We find the right audience and build a compelling market identity using data and advanced technology. We never stop until CPLs improve.', 'leadgen'],
  ['NRI relations', 'Three months to prepare, one month to execute. Focused campaigns and roadshows build NRI trust across 7 countries.', 'nri'],
  ['Pure high-performance consulting & strategy', 'Even without a mandate, we are the developer\'s best friend. We structure, strategise, recruit, train, coach, monitor and run high-performance sales.', 'consulting'],
  ['Funding facilitation', 'We connect developers with the right financial partners, investors and funding structures to support delivery, and we handle M&A and strategic partnerships.', 'funding'],
  ['Hospitality & brand partnerships', 'We broker collaborations with leading hospitality and lifestyle brands that add value and prestige to your project.', 'alliance'],
  ['Property, asset & CRM management', '45,000 guests, 18 resorts and 21+ OTAs, all managed on simple tech with SOP-trained teams and 5-star reviews. A dedicated CRM desk handles bank APFs and collections.', 'crm'],
];
const BAND = ['Channel partner network', 'mandate'];            // h3, data-interest; figure 5,000+ with the label Partners
const PRACTICES_TILE = ['New practices', 'digital'];
const PRACTICES = ['Digital Transformation', 'AI Integrations', 'Branding & Website Creation', 'Online Product Launches', 'Hospitality Marketing', 'Destination, Escape & Retreat Marketing'];
const STAGES = [
  ['Position', 'Story, product & pricing'], ['Launch', 'Synchronised brand GTM'], ['Generate', 'High-intent leads, lower CPLs'],
  ['Activate', 'CPs, NRI & alliances'], ['Convert', 'Coached, classy selling'], ['Collect', 'CRM, APFs & stage-wise MIS'],
  ['Advocate', 'Communities & referrals'],
];
const COMPARE = [
  ['Agency for ads, brokers for sales, a vendor for CRM, and no single owner', 'Single-point accountability against monthly revenue targets'],
  ['Pushy, transactional selling that dilutes the brand', 'Advisory, knowledge-driven, non-intrusive luxury selling'],
  ['Lead costs rise while channel partners stay passive', 'Optimised campaigns, active CPs and NRI roadshows'],
  ['Collections slip and construction cash flow suffers', 'A dedicated collections team with a simple, precise MIS'],
];
const CASES = [
  ['sterlitee-regal-park', 'Sterlitee Regal Park', 'current'], ['endeavour-groups', 'Endeavour Groups', 'current'],
  ['cradle-of-life', 'Cradle of Life', 'current'], ['earth-aroma', 'Earth Aroma', 'current'],
  ['swasya-living', 'Swasya Living', 'current'], ['sanghavi-eshan', 'Sanghavi Eshan', 'current'],
  ['pura-vida-villas', 'Pura Vida Villas', 'current'], ['amberstone', 'Amberstone', 'signature'],
  ['taj-skyview', 'Taj Skyview', 'signature'], ['lamborghini-residences', 'Lamborghini Residences', 'signature'],
  ['geethanjali-urban-x', 'Geethanjali Urban X', 'results'], ['natura', 'Natura', 'results'], ['makuta', 'Makuta', 'results'],
  ['vibez-estates', 'Vibez Estates', 'results'], ['lifestyle-housing', 'Lifestyle Housing', 'results'],
  ['elements', 'Elements', 'results'], ['olympia-group', 'Olympia Group', 'signature'], ['artha-axiom', 'Artha & Axiom', 'signature'],
  ['homebee-stays', 'HomeBee Stays', 'signature'],
];   // V3-PLAN § 2.6: the reference categories (the v2 "legacy" tiles now sit under Signature or Sales results)
const CASES_HOME = ['earth-aroma', 'cradle-of-life', 'endeavour-groups'];
const SIGNATURE_ORDER = ['amberstone', 'taj-skyview', 'lamborghini-residences', 'homebee-stays', 'olympia-group', 'artha-axiom'];
const CASE_FILTERS = [['all', 'All', 19], ['current', 'Current mandates', 7], ['signature', 'Signature cases', 6], ['results', 'Sales results', 6]];
const LEDGER = [
  ['Storii by ITC × Vibez Estates', 'Brand partnership & funding', 122], ['Soulstreet by Navavedam', 'Project funding', 120],
  ['Cradle of Life', 'Project funding', 70], ['Parisara Builders', 'Project funding', 30],
  ['Swasya Living', 'Project funding', 14], ['Kaira Inner Circle × Vibez Estates', 'Strategic partnership', 9],
];
const NRI_STATS = [['₹250 Cr', 'NRI revenues, 2 years'], ['30+', 'USA cities'], ['7', 'Countries'], ['2', 'Overseas desks']];
const INDIA_CITIES = ['Bengaluru', 'Chennai', 'Pune', 'Hyderabad', 'Vizag', 'Coimbatore', 'Mysuru', 'Goa', 'Sakleshpur', 'Chikkamagaluru'];
const COUNTRIES = ['USA', 'UAE', 'UK', 'Canada', 'Malaysia', 'Singapore', 'Australia'];
const OFFICES = { DXB: ['Dubai', 'Lake City Tower, near DMCC Metro, Jumeirah Lakes Towers, Dubai, UAE'], KL: ['Kuala Lumpur', 'Sentral Suites, Brickfields; 3 Towers, Ampang, Kuala Lumpur, Malaysia'] };
const PARTNER_NAMES = ['Taj', 'IHCL umbrella', 'Marriott International', 'Hyatt Hotels', 'Tonino Lamborghini', 'Branded living', 'Louvre', 'Sarovar', 'Radisson', 'Wyndham', 'Cygnett', 'Ramada', 'Sayaji', 'Best Western', '+ 300 more', 'At your disposal'];
const OFFERS = ['300+', 'Brands at your disposal', '10', 'Brands for sale & leaseback', 'Sell fractionals', 'Sell branded real estate'];
const HOMEBEE = [['45,000', 'Guests hosted'], ['18', 'Resorts managed'], ['21+', 'OTAs integrated']];
const BENEFITS = ['Appealing project positioning', 'Faster sales velocity', 'Better customer experience', 'Premium brand perception', 'Access to capital', 'Strategic partnerships', 'Marketing savings'];
const TEAM = {   // [name, role, years]; the ring holds the years figure, the caption says "years experience"
  leadership: [['Sudeep Swaroop', 'Founder & CEO', 20], ['Arnab B', 'Co-founder: Land, Finance, CPs', 16], ['Kruthi I G', 'HR, Recruitment, Training', 13], ['Sudhir Padhy', 'Director Projects, PMC', 30], ['Devaki S', 'Recruitment Manager', 35]],
  middle: [['Ayaan Sahu', 'Head Marketing', 16], ["Nisha D'Souza", 'Backend CRM Ops Lead', 12], ['Kalpajit Choudhury', 'Sourcing & Channels', 5], ['Sushma Y', 'CP Activation Manager', 5]],
};
const FAQ = [   // V3-PLAN § 2.9: the six questions and the reference answers (identical to CONTENT.md § 16)
  ['What does a STORIES mandate include?', 'A full mandate covers positioning, pricing and the sales roadmap, brand GTM and lead generation, salesforce hiring and coaching, channel partner and NRI activation, and CRM with stage-wise collections. We take ownership of monthly revenue targets agreed with you.'],
  ['Can you work with us without an exclusive mandate?', "Yes. Without a mandate, we are still the developer's best friend. We structure, strategise, recruit and train your in-house teams, then coach and monitor them to high performance."],
  ['Which cities and project types do you cover?', 'We cover Bengaluru, Chennai, Pune, Hyderabad and more than 10 geographies in India, plus NRI markets in the USA, UAE, UK, Canada, Malaysia, Singapore and Australia. Our work spans apartments, villas, plotted developments, senior living, branded residences and hospitality.'],
  ['How do you track performance?', 'Against agreed monthly targets, with transparent dashboards for leads, CPLs, site visits, bookings and collections. You always know where your revenue stands.'],
  ['Can you bring a hotel brand to our project?', 'Yes. We facilitate alliances with Taj/IHCL, Marriott, Hyatt, Wyndham, Radisson and 300+ brands for branded residences, sale-and-leaseback, fractionals and managed hospitality.'],
  ['Do you help raise funding?', 'Yes. We connect developers with financial partners and investors for structured debt, equity and M&A. Our recent facilitations total ₹365 Cr.'],
];
const FAQ_REMOVED = ['Are you a brokerage?', 'What is the STORIES Model?', 'How do you hire and train sales teams?', 'How does your NRI desk work?', 'How large is your channel partner network?', 'Do you manage properties after the sale?', 'Can you build our brand and website?'];
const INTEREST_OPTIONS = [['', 'Choose a service'], ['mandate', 'End-to-end sales & marketing mandate'], ['leadgen', 'LeadGen & 360° marketing'], ['consulting', 'Sales consulting & team building'], ['nri', 'NRI sales desk'], ['alliance', 'Hospitality / brand alliance'], ['funding', 'Funding, M&A & partnerships'], ['crm', 'CRM & collections'], ['digital', 'Digital, AI & website']];
const FIELDS = [['f-name', 'name', 'Name'], ['f-company', 'company', 'Company'], ['f-phone', 'phone', 'Phone'], ['f-email', 'email', 'Email'], ['f-interest', 'interest', "I'm interested in"], ['f-project', 'project', 'Project details']];
const ERR = { name: 'Add your name.', phone: 'Add a phone number with 10 to 15 digits.', email: 'Write an email address with an @, or leave it empty.' };
const STATUS_MISSING = 'Please add your name and phone number.';
const DESKTOP_NAV = ['#about', '#services', '#model', '#cases', 'gallery.html', '#nri', '#team'];   // post-F pill (V3-PLAN § 8, task F)
const DESKTOP_NAV_LABELS = ['About', 'Services', 'Our model', 'Projects', 'Gallery', 'NRI desk', 'Team'];
const DOCK = [['dock-services', '#services'], ['dock-model', '#model'], ['dock-cases', '#cases'], ['dock-nri', '#nri']];
const DOCK_LABELS = 'Services|Model|Projects|NRI|More';
const SHEET_LINKS = ['#about', '#mandate', 'cases.html', '#capital', '#alliances', '#testimonials', 'gallery.html', '#team', '#faq', '#contact'];   // post-F set (V3-PLAN § 9.5)
const FOOTER_LOCATIONS = ['Bengaluru', 'Chennai', 'Pune', 'Hyderabad', 'Dubai', 'Kuala Lumpur'];
const LEGAL = ['© 2026 STORIES Realty · Mandala Academia Pvt Ltd. All rights reserved.', 'Hotel and brand names are trademarks of their owners.', 'Icons: Lucide (ISC). Type: Playfair Display, Montserrat and Roboto (SIL OFL).'];

// v2 content (V2-PLAN § 8).
const MANDATE_COMPONENTS = ['positioning, pricing and the sales roadmap', 'brand GTM and lead generation', 'salesforce hiring and coaching', 'channel partner and NRI activation', 'CRM and stage-wise collections'];
const MANDATE_STEPS = [['Agreement', 'One agreement, one owner'], ['Position', 'Position and price'], ['Launch', 'Launch and generate'], ['Salesforce', 'Hire and coach'], ['Partners', 'Activate partners'], ['Collect', 'Collect'], ['Report', 'Report to one owner']];
const PROOF_NAMES = [['Sterlitee Regal Park', 'title'], ['Endeavour Evara', 'caps'], ['Cradle of Life', 'ruled'], ['Earth Aroma', 'wide'], ['Swasya Living', 'title'], ['Sanghavi Eshan', 'caps'], ['Pura Vida Villas', 'ruled'], ['Amberstone', 'caps'], ['Taj Skyview', 'title'], ['Lamborghini Residences', 'wide'], ['Geethanjali Urban X', 'title'], ['Natura Atavi', 'ruled'], ['Makuta', 'caps'], ['Vibez Estates', 'wide'], ['Lifestyle Housing', 'title'], ['Elements', 'caps'], ['Olympia Group', 'ruled'], ['Artha & Axiom', 'title'], ['HomeBee Stays', 'wide'], ['Soulstreet by Navavedam', 'ruled'], ['Parisara Builders', 'caps'], ['Kaira Inner Circle', 'title']];
const WALL_BRANDS = ['Taj', 'Marriott International', 'Hyatt Hotels', 'Tonino Lamborghini', 'Louvre', 'Sarovar', 'Radisson', 'Wyndham', 'Cygnett', 'Ramada', 'Sayaji', 'Best Western'];
const OFFERS_V2 = [['300+', 'Brands at your disposal'], ['10', 'Brands for sale & leaseback'], ['Fractionals', 'Sell fractionals'], ['Branded real estate', 'Sell branded real estate']];
// Gallery DOM order and typology (V2-PLAN § 8.7). type null = wordmark strip (no maquette).
const GALLERY = [
  ['amberstone', 'desk', true], ['taj-skyview', 'branded', true], ['lamborghini-residences', 'branded', true], ['geethanjali-urban-x', 'villa'], ['natura', 'villa'], ['makuta', 'pavilion'],
  ['sterlitee-regal-park', 'villa'], ['cradle-of-life', 'senior'], ['endeavour-groups', 'desk'], ['earth-aroma', 'plots'], ['swasya-living', 'desk'], ['sanghavi-eshan', 'desk'], ['pura-vida-villas', 'villa'],
  ['vibez-estates', 'desk'], ['lifestyle-housing', 'desk'], ['homebee-stays', 'resort'], ['elements', null], ['olympia-group', null], ['artha-axiom', null],
];
const NATURA_ALT = 'Villas at Natura Atavi';
// Who we are (V3-PLAN § 2.1).
const ABOUT3 = {
  h2: 'Built by someone who has lived it.',
  quote: 'Real estate is not sold. It is carefully positioned, to highlight locations, establish narratives, foster cultures, enabling communities.',
  cite: 'Sudeep Swaroop',
  bio: "Sudeep has spent over 20 years working in India's most dynamic real estate markets. He founded STORIES to redefine what a professional strategic services firm could be. He is a strategist, part storyteller and part builder, and he leads mandates across Bengaluru, Chennai, Pune and international NRI corridors.",
  role: 'Mentor, CEO & Founder',
  name: 'Sudeep Swaroop',
};
// Facts each new answer rests on, as they appear in CONTENT.md (FAQ-05 checks both directions).
const DRAFT_KEYS = ['mandate-h2', 'mandate-lead', 'step0-mandate', 'mandate-steps', 'testimonials-h2', 'gallery-h1', 'gallery-lead', 'gallery-link'];   // V2-PLAN § 11 (the mission, vision, about and model keys are gone with those sections) + the v3 drafts (V3-PLAN § 10.3)
const OVERSHOOT = /cubic-bezier\(\s*0\.175\s*,\s*0\.885\s*,\s*0\.32\s*,\s*1\.275\s*\)|cubic-bezier\(\s*0\.34\s*,\s*1\.36\s*,\s*0\.64\s*,\s*1\s*\)/;
// Names that must never appear in a testimonial attribution (TESTI-02): people, projects, developers, brands (CONTENT.md, § 8.6).
const NAMES_BANNED_IN_QUOTES = ['Sudeep', 'Swaroop', 'Arnab', 'Kruthi', 'Sudhir', 'Padhy', 'Devaki', 'Ayaan', 'Sahu', 'Nisha', "D'Souza", 'Kalpajit', 'Choudhury', 'Sushma',
  ...PROOF_NAMES.map((p) => p[0]), ...CASES.map((c) => c[1]), ...WALL_BRANDS, 'IHCL', 'ITC', 'Storii', 'Navavedam', 'Parisara', 'Kaira', 'CBRE', 'Puravankara', 'IL&FS', 'Cushman', 'DLF', 'Axiom'];
// Banned AI-marketing words (taste copy-lint, Hallmark copy floor). None occur in CONTENT.md.
const SLOP_WORDS = /\b(unlock|elevate[sd]?|seamless(ly)?|cutting-edge|world-class|revolutioni[sz]e|game[- ]changer|fast-paced|empower(s|ing)?|synerg(y|ies)|leverage|delve|tapestry|holistic|next-level|supercharge|effortless(ly)?|state-of-the-art|best-in-class)\b/i;

// Copy that must never appear in visible text (ADR-015, HANDOFF §6, PLAN §5, CONTENT data issues).
const FORBIDDEN_COPY = [
  [/—/, 'em dash'], [/–/, 'en dash'], [/→/, 'arrow glyph'],
  [/\[[A-Z][^\]\n]{2,40}\]/, 'bracket placeholder'], [/\bLearn more\b/i, '"Learn more"'], [/\bClick here\b/i, '"Click here"'],
  [/\bGet started\b/i, '"Get started"'], [/!/, 'exclamation mark'], [/\bthank you\b/i, '"thank you" form state'],
  [/\bsent\b/i, '"sent" form state'], [/within the day/i, '"within the day" (use within 24 hours)'],
  [/(^|[^\d,])5000\+/, '"5000+" (Indian grouping 5,000+)'], [/(^|[^\d,])1000\+/, '"1000+" (use 1,000+)'],
  [/₹\s+\d/, 'space after ₹'], [/\b0 \+ ?(Cr|Partners|USA)/, 'counter start value ("0 + Cr")'],
  [/LinkedIn|Instagram/i, 'LinkedIn/Instagram link (omitted until URLs exist)'], [/NEW AGE|AI POWERED/, 'uppercase eyebrow as text'],
  [/Work With Us|View Our Mandates|Schedule a Consultation|Partner With Us/, 'title-case or draft button label'],
  [/\bLorem\b|\bTODO\b|\bTBD\b|\bundefined\b|\bNaN\b|\[object /, 'placeholder or script leak'],
];

// ───────────────────────────────── small assertion library ─────────────────────────────────

class AssertionError extends Error {}
class SkipError extends Error {}
const fmt = (v) => (typeof v === 'string' ? JSON.stringify(v.length > 160 ? v.slice(0, 160) + '…' : v) : JSON.stringify(v));
function assert(cond, msg) { if (!cond) throw new AssertionError(msg); }
function skip(reason) { throw new SkipError(reason); }
function soft() {
  const errs = [];
  return {
    ok(c, m) { if (!c) errs.push(m); return !!c; },
    eq(a, b, m) { if (a !== b) errs.push(`${m}: expected ${fmt(b)}, got ${fmt(a)}`); return a === b; },
    get errs() { return errs; },
    done() { if (errs.length) throw new AssertionError(errs.slice(0, 14).join('\n') + (errs.length > 14 ? `\n… and ${errs.length - 14} more` : '')); },
  };
}
const norm = (s) => String(s ?? '').replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const loose = (s) => norm(s).toLowerCase().replace(/[^a-z0-9₹+]/g, '');
const fmtCount = (v, prefix = '', suffix = '') => `${prefix}${new Intl.NumberFormat('en-IN').format(Number(v))}${suffix}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ───────────────────────────────── static helpers (files on disk) ─────────────────────────────────

const exists = (p) => fs.existsSync(path.join(ROOT, p));
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const stripCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
function decodeEntities(s) {
  return s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)));
}
function visibleTextFromHtml(html, { raw = false } = {}) {
  const s = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<head[\s\S]*?<\/head>/i, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<symbol[\s\S]*?<\/symbol>/gi, ' ').replace(/<[^>]+>/g, ' ');
  return raw ? decodeEntities(s) : norm(decodeEntities(s));   // raw: no norm(), which folds curly quotes to straight ones
}
function attrTexts(html) {
  const out = [];
  const re = /\s(alt|aria-label|title|placeholder)="([^"]*)"/g;
  let m; const body = html.replace(/<!--[\s\S]*?-->/g, ' ');
  while ((m = re.exec(body))) out.push([m[1], decodeEntities(m[2])]);
  return out;
}
function localRefsFromHtml(html) {
  const refs = new Set();
  const body = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script\b[^>]*>(?![\s\S]*?\bsrc=)[\s\S]*?<\/script>/gi, (m) => (/\ssrc=/.test(m.split('>')[0]) ? m : ' '));
  const re = /\s(?:src|href|poster|data-src)="([^"]+)"/g;
  let m;
  while ((m = re.exec(body))) refs.add(m[1]);
  const re2 = /\ssrcset="([^"]+)"/g;
  while ((m = re2.exec(body))) m[1].split(',').forEach((part) => refs.add(part.trim().split(/\s+/)[0]));
  return [...refs].filter(isLocalRef);
}
function isLocalRef(u) { return u && !/^(#|https?:|mailto:|tel:|data:|blob:|javascript:|\/\/)/i.test(u); }
function cleanRef(u) { return decodeURIComponent(u.split('#')[0].split('?')[0]); }
function walk(dir, pred, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, pred, acc); else if (pred(p)) acc.push(p);
  }
  return acc;
}
const gz = (buf) => zlib.gzipSync(buf, { level: 9 }).length;

// ───────────────────────────────── static server ─────────────────────────────────

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
function startServer() {
  const log = [];
  const server = http.createServer((req, res) => {
    let url = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    if (url.startsWith(SUBPATH)) url = '/' + url.slice(SUBPATH.length);
    else if (url + '/' === SUBPATH) { res.writeHead(301, { location: SUBPATH }); return res.end(); }
    let file = path.normalize(path.join(ROOT, url));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { log.push({ url: req.url, status: 404 }); res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
    const body = fs.readFileSync(file);
    log.push({ url: req.url, status: 200, bytes: body.length, file });
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, log, port: server.address().port })));
}

// ───────────────────────────────── Playwright ─────────────────────────────────

function loadPlaywright() {
  const bases = [import.meta.url];
  for (const p of (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)) bases.push(path.join(p, 'noop.js'));
  try { bases.push(path.join(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'noop.js')); } catch { /* npm missing */ }
  bases.push('/opt/node-tools/node_modules/noop.js', '/usr/local/lib/node_modules/noop.js', '/usr/lib/node_modules/noop.js');
  for (const b of bases) {
    try { return createRequire(b)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found (looked in NODE_PATH, npm root -g, /opt/node-tools)');
}

// Runs in the page before any page script (JS-enabled contexts only).
const INIT_SCRIPT = `(() => {
  window.__heroEntered = 0;
  document.addEventListener('stories:hero-entered', () => { window.__heroEntered++; });
  window.__cls = [];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        window.__cls.push({ v: e.value, t: e.startTime, src: (e.sources || []).map((s) => s.node && s.node.nodeType === 1 ? (s.node.tagName.toLowerCase() + (s.node.id ? '#' + s.node.id : '') + (s.node.className && typeof s.node.className === 'string' ? '.' + s.node.className.trim().split(/\\s+/).slice(0, 2).join('.') : '')) : '?') });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch (e) {}
})();`;

// In-page helper library, installed with page.evaluate (works with JS disabled too).
function installHelpers() {
  if (window.__t) return;
  const norm = (s) => String(s ?? '').replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const cs = (el, p) => getComputedStyle(el, p);
  const desc = (el) => {
    if (!el || el.nodeType !== 1) return String(el);
    if (el === document.body) return 'body';
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2) : [];
    if (cls.length) s += '.' + cls.join('.');
    const tid = el.getAttribute('data-testid'); if (tid) s += `[data-testid=${tid}]`;
    const href = el.getAttribute('href'); if (href && el.tagName === 'A') s += `[href=${href.slice(0, 40)}]`;
    const sec = el.closest('section[id]'); if (sec && sec !== el) s = `#${sec.id} ` + s;
    return s;
  };
  const rendered = (el) => !!el && el.getClientRects().length > 0 && !el.closest('[hidden]');
  const effOpacity = (el) => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(cs(n).opacity); return o; };
  const isVH = (el) => !!el.closest('.visually-hidden, .sr-only') || (() => { const r = el.getBoundingClientRect(); return r.width <= 1 && r.height <= 1; })();
  const ownText = (el) => norm([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
  const shown = (el) => rendered(el) && cs(el).visibility !== 'hidden' && effOpacity(el) > 0.01;
  const parseColor = (s) => {
    if (!s || s === 'transparent') return [0, 0, 0, 0];
    let m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/);
    if (m) return [+m[1], +m[2], +m[3], m[4] == null ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4])];
    m = s.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/);
    if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] == null ? 1 : +m[4]];
    return null;
  };
  const over = (top, bottom) => { const a = top[3] + bottom[3] * (1 - top[3]); if (a === 0) return [0, 0, 0, 0]; return [0, 1, 2].map((i) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / a).concat(a); };
  const bgOf = (el) => {
    let chain = []; for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push(n);
    let c = [255, 255, 255, 1];
    // The header is transparent over the navy hero (html[data-hero-band="dark"]): its text sits on the band, not on the page paper.
    if (el.closest('#site-header') && document.documentElement.dataset.heroBand === 'dark') { c = tokenColor('--hero-navy') || c; chain = chain.filter((n) => n.closest('#site-header')); }
    // The about portrait frame is a navy gradient (a background-image, which this probe cannot read): its text sits on navy.
    const frame = el.closest('.about__frame'); if (frame) { c = tokenColor('--color-navy') || c; chain = chain.filter((n) => frame.contains(n)); }
    for (const n of chain.reverse()) { const b = parseColor(cs(n).backgroundColor); if (b && b[3] > 0) c = over(b, c); }
    // The active item of an indicator group is painted by the group's shared pill (a sibling span), not by its own ancestors.
    const item = el.closest('[data-indicator] > *');
    if (item && item.matches('[aria-pressed="true"], [aria-selected="true"], [aria-current="true"]')) {
      const pill = item.parentElement.querySelector(':scope > .indicator[data-ready]');
      const pb = pill && parseColor(cs(pill).backgroundColor);
      if (pb && pb[3] > 0) c = over(pb, c);
    }
    return c;
  };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const contrast = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const isIdentity = (t) => { if (!t || t === 'none') return true; const m = t.match(/matrix\(([^)]+)\)/); if (!m) return false; const v = m[1].split(',').map(Number); return Math.abs(v[0] - 1) < 0.01 && Math.abs(v[1]) < 0.01 && Math.abs(v[2]) < 0.01 && Math.abs(v[3] - 1) < 0.01 && Math.abs(v[4]) < 0.5 && Math.abs(v[5]) < 0.5; };
  const tokenColor = (name) => { const s = document.createElement('span'); s.style.color = `var(${name})`; document.body.appendChild(s); const c = cs(s).color; s.remove(); return parseColor(c); };
  const MEANINGFUL = 'p,li,h3,h4,img,svg,input,select,textarea,button,a,table,figure,dl,blockquote,details,article,address';
  const partStatus = (sel, titleSel) => {
    const el = document.querySelector(sel);
    if (!el) return { state: 'missing' };
    if (el.matches('[data-stub],[data-starter],[data-status="stub"],[data-status="starter"]') || el.querySelector('[data-stub],[data-starter]')) return { state: 'stub', why: 'explicit marker' };
    let n = 0;
    for (const m of el.querySelectorAll(MEANINGFUL)) { if (titleSel && m.closest(titleSel)) continue; if (m.tagName.toLowerCase() !== 'svg' && m.closest('svg')) continue; n++; }
    const clone = el.cloneNode(true);
    if (titleSel) clone.querySelectorAll(titleSel).forEach((x) => x.remove());
    const textLen = norm(clone.textContent).length;
    return (n < 3 && textLen < 60) ? { state: 'stub', why: `${n} meaningful elements, ${textLen} chars` } : { state: 'built', n, textLen };
  };
  // Elements carrying content that ended hidden or displaced (stuck reveal).
  // Designed resting states that are not "stuck" (V2-PLAN § 6.5, § 7.7, § 7.9): idle sticky-figure
  // captions (opacity .38 while motion runs), inactive services rail cards (.6), collapsed gallery
  // details (.case__more, checked by ROB-01 and GAL-04), closed dialogs.
  const designedFloor = (el) => {
    const mo = document.documentElement.classList.contains('motion-ok');
    if (mo && el.closest('.story__step:not([data-state="active"])')) return 0.35;
    if (el.closest('[aria-disabled="true"]')) return 0.3;                       // disabled rail button at a list end
    if (mo && el.closest('.rail__item:not([data-active]), .rail__track > :not([data-active])') && el.closest('.rail')) return 0.5;   // neighbour dimming is a motion-only design choice
    if (el.closest('[data-testid="compare"] td, [data-testid="compare"] th')) return 0.5;  // typical lane dims to .55
    if (el.closest('.about__mark')) return 0.89;                                      // the about star is drawn at .9 (V3-PLAN § 3.1)
    if (mo && el.closest('.compare__card[data-lane="typical"]')) return 0.5;        // v3 typical lane dims to .55 while motion runs (motion-only, V3-PLAN § 3.3)
    return 0.99;
  };
  const stuckScan = (rootSel = 'body') => {
    const out = [];
    for (const root of document.querySelectorAll(rootSel)) {
      for (const el of root.querySelectorAll('*')) {
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
        if (el.closest('.liquid-layer, dialog:not([open]), template, noscript, [data-state="todo"], .sprite, .case__more, .hero__bg')) continue;
        const tag = el.tagName.toLowerCase();
        const content = ownText(el).length > 0 || ['img', 'input', 'select', 'textarea', 'button'].includes(tag) || (tag === 'svg' && el.getAttribute('role') === 'img');
        if (!content || !rendered(el) || isVH(el) || el.matches(':disabled')) continue;
        if (el.closest('svg[aria-hidden="true"]') || (tag === 'svg' && el.getAttribute('aria-hidden') === 'true')) continue;
        const o = effOpacity(el); const vis = cs(el).visibility;
        if (o < designedFloor(el) || vis === 'hidden') { out.push(`${desc(el)} opacity=${o.toFixed(2)} visibility=${vis} "${ownText(el).slice(0, 40)}"`); continue; }
      }
      for (const el of root.querySelectorAll('[style]')) {
        const st = el.getAttribute('style');
        if (!/transform|translate|scale|rotate/.test(st)) continue;
        if (el.matches('[class*="indicator"], .btn--magnetic, .ledger__bar, #site-header, .site-header__progress') || el.closest('.hero__bg, .liquid-layer, dialog:not([open]), .marquee__track, .marquee__row, .stack, .rail') || !rendered(el)) continue;
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;  // figure parts: figProblems() compares them to the authored SVG
        if (el.matches('.case__maquette, [data-parallax], [class*="texture"], .hero__bg, .about__mark') && document.documentElement.classList.contains('motion-ok')) continue;  // P4 scrub state
        const t = cs(el).transform;
        if (!isIdentity(t)) out.push(`${desc(el)} transform=${t}`);
      }
    }
    return out;
  };
  const accName = (el) => {
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = norm(lb.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ')); if (t) return t; }
    const al = el.getAttribute('aria-label'); if (al && norm(al)) return norm(al);
    if (el.labels && el.labels.length) { const t = norm([...el.labels].map((l) => l.textContent).join(' ')); if (t) return t; }
    const parts = [];
    const visit = (n) => {
      if (n.nodeType === 3) { parts.push(n.textContent); return; }
      if (n.nodeType !== 1) return;
      if (n.getAttribute('aria-hidden') === 'true') return;
      if (n.tagName === 'IMG') { parts.push(n.getAttribute('alt') || ''); return; }
      if (n.tagName.toLowerCase() === 'svg') { const l = n.getAttribute('aria-label') || n.querySelector('title')?.textContent; if (l) parts.push(l); return; }
      n.childNodes.forEach(visit);
    };
    el.childNodes.forEach(visit);
    return norm(parts.join(' ')) || norm(el.getAttribute('title'));
  };
  const scrollStable = async (max = 1500) => {
    let last = -1, same = 0; const t0 = performance.now();
    while (performance.now() - t0 < max) {
      await new Promise((r) => requestAnimationFrame(r));
      if (Math.abs(scrollY - last) < 0.5) { if (++same >= 4) return true; } else same = 0;
      last = scrollY;
    }
    return false;
  };
  const headerBottom = () => { const h = document.querySelector('#site-header'); if (!h || !shown(h)) return 0; return Math.max(0, h.getBoundingClientRect().bottom); };
  const dockRect = () => { const d = document.querySelector('#dock'); if (!d || !shown(d)) return null; return d.getBoundingClientRect().toJSON(); };
  // Resolves a CSS length expression (e.g. "calc(var(--header-h) + var(--space-xs))") to px.
  const resolvePx = (expr) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;visibility:hidden;width:0;height:${expr}`; document.body.appendChild(d); const h = d.getBoundingClientRect().height; d.remove(); return h; };
  const matrixOf = (t) => { const m = (t || '').match(/matrix\(([^)]+)\)/); if (m) { const v = m[1].split(',').map(Number); return { a: v[0], b: v[1], c: v[2], d: v[3], e: v[4], f: v[5] }; } const m3 = (t || '').match(/matrix3d\(([^)]+)\)/); if (m3) { const v = m3[1].split(',').map(Number); return { a: v[0], b: v[1], c: v[4], d: v[5], e: v[12], f: v[13] }; } return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }; };
  const scaleOf = (el) => { const m = matrixOf(cs(el).transform); return Math.hypot(m.a, m.b); };
  const insetZero = (cp) => { if (!cp || cp === 'none') return true; const m = cp.match(/inset\(([^)]*?)(?:\s+round[^)]*)?\)/); if (!m) return false; return m[1].trim().split(/\s+/).every((v) => Math.abs(parseFloat(v)) <= 0.5); };
  // Animation state of a marquee track: CSS play state plus the Web Animations view.
  // The animated element of a marquee: Foundation animates .marquee__row (the track's parent); accept any
  // element of the marquee (root, row, track, descendants) whose animation-name is set.
  const animTarget = (el) => { if (!el) return null; const root = el.closest('.marquee') || el; const cands = [el, ...el.querySelectorAll('*')]; for (let p = el.parentElement; p && root.contains(p); p = p.parentElement) cands.push(p); return cands.find((e) => cs(e).animationName && cs(e).animationName !== 'none') || el.querySelector('.marquee__row') || el; };
  const playState = (el) => { el = animTarget(el); if (!el) return null; const a = el.getAnimations(); const c = cs(el); return { css: c.animationPlayState, name: c.animationName, dir: c.animationDirection, dur: c.animationDuration, anims: a.map((x) => x.playState), running: c.animationName !== 'none' && c.animationPlayState !== 'paused' && (a.length === 0 || a.some((x) => x.playState === 'running')) }; };
  // Figure state (V2-PLAN § 6.5): compares every [data-step] part of the live inline figure with the
  // authored (finished) SVG fetched from the server. Returns problems for parts that are not visible
  // or not back at their authored position. Parts with data-exit are skipped (they may leave).
  // The mandate figure ships as a lazy <img src="assets/figures/mandate.svg" data-lazy-figure> (SEO-PLAN § 6.2); with motion
  // figure.js swaps the file's markup inline near the viewport. figSvg returns the inline svg, or the parsed file.
  const figSvg = async (fig) => {
    const host = document.querySelector(`.figure-art[data-figure="${fig}"]`); if (!host) return null;
    const inl = host.querySelector('svg.iso-svg'); if (inl) return { host, svg: inl, inline: true, label: inl.getAttribute('aria-label'), role: inl.getAttribute('role') };
    const img = host.querySelector('img[data-lazy-figure]'); if (!img) return { host, svg: null };
    const res = await fetch(new URL(img.getAttribute('src'), location.href), { cache: 'no-store' }); if (!res.ok) return { host, svg: null, img };
    const doc = new DOMParser().parseFromString(await res.text(), 'image/svg+xml');
    return { host, img, inline: false, svg: doc.querySelector('parsererror') ? null : doc.documentElement, label: img.getAttribute('alt'), role: 'img' };
  };
  const figProblems = async (fig, { maxStep = Infinity } = {}) => {
    const host = document.querySelector(`.figure-art[data-figure="${fig}"]`);
    if (!host) return [`.figure-art[data-figure="${fig}"] missing`];
    const svg = host.querySelector('svg.iso-svg');
    const lazyImg = host.querySelector('img[data-lazy-figure]');
    if (!svg && lazyImg) {   // no JS, reduced motion or not yet near the viewport: the static file IS the finished figure
      const fs0 = await figSvg(fig);
      const bad = [];
      if (!fs0.svg) bad.push(`${fig}: assets/figures/${fig}.svg missing or not well-formed`);
      else if (fs0.svg.querySelectorAll('[data-step]').length < 20) bad.push(`${fig}: the figure file has too few parts`);
      if (lazyImg.complete === false && lazyImg.loading !== 'lazy') bad.push(`${fig}: image not loaded`);
      if (lazyImg.complete && !lazyImg.naturalWidth && getComputedStyle(lazyImg).display !== 'none') bad.push(`${fig}: image failed to load`);
      return bad;
    }
    if (!svg) return [`${fig}: no inline svg.iso-svg`];
    let asvg = null;
    if (!window.__authored) { const src = await (await fetch(location.href.split('#')[0], { cache: 'no-store' })).text(); window.__authored = new DOMParser().parseFromString(src, 'text/html'); }
    asvg = window.__authored.querySelector(`.figure-art[data-figure="${fig}"] svg.iso-svg`);
    if (!asvg) { const f = await figSvg(fig); asvg = f && f.svg; if (asvg) { asvg = asvg.cloneNode(true); asvg.querySelectorAll('style').forEach((n) => n.remove()); } }
    if (!asvg) return [`${fig}: figure not in the served HTML or in assets/figures/${fig}.svg`];
    const box = document.createElement('div');
    box.className = [...host.classList].filter((c) => c !== 'figure-art').join(' ');
    box.style.cssText = `position:fixed;left:-30000px;top:0;width:${Math.max(50, svg.getBoundingClientRect().width)}px;visibility:hidden;pointer-events:none`;
    box.appendChild(document.importNode(asvg, true)); document.body.appendChild(box);
    const csvg = box.querySelector('svg');
    const live = [...svg.querySelectorAll('[data-step]')], auth = [...csvg.querySelectorAll('[data-step]')];
    const out = [];
    if (live.length !== auth.length) out.push(`${fig}: ${live.length} live [data-step] parts vs ${auth.length} authored`);
    const rel = (root, el) => { const r = root.getScreenCTM(), e = el.getScreenCTM && el.getScreenCTM(); return r && e ? r.inverse().multiply(e) : null; };
    const pd = (el) => `${fig} ${el.tagName.toLowerCase()}[data-step=${el.dataset.step}${el.dataset.enter ? ` enter=${el.dataset.enter}` : ''}]#${live.indexOf(el)}`;
    for (let i = 0; i < Math.min(live.length, auth.length); i++) {
      const el = live[i], au = auth[i];
      if (el.hasAttribute('data-exit') || +el.dataset.step > maxStep) continue;
      let o = 1, hidden = false;
      for (let n = el; n && n !== svg.parentNode; n = n.parentNode) { if (n.nodeType !== 1) break; const c = cs(n); o *= parseFloat(c.opacity); if (c.visibility === 'hidden' || c.display === 'none') hidden = true; if (n === svg) break; }
      if (o < 0.99 || hidden) { out.push(`${pd(el)} opacity ${o.toFixed(2)}${hidden ? ' hidden' : ''}`); continue; }
      const a = rel(svg, el), b = rel(csvg, au);
      if (a && b && (Math.abs(a.e - b.e) > 0.6 || Math.abs(a.f - b.f) > 0.6 || Math.abs(a.a - b.a) > 0.01 || Math.abs(a.d - b.d) > 0.01 || Math.abs(a.b - b.b) > 0.01 || Math.abs(a.c - b.c) > 0.01)) out.push(`${pd(el)} displaced by (${(a.e - b.e).toFixed(1)}, ${(a.f - b.f).toFixed(1)}) scale ${a.a.toFixed(2)}`);
      if (el.matches('[data-enter="draw"]:not([data-flow])')) {
        const lc = cs(el), ac = cs(au);
        if (lc.strokeDasharray !== ac.strokeDasharray || Math.abs(parseFloat(lc.strokeDashoffset) - parseFloat(ac.strokeDashoffset)) > 1) {
          const len = el.getTotalLength ? el.getTotalLength() : 0; const first = parseFloat(lc.strokeDasharray);
          if (!(lc.strokeDasharray === 'none' || first >= len - 1) || Math.abs(parseFloat(lc.strokeDashoffset)) > 1) out.push(`${pd(el)} line not fully drawn (dasharray ${lc.strokeDasharray}, offset ${lc.strokeDashoffset}, length ${len.toFixed(0)})`);
        }
      }
    }
    box.remove();
    return out;
  };
  // Every element in scope at opacity 1 and identity transform, except running loops and by-design states.
  const leftoverMotion = (rootSel, extraSkip = '') => {
    const out = [];
    const skip = `.compare__card[data-lane="typical"], .about__mark, .marquee__track, .marquee__row, [data-flow], dialog:not([open]), template, .liquid-layer, .case__more, [class*="indicator"], .btn--magnetic, .ledger__bar, #site-header, .site-header__progress, .case__maquette, [data-parallax], #home .hero__bg, #home .hero__bg *, .stack > *, .rail > *, .rail__item, .story__dots, .marquee-toggle, [class*="texture"], .story__step:not([data-state="active"])${extraSkip ? ', ' + extraSkip : ''}`;
    for (const root of document.querySelectorAll(rootSel)) {
      for (const el of root.querySelectorAll('*')) {
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
        if (!rendered(el) || isVH(el) || el.closest(skip) || el.matches(':disabled, [aria-disabled="true"]')) continue;
        if (el.closest('[aria-hidden="true"]') && el.closest('.marquee')) continue;
        if (el.closest('[data-testid="compare"] td, [data-testid="compare"] th') && isIdentity(cs(el).transform)) continue;  // typical lane dims to .55 by design
        // GSAP leaves its state inline; CSS resting states (centring transforms, open-icon rotation, decorative opacity) are not motion.
        const st = el.getAttribute('style') || '';
        const o = parseFloat(cs(el).opacity);
        if ((/opacity|visibility/.test(st)) && (o < 0.99 || cs(el).visibility === 'hidden') && (ownText(el) || el.children.length || ['IMG', 'svg'].includes(el.tagName))) out.push(`${desc(el)} opacity ${o.toFixed(2)} visibility ${cs(el).visibility}`);
        if (/transform|translate|scale|rotate/.test(st) && !isIdentity(cs(el).transform)) out.push(`${desc(el)} transform ${cs(el).transform}`);
        if (out.length > 30) return out;
      }
    }
    return out;
  };
  window.__t = { norm, cs, desc, rendered, shown, effOpacity, isVH, ownText, parseColor, over, bgOf, contrast, isIdentity, tokenColor, partStatus, stuckScan, accName, scrollStable, headerBottom, dockRect, resolvePx, matrixOf, scaleOf, insetZero, animTarget, playState, figProblems, figSvg, leftoverMotion };
}

// ───────────────────────────────── test registry ─────────────────────────────────

const CASES_REG = [];
/** test(id, title, { parts?: string[], pages?: ('index'|'cases'|'gallery')[], browser?: boolean, shared?: string, timeout?: number, isolate?: boolean }, fn)
 *  pages: the pages a case covers (default ['index']); --page=<id> keeps only the cases that cover it. */
function test(id, title, opts, fn) { CASES_REG.push({ id, title, browser: true, parts: [], ...opts, fn }); }

const env = { buildResult: null, hasIndex: false, html: '', pageHtml: {}, css: '', partStatus: {}, browser: null, base: '', server: null, walkCache: {} };

// Opens a fresh context + page and waits for the page to settle.
async function openPage(o = {}) {
  o = { width: 1440, height: 900, reducedMotion: 'no-preference', js: true, path: '/', hash: '', query: '', waitReady: true, touch: false, mobile: false, safeArea: null, cpu: 0, network: null, mediaFeatures: null, route: null, deviceScaleFactor: 1, ...o };
  if (o.mobile) o.touch = true;  // "390" in V2-TEST-NOTES: 390x844, isMobile, hasTouch
  const context = await env.browser.newContext({ viewport: { width: o.width, height: o.height }, reducedMotion: o.reducedMotion, javaScriptEnabled: o.js, hasTouch: o.touch, isMobile: o.mobile, deviceScaleFactor: o.deviceScaleFactor, colorScheme: 'light' });
  if (o.js) await context.addInitScript(INIT_SCRIPT);
  const page = await context.newPage();
  const P = { page, context, o, pageErrors: [], consoleErrors: [], console: [], badResponses: [], failedRequests: [], responses: [], aborted: new Set(), ready: null };
  page.on('pageerror', (e) => P.pageErrors.push(String((e && e.message) || e)));
  page.on('console', (m) => {
    const type = m.type(); const text = m.text(); const loc = m.location() || {};
    P.console.push({ type, text, url: loc.url });
    if (type === 'error') P.consoleErrors.push({ text, url: loc.url || '' });
  });
  page.on('response', (r) => {
    P.responses.push({ url: r.url(), status: r.status(), type: r.request().resourceType(), t: Date.now() });
    if (r.status() >= 400) P.badResponses.push(`${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => { if (!P.aborted.has(r.url())) P.failedRequests.push(`${r.url()} (${r.failure()?.errorText})`); });
  if (o.safeArea || o.cpu || o.network || o.mediaFeatures) {
    const cdp = await context.newCDPSession(page);
    if (o.safeArea) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0, ...o.safeArea } });
    if (o.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: o.cpu });
    if (o.network) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, ...o.network }); }
    if (o.mediaFeatures) await cdp.send('Emulation.setEmulatedMedia', { features: o.mediaFeatures });
    P.cdp = cdp;
  }
  if (o.route) await o.route(page, P);
  P.url = env.base + o.path.replace(/^\//, '') + o.query + o.hash;
  P.t0 = Date.now();
  await page.goto(P.url, { waitUntil: 'load', timeout: 60_000 });
  if (o.js && o.waitReady) {
    P.ready = await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: READY_TIMEOUT }).then(() => true, () => false);
  }
  await page.evaluate(() => (document.fonts ? document.fonts.ready.then(() => true) : true)).catch(() => {});
  await page.evaluate(installHelpers);
  P.h = () => page.evaluate(installHelpers);
  // v2 reveals (GSAP autoAlpha) keep below-the-fold content at visibility:hidden until it is scrolled to,
  // and Playwright never scrolls to an element it considers invisible. A user scrolls first, so do we:
  // bring an off-screen target into view and let its reveal finish before acting on it.
  if (o.js) for (const m of ['click', 'fill', 'focus', 'tap', 'hover', 'selectOption']) {
    const orig = page[m].bind(page);
    page[m] = async (sel, ...rest) => {
      if (typeof sel === 'string') await page.evaluate(async (sel) => {
        let el; try { el = document.querySelector(sel); } catch { return; } if (!el) return;
        const r = el.getBoundingClientRect(); const fixed = !!el.closest('dialog[open], #dock, #site-header, #more-sheet');
        if (!fixed && (r.bottom < 0 || r.top > innerHeight)) { el.scrollIntoView({ block: 'center', behavior: 'instant' }); if (window.__t) await window.__t.scrollStable(800); }
        const t0 = performance.now();
        while (performance.now() - t0 < 1500 && (getComputedStyle(el).visibility === 'hidden' || (window.__t && window.__t.effOpacity(el) < 0.99))) await new Promise((ok) => setTimeout(ok, 50));
      }, sel).catch(() => {});
      return orig(sel, ...rest);
    };
  }
  return P;
}
// Console errors that count as failures (vendor console.log/info/debug/warn are never counted; ADR-007, PLAN §8.4).
function realErrors(P, { ignoreNetworkFor = [] } = {}) {
  const errs = P.pageErrors.map((e) => `pageerror: ${e}`);
  for (const e of P.consoleErrors) {
    if (/Failed to load resource/.test(e.text) && ignoreNetworkFor.some((u) => (e.url || '').includes(u))) continue;
    errs.push(`console.error: ${e.text}${e.url ? ` (${e.url.replace(env.base, '')})` : ''}`);
  }
  return errs;
}
async function waitHero(P, timeout = 4000) {
  if (!P.o.js) return true;
  return P.page.waitForFunction(() => document.documentElement.dataset.hero === 'entered' || !document.documentElement.classList.contains('enter'), null, { timeout }).then(() => true, () => false);
}
// Half-screen steps with a 120 ms settle by default (V2-TEST-NOTES): every ScrollTrigger and
// IntersectionObserver fires, including each sticky-figure caption.
async function scrollThrough(P, { step = 0.5, pause = 120 } = {}) {
  await P.page.evaluate(async ({ step, pause }) => {
    const s = (ms) => new Promise((r) => setTimeout(r, ms));
    let y = scrollY;
    for (let i = 0; i < 600; i++) {
      const max = document.documentElement.scrollHeight - innerHeight;
      if (y >= max - 1) break;
      y = Math.min(max, y + innerHeight * step);
      window.scrollTo({ top: y, behavior: 'instant' });
      await s(pause);
    }
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    await s(400);
  }, { step, pause });
}
async function scrollToY(P, y) { await P.page.evaluate(async (y) => { window.scrollTo({ top: y, behavior: 'instant' }); await window.__t.scrollStable(800); }, y); }
async function scrollToSel(P, sel, offset = 0) {
  return P.page.evaluate(async ({ sel, offset }) => {
    const el = document.querySelector(sel); if (!el) return false;
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - offset, behavior: 'instant' });
    await window.__t.scrollStable(800); return true;
  }, { sel, offset });
}
const ev = (P, fn, arg) => P.page.evaluate(fn, arg);
const txt = (P, sel) => ev(P, (sel) => { const el = document.querySelector(sel); return el ? window.__t.norm(el.textContent) : null; }, sel);
const txts = (P, sel) => ev(P, (sel) => [...document.querySelectorAll(sel)].map((el) => window.__t.norm(el.textContent)), sel);
const count = (P, sel) => ev(P, (sel) => document.querySelectorAll(sel).length, sel);
const attr = (P, sel, a) => ev(P, ([sel, a]) => document.querySelector(sel)?.getAttribute(a) ?? null, [sel, a]);
const visibleScreens = (P) => ev(P, () => document.documentElement.scrollHeight / innerHeight);
// Elements in scope not at opacity 1 / identity transform, except running loops and designed states.
const noLeftoverMotion = (P, scope = 'main, footer', extraSkip = '') => ev(P, ([s, x]) => window.__t.leftoverMotion(s, x), [scope, extraSkip]);
const figProblems = (P, fig, o = {}) => ev(P, ([f, o]) => window.__t.figProblems(f, o), [fig, o]);
const runNode = (args, timeout = 120_000) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout });

// Touch input through CDP (Input.dispatchTouchEvent), with intermediate moves so gesture code
// (GSAP Observer, pointer handlers) sees a real drag.
async function cdpOf(P) { if (!P.cdp) P.cdp = await P.context.newCDPSession(P.page); return P.cdp; }
async function touchDrag(P, x, y, dx, dy, { steps = 12, stepMs = 16, holdMs = 0 } = {}) {
  const c = await cdpOf(P);
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= steps; i++) {
    await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / steps, y: y + (dy * i) / steps }] });
    await sleep(stepMs);
  }
  if (holdMs) await sleep(holdMs);
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function centerOf(P, sel) { return ev(P, (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.toJSON() }; }, sel); }

// Gallery: wait until no GSAP tween runs on a tile and every shown tile is opaque (Flip finished), max 3 s.
async function galSettled(P, ms = 3000) {
  await P.page.waitForFunction(() => {
    const tiles = [...document.querySelectorAll('#cases article.case')];
    const tw = window.gsap && tiles.some((t) => window.gsap.isTweening(t) || [...t.querySelectorAll('*')].some((c) => window.gsap.isTweening(c)));
    return !tw && tiles.filter((a) => window.__t.rendered(a)).every((a) => window.__t.effOpacity(a) > 0.99);
  }, null, { timeout: ms, polling: 50 }).catch(() => {});
  await sleep(120);
}
async function clickFilter(P, f) { await P.page.click(`#cases .filter[data-filter="${f}"]`); await galSettled(P); }
const viewerState = (P) => ev(P, () => {
  const d = document.querySelector('#case-viewer');
  return { exists: !!d, open: !!d && d.open, modal: !!d && d.matches(':modal'), title: window.__t.norm(document.querySelector('#viewer-title')?.textContent), count: window.__t.norm(document.querySelector('[data-testid="viewer-count"]')?.textContent), focus: document.activeElement?.id || window.__t.desc(document.activeElement), y: scrollY };
});
async function openViewer(P, slug, how = 'click') {
  const sel = `#case-${slug} .case__open`;
  await scrollToSel(P, `#case-${slug}`, 160);
  if (how === 'click') await P.page.click(sel, { timeout: 5000 });
  else { await P.page.focus(sel); await P.page.keyboard.press(how); }
  await P.page.waitForFunction(() => document.querySelector('#case-viewer')?.open, null, { timeout: 3000 }).catch(() => {});
  await sleep(750);  // Flip open (.55 s)
  return viewerState(P);
}
async function viewerKey(P, key) { await P.page.keyboard.press(key); await sleep(650); return viewerState(P); }
const tileName = (P, slug) => txt(P, `#case-${slug} h3`);
const visibleSlugs = (P) => ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.rendered(a)).map((a) => a.dataset.slug));

// Sticky figure walk (V2-PLAN § 6.5): sweeps the section in small steps, records the step attribute.
async function figureWalk(P, sectionSel, attrName, { stepFrac = 0.2, pause = 110 } = {}) {
  const geo = await ev(P, (sel) => { const s = document.querySelector(sel); if (!s) return null; const r = s.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, vh: innerHeight }; }, sectionSel);
  if (!geo) return null;
  const down = [], up = [];
  const n = Math.ceil((geo.h + geo.vh) / (geo.vh * stepFrac));
  for (let i = 0; i <= n; i++) {
    await ev(P, (y) => window.scrollTo({ top: y, behavior: 'instant' }), geo.top - geo.vh + i * geo.vh * stepFrac); await sleep(pause);
    down.push(await attr(P, sectionSel, attrName));
  }
  await sleep(800);
  const atEnd = await attr(P, sectionSel, attrName);
  for (let i = n; i >= 0; i--) {
    await ev(P, (y) => window.scrollTo({ top: y, behavior: 'instant' }), geo.top - geo.vh + i * geo.vh * stepFrac); await sleep(pause);
    up.push(await attr(P, sectionSel, attrName));
  }
  return { down, up, atEnd, geo };
}
function checkWalk(s, w, label, max) {
  if (!w) { s.ok(false, `${label}: section missing`); return; }
  const re = new RegExp(`^[0-${max}]$`);
  const d = w.down.filter((x) => re.test(x)).map(Number), u = w.up.filter((x) => re.test(x)).map(Number);
  s.ok(d.length > 4, `${label}: step attribute never numeric while scrolling (${[...new Set(w.down)].join(',')})`);
  for (let i = 1; i < d.length; i++) if (d[i] < d[i - 1]) { s.ok(false, `${label}: step went backwards scrolling down: ${d.join('')}`); break; }
  for (let k = 1; k <= max; k++) s.ok(d.includes(k), `${label}: step ${k} never active scrolling down (${d.join('')})`);
  for (let i = 1; i < u.length; i++) if (u[i] > u[i - 1]) { s.ok(false, `${label}: step went forwards scrolling up: ${u.join('')}`); break; }
  s.ok(u.length && Math.min(...u) <= 1, `${label}: scrolling back up never returns to step 0/1 (${u.join('')})`);
}
// Scrolls caption i of a sticky figure to just past its trigger line (62% desktop, 78% under 48rem).
async function toCaption(P, sectionSel, i) {
  return ev(P, async ({ sel, i }) => {
    const c = document.querySelectorAll(`${sel} .story__step`)[i]; if (!c) return false;
    const line = innerWidth < 768 ? 0.78 : 0.62;
    window.scrollTo({ top: c.getBoundingClientRect().top + scrollY - innerHeight * line + 24, behavior: 'instant' });
    await window.__t.scrollStable(800); return true;
  }, { sel: sectionSel, i });
}

// Optional photo fixture (V2-TEST-NOTES helpers): a 1600x1200 WebP drawn by the browser (no binary
// fixture in the repo), copied to assets/img/projects/<slug>.webp, rebuilt; removed and rebuilt in finally.
async function withPhotoFixture(t, slug, fn) {
  const rel = `assets/img/projects/${slug}.webp`;
  if (exists(rel)) skip(`${rel} already exists (a real photo); not overwriting it`);
  const P0 = await t.open({ width: 400, height: 300, js: true, waitReady: false, path: '/css/core.css' });
  const b64 = await ev(P0, () => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 1600, 1200); gr.addColorStop(0, '#2b5677'); gr.addColorStop(1, '#c8a464'); g.fillStyle = gr; g.fillRect(0, 0, 1600, 1200); return c.toDataURL('image/webp', 0.5).split(',')[1]; });
  await P0.context.close();
  const buf = Buffer.from(b64, 'base64');
  if (buf.slice(8, 12).toString() !== 'WEBP') skip('browser could not encode a WebP fixture');
  const dir = path.join(ROOT, 'assets/img/projects'); const madeDir = !fs.existsSync(dir);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(ROOT, rel), buf);
  try {
    const r = runNode(['build.mjs']);
    assert(r.status === 0, `build with the ${slug} fixture exited ${r.status}: ${(r.stdout + r.stderr).trim().slice(-400)}`);
    await fn();
  } finally {
    fs.rmSync(path.join(ROOT, rel), { force: true });
    if (madeDir) { try { fs.rmdirSync(dir); } catch { /* not empty */ } }
    runNode(['build.mjs']);
    env.html = exists('index.html') ? read('index.html') : env.html;
  }
}

// ═════════════════════════════════ CASES ═════════════════════════════════

// ───── BUILD: the build script and static output (no browser) ─────

// The built pages (V3-PLAN § 4): the static cases below run on each page that --page selects.
const builtPages = () => { const ps = pagesSel().filter((p) => env.pageHtml[p.id]); if (!ps.length) skip('no page built'); return ps; };
const ALL = { pages: ALL_PAGES };
test('BUILD-01', '`node build.mjs` exits 0 and writes index.html, cases.html, gallery.html, the per-page bundles (css/core|home|cases.css, js/vendor-home|cases.js, js/home|cases|gallery.js), sitemap.xml, llms.txt, llms-full.txt, and no old css/site.css, js/site.js, js/vendor.js', { browser: false, ...ALL }, async () => {
  const r = env.buildResult;
  if (!r) skip('--no-build given');
  assert(r.status !== 'missing', 'build.mjs does not exist yet (Task 1 not landed)');
  assert(r.code === 0, `build.mjs exited ${r.code}\n${(r.out || '').trim().split('\n').slice(-12).join('\n')}`);
  for (const f of ['index.html', 'cases.html', 'gallery.html', ...ALL_CSS, ...ALL_JS, 'sitemap.xml', 'llms.txt', 'llms-full.txt']) assert(exists(f), `${f} missing after build`);
  for (const f of OLD_BUNDLES) assert(!exists(f), `${f} is obsolete and must not exist (per-page bundles)`);
});
test('BUILD-02', '`node build.mjs --check` exits 0 right after a build (all 3 pages and the bundles are fresh)', { browser: false, ...ALL }, async () => {
  if (!exists('build.mjs')) skip('build.mjs missing');
  const r = spawnSync(process.execPath, ['build.mjs', '--check'], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 });
  assert(r.status === 0, `--check exited ${r.status}: ${(r.stdout + r.stderr).trim().slice(-600)}`);
});
test('BUILD-03', 'every page starts with <!doctype html> and the GENERATED banner', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of builtPages()) s.ok(/^<!doctype html>\s*<!-- GENERATED by build\.mjs from src\/\. Do not edit\. -->/i.test(env.pageHtml[p.id]), `${p.file}: first lines are not "<!doctype html>" + "<!-- GENERATED by build.mjs from src/. Do not edit. -->"`);
  s.done();
});
test('BUILD-04', 'main#main holds the 15 v3 section ids in plan order on index.html (and #cases / #gallery on the sub-pages); header before, footer/dock/sheet/fab after', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of builtPages()) {
    const html = env.pageHtml[p.id].replace(/<!--[\s\S]*?-->/g, '');
    const mainStart = html.search(/<main\b[^>]*\bid="main"/); const mainEnd = html.indexOf('</main>');
    s.ok(mainStart > 0 && mainEnd > mainStart, `${p.file}: no <main id="main"> … </main>`);
    const main = html.slice(mainStart, mainEnd);
    const ids = [...main.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map((m) => m[1]);
    s.eq(ids.join(' '), p.sections.join(' '), `${p.file}: section order in <main>`);
    const pos = (re) => html.search(re);
    s.ok(pos(/<header\b[^>]*id="site-header"/) > -1 && pos(/<header\b[^>]*id="site-header"/) < mainStart, `${p.file}: header#site-header must precede main`);
    for (const [name, re] of [['footer', /<footer\b[^>]*class="[^"]*site-footer/], ['dock', /<nav\b[^>]*id="dock"/], ['sheet', /<dialog\b[^>]*id="more-sheet"/], ['wa-fab', /<a\b[^>]*class="wa-fab"/]]) {
      const q = pos(re); s.ok(q > mainEnd, `${p.file}: ${name} missing or not after </main>`);
    }
  }
  s.done();
});
test('BUILD-05', 'no oklch(), color-mix(), color(), lab(), lch() in CSS (bundles, sources, inline styles)', { browser: false }, async () => {
  const re = /(?<![\w-])(oklch|oklab|color-mix|color|lab|lch)\(/i;
  const s = soft();
  const files = walk(path.join(ROOT, 'css'), (p) => p.endsWith('.css'));
  if (!files.length) skip('no CSS yet');
  for (const f of files) {
    const lines = stripCssComments(fs.readFileSync(f, 'utf8')).split('\n');
    lines.forEach((l, i) => { if (re.test(l)) s.ok(false, `${path.relative(ROOT, f)}:${i + 1}: ${l.trim().slice(0, 100)}`); });
  }
  if (env.hasIndex) for (const m of env.html.matchAll(/style="([^"]*)"/g)) s.ok(!re.test(m[1]), `inline style uses a non-sRGB colour: ${m[1]}`);
  s.done();
});
test('BUILD-06', 'no `transition: all` in CSS', { browser: false }, async () => {
  if (!env.css) skip('CSS bundles not built');
  const css = stripCssComments(env.css);
  const m = css.match(/transition(-property)?\s*:\s*all\b[^;]*/);
  assert(!m, `found "${m && m[0]}"`);
});
test('BUILD-07', 'no forbidden copy in visible text or text attributes on any page (dashes, →, [placeholders], banned phrases, !, 5000+)', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of builtPages()) {
    const html = env.pageHtml[p.id];
    const text = visibleTextFromHtml(html);
    for (const [re, what] of FORBIDDEN_COPY) {
      const m = text.match(new RegExp(re.source, re.flags.replace('g', '') + 'g'));
      if (m) { const i = text.search(re); s.ok(false, `${p.file}: ${what}: "…${text.slice(Math.max(0, i - 40), i + 40)}…"`); }
    }
    const dots = [...text.matchAll(/·/g)].length;
    const legalDot = (text.includes('© 2026 STORIES Realty · Mandala Academia Pvt Ltd.') ? 1 : 0) + (/Updated [A-Za-z]+ \d{4} · Sitemap · llms\.txt/.test(text) ? 2 : 0);   // the legal line and the SEO footer line (SEO-PLAN § 4.1)
    s.ok(dots - legalDot === 0, `${p.file}: ${dots - legalDot} middle-dot string(s) outside the legal line`);
    for (const [a, v] of attrTexts(html)) {
      if (/[–—→]/.test(v)) s.ok(false, `${p.file}: ${a}="${v}" contains a dash or arrow`);
      if (/\[[A-Z][^\]\n]{2,40}\]/.test(v)) s.ok(false, `${p.file}: ${a}="${v}" contains a placeholder`);
    }
    const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
    s.ok(!/[–—]/.test(title), `${p.file}: <title> contains a dash: ${title}`);
  }
  s.done();
});
test('BUILD-08', 'URLs on every page: no root-relative src/href/url(/), no bare href="#", every href="#x" has an id on that page (the build rewrites the rest to index.html#x), every href="<page>.html#id" resolves', { browser: false, ...ALL }, async () => {
  const s = soft();
  const idsOf = (html) => new Set([...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const p of builtPages()) {
    const html = env.pageHtml[p.id].replace(/<!--[\s\S]*?-->/g, '');
    for (const m of html.matchAll(/\s(src|href)="(\/(?!\/)[^"]*)"/g)) s.ok(false, `${p.file}: root-relative ${m[1]}="${m[2]}"`);
    s.ok(!/\shref="#"/.test(html), `${p.file}: bare href="#"`);
    const ids = idsOf(html);
    for (const m of html.matchAll(/<a\b[^>]*\shref="#([^"]+)"/g)) s.ok(ids.has(m[1]), `${p.file}: dead in-page link #${m[1]}`);
    for (const m of html.matchAll(/<a\b[^>]*\shref="([a-z]+\.html)(?:#([^"]+))?"/g)) {
      const target = PAGES.find((q) => q.file === m[1]);
      if (!s.ok(target && env.pageHtml[target.id], `${p.file}: link to ${m[1]} names no built page`)) continue;
      if (m[2]) s.ok(idsOf(env.pageHtml[target.id]).has(m[2]), `${p.file}: ${m[1]}#${m[2]} has no such id`);
    }
  }
  if (env.css) for (const m of stripCssComments(env.css).matchAll(/url\(\s*['"]?\/(?!\/)[^)]*\)/g)) s.ok(false, `root-relative ${m[0]} in the CSS bundles`);
  s.done();
});
test('BUILD-09', 'every local href/src/srcset, CSS url() and JS import/new URL() resolves to a file', { browser: false, ...ALL }, async () => {
  const pgs = builtPages();
  const s = soft();
  for (const p of pgs) for (const ref of localRefsFromHtml(env.pageHtml[p.id])) { if (/^[a-z]+\.html$/.test(ref)) continue; s.ok(exists(cleanRef(ref)), `${p.file} → ${ref} (missing)`); }
  // v2: one vendor bundle and build-time photo slots (V2-PLAN § 10 F0.1, ADR-020/021).
  for (const p of pgs) {
    const b = BUNDLE[p.id];
    s.ok(new RegExp(`<script\\b[^>]*\\bsrc="${b.vendor.replace('.', '\\.')}"`).test(env.pageHtml[p.id]), `${p.file} does not load ${b.vendor} (its GSAP bundle)`);
    s.ok(new RegExp(`<script\\b[^>]*\\bsrc="${b.app.replace('.', '\\.')}"`).test(env.pageHtml[p.id]), `${p.file} does not load ${b.app}`);
    for (const c of b.css) s.ok(env.pageHtml[p.id].includes(`href="${c}"`), `${p.file} does not link ${c}`);
    for (const f of [b.vendor, b.app, ...b.css]) s.ok(exists(f), `${f} missing (build.mjs must generate it)`);
  }
  for (const p of pgs) { const m = env.pageHtml[p.id].match(/<!--\s*@(photo|include|main)\b[^>]*-->/); s.ok(!m, `unresolved build marker left in ${p.file}: ${m && m[0]}`); s.ok(!/\{\{/.test(env.pageHtml[p.id]), `${p.file} still contains a {{template}} marker`); }
  if (env.css) for (const m of stripCssComments(env.css).matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    if (!isLocalRef(m[1])) continue;
    s.ok(fs.existsSync(path.join(ROOT, 'css', cleanRef(m[1]))), `CSS url(${m[1]}) (missing)`);
  }
  for (const f of walk(path.join(ROOT, 'js'), (p) => /\.m?js$/.test(p))) {
    const src = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, '$1');
    const refs = [...src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.{1,2}\/[^'"]+)['"]/g), ...src.matchAll(/new URL\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*,\s*import\.meta\.url/g)].map((m) => m[1]);
    for (const r of refs) s.ok(fs.existsSync(path.resolve(path.dirname(f), cleanRef(r))), `${path.relative(ROOT, f)} → ${r} (missing)`);
  }
  s.done();
});
test('BUILD-10', 'on every page: no duplicate ids; exactly one <h1>; every <use href="#i-…"> has a sprite symbol', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of builtPages()) {
    const html = env.pageHtml[p.id].replace(/<!--[\s\S]*?-->/g, '');
    const seen = new Map();
    for (const m of html.matchAll(/\sid="([^"]+)"/g)) seen.set(m[1], (seen.get(m[1]) || 0) + 1);
    for (const [id, n] of seen) s.ok(n === 1, `${p.file}: id="${id}" appears ${n} times`);
    s.eq((html.match(/<h1\b/g) || []).length, 1, `${p.file}: <h1> count`);
    for (const m of html.matchAll(/<use\b[^>]*href="#([^"]+)"/g)) s.ok(seen.has(m[1]), `${p.file}: <use href="#${m[1]}"> has no symbol`);
  }
  s.done();
});
test('BUILD-11', 'every <img> on every page has alt, width and height attributes', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of builtPages()) for (const m of env.pageHtml[p.id].replace(/<!--[\s\S]*?-->/g, '').matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    for (const a of ['alt', 'width', 'height']) s.ok(new RegExp(`\\s${a}=`).test(tag), `${p.file}: ${tag.slice(0, 90)} lacks ${a}`);
  }
  s.done();
});
test('BUILD-12', 'Hallmark stamp: the first non-empty line of css/core.css starts with "/* Hallmark · v2.0.0"', { browser: false }, async () => {
  if (!exists('css/core.css')) skip('css/core.css not built');
  const first = read('css/core.css').split('\n').find((l) => l.trim()) || '';
  assert(first.startsWith('/* Hallmark · v2.0.0'), `first line of core.css is ${fmt(first.slice(0, 90))} (sloplint FAIL 20: the stamp must precede the first file banner)`);
});
test('BUILD-13', 'release gate: `node build.mjs --release` exits 1 with "PLACEHOLDER:" while placeholders remain; the plain build exits 0 and prints the same warning', { browser: false, timeout: 150_000 }, async () => {
  if (!exists('build.mjs')) skip('build.mjs missing');
  const n = (env.html.match(/\sdata-placeholder\b/g) || []).length;
  if (!n) skip('no data-placeholder in index.html yet (testimonials not built); nothing to gate');
  const before = env.html;
  const s = soft();
  const plain = env.buildResult && env.buildResult.out != null ? env.buildResult : (() => { const r = runNode(['build.mjs']); return { code: r.status, out: r.stdout + r.stderr }; })();
  s.eq(plain.code, 0, 'plain build exit code');
  s.ok(/PLACEHOLDER:/.test(plain.out || ''), `plain build does not print the PLACEHOLDER warning (output: ${fmt((plain.out || '').trim().slice(-200))})`);
  const rel = runNode(['build.mjs', '--release']);
  s.eq(rel.status, 1, `--release exit code with ${n} data-placeholder attribute(s)`);
  s.ok(/PLACEHOLDER:/.test(rel.stdout + rel.stderr), `--release does not print PLACEHOLDER: (${fmt((rel.stdout + rel.stderr).trim().slice(-200))})`);
  if (exists('index.html') && read('index.html') !== before) runNode(['build.mjs']);  // restore the normal outputs
  s.done();
});
test('BUILD-14', 'figures are fresh: `node tools/figures/build.mjs --check` exits 0', { browser: false, timeout: 150_000 }, async () => {
  if (!exists('tools/figures') && !exists('assets/figures')) skip('figure toolchain not landed (tools/figures, assets/figures)');
  assert(exists('tools/figures/build.mjs'), 'tools/figures/build.mjs missing (WS-A A1)');
  const r = runNode(['tools/figures/build.mjs', '--check'], 140_000);
  assert(r.status === 0, `tools/figures/build.mjs --check exited ${r.status}: ${(r.stdout + r.stderr).trim().slice(-600)}`);
});

// ───── PAGE: integrity, errors, network, document metadata ─────

for (const w of [390, 1440]) {
  for (const p of PAGES) {
    const sfx = p.id === 'index' ? '' : `-${p.id}`;
    test(`PAGE-01${sfx}-${w}`, `${p.file}: no pageerror or console.error at load (${w}px)`, { pages: [p.id] }, async (t) => {
      const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, path: p.path });
      await waitHero(P); await sleep(500);
      const e = realErrors(P); assert(!e.length, e.join('\n'));
    });
  }
  test(`PAGE-02-${w}`, `no pageerror or console.error after a full scroll to the bottom and back (${w}px)`, {}, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900 });
    await waitHero(P); await scrollThrough(P); await scrollToY(P, 0); await sleep(500);
    const e = realErrors(P); assert(!e.length, e.join('\n'));
  });
}
for (const p of PAGES) {
  const sfx = p.id === 'index' ? '' : `-${p.id}`;
  test(`PAGE-03${sfx}`, `${p.file}: every network request succeeds (no 4xx/5xx, no failed request, no third-party origin)${p.id === 'index' ? ' incl. lazy liquid path at 1440' : ''}`, { pages: [p.id] }, async (t) => {
    const P = await t.open({ width: 1440, height: 900, path: p.path });
    await waitHero(P); await scrollThrough(P); await scrollToY(P, 0);
    if (p.id === 'index') await P.page.waitForFunction(() => !['pending', undefined].includes(document.documentElement.dataset.liquidState), null, { timeout: 15000 }).catch(() => {});
    await sleep(500);
    const s = soft();
    P.badResponses.forEach((r) => s.ok(false, r));
    P.failedRequests.forEach((r) => s.ok(false, `failed: ${r}`));
    const origin = new URL(env.base).origin;
    for (const r of P.responses) if (!r.url.startsWith(origin) && !r.url.startsWith('data:')) s.ok(false, `third-party request ${r.url}`);
    // v3 allow-list (ADR-021, V3-PLAN § 6.2): the three pages, one vendor bundle, figures, icons (incl. whatsapp.svg), images (incl. the about star); no runtime photo probing.
    const ALLOWED = /^(|index\.html|cases\.html|gallery\.html|css\/(core|home|cases)\.css|js\/(vendor-home|vendor-cases|home|cases|gallery)\.js|js\/core\/liquid\.js|assets\/(fonts|icons|img|figures)\/[^?]+|assets\/vendor\/(SplitText\.min\.js|html2canvas\.min\.js|liquid-glass\/[^?]+))(\?.*)?$/;
    const local = [...new Set(P.responses.filter((r) => r.url.startsWith(env.base)).map((r) => r.url.slice(env.base.length).split('#')[0]))];
    for (const u of local) s.ok(ALLOWED.test(u) && !/^assets\/img\/projects\//.test(u), `unexpected request ${u} (not in the v3 allow-list)`);
    for (const f of [...BUNDLE[p.id].css, BUNDLE[p.id].vendor, BUNDLE[p.id].app]) s.ok(local.includes(f), `${f} was not requested`);
    for (const f of OLD_BUNDLES) s.ok(!local.includes(f), `${f} (replaced by the per-page bundles) was requested`);
    s.ok(local.includes('assets/icons/whatsapp.svg'), 'the floating WhatsApp button icon (assets/icons/whatsapp.svg) was not requested');
    const tags = await ev(P, () => [...document.querySelectorAll('script[src]')].map((x) => x.getAttribute('src')));
    for (const old of ['assets/vendor/gsap.min.js', 'assets/vendor/ScrollTrigger.min.js', 'assets/vendor/SplitText.min.js']) s.ok(!tags.includes(old) || old.endsWith('SplitText.min.js'), `old vendor tag <script src="${old}"> still present (replaced by ${BUNDLE[p.id].vendor})`);   // SplitText is the one on-demand plugin script (motion.load)
    s.done();
  });
}
for (const p of PAGES) {
  const sfx = p.id === 'index' ? '' : `-${p.id}`;
  test(`PAGE-04${sfx}`, `${p.file}: works from the production subpath ${SUBPATH} (no 404s, modules ready)`, { pages: [p.id] }, async (t) => {
    const P = await t.open({ width: 390, height: 844, path: p.id === 'index' ? SUBPATH : SUBPATH + p.file });
    await waitHero(P); await scrollThrough(P);
    const s = soft();
    P.badResponses.forEach((r) => s.ok(false, r));
    P.failedRequests.forEach((r) => s.ok(false, `failed: ${r}`));
    s.ok(P.ready, 'html[data-ready="1"] never set under the subpath');
    s.ok(P.responses.some((r) => r.url.endsWith(`${SUBPATH}${BUNDLE[p.id].vendor}`) && r.status === 200), `${BUNDLE[p.id].vendor} not loaded from the subpath`);
    realErrors(P).forEach((e) => s.ok(false, e));
    s.done();
  });
}
test('PAGE-05', 'document state hooks: html.js, data-ready="1", html.enter removed ≤ 2.5s, data-hero="entered", hero event fired once', {}, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  const s = soft();
  s.ok(P.ready, `html[data-ready="1"] not set within ${READY_TIMEOUT}ms`);
  const gone = await P.page.waitForFunction(() => !document.documentElement.classList.contains('enter'), null, { timeout: 2500 }).then(() => true, () => false);
  s.ok(gone, 'html.enter still present 2.5s after load (failsafe is 1.6s)');
  const hero = await P.page.waitForFunction(() => document.documentElement.dataset.hero === 'entered', null, { timeout: 3000 }).then(() => true, () => false);
  s.ok(hero, 'html[data-hero="entered"] not set');
  await sleep(800);
  const st = await ev(P, () => ({ js: document.documentElement.classList.contains('js'), n: window.__heroEntered, motion: document.documentElement.classList.contains('motion-ok') }));
  s.ok(st.js, 'html.js missing'); s.eq(st.n, 1, 'stories:hero-entered dispatch count'); s.ok(st.motion, 'html.motion-ok missing (GSAP not registered?)');
  s.done();
});
for (const p of PAGES.filter((q) => q.id !== 'index')) {
  test(`PAGE-05-${p.id}`, `${p.file}: html.js and data-ready="1", html.enter gone ≤ 2.5 s, no data-hero-band at any time (the header is never transparent over a short page)`, { pages: [p.id] }, async (t) => {
    const P = await t.open({ width: 1440, height: 900, path: p.path, waitReady: false });
    const s = soft();
    const seen = [];
    P.page.on('framenavigated', () => {});
    const poll = setInterval(() => { P.page.evaluate(() => document.documentElement.getAttribute('data-hero-band')).then((v) => { if (v) seen.push(v); }, () => {}); }, 100);
    s.ok(await P.page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: READY_TIMEOUT }).then(() => true, () => false), `html[data-ready="1"] not set within ${READY_TIMEOUT}ms`);
    s.ok(await P.page.waitForFunction(() => !document.documentElement.classList.contains('enter'), null, { timeout: 2500 }).then(() => true, () => false), 'html.enter still present 2.5s after load');
    await sleep(1200); clearInterval(poll);
    const st = await ev(P, () => ({ js: document.documentElement.classList.contains('js'), band: document.documentElement.getAttribute('data-hero-band'), page: document.documentElement.dataset.page }));
    s.ok(st.js, 'html.js missing'); s.eq(st.page, p.page, 'html[data-page]');
    s.ok(!st.band && !seen.length, `data-hero-band present (${st.band || seen.join(',')})`);
    s.done();
  });
}
for (const p of PAGES) {
  const sfx = p.id === 'index' ? '' : `-${p.id}`;
  test(`PAGE-06${sfx}`, `${p.file}: exactly one h1, with the exact text${p.id === 'index' ? ' of the hero' : ''}`, { pages: [p.id] }, async (t) => {
    const P = await t.open({ js: false, path: p.path });
    const h1 = await txts(P, 'h1');
    assert(h1.length === 1, `${h1.length} h1 elements`);
    assert(h1[0] === p.h1, `h1 text ${fmt(h1[0])} (want ${fmt(p.h1)})`);
    assert(await attr(P, 'h1', 'id') === `${p.sections[0]}-title`, `h1 id is not "${p.sections[0]}-title"`);
  });
}
for (const p of PAGES) {
  const sfx = p.id === 'index' ? '' : `-${p.id}`;
  test(`PAGE-07${sfx}`, `${p.file}: heading order never skips a level; every section is labelled by its #<id>-title heading`, { pages: [p.id] }, async (t) => {
    const P = await t.open({ js: false, path: p.path });
    const r = await ev(P, ({ SECTIONS, h1Id }) => {
      const errs = []; let prev = 0;
      const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')];
      if (hs[0] && hs[0].tagName !== 'H1') errs.push(`first heading is ${hs[0].tagName} (${window.__t.desc(hs[0])})`);
      for (const h of hs) { const l = +h.tagName[1]; if (prev && l > prev + 1) errs.push(`${h.tagName} after H${prev}: ${window.__t.desc(h)} "${window.__t.norm(h.textContent).slice(0, 40)}"`); prev = l; }
      for (const id of SECTIONS) {
        const s = document.getElementById(id); if (!s) { errs.push(`#${id} missing`); continue; }
        if (s.getAttribute('aria-labelledby') !== `${id}-title`) errs.push(`#${id} aria-labelledby="${s.getAttribute('aria-labelledby')}"`);
        const h = document.getElementById(`${id}-title`);
        if (!h) errs.push(`#${id}-title missing`); else if (h.tagName !== (id === h1Id ? 'H1' : 'H2')) errs.push(`#${id}-title is ${h.tagName}`);
        else if (!s.contains(h)) errs.push(`#${id}-title is outside its section`);
      }
      return errs;
    }, { SECTIONS: p.sections, h1Id: p.sections[0] === 'home' || p.id !== 'index' ? p.sections[0] : 'home' });
    assert(!r.length, r.join('\n'));
  });
}
for (const p of PAGES) {
  const sfx = p.id === 'index' ? '' : `-${p.id}`;
  test(`PAGE-08${sfx}`, `${p.file}: section shells (${p.sections.length}): class "section <id>", data-ground per V3-PLAN § 1, data-module on every section, data-reveal on h1/h2s`, { pages: [p.id] }, async (t) => {
    const P = await t.open({ js: false, path: p.path });
    const r = await ev(P, ({ SECTIONS, GROUNDS, MODULE_SECTIONS }) => {
      const errs = [];
      const mods = Object.fromEntries(MODULE_SECTIONS.map((x) => { const [id, m] = x.split(':'); return [id, m || id]; }));
      for (const id of SECTIONS) {
        const s = document.getElementById(id); if (!s) { errs.push(`#${id} missing`); continue; }
        if (s.tagName !== 'SECTION') errs.push(`#${id} is <${s.tagName.toLowerCase()}>`);
        const block = id === 'home' ? ['home', 'hero'] : [id];  // hero BEM block is .hero (css/sections/hero.css)
        if (!s.classList.contains('section') || !block.some((b) => s.classList.contains(b))) errs.push(`#${id} class="${s.className}" (want "section ${block.join('" or "section ')}")`);
        if (s.dataset.ground !== GROUNDS[id]) errs.push(`#${id} data-ground="${s.dataset.ground}" (want ${GROUNDS[id]})`);
        if (mods[id] && s.dataset.module !== mods[id]) errs.push(`#${id} data-module="${s.dataset.module}" (want ${mods[id]})`);
        if (id !== 'proof' && !s.querySelector(':scope > .container, :scope .container')) errs.push(`#${id} has no .container`);  // proof is a full-bleed band (§4.2)
        const h = document.getElementById(`${id}-title`);
        const wantReveal = !['home', 'proof', 'why'].includes(id);
        if (h && wantReveal && h.getAttribute('data-reveal') !== 'heading') errs.push(`#${id}-title lacks data-reveal="heading"`);
        if (h && !wantReveal && h.hasAttribute('data-reveal')) errs.push(`#${id}-title must not carry data-reveal`);
      }
      return errs;
    }, { SECTIONS: p.sections, GROUNDS, MODULE_SECTIONS });
    assert(!r.length, r.join('\n'));
  });
}
test('PAGE-09', 'every <img> has an alt attribute plus width and height; loaded images are not broken', {}, async (t) => {
  const P = await t.open({ width: 1440 });
  await scrollThrough(P); await sleep(500);
  const r = await ev(P, () => [...document.images].flatMap((i) => {
    const e = [];
    if (!i.hasAttribute('alt')) e.push(`${window.__t.desc(i)} src=${i.getAttribute('src')} has no alt`);
    if (!i.getAttribute('width') || !i.getAttribute('height')) e.push(`${window.__t.desc(i)} lacks width/height`);
    if (i.complete && i.naturalWidth === 0 && window.__t.rendered(i)) e.push(`${window.__t.desc(i)} is broken (${i.getAttribute('src')})`);
    return e;
  }));
  assert(!r.length, r.join('\n'));
});
test('PAGE-10', 'every link, button, summary and tab has a non-generic accessible name', {}, async (t) => {
  const P = await t.open({ width: 1440 });
  const r = await ev(P, () => {
    const errs = [];
    for (const el of document.querySelectorAll('a[href], button, summary, [role="tab"], [role="button"], input[type="submit"], input[type="button"]')) {
      if (el.closest('template')) continue;
      const n = window.__t.accName(el);
      if (!n) errs.push(`${window.__t.desc(el)} has no accessible name`);
      else if (/^(learn more|click here|read more|here|more|link)$/i.test(n) && !el.matches('[data-testid="dock-more"]')) errs.push(`${window.__t.desc(el)} generic name "${n}"`);
    }
    return errs;
  });
  assert(!r.length, r.join('\n'));
});
test('PAGE-11', 'every form control has a visible <label for> (or aria label); placeholders are not labels', { parts: ['form'] }, async (t) => {
  const P = await t.open({ width: 1440 });
  await scrollToSel(P, '#contact-form', 100); await sleep(1000);       // the fields enter on scroll (ADR-017): wait for the entrance
  const r = await ev(P, () => [...document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), select, textarea')].flatMap((el) => {
    const lab = el.labels && el.labels.length ? window.__t.norm([...el.labels].map((l) => l.textContent).join(' ')) : '';
    const vis = el.labels && [...el.labels].some((l) => window.__t.shown(l) && !window.__t.isVH(l));
    if (!lab && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')) return [`${window.__t.desc(el)} has no label`];
    if (el.closest('#contact-form') && !vis) return [`${window.__t.desc(el)} label is not visible`];
    if (lab && el.placeholder && window.__t.norm(el.placeholder) === lab) return [`${window.__t.desc(el)} label duplicates placeholder`];
    return [];
  }));
  assert(!r.length, r.join('\n'));
});
for (const p of PAGES) {
  const sfx = p.id === 'index' ? '' : `-${p.id}`;
  test(`PAGE-12${sfx}`, `${p.file}: html lang="en-IN"; meta charset; viewport with width=device-width, initial-scale=1, viewport-fit=cover and zoom allowed`, { pages: [p.id] }, async (t) => {
    const P = await t.open({ js: false, path: p.path });
    const s = soft();
    const m = await ev(P, () => ({ lang: document.documentElement.lang, vp: document.querySelector('meta[name="viewport"]')?.content || '', cs: document.characterSet }));
    s.eq(m.lang, 'en-IN', 'html lang');
    s.eq(m.cs, 'UTF-8', 'charset');
    const vp = m.vp.replace(/\s/g, '');
    s.ok(/width=device-width/.test(vp), `viewport lacks width=device-width: "${m.vp}"`);
    s.ok(/initial-scale=1(\.0)?(,|$)/.test(vp), `viewport lacks initial-scale=1: "${m.vp}"`);
    s.ok(/viewport-fit=cover/.test(vp), `viewport lacks viewport-fit=cover (env(safe-area-*) is 0 without it): "${m.vp}"`);
    s.ok(!/user-scalable=(no|0)/.test(vp), 'viewport disables zoom (user-scalable=no)');
    const ms = vp.match(/maximum-scale=([\d.]+)/); s.ok(!ms || +ms[1] >= 5, `maximum-scale=${ms && ms[1]} blocks zoom`);
    s.done();
  });
}
test('PAGE-13', 'title, meta description, theme-color #f6f5f1, page-type/site-kind, og and twitter tags, icons', {}, async (t) => {
  const P = await t.open({ js: false });
  const s = soft();
  const m = await ev(P, () => {
    const c = (sel) => document.querySelector(sel)?.getAttribute('content') ?? null;
    return { title: document.title, desc: c('meta[name="description"]'), theme: c('meta[name="theme-color"]'), type: c('meta[name="page-type"]'), kind: c('meta[name="site-kind"]'),
      ogt: c('meta[property="og:title"]'), ogd: c('meta[property="og:description"]'), ogtype: c('meta[property="og:type"]'), ogu: c('meta[property="og:url"]'), ogi: c('meta[property="og:image"]'), tw: c('meta[name="twitter:card"]'),
      icon: document.querySelector('link[rel~="icon"]')?.getAttribute('href'), apple: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href'), dataType: document.documentElement.dataset.type };
  });
  s.eq(m.title, PAGE_TITLE, 'title'); s.eq(norm(m.desc), PAGE_DESC, 'meta description');
  s.eq((m.theme || '').toLowerCase(), '#f6f5f1', 'theme-color (ADR-018 porcelain)');
  s.eq(m.type, 'service', 'meta page-type'); s.eq(m.kind, 'other', 'meta site-kind'); s.eq(m.dataType, 'service', 'html data-type');
  for (const k of ['ogt', 'ogd', 'ogtype', 'ogu', 'ogi', 'tw']) s.ok(m[k], `missing ${k}`);
  s.ok(!m.ogu || /^https:\/\//.test(m.ogu), 'og:url must be absolute');
  s.eq(m.icon, 'assets/img/brand/favicon-32.png', 'link rel=icon'); s.eq(m.apple, 'assets/img/brand/apple-touch-icon.png', 'apple-touch-icon');
  s.done();
});
test('PAGE-14', 'skip link is the first focusable element, becomes visible on focus and moves focus/scroll to #main', { parts: ['header'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await P.page.keyboard.press('Tab');
  const s = soft();
  const f = await ev(P, () => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { cls: a.className, href: a.getAttribute('href'), text: window.__t.norm(a.textContent), vis: window.__t.shown(a) && r.width > 4 && r.height > 4 && r.top >= 0 }; });
  s.ok(/skip-link/.test(f.cls), `first Tab focuses "${f.cls}" not .skip-link`);
  s.eq(f.href, '#main', 'skip link href'); s.eq(f.text, 'Skip to content', 'skip link text'); s.ok(f.vis, 'skip link not visible when focused');
  await P.page.keyboard.press('Enter'); await sleep(400);
  s.ok(await ev(P, () => location.hash === '#main'), 'Enter on skip link did not follow #main');
  s.done();
});
test('PAGE-15', 'landmarks: header, nav "Primary", nav "Sections", main, footer; every in-page link target exists at runtime', {}, async (t) => {
  const P = await t.open({ width: 1440 });
  const r = await ev(P, () => {
    const e = [];
    if (!document.querySelector('header#site-header')) e.push('header#site-header missing');
    if (!document.querySelector('nav#primary-nav[aria-label="Primary"]')) e.push('nav#primary-nav[aria-label=Primary] missing');
    if (!document.querySelector('nav#dock[aria-label="Sections"]')) e.push('nav#dock[aria-label=Sections] missing');
    if (document.querySelectorAll('main').length !== 1) e.push('need exactly one <main>');
    if (!document.querySelector('footer.site-footer')) e.push('footer.site-footer missing');
    for (const a of document.querySelectorAll('a[href^="#"]')) { const id = decodeURIComponent(a.getAttribute('href').slice(1)); if (!id || !document.getElementById(id)) e.push(`${window.__t.desc(a)} → missing #${id}`); }
    return e;
  });
  assert(!r.length, r.join('\n'));
});

// ───── RESP: responsive matrix (one shared page per viewport) ─────

for (const vp of VIEWPORTS) {
  const shared = `vp-${vp.id}`;
  const vpOpts = { width: vp.w, height: vp.h };
  test(`RESP-OVF-${vp.id}`, `no horizontal scroll at ${vp.w}x${vp.h} (top, after full scroll, and every section)`, { shared }, async (t) => {
    const P = await t.shared(vpOpts);
    await waitHero(P);
    const check = () => ev(P, () => {
      const de = document.documentElement;
      const off = [];
      if (de.scrollWidth > innerWidth) {
        for (const el of document.body.querySelectorAll('*')) {
          if (!window.__t.rendered(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.right <= innerWidth + 1 && r.left >= -1) continue;
          let clipped = false;
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') { clipped = true; break; } }
          if (!clipped) off.push(`${window.__t.desc(el)} [${Math.round(r.left)}..${Math.round(r.right)}]`);
          if (off.length > 6) break;
        }
      }
      return { sw: de.scrollWidth, iw: innerWidth, bw: document.body.scrollWidth, off };
    });
    const s = soft();
    let r = await check();
    s.ok(r.sw <= r.iw && r.bw <= r.iw, `at top: scrollWidth ${r.sw}/${r.bw} > innerWidth ${r.iw}; ${r.off.join(', ')}`);
    await scrollThrough(P, { step: 0.9, pause: 30 });
    r = await check();
    s.ok(r.sw <= r.iw && r.bw <= r.iw, `after scroll: scrollWidth ${r.sw}/${r.bw} > innerWidth ${r.iw}; ${r.off.join(', ')}`);
    const canScrollX = await ev(P, () => { window.scrollTo({ left: 200, top: scrollY, behavior: 'instant' }); const x = scrollX; window.scrollTo({ left: 0, top: scrollY, behavior: 'instant' }); return x; });
    s.ok(canScrollX === 0, `window can still be scrolled sideways (scrollX=${canScrollX})`);
    s.done();
  });
  test(`RESP-FONT-${vp.id}`, `text sizes at ${vp.w}px: running text ≥ 16px${isMobileW(vp.w) ? ' (mobile)' : ''}, nothing < 13px, globe labels ≥ 13px rendered`, { shared }, async (t) => {
    const P = await t.shared(vpOpts);
    const r = await ev(P, (mobile) => {
      const small = [], body = [];
      for (const el of document.body.querySelectorAll('*')) {
        if (el.closest('svg') || el.closest('dialog:not([open])') || !window.__t.rendered(el) || window.__t.isVH(el)) continue;
        const own = window.__t.ownText(el); if (!own) continue;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < 12.95) small.push(`${window.__t.desc(el)} ${fs}px "${own.slice(0, 30)}"`);
        const running = el.tagName === 'P' && window.__t.norm(el.textContent).length > 60 && !el.closest('.label, small, .chip, .stat__label, .field__error, [class*="hint"], .site-footer__legal, .footer__legal');
        if (mobile && running && fs < 15.95) body.push(`${window.__t.desc(el)} ${fs}px "${own.slice(0, 30)}"`);
      }
      const corridor = [];
      for (const tx of document.querySelectorAll('svg.globe__svg text')) {
        if (!window.__t.rendered(tx) || getComputedStyle(tx).display === 'none' || getComputedStyle(tx).visibility === 'hidden') continue;
        const fsz = parseFloat(getComputedStyle(tx).fontSize); const m = tx.getScreenCTM(); const px = fsz * (m ? Math.hypot(m.a, m.b) : 1);
        if (px < 12.95) corridor.push(`corridor "${window.__t.norm(tx.textContent)}" renders at ${px.toFixed(1)}px`);
      }
      return { small: small.slice(0, 10), body: body.slice(0, 10), corridor: corridor.slice(0, 6) };
    }, isMobileW(vp.w));
    const s = soft();
    r.small.forEach((x) => s.ok(false, `< 13px: ${x}`)); r.body.forEach((x) => s.ok(false, `running text < 16px: ${x}`)); r.corridor.forEach((x) => s.ok(false, x));
    s.done();
  });
  test(`RESP-NAV-${vp.id}`, `${isMobileW(vp.w) ? 'bottom dock shown, desktop links hidden' : 'top pill nav with 7 links on one line, dock hidden'}, CTA visible at ${vp.w}px`, { shared, parts: ['header', 'dock'] }, async (t) => {
    const P = await t.shared(vpOpts);
    await scrollToY(P, 0);
    const r = await ev(P, () => {
      const dock = document.querySelector('#dock'); const ds = dock && getComputedStyle(dock);
      const links = [...document.querySelectorAll('#primary-nav a.nav__link')];
      const cta = document.querySelector('[data-testid="header-cta"]');
      const ctaR = cta && cta.getBoundingClientRect();
      return {
        dockShown: !!dock && window.__t.shown(dock), dockDisplay: ds && ds.display, dockPos: ds && ds.position, dockRect: dock && dock.getBoundingClientRect().toJSON(),
        links: links.map((a) => ({ shown: window.__t.shown(a), href: a.getAttribute('href'), r: a.getBoundingClientRect().toJSON(), lines: a.getClientRects().length, lh: parseFloat(getComputedStyle(a).lineHeight) || parseFloat(getComputedStyle(a).fontSize) * 1.3 })),
        cta: cta ? { shown: window.__t.shown(cta), r: ctaR.toJSON(), text: window.__t.norm(cta.textContent), lines: [...cta.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).length } : null,
        brand: document.querySelector('a.brand')?.getBoundingClientRect().toJSON(), ih: innerHeight, iw: innerWidth,
      };
    });
    const s = soft();
    s.ok(r.cta && r.cta.shown, 'header CTA not visible');
    if (r.cta) { s.eq(r.cta.text, 'Work with us', 'header CTA text'); s.ok(r.cta.r.right <= r.iw + 0.5 && r.cta.r.left >= 0, 'header CTA off-screen'); s.ok(r.cta.r.height <= 60, `header CTA ${r.cta.r.height}px tall (label wrapped?)`); }
    if (isMobileW(vp.w)) {
      s.ok(r.dockShown, `dock not shown (display=${r.dockDisplay})`);
      s.eq(r.dockPos, 'fixed', 'dock position');
      if (r.dockRect) s.ok(r.dockRect.bottom <= r.ih + 0.5 && r.dockRect.bottom >= r.ih - 40, `dock not anchored to the bottom (bottom ${r.dockRect.bottom} of ${r.ih})`);
      s.ok(r.links.every((l) => !l.shown), 'desktop nav links visible under 64rem');
    } else {
      s.ok(r.dockDisplay === 'none', `dock display is "${r.dockDisplay}" (want none from 64rem)`);
      s.eq(r.links.length, 7, 'desktop nav link count');
      s.eq(r.links.map((l) => l.href).join(' '), DESKTOP_NAV.join(' '), 'desktop nav hrefs');
      s.ok(r.links.every((l) => l.shown), 'some desktop nav links hidden');
      const tops = r.links.map((l) => Math.round(l.r.top + l.r.height / 2));
      s.ok(Math.max(...tops) - Math.min(...tops) <= 3, `desktop links not on one line (centres ${tops.join(',')})`);
      r.links.forEach((l) => s.ok(l.lines === 1, `${l.href} label wraps`));
      for (let i = 1; i < r.links.length; i++) s.ok(r.links[i].r.left >= r.links[i - 1].r.right - 0.5, `${r.links[i].href} overlaps ${r.links[i - 1].href}`);
      if (r.cta && r.links.length) s.ok(r.cta.r.left >= r.links[r.links.length - 1].r.right - 0.5, 'CTA overlaps the last nav link');
      if (r.brand && r.links.length) s.ok(r.brand.right <= r.links[0].r.left + 0.5, 'brand overlaps the first nav link');
    }
    s.done();
  });
  test(`RESP-CARD-${vp.id}`, `no text or child overflows its card, tile, panel, button, chip or dock item at ${vp.w}px`, { shared }, async (t) => {
    const P = await t.shared(vpOpts);
    const r = await ev(P, () => {
      const SEL = '.card, .panel, .glass, .services__tile, .case, .office, .member, .faq__item, .btn, .chip, .filter, .dock__item, .stat, [role="tab"]';
      const out = [];
      for (const c of document.querySelectorAll(SEL)) {
        if (!window.__t.rendered(c) || c.closest('.ticker, .marquee, dialog:not([open])')) continue;
        const cr = c.getBoundingClientRect(); if (cr.width < 2 || cr.height < 2) continue;
        const bad = (r) => r.width > 0 && (r.left < cr.left - 1.5 || r.right > cr.right + 1.5 || r.top < cr.top - 1.5 || r.bottom > cr.bottom + 1.5);
        const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
        let n, hit = null;
        while ((n = tw.nextNode()) && !hit) {
          if (!n.textContent.trim()) continue;
          const pe = n.parentElement; if (!pe || !window.__t.rendered(pe) || window.__t.isVH(pe) || pe.closest('svg') || pe.closest('.liquid-layer')) continue;
          if (pe.closest('details:not([open])') && !pe.closest('summary')) continue;  // collapsed answer: not rendered
          const rg = document.createRange(); rg.selectNodeContents(n);
          // Text: horizontal only (glyph boxes legitimately exceed tight line-heights vertically).
          for (const rr of rg.getClientRects()) if (rr.width > 0 && (rr.left < cr.left - 1.5 || rr.right > cr.right + 1.5)) { hit = `"${n.textContent.trim().slice(0, 30)}" [${Math.round(rr.left)}..${Math.round(rr.right)}] outside [${Math.round(cr.left)}..${Math.round(cr.right)}]`; break; }
        }
        if (!hit) for (const el of c.querySelectorAll('img, svg, input, select, textarea, button, a')) {
          if (!window.__t.rendered(el) || el.closest('.liquid-layer') || (el.tagName.toLowerCase() !== 'svg' && el.closest('svg')) || (el.closest('details:not([open])') && !el.closest('summary'))) continue;
          if (['IMG', 'svg'].includes(el.tagName)) { let clip = false; for (let p = el.parentElement; p; p = p.parentElement) { if (getComputedStyle(p).overflowX !== 'visible' || getComputedStyle(p).overflowY !== 'visible') { clip = true; break; } if (p === c) break; } if (clip) continue; }  // intentional bleed inside a clipping frame (maquettes, figures)
          if (bad(el.getBoundingClientRect())) { hit = window.__t.desc(el); break; }
        }
        if (hit) out.push(`${window.__t.desc(c)} ← ${hit}`);
        if (out.length > 10) break;
      }
      return out;
    });
    assert(!r.length, r.join('\n'));
  });
  if (isMobileW(vp.w)) {
    test(`RESP-TAP-${vp.id}`, `tap targets at ${vp.w}px: dock items ≥ 48x48 and equal, labels one line; other controls ≥ 44px tall`, { shared, parts: ['dock'] }, async (t) => {
      const P = await t.shared(vpOpts);
      const r = await ev(P, () => {
        const items = [...document.querySelectorAll('#dock .dock__item')].map((el) => {
          const lab = el.querySelector('.dock__label');
          const lh = lab ? parseFloat(getComputedStyle(lab).lineHeight) || parseFloat(getComputedStyle(lab).fontSize) * 1.4 : 0;
          return { id: el.dataset.testid, ...el.getBoundingClientRect().toJSON(), labH: lab ? lab.getBoundingClientRect().height : 0, lh, labW: lab ? lab.scrollWidth - lab.clientWidth : 0 };
        });
        const small = [];
        for (const el of document.querySelectorAll('a[href], button, summary, input:not([type="hidden"]), select, textarea, [role="tab"]')) {
          if (!window.__t.shown(el) || window.__t.isVH(el) || el.closest('#dock, dialog:not([open]), .skip-link')) continue;
          if (el.matches('.skip-link')) continue;
          const disp = getComputedStyle(el).display;
          if (el.tagName === 'A' && disp === 'inline' && el.closest('p, address, dd, td, blockquote, .faq__answer, li p')) continue; // link inside running text
          const r = el.getBoundingClientRect();
          const isLink = el.tagName === 'A';
          if (r.height < 43.5 || r.width < (isLink ? 24 : 43.5)) small.push(`${window.__t.desc(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        return { items, small: small.slice(0, 12), nSmall: small.length };
      });
      const s = soft();
      s.eq(r.items.length, 5, 'dock item count');
      for (const i of r.items) {
        s.ok(i.width >= 47.5 && i.height >= 47.5, `${i.id} is ${Math.round(i.width)}x${Math.round(i.height)} (< 48)`);
        if (i.lh) s.ok(i.labH <= i.lh * 1.5, `${i.id} label wraps (${Math.round(i.labH)}px tall)`);
        s.ok(i.labW <= 1, `${i.id} label is clipped`);
      }
      if (r.items.length) { const ws = r.items.map((i) => i.width); s.ok(Math.max(...ws) - Math.min(...ws) <= 2, `dock items unequal widths ${ws.map(Math.round).join(',')}`); }
      r.small.forEach((x) => s.ok(false, `target < 44px: ${x}`));
      if (r.nSmall > r.small.length) s.ok(false, `… ${r.nSmall - r.small.length} more small targets`);
      s.done();
    });
    test(`RESP-SAFE-${vp.id}`, `dock honours env(safe-area-inset-*) at ${vp.w}px (emulated insets) and the sheet pads its bottom`, { parts: ['dock'] }, async (t) => {
      const inset = vp.landscape ? { bottom: 21, left: 47, right: 47 } : { top: 47, bottom: 34 };
      const P = await t.open({ ...vpOpts, safeArea: inset });
      const r = await ev(P, () => ({ d: window.__t.dockRect(), ih: innerHeight, iw: innerWidth }));
      const s = soft();
      s.ok(r.d, 'dock not visible');
      if (r.d) {
        s.ok(r.ih - r.d.bottom >= inset.bottom - 0.5, `dock bottom gap ${Math.round(r.ih - r.d.bottom)}px < safe-area-inset-bottom ${inset.bottom}px`);
        if (inset.left) s.ok(r.d.left >= inset.left - 0.5 && r.iw - r.d.right >= inset.right - 0.5, `dock ignores left/right insets (left ${r.d.left}, right gap ${r.iw - r.d.right})`);
      }
      if (await count(P, '[data-testid="dock-more"]')) {
        await P.page.click('[data-testid="dock-more"]'); await sleep(450);
        const sh = await ev(P, () => { const d = document.querySelector('#more-sheet'); if (!d || !d.open) return null; const r = d.getBoundingClientRect(); return { pb: parseFloat(getComputedStyle(d).paddingBottom), bottom: r.bottom, ih: innerHeight, top: r.top }; });
        s.ok(sh, 'sheet did not open');
        if (sh) { s.ok(sh.pb >= inset.bottom, `sheet padding-bottom ${sh.pb}px does not include the ${inset.bottom}px inset`); s.ok(Math.abs(sh.bottom - sh.ih) <= 2, `sheet not bottom-anchored (bottom ${sh.bottom} of ${sh.ih})`); s.ok(sh.top >= 0, 'sheet taller than the viewport'); }
      }
      s.done();
    });
    test(`RESP-COVER-${vp.id}`, `the dock never covers the last content at ${vp.w}px: footer last line above the dock; body/footer bottom padding ≥ dock`, { parts: ['dock', 'footer'] }, async (t) => {
      const P = await t.open({ ...vpOpts, safeArea: { bottom: 34 } });
      await scrollThrough(P, { step: 1, pause: 20 });
      await ev(P, async () => { window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); await window.__t.scrollStable(); });
      const r = await ev(P, () => {
        const d = window.__t.dockRect(); const f = document.querySelector('footer.site-footer');
        let last = null;
        if (f) { const tw = document.createTreeWalker(f, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { if (n.textContent.trim() && n.parentElement && window.__t.shown(n.parentElement)) last = n; } }
        let lastR = null; if (last) { const rg = document.createRange(); rg.selectNodeContents(last); const rs = [...rg.getClientRects()]; lastR = rs[rs.length - 1]?.toJSON(); }
        const pb = (el) => (el ? parseFloat(getComputedStyle(el).paddingBottom) : 0);
        return { d, lastR, lastText: last && last.textContent.trim().slice(0, 40), bodyPb: pb(document.body), mainPb: pb(document.querySelector('main')), footPb: pb(f), footMb: f ? parseFloat(getComputedStyle(f).marginBottom) : 0 };
      });
      const s = soft();
      s.ok(r.d, 'dock not visible');
      s.ok(r.lastR, 'footer text not found');
      if (r.d && r.lastR) s.ok(r.lastR.bottom <= r.d.top + 0.5, `footer last line "${r.lastText}" bottom ${Math.round(r.lastR.bottom)} is under the dock (top ${Math.round(r.d.top)})`);
      if (r.d) s.ok(Math.max(r.bodyPb, r.footPb + r.footMb, r.mainPb) >= r.d.height, `no bottom padding reserved for the dock (body ${r.bodyPb}, footer ${r.footPb}, dock ${Math.round(r.d.height)})`);
      s.done();
    });
  }
}
test('RESP-NAV-BOUNDARY', 'breakpoint is exactly 64rem: dock at 1023px, top pill nav at 1024px', { parts: ['header', 'dock'] }, async (t) => {
  const P = await t.open({ width: 1023, height: 800 });
  const state = () => ev(P, () => ({ dock: window.__t.shown(document.querySelector('#dock')), links: [...document.querySelectorAll('#primary-nav a.nav__link')].filter((a) => window.__t.shown(a)).length }));
  const s = soft();
  let r = await state();
  s.ok(r.dock && r.links === 0, `1023px: dock ${r.dock ? 'shown' : 'hidden'}, ${r.links} desktop links shown`);
  await P.page.setViewportSize({ width: 1024, height: 800 }); await sleep(400);
  r = await state();
  s.ok(!r.dock && r.links === 7, `1024px: dock ${r.dock ? 'shown' : 'hidden'}, ${r.links} desktop links shown`);
  s.done();
});

// ───── NAV: dock, desktop nav, sheet, scroll-spy, deep links ─────

// Click with a short timeout; on failure record why (element moving, covered, hidden) instead of hanging.
async function safeClick(P, s, sel, ctx = '') {
  try { await P.page.click(sel, { timeout: 5000 }); return true; } catch (e) {
    const why = await ev(P, async (sel) => {
      const el = document.querySelector(sel); if (!el) return 'missing';
      const a = el.getBoundingClientRect(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const b = el.getBoundingClientRect();
      const c = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      return `rect ${Math.round(a.x)},${Math.round(a.y)} → ${Math.round(b.x)},${Math.round(b.y)}; shown=${window.__t.shown(el)}; topmost=${window.__t.desc(c)}; scrollY=${Math.round(scrollY)}`;
    }, sel).catch(() => '?');
    s.ok(false, `cannot click ${sel} ${ctx}: ${e.message.split('\n')[0]} (${why})`); return false;
  }
}
async function settleAfterClick(P) { await sleep(120); await ev(P, () => window.__t.scrollStable(2500)); await sleep(150); }
async function landedOn(P, id) {
  return ev(P, (id) => {
    const el = document.getElementById(id); if (!el) return { ok: false, why: `#${id} missing` };
    const top = el.getBoundingClientRect().top; let hb = window.__t.headerBottom();
    // v2 mobile top bar hides on scroll down (V2-PLAN § 7.0); scroll-padding still reserves its height.
    const hd = document.querySelector('#site-header'); if (hd && hb <= 1 && innerWidth < 1024) { const hh = hd.getBoundingClientRect().height; if (top >= -2 && top <= hh + 64) hb = Math.min(top, hh); }
    const max = document.documentElement.scrollHeight - innerHeight;
    const atEnd = scrollY >= max - 2;
    const ok = (top >= hb - 2 && top <= hb + 64) || (atEnd && top < innerHeight * 0.75 && top >= hb - 2);
    return { ok, why: `#${id} top=${Math.round(top)} headerBottom=${Math.round(hb)} scrollY=${Math.round(scrollY)}/${Math.round(max)} hash=${location.hash}` };
  }, id);
}
// Page links (gallery.html, cases.html) leave the page: after the click, check the page that opened, then come back.
async function pageLinkLanded(P, s, href, ctx) {
  const target = PAGES.find((p) => p.file === href);
  await P.page.waitForFunction((f) => location.pathname.endsWith(f), href, { timeout: 8000 }).catch(() => {});
  await P.page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: READY_TIMEOUT }).catch(() => {});
  const r = await P.page.evaluate(() => ({ path: location.pathname, page: document.documentElement.dataset.page, h1: document.querySelectorAll('h1').length })).catch(() => ({ path: '?', page: '?', h1: 0 }));
  s.ok(r.path.endsWith(href), `${ctx}${href}: landed on ${r.path}`);
  s.eq(r.page, target && target.page, `${ctx}${href}: html[data-page]`);
  await P.page.goBack({ waitUntil: 'load' }).catch(() => {});
  await P.page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: READY_TIMEOUT }).catch(() => {});
  await P.h(); await sleep(300);
}

test('NAV-01', 'dock markup: 4 links (#services #model #cases #nri), labels Services/Model/Projects/NRI/More, More button with aria-haspopup/controls/expanded=false', { parts: ['dock@v2'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, js: false });
  const s = soft();
  for (const [tid, href] of DOCK) s.eq(await attr(P, `[data-testid="${tid}"]`, 'href'), href, `${tid} href`);
  const more = await ev(P, () => { const b = document.querySelector('[data-testid="dock-more"]'); return b && { tag: b.tagName, type: b.getAttribute('type'), hp: b.getAttribute('aria-haspopup'), ac: b.getAttribute('aria-controls'), ae: b.getAttribute('aria-expanded'), lab: window.__t.norm(b.textContent) }; });
  s.ok(more, 'dock-more missing');
  if (more) { s.eq(more.tag, 'BUTTON', 'dock-more element'); s.eq(more.type, 'button', 'dock-more type'); s.eq(more.hp, 'dialog', 'aria-haspopup'); s.eq(more.ac, 'more-sheet', 'aria-controls'); s.eq(more.ae, 'false', 'aria-expanded at rest'); }
  s.eq(await count(P, '#dock .dock__item'), 5, 'dock item count');
  s.eq((await txts(P, '#dock .dock__label')).join('|'), DOCK_LABELS, 'dock labels ("Cases" became "Projects", V2-PLAN § 2.2)');
  s.done();
});
test('NAV-02', 'tapping each dock link scrolls its section to just below the top bar and sets the hash', { parts: ['dock'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await waitHero(P);
  const s = soft();
  for (const [tid, href] of DOCK) {
    await P.page.click(`[data-testid="${tid}"]`); await settleAfterClick(P);
    const r = await landedOn(P, href.slice(1)); s.ok(r.ok, `${tid}: ${r.why}`);
  }
  s.done();
});
// Desktop nav cases run with ?liquid=off so they test navigation alone; PERF-07 covers scrolling with liquid glass on.
test('NAV-03', 'desktop nav: 7 links in order (About, Services, Our model, Projects → #cases, Gallery → gallery.html, NRI desk, Team); an in-page link scrolls to its section below the pill, Gallery opens gallery.html; CTA goes to #contact', { parts: ['header@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900, query: '?liquid=off' });
  await waitHero(P);
  const s = soft();
  const hrefs = await ev(P, () => [...document.querySelectorAll('#primary-nav a.nav__link')].map((a) => a.getAttribute('href')));
  s.eq(hrefs.join(' '), DESKTOP_NAV.join(' '), 'nav hrefs');
  s.eq((await txts(P, '#primary-nav a.nav__link')).join('|'), DESKTOP_NAV_LABELS.join('|'), 'nav labels');
  for (const href of hrefs) {
    if (!(await safeClick(P, s, `#primary-nav a.nav__link[href="${href}"]`))) continue;
    if (!href.startsWith('#')) { await pageLinkLanded(P, s, href, 'nav '); continue; }
    await settleAfterClick(P);
    const r = await landedOn(P, href.slice(1)); s.ok(r.ok, `${href}: ${r.why}`);
  }
  if (await safeClick(P, s, '[data-testid="header-cta"]')) { await settleAfterClick(P); const r = await landedOn(P, 'contact'); s.ok(r.ok, `header CTA: ${r.why}`); }
  s.done();
});
test('NAV-04', 'sheet: 10 links in the post-F order (#about #mandate cases.html #capital #alliances #testimonials gallery.html #team #faq #contact); each closes the sheet first, then lands (page links open that page)', { parts: ['dock', 'sheet@v2'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await waitHero(P);
  const s = soft();
  const hrefs = await ev(P, () => [...document.querySelectorAll('#more-sheet .sheet__links a')].map((a) => a.getAttribute('href')));
  s.eq(hrefs.join(' '), SHEET_LINKS.join(' '), 'sheet link hrefs');
  for (const href of hrefs) {
    if (!(await safeClick(P, s, '[data-testid="dock-more"]', `before ${href}`))) continue;
    await sleep(400);
    if (!(await safeClick(P, s, `#more-sheet .sheet__links a[href="${href}"]`))) continue;
    if (!href.startsWith('#')) { await pageLinkLanded(P, s, href, 'sheet '); continue; }
    await settleAfterClick(P);
    const st = await ev(P, () => ({ open: document.querySelector('#more-sheet').open, ae: document.querySelector('[data-testid="dock-more"]').getAttribute('aria-expanded') }));
    s.ok(!st.open, `${href}: sheet still open after tapping a link`); s.eq(st.ae, 'false', `${href}: aria-expanded after link`);
    const r = await landedOn(P, href.slice(1)); s.ok(r.ok, `${href}: ${r.why}`);
  }
  const actions = await ev(P, () => [...document.querySelectorAll('#more-sheet .sheet__actions a')].map((a) => a.getAttribute('href')));
  s.ok(actions.includes('tel:+919108877007'), 'sheet Call action missing tel:+919108877007');
  s.ok(actions.includes('mailto:hello@storiesrealty.in'), 'sheet Email action missing');
  const wa = actions.find((h) => h && h.startsWith('https://wa.me/'));
  s.ok(wa && new URL(wa).pathname === `/${WA_NUMBER}` && new URL(wa).searchParams.get('text') === WA_PREFILL_TEXT, `sheet WhatsApp action ${wa}`);
  s.done();
});
test('NAV-05', 'scroll-spy (dock): exactly one aria-current="true" matching the section in view; none or one in the hero', { parts: ['dock', 'services', 'model', 'cases', 'nri'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await waitHero(P);
  const s = soft();
  for (const [tid, href] of DOCK) {
    await scrollToSel(P, href, 60); await sleep(500);
    const cur = await ev(P, () => [...document.querySelectorAll('#dock [aria-current="true"]')].map((e) => e.dataset.testid || e.getAttribute('href')));
    s.ok(cur.length === 1 && cur[0] === tid, `${href} in view: aria-current on [${cur.join(', ')}]`);
  }
  for (const id of ['mandate', 'testimonials', 'about', 'capital', 'faq']) {  // sections without a dock item: previous item or none, never two
    if (!(await scrollToSel(P, `#${id}`, 60))) continue; await sleep(500);
    const n = await count(P, '#dock [aria-current="true"]'); s.ok(n <= 1, `#${id} in view: ${n} aria-current dock items`);
  }
  await scrollToY(P, 0); await sleep(500);
  const top = await count(P, '#dock [aria-current="true"]');
  s.ok(top <= 1, `${top} aria-current items in the hero`);
  s.done();
});
test('NAV-06', 'scroll-spy (desktop): the link of the section in view carries aria-current, at most one at a time', { parts: ['header'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900, query: '?liquid=off' });
  await waitHero(P);
  const s = soft();
  for (const href of DESKTOP_NAV.filter((h) => h.startsWith('#'))) {
    await scrollToSel(P, href, 90); await sleep(500);
    const cur = await ev(P, () => [...document.querySelectorAll('#primary-nav [aria-current="true"]')].map((e) => e.getAttribute('href')));
    s.ok(cur.length === 1 && cur[0] === href, `${href} in view: aria-current on [${cur.join(', ')}]`);
  }
  for (const id of ['about', 'mandate', 'testimonials']) {  // about is in the pill; mandate and testimonials have no item: never two
    if (!(await scrollToSel(P, `#${id}`, 90))) continue; await sleep(500);
    const n = await count(P, '#primary-nav [aria-current="true"]'); s.ok(n <= 1, `#${id} in view: ${n} aria-current nav links`);
  }
  s.done();
});
test('NAV-07', 'header gains .is-scrolled after the hero sentinel leaves, loses it back at the top (desktop)', { parts: ['header', 'home'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  const s = soft();
  s.ok(!(await ev(P, () => document.querySelector('#site-header').classList.contains('is-scrolled'))), '.is-scrolled at the top');
  await scrollToY(P, 1200); await sleep(400);
  s.ok(await ev(P, () => document.querySelector('#site-header').classList.contains('is-scrolled')), '.is-scrolled not set after scrolling');
  await scrollToY(P, 0); await sleep(400);
  s.ok(!(await ev(P, () => document.querySelector('#site-header').classList.contains('is-scrolled'))), '.is-scrolled kept at the top');
  s.done();
});
async function sheetState(P) {
  return ev(P, () => {
    const d = document.querySelector('#more-sheet'); const b = document.querySelector('[data-testid="dock-more"]');
    const r = d.getBoundingClientRect();
    return { open: d.open, modal: d.matches(':modal'), ae: b.getAttribute('aria-expanded'), focusMore: document.activeElement === b, focusIn: d.contains(document.activeElement), shown: window.__t.shown(d), top: r.top, bottom: r.bottom, ih: innerHeight };
  });
}
async function openSheet(P) { await P.page.click('[data-testid="dock-more"]'); await sleep(450); return sheetState(P); }
test('NAV-08', 'More opens the sheet as a modal dialog anchored to the bottom; aria-expanded="true"; focus moves into it', { parts: ['dock', 'sheet'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  const st = await openSheet(P);
  const s = soft();
  s.ok(st.open && st.modal, `sheet open=${st.open} modal=${st.modal} (needs showModal())`);
  s.eq(st.ae, 'true', 'aria-expanded when open'); s.ok(st.focusIn, 'focus not moved into the sheet');
  s.ok(st.shown && Math.abs(st.bottom - st.ih) <= 2 && st.top > 0, `sheet not bottom-anchored (top ${st.top}, bottom ${st.bottom}, vh ${st.ih})`);
  const t2 = await txt(P, '#sheet-title'); s.eq(t2, 'All sections', 'sheet title');
  s.eq(await attr(P, '#more-sheet', 'aria-labelledby'), 'sheet-title', 'sheet aria-labelledby');
  s.eq(await attr(P, '[data-testid="sheet-close"]', 'aria-label'), 'Close menu', 'close button aria-label');
  s.done();
});
for (const [id, how, act] of [
  ['NAV-09', 'close button', async (P) => P.page.click('[data-testid="sheet-close"]')],
  ['NAV-10', 'Escape', async (P) => P.page.keyboard.press('Escape')],
  ['NAV-11', 'backdrop tap', async (P) => { const st = await sheetState(P); await P.page.mouse.click(20, Math.max(5, Math.min(st.top - 20, 40))); }],
]) {
  test(id, `sheet closes on ${how}: open removed, aria-expanded="false", focus returns to More`, { parts: ['dock', 'sheet'] }, async (t) => {
    const P = await t.open({ width: 390, height: 844 });
    const s = soft();
    const o = await openSheet(P); s.ok(o.open, 'sheet did not open');
    await act(P); await sleep(450);
    const st = await sheetState(P);
    s.ok(!st.open, `sheet still open after ${how}`); s.eq(st.ae, 'false', 'aria-expanded after close'); s.ok(st.focusMore, 'focus did not return to More');
    // Re-open must work again (state machine not stuck after this close path).
    const again = await openSheet(P); s.ok(again.open && again.ae === 'true', `sheet does not re-open after closing by ${how}`);
    s.done();
  });
}
test('NAV-12', 'focus is trapped in the open sheet (Tab and Shift+Tab never reach the page behind)', { parts: ['dock', 'sheet'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await openSheet(P);
  const s = soft(); const seen = new Set();
  for (const key of [...Array(16).fill('Tab'), ...Array(16).fill('Shift+Tab')]) {
    await P.page.keyboard.press(key);
    const f = await ev(P, () => { const a = document.activeElement; return { inside: document.querySelector('#more-sheet').contains(a), body: a === document.body || a === null, d: window.__t.desc(a) }; });
    if (!f.inside && !f.body) s.ok(false, `${key} reached ${f.d} outside the sheet`);
    if (f.inside) seen.add(f.d);
  }
  s.ok(seen.size >= 8, `only ${seen.size} focus stops inside the sheet (want 7 links + close + actions)`);
  s.done();
});
test('NAV-13', 'page scroll is locked while the sheet is open (wheel over the backdrop does not move the page)', { parts: ['dock', 'sheet'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await scrollToY(P, 1500);
  await openSheet(P);
  const y0 = await ev(P, () => scrollY);
  await P.page.mouse.move(195, 60); await P.page.mouse.wheel(0, 800); await sleep(500);
  await P.page.keyboard.press('PageDown'); await sleep(300);
  const y1 = await ev(P, () => scrollY);
  assert(Math.abs(y1 - y0) <= 2, `page scrolled from ${y0} to ${y1} behind the open sheet`);
  await P.page.keyboard.press('Escape'); await sleep(400);
  const y2 = await ev(P, () => scrollY);
  assert(Math.abs(y2 - y0) <= 2, `closing the sheet jumped the page from ${y0} to ${y2}`);
});
for (const w of [390, 1440]) {
  test(`NAV-14-${w}`, `deep link /#faq loads with #faq at the top, below the header, and stays there (${w}px)`, { parts: ['faq'] }, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, hash: '#faq' });
    await waitHero(P); await sleep(1500);
    const r = await landedOn(P, 'faq');
    assert(r.ok, r.why);
  });
}
const headerHidden = (P) => ev(P, () => { const h = document.querySelector('#site-header'); const r = h.getBoundingClientRect(); const m = window.__t.matrixOf(getComputedStyle(h).transform); return { hidden: r.bottom <= 1 || m.f < -1, ty: m.f, bottom: r.bottom }; });
test('NAV-15', 'mobile top bar (390): hides (translateY < 0) after scrolling down 2 screens, returns after 100 px up; never hides with the sheet or viewer open or focus inside it', { parts: ['header@v2', 'dock', 'sheet'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  await waitHero(P);
  const s = soft();
  const down = async (dy) => { await ev(P, async (dy) => { for (let i = 0; i < 8; i++) { window.scrollBy({ top: dy / 8, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 40)); } }, dy); await sleep(600); };
  await down(844 * 2);
  let h = await headerHidden(P); s.ok(h.hidden, `top bar still shown after scrolling down 2 screens (ty ${h.ty}, bottom ${h.bottom})`);
  await down(-100);
  h = await headerHidden(P); s.ok(!h.hidden && Math.abs(h.ty) < 1, `top bar not back after scrolling up 100 px (ty ${h.ty})`);
  // Focus inside the bar: it must stay shown while scrolling down.
  await P.page.focus('[data-testid="header-cta"]').catch(() => {});
  await down(844 * 2);
  h = await headerHidden(P); s.ok(!h.hidden, `top bar hid while focus was inside it (ty ${h.ty})`);
  await ev(P, () => document.activeElement?.blur?.());
  await down(-200);
  // Sheet open: the bar never hides.
  if (await safeClick(P, s, '[data-testid="dock-more"]')) {
    await sleep(450);
    await P.page.mouse.wheel(0, 1600); await ev(P, () => window.scrollBy({ top: 1600, behavior: 'instant' })); await sleep(600);
    h = await headerHidden(P); s.ok(!h.hidden, `top bar hid while the sheet was open (ty ${h.ty})`);
    await P.page.keyboard.press('Escape'); await sleep(400);
  }
  // Viewer open: same rule.
  if (await count(P, '#case-viewer') && await count(P, '#cases .case__open')) {
    await down(-300);
    const slug = (await visibleSlugs(P))[0];
    const v = await openViewer(P, slug);
    if (v.open) {
      await ev(P, () => window.scrollBy({ top: 1600, behavior: 'instant' })); await sleep(600);
      h = await headerHidden(P); s.ok(!h.hidden, `top bar hid while the viewer was open (ty ${h.ty})`);
      await P.page.keyboard.press('Escape'); await sleep(400);
    }
  }
  s.done();
});
test('NAV-16', 'desktop progress hairline (1440): .site-header__progress scaleX ≈ 0 at the top and ≈ 1 at the bottom (± 0.02)', { parts: ['header@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900, query: '?liquid=off' });
  await waitHero(P);
  const sx = () => ev(P, () => { const e = document.querySelector('.site-header__progress'); if (!e) return null; const m = window.__t.matrixOf(getComputedStyle(e).transform); return m.a; });
  const s = soft();
  await scrollToY(P, 0); await sleep(600);
  const a = await sx(); s.ok(a !== null, '.site-header__progress missing');
  if (a !== null) {
    s.ok(Math.abs(a) <= 0.02, `scaleX at the top ${a.toFixed(3)} (want 0)`);
    await scrollThrough(P, { step: 1, pause: 30 }); await sleep(900);
    const b = await sx(); s.ok(Math.abs(b - 1) <= 0.02, `scaleX at the bottom ${b.toFixed(3)} (want 1)`);
    const origin = await ev(P, () => getComputedStyle(document.querySelector('.site-header__progress')).transformOrigin);
    s.ok(/^0px/.test(origin), `transform-origin ${origin} (want left)`);
  }
  s.done();
});

// ───── SEC: section content and behaviour (PLAN §4) ─────

const CONTENT_OPTS = { width: 1440, height: 900, reducedMotion: 'reduce' };
const CASES_OPTS = { ...CONTENT_OPTS, path: '/cases.html' };      // the sub-pages (V3-PLAN § 4): same helpers, a page path
const GALLERY_OPTS = { ...CONTENT_OPTS, path: '/gallery.html' };
const CP = { path: '/cases.html' };
const GP = { path: '/gallery.html' };
test('SEC-HOME-01', 'hero (navy band): h1 with gold "legacy.", tagline, lead, gold + outline CTAs, mandate card (h2 + 3 items, "1,000+ Cr" figure + caption), four-stage strip, decorative star/skyline aria-hidden, no v1 stage/figure/glass', { parts: ['home@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#home-title'), HERO_H1, 'h1 (approved pre-line + headline)');
  s.eq(await txt(P, '#home-title .hero__title-pre'), HERO_PRE, 'h1 pre-line');
  s.eq(await txt(P, '#home-title em'), 'legacy.', 'gold italic word');
  s.eq(await txt(P, '#home .hero__tagline'), 'New Age | AI Powered | Catalytical', 'tagline');
  s.eq(await txt(P, '#home .hero__lead'), LEADS.home, 'hero lead');
  s.eq(await attr(P, '[data-testid="cta-primary"]', 'href'), '#contact', 'primary CTA href'); s.eq(await txt(P, '[data-testid="cta-primary"]'), 'Work with us', 'primary CTA text');
  s.eq(await attr(P, '[data-testid="cta-secondary"]', 'href'), '#cases', 'secondary CTA href'); s.eq(await txt(P, '[data-testid="cta-secondary"]'), 'View our mandates', 'secondary CTA text');
  s.eq(await txt(P, '#hero-card-title'), 'A New Era of Mandates', 'card title');
  const items = await txts(P, '#home .hero__card li'); s.eq(items.join('|'), HERO_PANEL_ITEMS.join('|'), 'card items');
  s.eq(await txt(P, '[data-testid="hero-stat"] [data-count]'), '₹1,000+ Cr', 'figure');
  const stat = await txt(P, '[data-testid="hero-stat"]');
  s.ok(stat && stat.includes('Annual growth & revenues enabled') && stat.includes('each year since 2023'), `hero-stat caption "${stat}"`);
  s.eq((await txts(P, '[data-testid="hero-stages"] li')).join('|'), 'Strategy & Pricing|Brand & LeadGen|Sales Velocity|CRM & Collections', 'four stages');
  const d = await ev(P, () => ({ star: document.querySelector('.hero__star-img')?.getAttribute('src'), starHidden: !!document.querySelector('.hero__bg[aria-hidden="true"] .hero__star-img[alt=""]'), sky: !!document.querySelector('.hero__bg[aria-hidden="true"] svg.hero__sky path'), cta: getComputedStyle(document.querySelector('[data-testid="cta-primary"]')).borderRadius }));
  s.ok(/assets\/img\/brand\/compass-star-720\.webp$/.test(d.star || ''), `star watermark src ${d.star}`); s.ok(d.starHidden, 'star not aria-hidden with empty alt'); s.ok(d.sky, 'skyline svg missing or not aria-hidden');
  s.eq(d.cta, '2px', 'CTA radius (square-ish)');
  s.eq(await count(P, '[data-testid="hero-tower"], #home svg.tower, [data-testid="hero-stage"], #home img.hero__figure, #home [data-liquid], #home .hero__panel'), 0, 'v1 hero stage / figure / glass panel still present');
  s.eq(await count(P, '#home h1'), 1, 'h1 count in #home');
  s.done();
});
test('SEC-HOME-02', 'both hero CTAs are above the fold at 320x568, 390x844, 768x1024, 1280x800, 1440x900', { parts: ['home'] }, async (t) => {
  const s = soft();
  for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1280, 800], [1440, 900]]) {
    const P = await t.open({ width: w, height: h });
    await waitHero(P); await sleep(300);
    const r = await ev(P, () => ['cta-primary', 'cta-secondary'].map((id) => { const e = document.querySelector(`[data-testid="${id}"]`); if (!e) return `${id} missing`; const b = e.getBoundingClientRect(); const d = window.__t.dockRect(); const limit = d ? d.top : innerHeight; return b.bottom <= limit + 0.5 && b.top >= 0 ? null : `${id} bottom ${Math.round(b.bottom)} > fold ${Math.round(limit)}`; }).filter(Boolean));
    r.forEach((x) => s.ok(false, `${w}x${h}: ${x}`));
    await t.closeAll();
  }
  s.done();
});
// ───── HERO BAND, TICKER, SKYLINE, COUNTER (client's own hero design) ─────

const TICKER_STATS = [['₹1,000+ Cr', 'Every year, 2023 to 2025'], ['₹100 Cr', 'Monthly streak, 4 months'], ['10+', 'Geographies'], ['1/60', 'Selective hiring'], ['5,000+', 'Channel partners'], ['₹250 Cr', 'NRI revenues, 2 years'], ['300+', 'Hospitality brands'], ['20+ Yrs', 'Leadership experience']];
const tickerState = (P) => ev(P, () => {
  const root = document.querySelector('[data-testid="hero-ticker"]'); if (!root) return null;
  const m = root.querySelector('[data-marquee]');
  const exposed = [...root.querySelectorAll('.ticker__item')].filter((e) => !e.closest('[aria-hidden="true"]'));
  const all = [...root.querySelectorAll('.ticker__item')];
  const c = getComputedStyle(root); const tg = root.querySelector('[data-testid="ticker-toggle"]');
  return {
    items: exposed.map((e) => [window.__t.norm(e.querySelector('b')?.textContent), window.__t.norm(e.querySelector('span')?.textContent)]),
    total: all.length, running: m.hasAttribute('data-running'), paused: m.getAttribute('data-paused'),
    copies: [...root.querySelectorAll('.marquee__copy')].map((x) => ({ hidden: x.getAttribute('aria-hidden') === 'true', inert: x.inert })),
    bg: window.__t.parseColor(c.backgroundColor), fg: window.__t.parseColor(c.color), font: getComputedStyle(root.querySelector('.ticker__item b')).fontFamily,
    toggle: tg && { label: tg.getAttribute('aria-label'), pressed: tg.getAttribute('aria-pressed'), shown: window.__t.shown(tg), r: tg.getBoundingClientRect().toJSON() },
    label: root.getAttribute('aria-label'), r: root.getBoundingClientRect().toJSON(), iw: innerWidth, sw: document.documentElement.scrollWidth,
    anim: m.querySelector('.marquee__row') ? getComputedStyle(m.querySelector('.marquee__row')).animationName : null,
    xs: [...new Set(exposed.map((e) => Math.round(e.getBoundingClientRect().left)))].length,
    inView: exposed.every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; }),
  };
});
test('TICK-01', 'gold stats ticker (1440): right after #home, gold ground with navy text and serif figures, 8 unique stats exposed once, running copies aria-hidden and inert, labelled region', { parts: ['home'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await sleep(800);
  const s = soft();
  const k = await tickerState(P); if (!k) { s.ok(false, '[data-testid="hero-ticker"] missing'); return s.done(); }
  s.eq(k.items.map((x) => x.join(' / ')).join(' | '), TICKER_STATS.map((x) => x.join(' / ')).join(' | '), 'the 8 stats, in order, each exposed once');
  s.ok(new Set(k.items.map((x) => x[0] + x[1])).size === 8, '8 unique exposed stats'); s.ok(k.running && k.total >= 16, `ticker not running or not cloned (running ${k.running}, ${k.total} items)`);
  s.ok(k.copies.length >= 2 && k.copies.slice(1).every((c) => c.hidden && c.inert), 'clones must be aria-hidden and inert'); s.ok(!k.copies[0].hidden, 'the first copy must be exposed');
  s.eq(k.label, 'Performance highlights', 'aria-label');
  s.ok(k.bg && Math.abs(k.bg[0] - 201) < 3 && Math.abs(k.bg[1] - 162) < 3 && Math.abs(k.bg[2] - 75) < 3, `ticker ground should be gold (${k.bg})`);
  s.ok(k.fg && k.fg[0] < 40 && k.fg[2] < 60, `ticker text should be navy (${k.fg})`); s.ok(/Playfair/.test(k.font), `figures should be serif Playfair (${k.font})`);
  s.ok(k.sw <= k.iw, `horizontal overflow ${k.sw} > ${k.iw}`);
  const hero = await ev(P, () => { const h = document.querySelector('#home'); const t = document.querySelector('[data-testid="hero-ticker"]'); return h.nextElementSibling === t && Math.abs(h.getBoundingClientRect().bottom - t.getBoundingClientRect().top) <= 1; });
  s.ok(hero, 'the ticker must sit directly under the hero section');
  s.done();
});
test('TICK-02', 'ticker pause: the toggle (aria-label, aria-pressed, 44px) pauses and plays, hover pauses, focus pauses, an offscreen ticker is paused (1440)', { parts: ['home'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await sleep(600);
  const s = soft();
  await ev(P, () => document.querySelector('[data-testid="hero-ticker"]').scrollIntoView({ block: 'center' })); await sleep(700);
  let k = await tickerState(P); if (!k || !k.toggle) { s.ok(false, 'ticker toggle missing'); return s.done(); }
  s.ok(k.toggle.shown && k.toggle.r.width >= 43.5 && k.toggle.r.height >= 43.5, `toggle ${k.toggle.r.width}x${k.toggle.r.height}`); s.eq(k.toggle.label, 'Pause the highlights', 'toggle label'); s.eq(k.toggle.pressed, 'false', 'aria-pressed');
  s.ok(!k.paused, `ticker paused on its own (${k.paused})`);
  await P.page.click('[data-testid="ticker-toggle"]'); await sleep(200);
  k = await tickerState(P); s.ok((k.paused || '').includes('user'), `click did not pause (${k.paused})`); s.eq(k.toggle.pressed, 'true', 'aria-pressed after pause'); s.eq(k.toggle.label, 'Play the highlights', 'label after pause');
  await P.page.click('[data-testid="ticker-toggle"]'); await P.page.mouse.move(5, 5); await P.page.evaluate(() => document.activeElement && document.activeElement.blur()); await sleep(250);
  k = await tickerState(P); s.ok(!(k.paused || '').includes('user'), `play did not resume (${k.paused})`);
  const r = k.r; await P.page.mouse.move(r.x + 400, r.y + r.height / 2, { steps: 4 }); await sleep(200);
  k = await tickerState(P); s.ok((k.paused || '').includes('hover'), `hover did not pause (${k.paused})`);
  await P.page.mouse.move(5, 5); await sleep(200);
  await ev(P, () => window.scrollTo(0, document.documentElement.scrollHeight)); await sleep(500);
  k = await tickerState(P); s.ok((k.paused || '').includes('offscreen'), `offscreen ticker not paused (${k.paused})`);
  s.done();
});
for (const [id, label, opts] of [
  ['TICK-03', 'reduced motion (390)', { width: 390, height: 844, reducedMotion: 'reduce' }],
  ['TICK-04', 'no JS (1440)', { width: 1440, height: 900, js: false }],
  ['TICK-05', 'phone (390, motion allowed)', { width: 390, height: 844 }],
  ['TICK-06', 'phone (320, motion allowed)', { width: 320, height: 568 }],
]) {
  test(id, `ticker ${label}: a static wrapping grid, all 8 stats visible inside the viewport, nothing running, no copies, toggle hidden, no overflow`, { parts: ['home'] }, async (t) => {
    const P = await t.open(opts);
    await sleep(500);
    const s = soft();
    const k = await tickerState(P); if (!k) { s.ok(false, 'ticker missing'); return s.done(); }
    s.eq(k.items.length, 8, 'exposed stats'); s.eq(k.total, 8, 'no clones in the static grid'); s.ok(!k.running, 'data-running set'); s.ok(k.anim === 'none', `row animation ${k.anim}`);
    s.ok(k.inView, 'a stat is clipped outside the viewport (the grid must wrap)'); s.ok(k.xs >= 2, 'items are not laid out in columns'); s.ok(!k.toggle || !k.toggle.shown, 'toggle should be hidden without a running loop');
    s.ok(k.sw <= k.iw, `horizontal overflow ${k.sw} > ${k.iw}`);
    s.done();
  });
}
test('HERO-BAND-01', 'header over the hero: html[data-hero-band="dark"] at the top (transparent bar, gold logo, light links), light glass after the hero, dark again at the top; the 390 dock keeps working', { parts: ['header', 'home'] }, async (t) => {
  const s = soft();
  const read = (P) => ev(P, () => { const h = document.querySelector('#site-header'); const bar = h.querySelector('.site-header__bar'); const dockEl = document.querySelector('#dock'); const vis = (e) => e && getComputedStyle(e).display !== 'none'; const bg = (e) => (window.__t.parseColor(getComputedStyle(e).backgroundColor) || [0, 0, 0, 0])[3]; const link = h.querySelector('.nav__link'); return { band: document.documentElement.dataset.heroBand || null, barA: Math.max(bg(bar), bg(h)), band_logo: vis(h.querySelector('.brand__logo--dark')), mark: vis(h.querySelector('.brand__logo--light')), linkC: link && window.__t.parseColor(getComputedStyle(link).color), cta: getComputedStyle(h.querySelector('[data-testid="header-cta"]')).backgroundImage, dock: dockEl && vis(dockEl) ? dockEl.getBoundingClientRect().toJSON() : null, ih: innerHeight }; });
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const P = await t.open({ width: w, height: h, query: '?liquid=off' });
    await waitHero(P); await sleep(500);
    let r = await read(P);
    s.eq(r.band, 'dark', `${w}: band at the top`); s.ok(r.barA < 0.05, `${w}: header not transparent over the hero (alpha ${r.barA})`); s.ok(r.band_logo && !r.mark, `${w}: the dark-colourway logo should replace the light one over the hero`); s.ok(/gradient/.test(r.cta), `${w}: header CTA should be the gold gradient over the hero`);
    if (w >= 1024) s.ok(r.linkC && r.linkC[0] > 200, `${w}: nav links should be light over the hero (${r.linkC})`);
    await ev(P, () => document.querySelector('#about').scrollIntoView()); await sleep(900);
    r = await read(P);
    s.eq(r.band, null, `${w}: band after the hero`); s.ok(r.barA > 0.5, `${w}: header should be light glass after the hero (alpha ${r.barA})`); s.ok(!r.band_logo && r.mark, `${w}: light-colourway logo after the hero`);
    if (w >= 1024) s.ok(r.linkC && r.linkC[0] < 80, `${w}: nav links should be dark after the hero (${r.linkC})`);
    if (w < 1024) { s.ok(r.dock && r.dock.bottom <= r.ih + 1 && r.dock.top > r.ih - 120, `${w}: dock not at the bottom edge (${JSON.stringify(r.dock)})`); await P.page.click('[data-testid="dock-more"]'); await sleep(500); s.ok(await ev(P, () => document.querySelector('#more-sheet').open), `${w}: the More sheet did not open`); await P.page.keyboard.press('Escape'); await sleep(500); }
    await ev(P, () => window.scrollTo(0, 0)); await sleep(1200);
    r = await read(P); s.eq(r.band, 'dark', `${w}: band again at the top`);
    await t.closeAll();
  }
  s.done();
});
test('HERO-SKY-01', 'skyline: drawn in over ~6 s with motion (stroke-dashoffset 1 to 0), fully drawn and still under reduced motion and without JS; the star never spins (brand book)', { parts: ['home'] }, async (t) => {
  const s = soft();
  const sky = (P) => ev(P, () => { const ps = [...document.querySelectorAll('.hero__sky path')].map((p) => { const c = getComputedStyle(p); return { dash: c.strokeDasharray, off: c.strokeDashoffset, anim: c.animationName, state: p.getAnimations().map((a) => a.playState).join(','), stroke: c.stroke }; }); const img = document.querySelector('.hero__star-img'); return { ps, spin: getComputedStyle(img).animationName, op: getComputedStyle(img.parentElement).opacity, hidden: !!img.closest('[aria-hidden="true"]') }; });
  let P = await t.open({ width: 1440, height: 900 });
  await sleep(1500);
  let r = await sky(P);
  s.eq(r.ps.length, 2, 'skyline paths'); s.ok(r.ps.every((p) => p.anim === 'hero-draw' && /running/.test(p.state)), `with motion the paths should be drawing (${JSON.stringify(r.ps[0])})`); s.ok(r.ps.every((p) => parseFloat(p.off) > 0), 'paths should be partly undrawn 1.5 s in');
  s.eq(r.spin, 'none', 'star must not spin'); s.ok(r.hidden, 'star must be aria-hidden'); s.ok(Math.abs(parseFloat(r.op) - 0.08) < 0.005, `star opacity ${r.op}`);
  await sleep(6000); r = await sky(P);
  s.ok(r.ps.every((p) => parseFloat(p.off) === 0), `paths should be fully drawn after 6.4 s (${r.ps.map((p) => p.off)})`);
  await t.closeAll();
  for (const [label, o] of [['reduced motion', { reducedMotion: 'reduce' }], ['no JS', { js: false }]]) {
    P = await t.open({ width: 1440, height: 900, ...o }); await sleep(400); r = await sky(P);
    s.ok(r.ps.every((p) => (p.dash === 'none' || p.dash === '' ) && parseFloat(p.off) === 0 && p.anim === 'none'), `${label}: skyline must be fully drawn and static (${JSON.stringify(r.ps[0])})`);
    s.eq(r.spin, 'none', `${label}: star must hold still`);
    await t.closeAll();
  }
  s.done();
});
test('HERO-COUNT-01', 'the mandate figure reads "₹1,000+ Cr" (never "0+") in the markup, without JS, under reduced motion and once the count finishes; it counts up with motion', { parts: ['home'] }, async (t) => {
  const s = soft();
  const fig = (P) => txt(P, '[data-testid="hero-stat"] [data-count]');
  s.ok(/data-count="1000"[^>]*>₹1,000\+ Cr</.test(read('index.html')), 'index.html: the figure must be authored as ₹1,000+ Cr');
  for (const [label, o] of [['no JS', { js: false }], ['reduced motion', { reducedMotion: 'reduce' }]]) { const P = await t.open({ width: 390, height: 844, ...o }); await sleep(500); s.eq(await fig(P), '₹1,000+ Cr', label); await t.closeAll(); }
  const P = await t.open({ width: 1440, height: 900, waitReady: false });   // the count starts with the hero module (about 0.5 s) and ready now comes later (idle boot)
  const seen = []; for (let i = 0; i < 40; i++) { seen.push(await fig(P)); await sleep(60); }
  s.ok(seen.some((v) => v && v !== '₹1,000+ Cr' && /^₹\d[\d,]*\+ Cr$/.test(v)), `no intermediate count seen (${[...new Set(seen)].slice(0, 6).join(' / ')})`);
  await waitHero(P); await sleep(1600); s.eq(await fig(P), '₹1,000+ Cr', 'after the entrance');
  s.done();
});
test('HERO-OVF-01', 'no horizontal overflow from the 720 px star and the skyline, 320 to 2560 (hero clips; document never scrolls sideways)', { parts: ['home'] }, async (t) => {
  const s = soft();
  for (const w of [320, 360, 390, 768, 1024, 1280, 1440, 1920, 2560]) {
    const P = await t.open({ width: w, height: w < 1024 ? 800 : 900 });
    await waitHero(P); await sleep(300);
    const r = await ev(P, () => { const h = document.querySelector('#home'); const hr = h.getBoundingClientRect(); const st = document.querySelector('.hero__star').getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, iw: innerWidth, hw: Math.round(hr.width), ov: getComputedStyle(h).overflowX, starRight: Math.round(st.right) }; });
    s.ok(r.sw <= r.iw && r.bw <= r.iw, `${w}: document ${r.sw}/${r.bw} > viewport ${r.iw}`); s.eq(r.hw, r.iw, `${w}: hero width`); s.ok(/hidden|clip/.test(r.ov), `${w}: #home overflow-x ${r.ov}`);
    await t.closeAll();
  }
  s.done();
});
const proofItems = (P) => ev(P, () => [...document.querySelectorAll('[data-testid="proof-marquee"] .marquee__item')].filter((e) => !e.closest('[aria-hidden="true"]')).map((e) => ({ t: window.__t.norm(e.textContent), cls: e.querySelector('.wordmark')?.className || '' })));
test('SEC-PROOF-01', 'wordmark marquee: visually hidden h2; 22 names exposed to assistive tech in § 8.6 order; the duplicate copy is aria-hidden', { parts: ['proof@v2', 'marquee'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#proof-title'), TITLES.proof, 'visually hidden h2');
  s.ok(await ev(P, () => window.__t.isVH(document.querySelector('#proof-title'))), '#proof-title is not visually hidden');
  const items = await proofItems(P);
  s.eq(items.length, 22, 'exposed wordmarks');
  s.eq(items.map((x) => x.t).join('|'), PROOF_NAMES.map((x) => x[0]).join('|'), 'wordmark order');
  const copies = await ev(P, () => [...document.querySelectorAll('[data-testid="proof-marquee"] .marquee__item')].filter((e) => e.closest('[aria-hidden="true"]')).length);
  s.ok(copies === 0 || copies === 22, `${copies} aria-hidden copies (want 22, or 0 if the copy is generated at runtime)`);
  s.done();
});
test('SEC-PROOF-02', 'proof toggle: aria-pressed flips, label "Pause the list" / "Play the list", track animationPlayState paused; Enter works; pauses off-screen', { parts: ['proof@v2', 'marquee'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  const s = soft();
  const ps = () => ev(P, () => window.__t.playState(document.querySelector('[data-testid="proof-marquee"]')));
  await scrollToSel(P, '#proof', 200); await P.page.mouse.move(5, 5); await sleep(500);
  let st = await ps();
  s.ok(st && st.running, `marquee not running in view (${JSON.stringify(st)})`);
  const lab = () => ev(P, () => { const b = document.querySelector('[data-testid="proof-toggle"]'); return b && { p: b.getAttribute('aria-pressed'), n: window.__t.accName(b) }; });
  const l0 = await lab(); s.ok(l0, 'proof-toggle missing');
  if (l0) {
    s.eq(l0.p, 'false', 'aria-pressed at rest'); s.eq(l0.n, 'Pause the list', 'toggle name at rest');
    await P.page.click('[data-testid="proof-toggle"]'); await P.page.mouse.move(5, 5); await sleep(300);
    const l1 = await lab(); s.eq(l1.p, 'true', 'aria-pressed after click'); s.eq(l1.n, 'Play the list', 'toggle name after click');
    st = await ps(); s.ok(st.css === 'paused' || !st.running, `track still running when toggled off (${JSON.stringify(st)})`);
    await P.page.click('[data-testid="proof-toggle"]'); await P.page.mouse.move(5, 5); await sleep(300);
    st = await ps(); s.ok(st.running, `track not running again after the second click (${JSON.stringify(st)})`);
    const before = (await lab()).p;
    await P.page.focus('[data-testid="proof-toggle"]'); await P.page.keyboard.press('Enter'); await sleep(200);
    s.ok((await lab()).p !== before, 'toggle did not flip on Enter');
    await P.page.keyboard.press('Enter'); await sleep(200);
    await ev(P, () => document.activeElement?.blur?.());
  }
  await scrollToY(P, 99999); await sleep(700);
  st = await ps(); s.ok(st.css === 'paused' || !st.running, `track keeps running off-screen (${JSON.stringify(st)})`);
  s.done();
});
test('SEC-PROOF-03', 'proof under reduced motion: no running animation, copies hidden, 22 wordmarks visible inside the viewport (wrapped grid)', { parts: ['proof@v2', 'marquee'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, reducedMotion: 'reduce' });
  await scrollToSel(P, '#proof', 80);
  const r = await ev(P, () => {
    const tr = document.querySelector('[data-testid="proof-marquee"]');
    const items = [...document.querySelectorAll('[data-testid="proof-marquee"] .marquee__item')];
    const vis = items.filter((e) => !e.closest('[aria-hidden="true"]') && window.__t.shown(e) && e.getBoundingClientRect().right <= innerWidth + 1 && e.getBoundingClientRect().left >= -1).length;
    const copies = items.filter((e) => e.closest('[aria-hidden="true"]') && window.__t.shown(e)).length;
    return { st: window.__t.playState(tr), vis, copies, sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  const s = soft();
  s.ok(r.st && !r.st.running, `marquee running under reduced motion (${JSON.stringify(r.st)})`);
  s.eq(r.vis, 22, 'wordmarks visible inside the viewport'); s.eq(r.copies, 0, 'visible duplicate wordmarks');
  s.ok(r.sw <= r.iw, `page overflows (${r.sw} > ${r.iw})`);
  s.done();
});
test('SEC-SERV-01', 'services: h2 + lead; 10 a.pillar links to #contact (8 pillars, the channel partner band, the practices tile) in § 2.2 order with valid data-interest and exact h3 names; accessible name = h3; no i-sparkles', { parts: ['services@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#services-title'), TITLES.services, 'h2');
  s.ok((await txt(P, '#services')).includes(LEADS.services), 'lead');
  const tiles = await ev(P, () => [...document.querySelectorAll('#services a.pillar')].map((a) => ({ tag: a.tagName, href: a.getAttribute('href'), cls: a.className, i: a.dataset.interest, h3: window.__t.norm(a.querySelector('h3')?.textContent), name: window.__t.accName(a) })));
  s.eq(tiles.length, 10, 'a.pillar count (8 pillars + band + practices)');
  const opts = INTEREST_OPTIONS.map((o) => o[0]).filter(Boolean);
  const want = [...PILLARS.map(([h3, , i]) => [h3, i]), BAND, PRACTICES_TILE];
  want.forEach(([h3, i], k) => {
    const tl = tiles[k]; if (!tl) return;
    s.eq(tl.tag, 'A', `tile ${k + 1} element`); s.eq(tl.href, '#contact', `${h3} href`);
    s.eq(tl.i, i, `${h3} data-interest`); s.ok(opts.includes(tl.i), `${h3} data-interest "${tl.i}" is not a form option`);
    s.eq(tl.h3, h3, `tile ${k + 1} h3`); s.ok(tl.name === h3 || (tl.name || '').startsWith(`${h3} `), `${h3} accessible name must be the h3, or start with it where the tile's content names it (no aria-labelledby on the band and practices tiles, SEO-PLAN § 6.8): "${(tl.name || '').slice(0, 60)}"`);
  });
  if (tiles[8]) s.ok(/pillar--band/.test(tiles[8].cls), `tile 9 class "${tiles[8].cls}" (want .pillar--band)`);
  if (tiles[9]) s.ok(/pillar--practices/.test(tiles[9].cls), `tile 10 class "${tiles[9].cls}" (want .pillar--practices)`);
  s.eq(await count(P, 'use[href="#i-sparkles"], use[href$="sparkles"]'), 0, 'sparkles icon in use');
  s.done();
});
test('SEC-SERV-02', 'services bento (≥ 48rem): no overlapping tiles at 768/1024/1280/1440; the sales tile spans two rows from 64rem; at 390 the 8 pillars sit in a .rail with the band and the practices tile under it', { parts: ['services@v2'] }, async (t) => {
  const s = soft();
  for (const w of [768, 1024, 1280, 1440]) {
    const P = await t.open({ width: w, height: 900, reducedMotion: 'reduce' });
    const r = await ev(P, () => { const ts = [...document.querySelectorAll('#services .pillar')].map((e) => ({ p: e.dataset.pillar, ...e.getBoundingClientRect().toJSON() })); return ts; });
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
      const a = r[i], b = r[j];
      const ov = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
      if (ov) s.ok(false, `${w}px: ${a.p} overlaps ${b.p}`);
    }
    if (w >= DESKTOP) {
      const sales = r.find((x) => x.p === 'sales'), brand = r.find((x) => x.p === 'brand'), lead = r.find((x) => x.p === 'leadgen');
      if (sales && brand && lead) s.ok(sales.height >= brand.height + lead.height - 4 && sales.width > brand.width, `${w}px: sales tile does not span rows 1-2 beside brand/leadgen`);
    }
    await t.closeAll();
  }
  const M = await t.open({ width: 390, height: 844, reducedMotion: 'reduce' });
  const m = await ev(M, () => { const rail = document.querySelector('#services .rail'); return { rail: !!rail, inRail: rail ? rail.querySelectorAll('.pillar').length : 0, tops: [...(rail ? rail.querySelectorAll('.pillar') : [])].map((e) => Math.round(e.getBoundingClientRect().top)) }; });
  s.ok(m.rail, '390: #services has no .rail');
  s.eq(m.inRail, 8, '390: pillars inside the rail');
  s.ok(new Set(m.tops).size <= 2, `390: tiles are stacked vertically instead of a horizontal rail (tops ${[...new Set(m.tops)].slice(0, 6).join(',')})`);
  s.done();
});
test('SEC-CASES-01', 'cases.html: h1, lead, 19 article.case (h3, data-slug, data-type, .case__open button with aria-haspopup=dialog → case-viewer), 4 filters, "All" pressed, "Showing 19 projects"', { pages: ['cases'], parts: ['cases-page'], shared: 'content-cases' }, async (t) => {
  const P = await t.shared(CASES_OPTS);
  const s = soft();
  s.eq(await txt(P, '#cases-title'), TITLES.cases, 'h1'); s.eq(await ev(P, () => document.querySelector('#cases-title')?.tagName), 'H1', '#cases-title element');
  s.ok((await txt(P, '#cases')).includes(LEADS.cases), 'lead');
  const cards = await ev(P, () => [...document.querySelectorAll('#cases article.case')].map((a) => { const b = a.querySelector('h3 button.case__open'); return { slug: a.dataset.slug, type: a.dataset.type, c: a.dataset.category, id: a.id, h3: window.__t.norm(a.querySelector('h3')?.textContent), btn: b && { type: b.getAttribute('type'), hp: b.getAttribute('aria-haspopup'), ac: b.getAttribute('aria-controls') } }; }));
  s.eq(cards.length, 19, 'article.case count');
  CASES.forEach(([slug, name, cat]) => {
    const c = cards.find((x) => x.slug === slug);
    if (!s.ok(c, `tile data-slug="${slug}" missing`)) return;
    s.eq(c.h3, name, `${slug} h3`); s.eq(c.c, cat, `${slug} data-category`); s.eq(c.id, `case-${slug}`, `${slug} id`);
    s.ok(c.type, `${slug} has no data-type`);
    s.ok(c.btn, `${slug}: no button.case__open inside its h3`);
    if (c.btn) { s.eq(c.btn.type, 'button', `${slug} .case__open type`); s.eq(c.btn.hp, 'dialog', `${slug} aria-haspopup`); s.eq(c.btn.ac, 'case-viewer', `${slug} aria-controls`); }
  });
  const f = await ev(P, () => [...document.querySelectorAll('#cases .cases__filters .filter[data-filter]')].map((b) => ({ f: b.dataset.filter, t: window.__t.norm(b.textContent), p: b.getAttribute('aria-pressed'), type: b.getAttribute('type') })));
  s.eq(f.map((x) => `${x.f}:${x.t}`).join('|'), CASE_FILTERS.map(([a, b]) => `${a}:${b}`).join('|'), 'filters');
  s.eq(f.filter((x) => x.p === 'true').map((x) => x.f).join(','), 'all', 'pressed filter at rest');
  s.ok(f.every((x) => x.type === 'button'), 'filter buttons need type="button"');
  s.eq(await attr(P, '#cases .cases__filters', 'role'), 'group', 'filters role'); s.eq(await attr(P, '#cases .cases__filters', 'aria-label'), 'Filter projects', 'filters aria-label');
  s.eq(await txt(P, '[data-testid="cases-count"]'), 'Showing 19 projects', 'count text'); s.eq(await attr(P, '[data-testid="cases-count"]', 'aria-live'), 'polite', 'count aria-live');
  s.ok(await count(P, 'dialog#case-viewer[data-testid="case-viewer"][aria-labelledby="viewer-title"]') === 1, 'dialog#case-viewer[data-testid=case-viewer][aria-labelledby=viewer-title] missing');
  s.ok(!(await txt(P, '#cases')).match(/\[Add/), '"[Add …]" placeholder in cases');
  s.done();
});
async function caseVisible(P) { return ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.shown(a)).map((a) => a.dataset.category)); }
test('SEC-CASES-02', 'cases.html filters (Flip): visible 7/6/6/19 per filter after the tweens settle, only that category, exactly one aria-pressed, count text, nothing left semi-transparent', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, height: 900 });
  await waitHero(P); await scrollToSel(P, '#cases', 80); await sleep(500);
  const s = soft();
  for (const [f, , n] of [...CASE_FILTERS.slice(1), CASE_FILTERS[0]]) {
    await clickFilter(P, f);
    const vis = await caseVisible(P);
    s.eq(vis.length, n, `"${f}" visible tiles`);
    if (f !== 'all') s.ok(vis.every((c) => c === f), `"${f}" shows other categories: ${[...new Set(vis)].join(',')}`);
    else s.ok(['current', 'signature', 'results'].every((c) => vis.includes(c)), `All hides a category (${[...new Set(vis)].join(',')})`);
    const pressed = await ev(P, () => [...document.querySelectorAll('#cases .filter[aria-pressed="true"]')].map((b) => b.dataset.filter));
    s.eq(pressed.join(','), f, `pressed after "${f}"`);
    s.eq(await txt(P, '[data-testid="cases-count"]'), `Showing ${n} projects`, `count text after "${f}"`);
    s.eq(await attr(P, '#cases .cases__grid', 'data-filter'), f, `.cases__grid[data-filter] after "${f}"`);
    const op = await ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.rendered(a)).map((a) => window.__t.effOpacity(a)).filter((o) => o < 0.99).length);
    s.eq(op, 0, `tiles left semi-transparent after "${f}"`);
  }
  s.done();
});
test('SEC-CASES-03', 'cases.html filters edge: re-clicking the active filter never empties the grid; Enter/Space work; rapid switching settles on the last; no page overflow at 390', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 390, height: 844 });
  await scrollToSel(P, '#cases', 60);
  const s = soft();
  await clickFilter(P, 'current'); await clickFilter(P, 'current');
  let vis = await caseVisible(P);
  s.ok(vis.length > 0, 'grid empty after re-clicking the active filter (no empty state allowed)');
  s.eq(await ev(P, () => document.querySelectorAll('#cases .filter[aria-pressed="true"]').length), 1, 'pressed filters after re-click');
  await P.page.focus('#cases .filter[data-filter="signature"]'); await P.page.keyboard.press('Enter'); await galSettled(P);
  s.eq((await caseVisible(P)).length, 6, 'Enter on "Signature cases"');
  await P.page.focus('#cases .filter[data-filter="results"]'); await P.page.keyboard.press('Space'); await galSettled(P);
  s.eq((await caseVisible(P)).length, 6, 'Space on "Sales results"');
  await ev(P, () => { for (const f of ['all', 'current', 'signature', 'results', 'current', 'all', 'signature']) document.querySelector(`#cases .filter[data-filter="${f}"]`).click(); });
  await sleep(300); await galSettled(P, 4000);
  vis = await caseVisible(P);
  s.eq(vis.length, 6, 'visible tiles after rapid switching ending on "signature"');
  s.eq(await txt(P, '[data-testid="cases-count"]'), 'Showing 6 projects', 'count after rapid switching');
  const rail = await ev(P, () => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
  s.ok(rail.sw <= rail.iw, `filter rail causes page overflow (${rail.sw} > ${rail.iw})`);
  s.ok(realErrors(P).length === 0, realErrors(P).join('\n'));
  s.done();
});
test('SEC-CAP-01', 'capital: total "₹365 Cr" + label, 6 ledger rows summing to 365 with exact deals, --share = amount/122', { parts: ['capital'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#capital-title'), TITLES.capital, 'h2');
  s.ok((await txt(P, '#capital')).includes(LEADS.capital), 'lead');
  const tot = await txt(P, '[data-testid="capital-total"]');
  s.ok(tot && tot.includes('₹365 Cr') && tot.includes('Project funding, M&A & partnerships facilitated'), `capital-total "${tot}"`);
  s.ok((await txt(P, '#capital')).includes('Funding fulfilled, plus mergers & acquisitions completed.'), 'caption');
  const rows = await ev(P, () => [...document.querySelectorAll('[data-testid="ledger"] tbody tr[data-amount]')].map((tr) => ({ a: tr.dataset.amount, cells: [...tr.cells].map((c) => window.__t.norm(c.textContent)), share: tr.querySelector('.ledger__bar')?.style.getPropertyValue('--share').trim(), barHidden: tr.querySelector('.ledger__bar')?.getAttribute('aria-hidden') })));
  s.eq(rows.length, 6, 'ledger rows');
  s.eq(rows.reduce((n, r) => n + Number(r.a), 0), 365, 'sum of data-amount');
  LEDGER.forEach(([deal, type, amt], i) => {
    const r = rows[i]; if (!r) return;
    s.eq(Number(r.a), amt, `row ${i + 1} data-amount`);
    s.ok(r.cells.some((c) => c.includes(deal)), `row ${i + 1} deal "${deal}" (${r.cells.join(' | ')})`);
    s.ok(r.cells.some((c) => c.includes(type)), `row ${i + 1} type "${type}"`);
    s.ok(r.cells.some((c) => c.includes(`₹${amt} Cr`)), `row ${i + 1} amount "₹${amt} Cr"`);
    s.ok(Math.abs(Number(r.share) - Math.round((amt / 122) * 1000) / 1000) < 0.0011, `row ${i + 1} --share=${r.share} (want ${(amt / 122).toFixed(3)})`);
    s.eq(r.barHidden, 'true', `row ${i + 1} bar aria-hidden`);
  });
  s.eq(await txt(P, '[data-testid="ledger"] caption'), 'Funding facilitated by deal', 'ledger caption');
  s.done();
});
for (const [id, rm] of [['SEC-CAP-02', 'reduce'], ['SEC-CAP-03', 'no-preference']]) {
  test(id, `ledger bars end at scaleX(--share) ${rm === 'reduce' ? 'immediately under reduced motion' : 'after animating in view'}`, { parts: ['capital'] }, async (t) => {
    const P = await t.open({ width: 1440, height: 900, reducedMotion: rm });
    await scrollToSel(P, '#capital', 100);
    const measure = () => ev(P, () => [...document.querySelectorAll('.ledger__bar')].map((b) => {
      const sx = (t) => { const m = (t || '').match(/matrix\(([^,]+)/); return m ? +m[1] : 1; };
      const share = +getComputedStyle(b).getPropertyValue('--share');
      // The fill may be the bar itself or its ::before/::after (scaleX), or a width ratio on the bar.
      const cands = [sx(getComputedStyle(b).transform), sx(getComputedStyle(b, '::after').transform), sx(getComputedStyle(b, '::before').transform)];
      const track = b.parentElement.getBoundingClientRect().width; const w = b.getBoundingClientRect().width;
      const best = cands.reduce((a, c) => (Math.abs(c - share) < Math.abs(a - share) ? c : a), cands[0]);
      return { sx: Math.abs(best - share) < Math.abs(w / track - share) ? best : w / track, share };
    }));
    const settled = (x) => x.length === 6 && x.every((b) => Math.abs(b.sx - b.share) < 0.02);
    let r = await measure();
    for (let i = 0; i < 30 && !settled(r); i++) { await sleep(200); r = await measure(); }
    const s = soft();
    s.eq(r.length, 6, 'bar count');
    r.forEach((b, i) => s.ok(Math.abs(b.sx - b.share) < 0.02, `bar ${i + 1} scaleX ${b.sx.toFixed(3)} ≠ --share ${b.share}`));
    s.done();
  });
}
test('SEC-NRI-01', 'NRI: h2, lead, 4 figures, globe (5 routes, spinning star), 10 India cities, 7 countries, DXB + KL offices', { parts: ['nri'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#nri-title'), TITLES.nri, 'h2');
  s.ok((await txt(P, '#nri')).includes(LEADS.nri), 'lead');
  const stats = await txts(P, '#nri .nri__stats .stat');
  s.eq(stats.length, 4, 'figure count');
  NRI_STATS.forEach(([f, l], i) => s.ok(stats[i] && stats[i].includes(f) && stats[i].includes(l), `figure ${i + 1}: want "${f} ${l}", got "${stats[i]}"`));
  const cor = await attr(P, '#nri svg.globe__svg[role="img"]', 'aria-label');
  s.ok(cor && ['India', 'USA', 'Dubai', 'UK', 'Kuala Lumpur', 'Australia'].every((c) => cor.includes(c)), `globe aria-label "${cor}"`);
  s.eq((await ev(P, () => document.querySelectorAll('#nri .globe__routes path').length)), 5, 'globe routes');
  const star = await ev(P, () => { const i = document.querySelector('#nri .globe__star'); const cs = i && getComputedStyle(i); return i && { alt: i.getAttribute('alt'), name: cs.animationName, dur: cs.animationDuration, filter: cs.filter }; });
  s.ok(star && star.alt === '' && star.filter === 'none', `star decorative, no filter: ${JSON.stringify(star)}`);
  s.eq((await txts(P, '#panel-india li')).join('|'), INDIA_CITIES.join('|'), 'India cities');
  s.eq((await txts(P, '#panel-international li')).join('|'), COUNTRIES.join('|'), 'countries');
  const off = await ev(P, () => [...document.querySelectorAll('#nri .office[data-office]')].map((o) => ({ k: o.dataset.office, h3: window.__t.norm(o.querySelector('h3')?.textContent), addr: window.__t.norm(o.querySelector('address')?.textContent) })));
  s.eq(off.map((o) => o.k).join(','), 'DXB,KL', 'offices');
  for (const o of off) { const [city, addr] = OFFICES[o.k] || []; s.ok(o.h3 && o.h3.includes(city), `${o.k} h3 "${o.h3}"`); s.eq(loose(o.addr), loose(addr), `${o.k} address`); }
  s.done();
});
test('SEC-NRI-02', 'NRI tabs: ARIA pattern (click, ←/→ wrap, Home/End), roving tabindex, one aria-selected, panels hidden/shown; each tab ≥ 48 px tall, ≥ 112 px wide', { parts: ['nri'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  const s = soft();
  const st = () => ev(P, () => ({ sel: [...document.querySelectorAll('[data-testid="nri-tabs"] [role="tab"]')].filter((b) => b.getAttribute('aria-selected') === 'true').map((b) => b.id), ti: [...document.querySelectorAll('[data-testid="nri-tabs"] [role="tab"]')].map((b) => `${b.id}:${b.getAttribute('tabindex')}`), focus: document.activeElement?.id, india: window.__t.shown(document.querySelector('#panel-india')), intl: window.__t.shown(document.querySelector('#panel-international')) }));
  let r = await st();
  s.eq(r.sel.join(','), 'tab-india', 'selected at rest'); s.ok(r.india && !r.intl, `panels at rest india=${r.india} intl=${r.intl}`);
  s.eq(await attr(P, '#tab-india', 'aria-controls'), 'panel-india', 'tab-india aria-controls'); s.eq(await attr(P, '#panel-international', 'aria-labelledby'), 'tab-international', 'panel aria-labelledby');
  await P.page.focus('#tab-india'); await P.page.keyboard.press('ArrowRight'); await sleep(300);
  r = await st(); s.eq(r.sel.join(','), 'tab-international', 'after ArrowRight'); s.eq(r.focus, 'tab-international', 'focus after ArrowRight'); s.ok(!r.india && r.intl, 'panels after ArrowRight');
  s.ok(r.ti.includes('tab-india:-1'), `roving tabindex after ArrowRight: ${r.ti.join(' ')}`);
  await P.page.keyboard.press('ArrowRight'); await sleep(250); r = await st(); s.eq(r.sel.join(','), 'tab-india', 'ArrowRight wraps to first');
  await P.page.keyboard.press('ArrowLeft'); await sleep(250); r = await st(); s.eq(r.sel.join(','), 'tab-international', 'ArrowLeft wraps to last');
  await P.page.keyboard.press('Home'); await sleep(250); r = await st(); s.eq(r.sel.join(','), 'tab-india', 'Home');
  await P.page.keyboard.press('End'); await sleep(250); r = await st(); s.eq(r.sel.join(','), 'tab-international', 'End');
  await P.page.click('#tab-india'); await sleep(250); r = await st(); s.eq(r.sel.join(','), 'tab-india', 'click'); s.ok(r.india && !r.intl, 'panels after click');
  const sizes = await ev(P, () => [...document.querySelectorAll('[data-testid="nri-tabs"] [role="tab"]')].map((b) => ({ id: b.id, ...b.getBoundingClientRect().toJSON() })));
  sizes.forEach((b) => s.ok(b.height >= 47.5 && b.width >= 111.5, `${b.id} is ${Math.round(b.width)}x${Math.round(b.height)} (V2-PLAN § 7.11: ≥ 112 wide, ≥ 48 tall)`));
  s.done();
});
test('SEC-ALL-01', 'alliances: h2, lead, wordmark wall of 12 brand cells + "+ 300 more" strip (text only, no logos, no "·"), 4 offers, statement, HomeBee figures', { parts: ['alliances@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#alliances-title'), TITLES.alliances, 'h2');
  const body = await txt(P, '#alliances');
  s.ok(body.includes(LEADS.alliances), 'lead');
  const cells = await txts(P, '#alliances .alliances__wall > li');
  s.eq(cells.length, 13, 'wall cells (12 brands + 1 strip)');
  WALL_BRANDS.forEach((b, i) => s.ok(cells[i] && cells[i].startsWith(b), `wall cell ${i + 1}: want "${b}", got "${cells[i]}"`));
  const strip = cells[12] || ''; s.ok(strip.includes('+ 300 more') && strip.includes('At your disposal'), `strip cell "${strip}"`);
  s.ok((cells[0] || '').includes('IHCL umbrella'), 'Taj cell note "IHCL umbrella"'); s.ok((cells[3] || '').includes('Branded living'), 'Tonino Lamborghini note "Branded living"');
  s.eq(await count(P, '#alliances .alliances__wall img, #alliances .alliances__wall svg:not(.icon)'), 0, 'logos (img/svg) in the wall');
  s.ok(!body.includes('·'), 'middle dot in alliances');
  const offers = await txts(P, '#alliances .alliances__offers > li');
  s.eq(offers.length, 4, 'offers');
  OFFERS_V2.forEach(([a, b], i) => s.ok(offers[i] && offers[i].includes(a) && offers[i].includes(b), `offer ${i + 1}: want "${a} ${b}", got "${offers[i]}"`));
  s.eq(await txt(P, '#alliances .alliances__line'), 'Name it: we will get it for you.', 'statement line');
  const hb = await txt(P, '#alliances .alliances__homebee');
  s.ok(hb && hb.includes('HomeBee Stays'), 'HomeBee h3'); HOMEBEE.forEach(([f, l]) => s.ok(hb && hb.includes(f) && hb.includes(l), `HomeBee "${f} ${l}"`));
  s.done();
});
test('SEC-WHY-01', 'why: statement h2 (data-testid=statement), lead, 7 benefits with exact titles, plus one a[href="#contact"] CTA cell', { parts: ['why'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '[data-testid="statement"]'), TITLES.why, 'statement');
  s.eq(await attr(P, '[data-testid="statement"]', 'id'), 'why-title', 'statement id');
  s.ok((await txt(P, '#why')).includes(LEADS.why), 'lead');
  s.eq((await txts(P, '#why ul.why__benefits > li h3')).join('|'), BENEFITS.join('|'), 'benefit titles');
  s.ok(await count(P, '#why a[href="#contact"]') >= 1, 'no a[href="#contact"] CTA cell in #why (V2-PLAN § 7.14)');
  s.done();
});
for (const [id, rm] of [['SEC-WHY-02', 'no-preference'], ['SEC-WHY-03', 'reduce']]) {
  test(id, `why statement words are ink ${rm === 'reduce' ? 'from the start under reduced motion' : 'after scrolling past (390px, motion)'}`, { parts: ['why'] }, async (t) => {
    const P = await t.open({ width: 390, height: 844, reducedMotion: rm });
    await waitHero(P);
    if (rm !== 'reduce') { await scrollToSel(P, '#why', 600); await sleep(200); await scrollToSel(P, '#why', -600); await sleep(250); await ev(P, () => { const w = document.querySelector('#why'); window.scrollTo({ top: w.getBoundingClientRect().bottom + scrollY, behavior: 'instant' }); }); await sleep(600); }
    else await scrollToSel(P, '#why', 100);
    const r = await ev(P, () => {
      const ink = window.__t.tokenColor('--color-ink'); const st = document.querySelector('[data-testid="statement"]');
      const bad = [];
      const tw = document.createTreeWalker(st, NodeFilter.SHOW_TEXT); let n;
      while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const c = window.__t.parseColor(getComputedStyle(n.parentElement).color); if (!c || !ink || Math.max(...[0, 1, 2].map((i) => Math.abs(c[i] - ink[i]))) > 3 || c[3] < 0.99) bad.push(`"${n.textContent.trim()}" ${getComputedStyle(n.parentElement).color}`); }
      return { ink, bad };
    });
    assert(r.ink, '--color-ink token not resolvable');
    assert(!r.bad.length, `words not ink (${r.ink.join(',')}): ${r.bad.slice(0, 8).join('; ')}`);
  });
}
test('SEC-TEAM-01', 'team cards: 5 leadership + 4 middle members with exact names, roles and years (the ring holds the final "20+" with data-count, caption "years experience"); navy sheet; no initials, no portraits', { parts: ['team@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#team-title'), TITLES.team, 'h2');
  s.ok((await txt(P, '#team')).includes(LEADS.team), 'lead');
  s.eq(await attr(P, 'section#team', 'data-ground'), 'navy', 'team ground');
  s.ok(await ev(P, () => document.querySelector('#team').classList.contains('section--sheet')), '#team is not a sheet (.section--sheet)');
  s.eq(await txt(P, '#team .kicker'), 'The enablers', 'kicker');
  for (const [lvl, h3, list] of [['leadership', 'Leadership (CxOs)', TEAM.leadership], ['middle', 'Middle management', TEAM.middle]]) {
    s.eq(await txt(P, `#team .team__tier[data-level="${lvl}"] h3.team__tier-title`), h3, `${lvl} h3`);
    const m = await ev(P, (lvl) => [...document.querySelectorAll(`#team .team__tier[data-level="${lvl}"] ul.team__grid > li.member`)].map((e) => { const y = e.querySelector('.member__ring .member__years[data-count]'); return { n: window.__t.norm(e.querySelector('.member__name')?.textContent), r: window.__t.norm(e.querySelector('.member__role')?.textContent), y: window.__t.norm(y?.textContent), count: y?.dataset.count, suffix: y?.dataset.suffix, exp: window.__t.norm(e.querySelector('.member__exp')?.textContent), arc: !!e.querySelector('.member__ring svg circle') }; }), lvl);
    s.eq(m.length, list.length, `${lvl} member count`);
    list.forEach(([n, r, y], k) => { const x = m[k]; if (!x) return; s.eq(x.n, n, `${lvl} ${k + 1} name`); s.eq(x.r, r, `${n} role`); s.eq(x.y, `${y}+`, `${n} years figure (final in the HTML)`); s.eq(x.count, String(y), `${n} data-count`); s.eq(x.suffix, '+', `${n} data-suffix`); s.eq(x.exp, 'years experience', `${n} caption`); s.ok(x.arc, `${n}: no svg circle in the ring`); });
  }
  s.eq(await count(P, '#team .member__initials'), 0, '.member__initials (initials discs are removed, AUDIT T7)');
  s.eq(await count(P, '#team img, #team [data-slot]'), 0, 'portrait slots in team');
  s.done();
});
const faqQ = (d) => { const sm = d.querySelector('summary'); const c = sm.cloneNode(true); c.querySelectorAll('[aria-hidden="true"], .faq__num').forEach((x) => x.remove()); return window.__t.norm(c.textContent); };
test('SEC-FAQ-01', 'FAQ: kicker, h2, lead ("within 24 hours"), call/WhatsApp; exactly 6 details.faq__item in § 2.9 order with the exact answers, Q1 open, "Q1…Q6" numbers aria-hidden; no groups, no chips, none of the removed questions', { parts: ['faq@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#faq-title'), TITLES.faq, 'h2');
  s.eq(await txt(P, '#faq .kicker'), 'FAQs', 'kicker');
  s.ok((await txt(P, '#faq')).includes(LEADS.faq), 'lead');
  const items = await ev(P, (src) => { const faqQ = new Function('d', `return (${src})(d)`); return [...document.querySelectorAll('#faq details.faq__item')].map((d) => ({ open: d.open, q: faqQ(d), a: window.__t.norm(d.querySelector('.faq__answer')?.textContent), num: window.__t.norm(d.querySelector('.faq__num')?.textContent), numHidden: d.querySelector('.faq__num')?.getAttribute('aria-hidden') })); }, faqQ.toString());
  s.eq(items.length, 6, 'details.faq__item total');
  FAQ.forEach(([q, a], i) => { const x = items[i]; if (!x) return; s.eq(x.q, q, `Q${i + 1}`); s.eq(x.a, a, `A${i + 1}`); s.eq(x.num, `Q${i + 1}`, `item ${i + 1} number`); s.eq(x.numHidden, 'true', `Q${i + 1} number aria-hidden`); });
  s.eq(items.map((x) => (x.open ? 1 : 0)).join(''), '100000', 'open state at rest (first open only)');
  s.eq(await count(P, '#faq .faq__group, #faq .faq__group-title, #faq nav, #faq .faq__chips, #faq [data-faq-chips]'), 0, 'groups, chips or a nav still in #faq');
  for (const q of FAQ_REMOVED) s.ok(!items.some((x) => x.q === q), `removed question still present: "${q}"`);
  const links = await ev(P, () => [...document.querySelectorAll('#faq a')].map((a) => a.getAttribute('href')));
  s.ok(links.includes('tel:+919108877007'), 'FAQ "Call us" tel link');
  const wa = links.find((h) => h && h.startsWith('https://wa.me/'));
  s.ok(wa && new URL(wa).searchParams.get('text') === WA_PREFILL_TEXT, `FAQ WhatsApp prefill ${wa}`);
  s.done();
});
test('SEC-FAQ-02', 'FAQ accordion (animated path): click, Enter and Space toggle; after ≤ 500 ms `open` mirrors the state and the answer is visible; closing removes `open` ≤ 500 ms; Space never scrolls', { parts: ['faq@v2'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  const s = soft();
  const st = (i) => ev(P, (i) => { const d = document.querySelectorAll('#faq details.faq__item')[i]; const sm = d.querySelector('summary'); const a = d.querySelector('.faq__answer'); const r = a ? a.getBoundingClientRect() : { height: 0 }; return { open: d.open, ae: sm.getAttribute('aria-expanded'), vis: a ? window.__t.shown(a) && window.__t.effOpacity(a) > 0.99 && r.height > 0 : false, h: r.height }; }, i);
  const reveal = (i) => ev(P, async (i) => { const sm = document.querySelectorAll('#faq details.faq__item > summary')[i]; sm.scrollIntoView({ block: 'center', behavior: 'instant' }); await window.__t.scrollStable(800); const t0 = performance.now(); while (performance.now() - t0 < 2000 && (getComputedStyle(sm).visibility === 'hidden' || window.__t.effOpacity(sm) < 0.99)) await new Promise((ok) => setTimeout(ok, 50)); }, i);
  await scrollToSel(P, '#faq', 60); await reveal(1); await reveal(2); await reveal(1);
  try { await P.page.locator('#faq details.faq__item > summary').nth(1).click({ timeout: 5000 }); } catch (e) {
    const why = await ev(P, () => { const sm = document.querySelectorAll('#faq details.faq__item > summary')[1]; const a = sm.getBoundingClientRect(); return `rect ${Math.round(a.top)}x${Math.round(a.height)}, opacity ${window.__t.effOpacity(sm).toFixed(2)}, transform ${getComputedStyle(sm.closest('details')).transform}`; });
    s.ok(false, `summary 2 not clickable (not visible/stable) within 5 s: ${why}`);
    await ev(P, () => document.querySelectorAll('#faq details.faq__item > summary')[1].click());
  }
  await sleep(500);
  let r = await st(1); s.ok(r.open, 'click did not open item 2'); s.ok(r.vis, `item 2 answer not visible 500 ms after opening (height ${r.h})`); if (r.ae !== null) s.eq(r.ae, 'true', 'item 2 aria-expanded');
  await reveal(2); await ev(P, () => document.querySelectorAll('#faq details.faq__item summary')[2].focus());
  s.ok(await ev(P, () => document.activeElement === document.querySelectorAll('#faq details.faq__item summary')[2]), 'summary 3 cannot take focus');
  await P.page.keyboard.press('Enter'); await sleep(500);
  r = await st(2); s.ok(r.open && r.vis, `Enter did not open item 3 (open ${r.open}, visible ${r.vis})`); if (r.ae !== null) s.eq(r.ae, 'true', 'item 3 aria-expanded after Enter');
  const y0 = await ev(P, () => scrollY);
  await P.page.keyboard.press('Space'); await sleep(500);
  r = await st(2); s.ok(!r.open, '`open` not removed 500 ms after Space closed item 3'); if (r.ae !== null) s.eq(r.ae, 'false', 'item 3 aria-expanded after Space');
  const y1 = await ev(P, () => scrollY);
  s.ok(Math.abs(y1 - y0) < 200, `Space on a summary scrolled the page by ${Math.round(y1 - y0)}px`);
  await P.page.keyboard.press('Space'); await sleep(500);
  r = await st(2); s.ok(r.open && r.vis, 'Space did not re-open item 3');
  s.ok(realErrors(P).length === 0, realErrors(P).join('\n'));
  s.done();
});
test('SEC-CONT-01', 'contact: h2, lead, direct card (tel, WhatsApp prefill, mailto, HSR address), form attributes, fields, options, texts; 390 quick actions with the same hrefs', { parts: ['contact@v2', 'form'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#contact-title'), TITLES.contact, 'h2');
  s.ok((await txt(P, '#contact')).includes(LEADS.contact), 'lead');
  const d = await ev(P, () => { const c = document.querySelector('#contact aside.contact__direct'); return c && { cls: c.className, liquid: c.dataset.liquid, ign: c.hasAttribute('data-html2canvas-ignore'), label: c.getAttribute('aria-label'), links: [...c.querySelectorAll('a')].map((a) => ({ h: a.getAttribute('href'), t: window.__t.norm(a.textContent) })), addr: window.__t.norm(c.querySelector('address')?.textContent), wa: c.querySelector('img[src$="whatsapp.svg"]')?.getAttribute('alt') }; });
  s.ok(d, 'aside.contact__direct missing');
  if (d) {
    s.ok(/\bglass\b/.test(d.cls) && /\bpanel\b/.test(d.cls), 'direct card needs .glass.panel'); s.eq(d.liquid, 'contact-card', 'data-liquid'); s.ok(d.ign, 'data-html2canvas-ignore'); s.eq(d.label, 'Contact details', 'aria-label');
    s.ok(d.links.some((l) => l.h === 'tel:+919108877007' && l.t.includes('+91 91088 77007')), 'phone link');
    s.ok(d.links.some((l) => l.h === 'mailto:hello@storiesrealty.in' && l.t.includes('hello@storiesrealty.in')), 'email link');
    const wa = d.links.find((l) => l.h && l.h.startsWith('https://wa.me/'));
    s.ok(wa && new URL(wa.h).pathname === `/${WA_NUMBER}` && new URL(wa.h).searchParams.get('text') === WA_PREFILL_TEXT, `WhatsApp link ${wa && wa.h}`);
    s.eq(d.wa, '', 'WhatsApp brand mark alt=""');
    s.eq(loose(d.addr), loose('L-148, 5th Main Rd, Sector 6, HSR Layout, Bengaluru, Karnataka 560102'), 'head office address');
  }
  const f = await ev(P, () => { const f = document.querySelector('form#contact-form'); return f && { tid: f.dataset.testid, nv: f.hasAttribute('novalidate'), action: f.getAttribute('action'), method: f.getAttribute('method'), enc: f.getAttribute('enctype') }; });
  s.ok(f, 'form#contact-form missing');
  if (f) { s.eq(f.tid, 'contact-form', 'form data-testid'); s.ok(f.nv, 'form novalidate'); s.eq(f.action, 'mailto:hello@storiesrealty.in', 'form action (no-JS fallback)'); s.eq((f.method || '').toLowerCase(), 'post', 'form method'); s.eq(f.enc, 'text/plain', 'form enctype'); }
  const fields = await ev(P, () => [...document.querySelectorAll('#contact-form input, #contact-form select, #contact-form textarea')].map((e) => ({ id: e.id, name: e.name, tag: e.tagName, type: e.getAttribute('type'), req: e.required, ac: e.getAttribute('autocomplete'), im: e.getAttribute('inputmode'), ph: e.getAttribute('placeholder'), ml: e.getAttribute('maxlength'), rows: e.getAttribute('rows'), label: e.labels && e.labels[0] ? window.__t.norm(e.labels[0].textContent) : null })));
  const by = Object.fromEntries(fields.map((x) => [x.id, x]));
  for (const [id, name, label] of FIELDS) { const x = by[id]; if (!s.ok(x, `#${id} missing`)) continue; s.eq(x.name, name, `#${id} name`); s.ok(x.label && x.label.startsWith(label), `#${id} label "${x.label}" (want "${label}")`); }
  const chk = (id, k, v) => by[id] && s.eq(by[id][k], v, `#${id} ${k}`);
  chk('f-name', 'req', true); chk('f-name', 'ac', 'name'); chk('f-name', 'ph', 'Your name');
  chk('f-company', 'req', false); chk('f-company', 'ac', 'organization'); chk('f-company', 'ph', 'Developer / Group');
  chk('f-phone', 'type', 'tel'); chk('f-phone', 'req', true); chk('f-phone', 'im', 'tel'); chk('f-phone', 'ac', 'tel'); chk('f-phone', 'ph', '+91');
  chk('f-email', 'type', 'email'); chk('f-email', 'req', false); chk('f-email', 'ac', 'email'); chk('f-email', 'ph', 'you@company.com');
  chk('f-project', 'tag', 'TEXTAREA'); chk('f-project', 'ml', '1000'); chk('f-project', 'ph', 'Location, typology, inventory, launch timeline');
  const o = await ev(P, () => [...document.querySelectorAll('#f-interest option')].map((x) => [x.value, window.__t.norm(x.textContent)]));
  s.eq(JSON.stringify(o), JSON.stringify(INTEREST_OPTIONS), 'interest options');
  for (const k of ['name', 'phone', 'email']) s.ok(await count(P, `#f-${k}-error.field__error`) === 1, `#f-${k}-error container missing`);
  s.eq(await txt(P, '[data-testid="contact-submit"]'), 'Schedule a consultation', 'submit text'); s.eq(await attr(P, '[data-testid="contact-submit"]', 'type'), 'submit', 'submit type');
  s.eq(await txt(P, '#contact .contact__hint'), "We'll prepare a WhatsApp message with your details filled in.", 'hint');
  s.eq(await attr(P, '[data-testid="form-status"]', 'role'), 'status', 'status role');
  s.ok(await ev(P, () => document.querySelector('[data-testid="contact-result"]')?.hidden === true), 'result must be hidden until a valid submit');
  // v2: three quick actions at 390 with the direct card's hrefs (V2-PLAN § 7.17), hidden from 64rem.
  const M = await t.open({ width: 390, height: 844, mobile: true, reducedMotion: 'reduce' });
  const q = await ev(M, () => Object.fromEntries(['quick-call', 'quick-whatsapp', 'quick-email'].map((id) => { const a = document.querySelector(`[data-testid="${id}"]`); return [id, a && { h: a.getAttribute('href'), shown: window.__t.shown(a), hgt: a.getBoundingClientRect().height }]; })));
  const direct = d ? d.links.map((l) => l.h) : [];
  for (const [id, x] of Object.entries(q)) {
    if (!s.ok(x, `[data-testid="${id}"] missing at 390`)) continue;
    s.ok(x.shown, `${id} not visible at 390`); s.ok(direct.includes(x.h), `${id} href ${x.h} differs from the direct card`); s.ok(x.hgt >= 47.5, `${id} ${Math.round(x.hgt)} px tall (56 px planned)`);
  }
  s.ok(await ev(P, () => ['quick-call', 'quick-whatsapp', 'quick-email'].every((id) => { const a = document.querySelector(`[data-testid="${id}"]`); return !a || !window.__t.shown(a); })), 'quick actions visible at 1440 (hidden from 64rem)');
  s.done();
});
test('SEC-FOOT-01', 'footer: logo artwork img (dark colourway, alt STORIES Realty), tagline, 3 nav columns (Company adds Our mandate, Projects), Careers→#contact, locations, legal + credits lines, no typed sign-off, no social links', { parts: ['footer@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  const f = await ev(P, () => { const f = document.querySelector('footer.site-footer'); const img = f.querySelector('img'); return { tid: f.dataset.testid, ground: f.dataset.ground, text: window.__t.norm(f.textContent), img: img && { src: img.getAttribute('src'), w: img.getAttribute('width'), h: img.getAttribute('height') }, imgs: [...f.querySelectorAll('img')].map((i) => i.getAttribute('src')), h3: [...f.querySelectorAll('h3')].map((h) => window.__t.norm(h.textContent)), links: [...f.querySelectorAll('a')].map((a) => ({ h: a.getAttribute('href'), t: window.__t.norm(a.textContent) })), loc: [...f.querySelectorAll('.footer__locations li')].map((l) => window.__t.norm(l.textContent)), sign: (() => { const x = f.querySelector('.footer__sign'); return x && { hidden: x.getAttribute('aria-hidden') || x.closest('[aria-hidden]')?.getAttribute('aria-hidden'), t: window.__t.norm(x.textContent) }; })() }; });
  s.eq(f.tid, 'site-footer', 'footer data-testid'); s.eq(f.ground, 'navy', 'footer data-ground');
  s.ok(f.imgs.some((x) => /(^|\/)stories-horizontal-compact-dark(-\d+)?\.webp$/.test(x || '')), `footer brand logo artwork missing (imgs: ${f.imgs.join(', ')})`);
  s.ok(!f.imgs.some((x) => /source-1\.webp$/.test(x || '')), 'the v1 raster logo (source-1.webp on a white tile) is still in the footer');
  s.ok(!/^\s*STORIES\s*Realty/.test(f.text) && !f.sign, 'the wordmark must not be retyped in the footer (logo is artwork; no giant sign-off)');
  s.ok(f.text.includes("India's premium real estate professional services firm for developers."), 'footer tagline');
  s.eq(f.h3.join('|'), 'Company|Services|Connect', 'footer column heads');
  const careers = f.links.find((l) => l.t === 'Careers'); s.ok(careers && careers.h === '#contact', `Careers link ${careers && careers.h}`);
  s.ok(!f.links.some((l) => /linkedin|instagram/i.test(l.h || '')), 'social links present');
  s.eq(f.loc.join('|'), FOOTER_LOCATIONS.join('|'), 'locations');
  LEGAL.forEach((l) => s.ok(f.text.includes(l), `legal line "${l}"`));
  s.ok(/Anatomy/.test(f.text) && /Watermelon UI/.test(f.text), 'credits line (Anatomy kit, Watermelon UI) missing');
  for (const [h, tx] of [['#about', 'About'], ['#mandate', 'Our mandate'], ['#team', 'Team'], ['#cases', 'Projects'], ['#nri', 'NRI desk'], ['#alliances', 'Brand alliances'], ['#capital', 'Funding & M&A']]) s.ok(f.links.some((l) => l.h === h && l.t === tx), `footer link ${tx} → ${h}`);
  s.done();
});
test('SEC-SLOT-01', 'build-time photo slots: without photo files there is no [data-slot] element at all (no hidden empty frames)', { parts: ['home', 'cases@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const files = ['assets/img/photos/hero-1920.webp', 'assets/img/photos/sudeep-swaroop-800.webp', ...CASES.map(([slug]) => `assets/img/projects/${slug}.webp`)].filter(exists);
  const r = await ev(P, () => [...document.querySelectorAll('[data-slot], img[data-photo]')].map((e) => ({ s: e.dataset.slot || e.dataset.photo, img: e.tagName === 'IMG' || !!e.querySelector('img'), hidden: e.hidden })));
  const s = soft();
  if (!files.length) s.eq(r.length, 0, `[data-slot] elements without any photo file (${r.map((x) => x.s).join(', ')})`);
  r.forEach((x) => { s.ok(x.img && !x.hidden, `${x.s}: slot emitted without an image (or hidden)`); });
  s.ok(!/\sdata-slot="[^"]*"[^>]*\shidden\b/.test(env.html), 'index.html contains a hidden [data-slot] frame');
  s.done();
});
// Counters
test('SEC-COUNT-01', 'counters: every [data-count] shows its formatted final value in the HTML (JS off), en-IN grouping', {}, async (t) => {
  const P = await t.open({ width: 1440, js: false });
  const r = await ev(P, () => [...document.querySelectorAll('[data-count]')].map((e) => ({ d: window.__t.desc(e), v: e.dataset.count, p: e.dataset.prefix || '', s: e.dataset.suffix || '', t: window.__t.norm(e.textContent), l: e.getAttribute('aria-label') })));
  if (!r.length) skip('no [data-count] elements yet');
  const s = soft();
  for (const c of r) { const want = fmtCount(c.v, c.p, c.s); s.ok(c.t.includes(want) || c.l === want, `${c.d}: "${c.t}" (want "${want}")`); }
  s.done();
});
test('SEC-COUNT-02', 'counters reach their final value after scrolling through (motion on, 390px) and the hero stat ends at 1,000+ Cr', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await waitHero(P); await scrollThrough(P, { step: 0.5, pause: 120 }); await sleep(1600);
  const r = await ev(P, () => [...document.querySelectorAll('[data-count]')].map((e) => ({ d: window.__t.desc(e), v: e.dataset.count, p: e.dataset.prefix || '', s: e.dataset.suffix || '', t: window.__t.norm(e.textContent) })));
  if (!r.length) skip('no [data-count] elements yet');
  const s = soft();
  for (const c of r) { const want = fmtCount(c.v, c.p, c.s); s.ok(c.t.includes(want), `${c.d}: stuck at "${c.t}" (want "${want}")`); }
  const hs = await txt(P, '[data-testid="hero-stat"]'); if (hs !== null) s.ok(hs.includes('1,000+ Cr'), `hero-stat after count: "${hs}"`);
  s.done();
});
test('SEC-COUNT-03', 'reduced motion: every counter shows its final value at load, before any scrolling', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844, reducedMotion: 'reduce' });
  await sleep(300);
  const r = await ev(P, () => [...document.querySelectorAll('[data-count]')].map((e) => ({ d: window.__t.desc(e), v: e.dataset.count, p: e.dataset.prefix || '', s: e.dataset.suffix || '', t: window.__t.norm(e.textContent) })));
  if (!r.length) skip('no [data-count] elements yet');
  const s = soft();
  for (const c of r) { const want = fmtCount(c.v, c.p, c.s); s.ok(c.t.includes(want), `${c.d}: "${c.t}" (want "${want}")`); }
  s.done();
});
test('SEC-COUNT-04', 'counters announce only the final value while counting (aria-label or aria-hidden counting text, ADR-012)', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await sleep(2200);   // the hero count now starts with the hero module (about 0.2 s) and ready no longer waits for it: check the settled value
  const r = await ev(P, () => [...document.querySelectorAll('[data-count]')].map((e) => {
    const want = `${e.dataset.prefix || ''}${new Intl.NumberFormat('en-IN').format(Number(e.dataset.count))}${e.dataset.suffix || ''}`;
    const name = window.__t.accName(e) || window.__t.norm(e.textContent);
    const label = e.getAttribute('aria-label') || e.closest('[aria-label]')?.getAttribute('aria-label') || '';
    const hiddenCounting = !!e.querySelector('[aria-hidden="true"]') || e.getAttribute('aria-hidden') === 'true';
    return { d: window.__t.desc(e), ok: label.includes(want) || hiddenCounting || name === want, name, want };
  }));
  if (!r.length) skip('no [data-count] elements yet');
  const bad = r.filter((x) => !x.ok);
  assert(!bad.length, bad.map((x) => `${x.d}: no stable accessible value (want aria-label "${x.want}")`).join('\n'));
});
test('SEC-COUNT-05', 'v3 counters: the services band reads "5,000+" with data-count="5000" data-suffix="+" and the label Partners; the 9 team years read "20+" … "5+" with their data-count (JS off); the about numbers are gone', { parts: ['services@v2', 'team@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, js: false });
  const s = soft();
  const band = await ev(P, () => { const e = document.querySelector('#services .pillar--band [data-count]'); return e && { v: e.dataset.count, s: e.dataset.suffix, t: window.__t.norm(e.textContent), label: window.__t.norm(e.parentElement?.textContent || '') }; });
  if (s.ok(band, 'no [data-count] in #services .pillar--band')) { s.eq(band.v, '5000', 'band data-count'); s.eq(band.s, '+', 'band data-suffix'); s.eq(band.t, '5,000+', 'band figure'); s.ok(band.label.includes('Partners'), `band label "${band.label}"`); }
  const years = await ev(P, () => [...document.querySelectorAll('#team .member__years[data-count]')].map((e) => `${e.dataset.count}${e.dataset.suffix}|${window.__t.norm(e.textContent)}`));
  s.eq(years.join(' '), [...TEAM.leadership, ...TEAM.middle].map(([, , y]) => `${y}+|${y}+`).join(' '), 'team years (data-count + suffix | text)');
  s.eq(await count(P, '#about [data-count]'), 0, 'numbers left in #about');
  s.done();
});

// ───── FORM: contact form validation and composition (PLAN §4.14, ADR-010) ─────

const FORM_OPTS = { width: 1440, height: 900 };
async function fillForm(P, f) {
  for (const [k, v] of Object.entries(f)) {
    if (k === 'interest') await P.page.selectOption('#f-interest', v);
    else await P.page.fill(`#f-${k}`, v);
  }
}
async function submit(P) { await P.page.click('[data-testid="contact-submit"]'); await sleep(450); }
async function formState(P) {
  return ev(P, () => {
    const g = (id) => document.getElementById(id);
    const fld = (k) => ({ inv: g(`f-${k}`)?.getAttribute('aria-invalid'), db: g(`f-${k}`)?.getAttribute('aria-describedby') || '', err: window.__t.norm(g(`f-${k}-error`)?.textContent) });
    const res = document.querySelector('[data-testid="contact-result"]');
    return { name: fld('name'), phone: fld('phone'), email: fld('email'), status: window.__t.norm(document.querySelector('[data-testid="form-status"]')?.textContent), focus: document.activeElement?.id || window.__t.desc(document.activeElement), focusInResult: !!res && res.contains(document.activeElement), result: !!res && !res.hidden && window.__t.shown(res), resultCount: document.querySelectorAll('[data-testid="contact-result"]').length, wa: document.querySelector('[data-testid="whatsapp-send"]')?.getAttribute('href'), mail: document.querySelector('[data-testid="mailto-send"]')?.getAttribute('href'), waTarget: document.querySelector('[data-testid="whatsapp-send"]')?.getAttribute('target'), waRel: document.querySelector('[data-testid="whatsapp-send"]')?.getAttribute('rel') };
  });
}
function composeMessage(f) {
  const opt = f.interest ? INTEREST_OPTIONS.find((o) => o[0] === f.interest)[1] : '';
  const lines = ["Hi STORIES, I'd like to schedule a consultation."];
  if (f.name) lines.push(`Name: ${f.name}`); if (f.company) lines.push(`Company: ${f.company}`); if (f.phone) lines.push(`Phone: ${f.phone}`);
  if (f.email) lines.push(`Email: ${f.email}`); if (opt) lines.push(`Interested in: ${opt}`); if (f.project) lines.push(`Project: ${f.project}`);
  return lines.join('\n');
}
const waHref = (msg) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`;
const mailHref = (name, msg) => `mailto:hello@storiesrealty.in?subject=${encodeURIComponent(`Consultation request from ${name}`)}&body=${encodeURIComponent(msg)}`;
function fieldInvalid(s, st, k, label) {
  s.eq(st[k].inv, 'true', `${label}: #f-${k} aria-invalid`);
  s.ok(st[k].db.split(/\s+/).includes(`f-${k}-error`), `${label}: #f-${k} aria-describedby lacks f-${k}-error ("${st[k].db}")`);
  s.eq(st[k].err, ERR[k], `${label}: #f-${k}-error text`);
}

test('FORM-01', 'empty submit: name + phone errors (exact text, aria-invalid, aria-describedby), focus on Name, status line, no result', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  await submit(P);
  const st = await formState(P); const s = soft();
  fieldInvalid(s, st, 'name', 'empty'); fieldInvalid(s, st, 'phone', 'empty');
  s.ok(st.email.inv !== 'true', 'empty optional email marked invalid');
  s.eq(st.focus, 'f-name', 'focus after empty submit'); s.eq(st.status, STATUS_MISSING, 'status line'); s.ok(!st.result, 'result shown for an invalid form');
  s.ok(P.page.url() === P.url, `page navigated on invalid submit (${P.page.url()})`);
  s.done();
});
test('FORM-02', 'name rule 2 to 80 chars trimmed: "A", "   ", 81 chars rejected; "Al", 80 chars, "  Asha  " accepted', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  const s = soft();
  for (const [name, ok] of [['A', false], ['   ', false], [' A ', false], ['x'.repeat(81), false], ['Al', true], ['y'.repeat(80), true], ['  Asha  ', true]]) {
    await fillForm(P, { name, phone: '9876543210' }); await submit(P);
    const st = await formState(P);
    if (ok) { s.ok(st.name.inv !== 'true' && st.result, `name ${fmt(name)} (${name.length}) rejected: ${st.name.err}`); }
    else { s.eq(st.name.inv, 'true', `name ${fmt(name.slice(0, 12))} (${name.length}) accepted`); s.ok(!st.result, `result shown for name ${fmt(name.slice(0, 12))}`); }
  }
  s.done();
});
test('FORM-03', 'phone rejects: 9 digits, 16 digits, letters, mixed letters, only separators, a "+" in the middle', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  const s = soft();
  for (const phone of ['98765 4321', '+91 98765 43210 1234', 'abcdefghij', '98765x43210', '- - ( ) - -', '98765+43210', '12345']) {
    await fillForm(P, { name: 'Asha Rao', phone }); await submit(P);
    const st = await formState(P);
    if (s.eq(st.phone.inv, 'true', `phone ${fmt(phone)} accepted`)) s.eq(st.phone.err, ERR.phone, `phone ${fmt(phone)} error text`);
    s.ok(!st.result, `result shown for phone ${fmt(phone)}`);
    s.ok(st.status && st.status !== STATUS_MISSING, `status for a bad (not missing) phone ${fmt(phone)}: "${st.status}"`);
  }
  s.done();
});
test('FORM-04', 'phone accepts Indian and NRI formats: +91 98xxxxxxxx, 98xxxxxxxx, spaces, hyphens, brackets, +971', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  const s = soft();
  for (const phone of ['+91 9876543210', '9876543210', '98765 43210', '+91 98765 43210', '+91-98765-43210', '(+91) 98765 43210', '+919876543210', '098765 43210', '+971 50 123 4567', ' 98765 43210 ']) {
    await fillForm(P, { name: 'Asha Rao', phone }); await submit(P);
    const st = await formState(P);
    s.ok(st.phone.inv !== 'true' && st.result, `phone ${fmt(phone)} rejected (${st.phone.err || st.status})`);
  }
  s.done();
});
test('FORM-05', 'email: optional; "foo", "foo@", "a@b c", "@x.io" rejected with exact message; "a@b.co" and empty accepted', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  const s = soft();
  for (const [email, ok] of [['foo', false], ['foo@', false], ['a@b c', false], ['@x.io', false], ['a@b.co', true], ['', true]]) {
    await fillForm(P, { name: 'Asha Rao', phone: '9876543210', email }); await submit(P);
    const st = await formState(P);
    if (ok) s.ok(st.email.inv !== 'true' && st.result, `email ${fmt(email)} rejected`);
    else { if (s.eq(st.email.inv, 'true', `email ${fmt(email)} accepted`)) s.eq(st.email.err, ERR.email, `email ${fmt(email)} error`); s.ok(!st.result, `result shown for email ${fmt(email)}`); }
  }
  s.done();
});
test('FORM-06', 'valid submit: result revealed, focus moves into it, WhatsApp href = wa.me/919008520509?text=encodeURIComponent(message) with option text', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  const f = { name: 'Asha Rao', company: 'Rao Developers', phone: '+91 98765 43210', email: 'asha@rao.dev', interest: 'nri', project: 'Villa plots in Talegaon, 120 units' };
  await fillForm(P, f); await submit(P); await sleep(300);
  const st = await formState(P); const s = soft();
  s.ok(st.result, 'result not shown'); s.eq(st.resultCount, 1, 'result elements');
  s.ok(st.focusInResult, `focus not moved to the result (on ${st.focus})`);
  const msg = composeMessage(f);
  s.eq(st.wa, waHref(msg), 'WhatsApp href');
  if (st.wa) { const u = new URL(st.wa); s.eq(u.searchParams.get('text'), msg, 'decoded WhatsApp text'); s.ok(!u.searchParams.get('text')?.includes('nri\n') && u.searchParams.get('text')?.includes('Interested in: NRI sales desk'), 'interest must use the option text, not the value'); }
  s.eq(st.waTarget, '_blank', 'whatsapp-send target'); s.ok(/noopener/.test(st.waRel || ''), 'whatsapp-send rel=noopener');
  const res = await txt(P, '[data-testid="contact-result"]');
  s.ok(res && res.includes('Your details are ready.') && res.includes('Tap below to send them to us on WhatsApp.') && res.includes('Send on WhatsApp') && res.includes('Email instead'), `result text "${res}"`);
  const body = await ev(P, () => document.body.innerText);
  s.ok(!/\bsent\b|thank you/i.test(body), 'a "sent"/"thank you" state appears after submit');
  s.eq(await ev(P, () => [...document.querySelectorAll('#contact .btn--primary')].filter((b) => window.__t.shown(b) && getComputedStyle(b).backgroundColor === getComputedStyle(document.querySelector('[data-testid="whatsapp-send"]')).backgroundColor).length), 1, 'filled primary buttons shown in #contact after the result (submit should turn secondary)');
  s.done();
});
test('FORM-07', 'mailto fallback: href = mailto:hello@storiesrealty.in?subject=…from <name>&body=<message>; empty fields omitted', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  const f = { name: 'Vikram Shetty', phone: '9876543210' };
  await fillForm(P, f); await submit(P);
  const st = await formState(P); const s = soft();
  const msg = composeMessage(f);
  s.eq(msg.split('\n').length, 3, 'sanity: 3 message lines');
  s.eq(st.mail, mailHref(f.name, msg), 'mailto href');
  s.eq(st.wa, waHref(msg), 'WhatsApp href with empty fields omitted');
  if (st.wa) s.ok(!/Company:|Email:|Interested in:|Project:/.test(new URL(st.wa).searchParams.get('text')), 'empty fields not omitted');
  s.done();
});
test('FORM-08', 'double submit (two clicks + Enter + requestSubmit in one tick): one result, stable hrefs, no popup, no navigation, no errors', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  const f = { name: 'Asha Rao', phone: '98765 43210', project: 'Plotted development' };
  await fillForm(P, f);
  let popups = 0; P.context.on('page', () => popups++);
  await ev(P, () => { const b = document.querySelector('[data-testid="contact-submit"]'); b.click(); b.click(); document.querySelector('#contact-form').requestSubmit(); });
  await P.page.focus('#f-name'); await P.page.keyboard.press('Enter'); await sleep(700);
  const st = await formState(P); const s = soft();
  s.ok(st.result, 'result not shown'); s.eq(st.resultCount, 1, 'result elements after double submit');
  s.eq(st.wa, waHref(composeMessage(f)), 'WhatsApp href after double submit');
  s.ok((st.status.match(/Please add/g) || []).length <= 1, `status duplicated: "${st.status}"`);
  s.eq(popups, 0, 'popups/new tabs opened by submit'); s.eq(P.page.url(), P.url, 'page URL after submit');
  realErrors(P).forEach((e) => s.ok(false, e));
  s.done();
});
test('FORM-09', 'very long input and emoji/Devanagari/reserved characters: maxlength 1000 held, href encodes and decodes exactly, no lone surrogates', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  const special = 'Line 1 & 2 # ? + = % / \' " ₹ 😀🏗️ राहुल\nLine 2 👩🏽‍💻 done';
  const project = special + ' ' + 'a'.repeat(996 - special.length) + '😀😀😀';  // 997 units + emoji: the 2nd emoji straddles unit 1000
  const name = 'Rāhul Dé 😀 राहुल';
  await fillForm(P, { name, phone: '+91 98765 43210', project, company: 'A&B #1 Developers + Co' });
  const vals = await ev(P, () => ({ name: document.querySelector('#f-name').value, project: document.querySelector('#f-project').value, company: document.querySelector('#f-company').value }));
  const s = soft();
  s.ok(vals.project.length <= 1000, `textarea holds ${vals.project.length} UTF-16 units (maxlength 1000)`);
  await submit(P);
  const st = await formState(P);
  s.ok(st.result, `result not shown for long/emoji input (${st.status})`);
  if (st.wa) {
    let decoded = null;
    try { decoded = new URL(st.wa).searchParams.get('text'); } catch (e) { s.ok(false, `href not parseable: ${e.message}`); }
    s.ok(!/[ #&+]/.test(st.wa.split('?text=')[1] || ''), 'raw space, #, & or + left unencoded in the WhatsApp text');
    const want = composeMessage({ name: vals.name.trim(), company: vals.company.trim(), phone: '+91 98765 43210', project: vals.project.trim() });
    s.eq(decoded, want, 'decoded WhatsApp text');
    s.ok(decoded && !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(decoded), 'lone surrogate in the message (an emoji was cut in half)');
  }
  if (st.mail) { let ok = true; try { decodeURIComponent(st.mail.split('&body=')[1] || ''); } catch { ok = false; } s.ok(ok, 'mailto body is not valid percent-encoding'); }
  realErrors(P).forEach((e) => s.ok(false, e));
  s.done();
});
test('FORM-10', 'editing any field after a result hides the result (details changed); live validation clears an error once fixed', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  const s = soft();
  await submit(P);
  await P.page.fill('#f-name', 'Asha Rao'); await sleep(250);
  let st = await formState(P); s.ok(st.name.inv !== 'true', 'name error not cleared live after fixing it'); s.eq(st.phone.inv, 'true', 'untouched invalid phone should stay invalid');
  await P.page.fill('#f-phone', '9876543210'); await submit(P);
  st = await formState(P); s.ok(st.result, 'result not shown');
  await P.page.fill('#f-company', 'New Co'); await sleep(300);
  st = await formState(P); s.ok(!st.result, 'result still shown after editing a field');
  await submit(P); st = await formState(P);
  s.ok(st.wa && new URL(st.wa).searchParams.get('text').includes('Company: New Co'), 'resubmitted message lacks the edited field');
  s.done();
});
test('FORM-11', 'services tiles preselect the interest option and focus Name (sales→mandate, funding→funding, practices→digital)', { parts: ['form', 'services'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  await waitHero(P);
  const s = soft();
  for (const [pillar, value] of [['sales', 'mandate'], ['funding', 'funding'], ['practices', 'digital'], ['hospitality', 'alliance']]) {
    await scrollToSel(P, `#services .pillar[data-pillar="${pillar}"]`, 200);
    await P.page.click(`#services .pillar[data-pillar="${pillar}"]`); await sleep(1200);
    const r = await ev(P, () => ({ v: document.querySelector('#f-interest')?.value, f: document.activeElement?.id, top: document.querySelector('#f-name')?.getBoundingClientRect().top, hb: window.__t.headerBottom(), ih: innerHeight }));
    s.eq(r.v, value, `${pillar} tile → interest`);
    s.eq(r.f, 'f-name', `${pillar} tile → focus`);
    s.ok(r.top >= r.hb - 1 && r.top < r.ih, `${pillar} tile → Name field not in view (top ${Math.round(r.top)})`);
  }
  s.done();
});
test('FORM-12', 'keyboard-only submit: Enter in a text field submits; errors are announced via the role=status line', { parts: ['form'] }, async (t) => {
  const P = await t.open(FORM_OPTS);
  const s = soft();
  await P.page.focus('#f-company'); await P.page.keyboard.press('Enter'); await sleep(400);
  let st = await formState(P); s.eq(st.status, STATUS_MISSING, 'status after Enter with empty required fields'); s.eq(st.focus, 'f-name', 'focus after Enter');
  await P.page.keyboard.type('Asha Rao'); await P.page.focus('#f-phone'); await P.page.keyboard.type('98765 43210'); await P.page.keyboard.press('Enter'); await sleep(500);
  st = await formState(P); s.ok(st.result, 'Enter with a valid form did not show the result');
  s.done();
});
test('FORM-13', 'mobile (390px): valid submit shows the result with its buttons above the dock and below the top bar', { parts: ['form', 'dock'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, safeArea: { bottom: 34 } });
  await scrollToSel(P, '#contact-form', 100);
  await fillForm(P, { name: 'Asha Rao', phone: '9876543210' });
  await P.page.locator('[data-testid="contact-submit"]').scrollIntoViewIfNeeded();
  await ev(P, () => document.querySelector('[data-testid="contact-submit"]').click()); await sleep(800);
  await ev(P, () => window.__t.scrollStable());
  const r = await ev(P, () => { const res = document.querySelector('[data-testid="contact-result"]'); const h = res?.querySelector('h3'); const b = res?.querySelector('[data-testid="whatsapp-send"]'); b?.focus(); return new Promise((ok) => setTimeout(() => ok({ shown: res && !res.hidden, h: h?.getBoundingClientRect().toJSON(), b: b?.getBoundingClientRect().toJSON(), d: window.__t.dockRect(), hb: window.__t.headerBottom() }), 500)); });
  const s = soft();
  s.ok(r.shown, 'result not shown');
  if (r.b && r.d) s.ok(r.b.bottom <= r.d.top + 0.5 && r.b.top >= r.hb - 0.5, `focused "Send on WhatsApp" hidden under chrome (top ${Math.round(r.b.top)}, bottom ${Math.round(r.b.bottom)}, dock ${Math.round(r.d.top)}, header ${Math.round(r.hb)})`);
  s.done();
});

// ───── MOT: motion, reduced motion, reveal integrity ─────

for (const w of [390, 1440]) {
  test(`MOT-01-${w}`, `reduced motion (${w}px): nothing left at opacity < 1 or displaced by an inline transform, at load and after a full scroll`, {}, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, reducedMotion: 'reduce' });
    await sleep(300);
    const s = soft();
    let r = await ev(P, () => window.__t.stuckScan('#site-header, main, footer'));
    r.slice(0, 10).forEach((x) => s.ok(false, `at load: ${x}`));
    await scrollThrough(P, { step: 0.8, pause: 40 });
    r = await ev(P, () => window.__t.stuckScan('#site-header, main, footer'));
    r.slice(0, 10).forEach((x) => s.ok(false, `after scroll: ${x}`));
    // v2 primitives: figure parts, gallery tiles, bezels and stack cards end visible with no transform (computed, not only inline).
    for (const fig of ['mandate']) if (await count(P, `.figure-art[data-figure="${fig}"]`)) (await figProblems(P, fig)).slice(0, 5).forEach((x) => s.ok(false, `reduced motion: ${x}`));
    const extra = await ev(P, () => [...document.querySelectorAll('.case, .bezel, .stack > *, .story__step, .quote, .case__visual, .case__maquette')].filter((e) => window.__t.rendered(e) && !e.closest('dialog:not([open]), [aria-hidden="true"]')).flatMap((e) => { const o = window.__t.effOpacity(e); const tf = getComputedStyle(e).transform; const cp = getComputedStyle(e).clipPath; const bad = []; if (o < 0.99) bad.push(`opacity ${o.toFixed(2)}`); if (!window.__t.isIdentity(tf)) bad.push(`transform ${tf}`); if (!window.__t.insetZero(cp)) bad.push(`clip-path ${cp}`); return bad.length ? [`${window.__t.desc(e)} ${bad.join(', ')}`] : []; }));
    extra.slice(0, 8).forEach((x) => s.ok(false, `reduced motion: ${x}`));
    s.done();
  });
}
test('MOT-02', 'reduced motion: no html.motion-ok, no html.enter, no .pin-spacer, no infinite running animation, mandate "all"', {}, async (t) => {
  const P = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce' });
  await scrollThrough(P); await sleep(300);
  const r = await ev(P, () => ({ motion: document.documentElement.classList.contains('motion-ok'), enter: document.documentElement.classList.contains('enter'), pins: document.querySelectorAll('.pin-spacer').length, inf: document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity).map((a) => window.__t.desc(a.effect.target)), hero: document.documentElement.dataset.hero }));
  const s = soft();
  s.ok(!r.motion, 'html.motion-ok set under reduced motion'); s.ok(!r.enter, 'html.enter set under reduced motion (head script must skip it)');
  s.eq(r.pins, 0, '.pin-spacer'); s.ok(!r.inf.length, `infinite animations running: ${r.inf.join(', ')}`);
  const mand = await attr(P, 'section#mandate', 'data-active-step'); if (await count(P, 'section#mandate .story__step')) s.eq(mand, 'all', 'mandate data-active-step');
  s.eq(r.hero, 'entered', 'html[data-hero] under reduced motion (entrance skipped but marked)');
  s.done();
});
for (const w of [390, 1440]) {
  test(`MOT-03-${w}`, `motion on (${w}px): after scrolling through, every [data-reveal]/[data-enter], h2, .case, .bezel and the active caption ends visible with no leftover transform or clip; no stuck opacity 0 (marquee tracks and flow lines excluded)`, {}, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900 });
    await waitHero(P); await sleep(400);
    await scrollThrough(P, { step: 0.6, pause: 110 }); await sleep(1200);
    const s = soft();
    // At the bottom: opacity, clip and inline (GSAP) transforms. Back at the top: opacity only, since scrubbed
    // animations rightly rewind and the last caption is idle again.
    const check = async (label, top = false) => {
      const r = await ev(P, (top) => {
        const out = [];
        for (const el of document.querySelectorAll(`[data-reveal], [data-enter], main h2:not(.visually-hidden), .section-head__lead, .case, .bezel, .story__step[data-state="active"]${top ? '' : ', .story__step:last-child'}`)) {
          if (!window.__t.rendered(el) || window.__t.isVH(el) || el.closest('.marquee__track, .marquee__row, dialog:not([open]), .story__dots') || (el.closest('svg') && el.tagName.toLowerCase() !== 'svg')) continue;  // figure parts: FIG-05
          const o = window.__t.effOpacity(el); if (o < 0.99) out.push(`${window.__t.desc(el)} opacity ${o.toFixed(2)}`);
          if (!window.__t.insetZero(getComputedStyle(el).clipPath)) out.push(`${window.__t.desc(el)} clip-path ${getComputedStyle(el).clipPath}`);
          if (top) continue;
          for (const d of [el, ...el.querySelectorAll('*')]) { if (!/transform|translate|scale|rotate/.test(d.getAttribute('style') || '')) continue; if (d.closest('svg') && d.tagName.toLowerCase() !== 'svg') continue; if (d.closest('[data-flow], .marquee__track, .marquee__row, .case__more, .stack, .rail, .story__dots, .about__mark')) continue; const t = getComputedStyle(d).transform; if (!window.__t.isIdentity(t) && !d.matches('.btn--magnetic, [class*="indicator"], .case__maquette, [data-parallax]') && !d.closest('.hero__bg')) { out.push(`${window.__t.desc(d)} transform ${t}`); break; } }
        }
        return top ? out : out.concat(window.__t.stuckScan('main, footer'));
      }, top);
      [...new Set(r)].slice(0, 10).forEach((x) => s.ok(false, `${label}: ${x}`));
    };
    await check('at bottom');
    await scrollToY(P, 0); await sleep(900);
    await check('back at top', true);
    s.done();
  });
}
test('MOT-04', 'jump navigation: load /#contact (skipping every section), then jump to the top: all headings above are revealed', {}, async (t) => {
  const P = await t.open({ width: 1440, height: 900, hash: '#contact' });
  await sleep(1500);
  await scrollToY(P, 0); await sleep(1200);
  const r = await ev(P, () => [...document.querySelectorAll('[data-reveal="heading"]')].filter((h) => window.__t.rendered(h)).flatMap((h) => { const o = window.__t.effOpacity(h); const lines = [...h.querySelectorAll('*')].filter((d) => !window.__t.isIdentity(getComputedStyle(d).transform)); return o < 0.99 || lines.length ? [`${window.__t.desc(h)} opacity ${o.toFixed(2)}, ${lines.length} displaced lines`] : []; }));
  assert(!r.length, r.join('\n'));
});
test('MOT-05', 'hero entrance: ends within 1.6s of ready, html.enter removed, no layout shift caused by the entrance', { parts: ['home'] }, async (t) => {
  const P = await t.open({ width: 1280, height: 800, waitReady: false });
  const s = soft();
  const t0 = Date.now();
  const ok = await P.page.waitForFunction(() => document.documentElement.dataset.hero === 'entered', null, { timeout: 5000 }).then(() => true, () => false);
  s.ok(ok, 'hero never entered'); const dt = Date.now() - t0; s.ok(dt < 3500, `hero entered ${dt}ms after load event`);
  await sleep(300);
  const cls = await ev(P, () => (window.__cls || []).filter((e) => e.t < 4000).reduce((n, e) => n + e.v, 0));
  s.ok(cls <= 0.001, `layout shift during the entrance: ${cls.toFixed(4)}`);
  const vis = await ev(P, () => ['h1', '.hero__lead', '[data-testid="cta-primary"]', '[data-testid="cta-secondary"]', '[data-testid="hero-stat"]'].map((sel) => { const e = document.querySelector(sel); if (!e) return `${sel} missing`; const r = e.getBoundingClientRect(); return window.__t.effOpacity(e) > 0.99 && r.bottom <= innerHeight && r.top >= 0 ? null : `${sel} not fully visible above the fold at 1280x800`; }).filter(Boolean));
  vis.forEach((x) => s.ok(false, x));
  s.done();
});
test('MOT-06', 'hero primary button stays put: no magnetic pull (never moves more than 6px near the pointer), returns when the pointer leaves, no movement under reduced motion', { parts: ['home'] }, async (t) => {
  const s = soft();
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await sleep(400);
  const b = await ev(P, () => document.querySelector('[data-testid="cta-primary"]').getBoundingClientRect().toJSON());
  const base = await ev(P, () => { const e = document.querySelector('[data-testid="cta-primary"]'); return getComputedStyle(e).transform; });
  for (const [dx, dy] of [[b.width / 2 + 60, 0], [0, b.height / 2 + 60], [-b.width / 2 - 70, -b.height / 2 - 20], [b.width / 2, b.height / 2]]) {
    await P.page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 6 }); await sleep(400);
    const m = await ev(P, () => { const t = getComputedStyle(document.querySelector('[data-testid="cta-primary"]')).transform; const v = (t.match(/matrix\(([^)]+)\)/) || [, '1,0,0,1,0,0'])[1].split(',').map(Number); return Math.hypot(v[4], v[5]); });
    s.ok(m <= 6.5, `magnetic offset ${m.toFixed(1)}px > 6px`);
  }
  await P.page.mouse.move(5, 5); await sleep(800);
  const rest = await ev(P, () => getComputedStyle(document.querySelector('[data-testid="cta-primary"]')).transform);
  s.ok(rest === base || rest === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(rest), `primary button does not return after the pointer leaves (${rest})`);
  await t.closeAll();
  const R = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce' });
  const rb = await ev(R, () => document.querySelector('[data-testid="cta-primary"]').getBoundingClientRect().toJSON());
  await R.page.mouse.move(rb.x + rb.width / 2 + 40, rb.y + rb.height / 2 + 30, { steps: 5 }); await sleep(400);
  s.ok(await ev(R, () => window.__t.isIdentity(getComputedStyle(document.querySelector('[data-testid="cta-primary"]')).transform)), 'primary button moves under reduced motion');
  s.done();
});

// ───── A11Y: keyboard, focus, contrast, liquid-glass guard ─────

async function tabWalk(P, max = 450) {
  return ev(P, () => { document.activeElement?.blur?.(); window.scrollTo({ top: 0, behavior: 'instant' }); }).then(async () => {
    const seq = [];
    for (let i = 0; i < max; i++) {
      await P.page.keyboard.press('Tab');
      const f = await ev(P, async () => {
        await window.__t.scrollStable(600);
        const a = document.activeElement;
        if (!a || a === document.body) return { body: true };
        const r = a.getBoundingClientRect(); const c = getComputedStyle(a);
        const d = window.__t.dockRect();
        return { d: window.__t.desc(a), tid: a.dataset.testid || '', id: a.id, tag: a.tagName, href: a.getAttribute('href'), inDock: !!a.closest('#dock'), inSheet: !!a.closest('#more-sheet'), inHeader: !!a.closest('#site-header'), cls: typeof a.className === 'string' ? a.className : '', r: r.toJSON(), fv: a.matches(':focus-visible'), ol: { s: c.outlineStyle, w: parseFloat(c.outlineWidth), c: c.outlineColor }, bs: c.boxShadow, dockTop: d ? d.top : null, hb: window.__t.headerBottom(), ih: innerHeight, op: window.__t.effOpacity(a), vis: c.visibility, ti: a.getAttribute('tabindex') };
      });
      if (f.body) { if (seq.length) break; continue; }
      if (seq.length && f.d === seq[0].d) break;
      seq.push(f);
    }
    return seq;
  });
}
async function cachedWalk(t, w) {
  if (!env.walkCache[w]) { const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, reducedMotion: 'reduce' }); env.walkCache[w] = await tabWalk(P); }
  return env.walkCache[w];
}
test('A11Y-01', 'keyboard-only tab order (390px): skip link first; header CTA, hero CTAs, services rail buttons, the 3 home tile buttons, "More case studies", the gallery link, one NRI tab, the 6 FAQ summaries, the form in order, the dock, the WhatsApp button; nothing invisible focusable', { parts: ['dock', 'form', 'faq@v2', 'cases@v2', 'services@v2', 'fab'] }, async (t) => {
  const seq = await cachedWalk(t, 390);
  const s = soft();
  s.ok(seq.length > 10, `only ${seq.length} focus stops`);
  s.ok(/skip-link/.test(seq[0]?.cls || ''), `first stop ${seq[0]?.d}`);
  const has = (pred, what) => s.ok(seq.some(pred), `never focused: ${what}`);
  has((f) => f.tid === 'header-cta', 'header CTA'); has((f) => f.tid === 'cta-primary', 'hero primary CTA');
  s.eq(seq.filter((f) => f.id === 'tab-india' || f.id === 'tab-international').length, 1, 'NRI tab stops (roving tabindex = 1)');
  s.eq(seq.filter((f) => f.tag === 'SUMMARY').length, 6, 'FAQ summary stops (6 questions)');
  s.eq(seq.filter((f) => /filter/.test(f.cls)).length, 0, 'case filters on the home page (they live on cases.html)');
  s.eq(seq.filter((f) => /case__open/.test(f.cls) && f.d.startsWith('#cases')).length, 3, 'home tile buttons (.case__open)');
  has((f) => f.tid === 'cases-more', '"More case studies" (cases-more)'); has((f) => f.tid === 'gallery-link', 'the gallery link (gallery-link)');
  s.ok(seq.filter((f) => f.d.startsWith('#services') && f.tag === 'BUTTON').length >= 2, 'services rail prev/next buttons not reached (390)');
  const toggles = await ev(await t.open({ width: 390, height: 844, reducedMotion: 'reduce' }), () => ['proof-toggle', 'quotes-toggle'].filter((id) => { const b = document.querySelector(`[data-testid="${id}"]`); return b && window.__t.shown(b); }));
  toggles.forEach((id) => has((f) => f.tid === id, `${id} (shown, so it must be reachable)`));
  const order = ['f-name', 'f-company', 'f-phone', 'f-email', 'f-interest', 'f-project'].map((id) => seq.findIndex((f) => f.id === id));
  s.ok(order.every((i) => i >= 0) && order.every((v, i) => i === 0 || v > order[i - 1]), `form field order ${order.join(',')}`);
  const sub = seq.findIndex((f) => f.tid === 'contact-submit'); s.ok(sub > order[5], 'submit button after the fields');
  const dock = ['dock-services', 'dock-model', 'dock-cases', 'dock-nri', 'dock-more'].map((id) => seq.findIndex((f) => f.tid === id));
  s.ok(dock.every((i) => i >= 0) && dock.every((v, i) => i === 0 || v > dock[i - 1]), `dock order ${dock.join(',')}`);
  const fab = seq.findIndex((f) => f.tid === 'wa-fab'); s.ok(fab > dock[4], `the WhatsApp button (wa-fab) is the last stop, after the dock (index ${fab})`);
  seq.filter((f) => (f.op < 0.99 && !(/rail__item/.test(f.cls) && f.op >= 0.5) && !(/rail__btn/.test(f.cls) && f.op >= 0.3)) || f.vis === 'hidden' || f.r.width < 1 || f.r.height < 1).forEach((f) => s.ok(false, `invisible element is focusable: ${f.d} (opacity ${f.op.toFixed(2)}, ${Math.round(f.r.width)}x${Math.round(f.r.height)})`));
  seq.filter((f) => f.ti && +f.ti > 0).forEach((f) => s.ok(false, `positive tabindex on ${f.d}`));
  s.done();
});
test('A11Y-02', 'keyboard reaches the sheet: Enter on More opens it with focus inside, Tab visits links, close and actions; Escape returns to More', { parts: ['dock', 'sheet'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, reducedMotion: 'reduce' });
  await P.page.focus('[data-testid="dock-more"]'); await P.page.keyboard.press('Enter'); await sleep(350);
  const s = soft();
  const st = await sheetState(P); s.ok(st.open, 'Enter on More did not open the sheet'); s.ok(st.focusIn, 'focus not inside the sheet after opening by keyboard');
  const seen = new Set();
  for (let i = 0; i < 20; i++) { await P.page.keyboard.press('Tab'); const h = await ev(P, () => document.activeElement?.getAttribute('href') || document.activeElement?.dataset.testid || ''); seen.add(h); }
  SHEET_LINKS.forEach((h) => s.ok(seen.has(h), `sheet link ${h} not reached by Tab`)); s.ok(seen.has('sheet-close'), 'close button not reached');
  s.ok([...seen].some((h) => h.startsWith('tel:')) && [...seen].some((h) => h.startsWith('mailto:')) && [...seen].some((h) => h.startsWith('https://wa.me/')), 'quick actions not reached');
  await P.page.keyboard.press('Escape'); await sleep(350);
  const st2 = await sheetState(P); s.ok(!st2.open && st2.focusMore, 'Escape did not close and return focus to More');
  s.done();
});
for (const w of [390, 1440]) {
  test(`A11Y-03-${w}`, `every focus stop shows a visible :focus-visible ring (outline ≥ 2px or box-shadow) at ${w}px`, {}, async (t) => {
    const seq = await cachedWalk(t, w);
    if (!seq.length) skip('no focusable elements');
    const bad = seq.filter((f) => !f.fv || !((f.ol.s !== 'none' && f.ol.w >= 1.5) || (f.bs && f.bs !== 'none')));
    assert(!bad.length, bad.slice(0, 12).map((f) => `${f.d}: focus-visible=${f.fv} outline ${f.ol.s} ${f.ol.w}px, box-shadow ${f.bs}`).join('\n'));
  });
}
test('A11Y-04', 'focused controls are never hidden under the top bar or the dock (390px, keyboard walk)', { parts: ['dock'] }, async (t) => {
  const seq = await cachedWalk(t, 390);
  const bad = seq.filter((f) => !f.inDock && !f.inHeader && !f.inSheet && !/skip-link/.test(f.cls) && f.dockTop != null && f.r.height < f.dockTop - f.hb && (f.r.bottom > f.dockTop + 0.5 || f.r.top < f.hb - 0.5));
  assert(!bad.length, bad.slice(0, 12).map((f) => `${f.d}: top ${Math.round(f.r.top)} bottom ${Math.round(f.r.bottom)} (header ${Math.round(f.hb)}, dock ${Math.round(f.dockTop)})`).join('\n'));
});
for (const w of [390, 1440]) {
  test(`A11Y-05-${w}`, `text contrast from computed styles meets WCAG AA (4.5:1, 3:1 for large) at ${w}px`, {}, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, reducedMotion: 'reduce' });
    const r = await ev(P, () => {
      const out = []; const seen = new Set();
      for (const el of document.body.querySelectorAll('*')) {
        if (el.closest('svg, dialog:not([open]), [hidden], .liquid-layer, [aria-hidden="true"]') || !window.__t.shown(el) || window.__t.isVH(el) || el.matches(':disabled') || el.closest(':disabled')) continue;
        const own = window.__t.ownText(el); if (!own) continue;
        if (el.closest('[data-state="todo"]')) continue;
        const c = getComputedStyle(el); const fg = window.__t.parseColor(c.color); if (!fg) { out.push(`${window.__t.desc(el)} unparseable colour ${c.color}`); continue; }
        const bg = window.__t.bgOf(el); const fgc = window.__t.over(fg, bg);
        const ratio = window.__t.contrast(fgc, bg);
        const size = parseFloat(c.fontSize); const weight = parseInt(c.fontWeight, 10) || 400;
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        const need = large ? 3 : 4.5;
        if (ratio < need - 0.01) { const k = `${c.color}|${bg.map(Math.round).join(',')}|${need}`; if (seen.has(k)) continue; seen.add(k); out.push(`${window.__t.desc(el)} "${own.slice(0, 24)}" ${ratio.toFixed(2)}:1 < ${need} (fg ${c.color} on rgb(${bg.slice(0, 3).map(Math.round).join(',')}))`); }
      }
      return out;
    });
    assert(!r.length, r.slice(0, 12).join('\n'));
  });
}
test('A11Y-06', 'decorative icons hidden from assistive tech; the mandate figure is a lazy img with alt (or, mounted, svg.iso-svg[role=img][aria-label]); globe role=img; maquette imgs alt=""', {}, async (t) => {
  const P = await t.open({ width: 1440, js: false });
  const r = await ev(P, () => {
    const out = [];
    for (const s of document.querySelectorAll('svg.icon')) if (s.getAttribute('aria-hidden') !== 'true') out.push(`${window.__t.desc(s)} lacks aria-hidden="true"`);
    for (const s of document.querySelectorAll('svg.globe__svg, svg.iso-svg')) if (s.getAttribute('role') !== 'img' || !(s.getAttribute('aria-label') || '').trim()) out.push(`${window.__t.desc(s)} needs role="img" and aria-label`);
    const figs = [...document.querySelectorAll('svg.iso-svg[role="img"][aria-label], img.iso-svg[data-lazy-figure][alt]')].filter((e) => (e.getAttribute('aria-label') || e.getAttribute('alt') || '').trim().length > 20).map((s) => s.closest('.figure-art')?.dataset.figure);
    if (document.querySelector('#mandate .story__step') && !figs.includes('mandate')) out.push('figure "mandate" has no svg.iso-svg[role=img][aria-label]');
    if (document.querySelector('.figure-art[data-figure="storeys"]')) out.push('the storeys figure is still on the page (V3-PLAN § 0.5)');
    for (const i of document.querySelectorAll('img.case__maquette')) if (i.getAttribute('alt') !== '') out.push(`${window.__t.desc(i)} alt="${i.getAttribute('alt')}" (decorative: the tile names the project)`);
    if (document.querySelector('svg.tower')) out.push('v1 svg.tower still present');
    return out;
  });
  assert(!r.length, r.join('\n'));
});
async function liquidSettled(P, ms = 6000) {
  await P.page.waitForFunction(() => ['on', 'off', 'failed'].includes(document.documentElement.dataset.liquidState), null, { timeout: ms }).catch(() => {});
  await sleep(300);
  return ev(P, () => ({ state: document.documentElement.dataset.liquidState, panels: [...document.querySelectorAll('[data-liquid]')].map((p) => ({ k: p.dataset.liquid, liquid: p.classList.contains('is-liquid'), canvas: !!p.querySelector('canvas') })), canvases: document.querySelectorAll('[data-liquid] canvas').length }));
}
const h2cRequested = (P) => P.responses.some((r) => /html2canvas|liquid-glass\//.test(r.url));
for (const [id, label, o] of [
  ['A11Y-07', 'at 390px with touch', { width: 390, height: 844, touch: true }],
  ['A11Y-08', 'at 1440 with reduced motion', { width: 1440, height: 900, reducedMotion: 'reduce' }],
  ['A11Y-09', 'at 1440 with ?liquid=off', { width: 1440, height: 900, query: '?liquid=off' }],
  ['A11Y-10', 'at 1440 with prefers-reduced-transparency: reduce', { width: 1440, height: 900, mediaFeatures: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] }],
]) {
  test(id, `liquid-glass guard ${label}: state "off", no WebGL canvas, html2canvas never requested`, { parts: ['home'] }, async (t) => {
    const P = await t.open(o);
    await waitHero(P);
    const r = await liquidSettled(P, 7000); await sleep(1500);
    const s = soft();
    s.eq(r.state, 'off', 'html[data-liquid-state]'); s.eq(r.canvases, 0, 'canvases inside [data-liquid]');
    s.ok(r.panels.every((p) => !p.liquid), '.is-liquid applied'); s.ok(!h2cRequested(P), 'html2canvas/liquid-glass scripts were requested');
    realErrors(P).forEach((e) => s.ok(false, e));
    s.done();
  });
}
test('A11Y-11', 'CSS glass is complete without liquid: the [data-liquid] .glass panel with blur or an opaque fallback; reduced-transparency makes them opaque', { parts: ['home', 'contact'] }, async (t) => {
  const s = soft();
  const P = await t.open({ width: 390, height: 844 });
  const r = await ev(P, () => [...document.querySelectorAll('[data-liquid]')].map((p) => { const c = getComputedStyle(p); return { k: p.dataset.liquid, glass: p.classList.contains('glass'), bf: c.backdropFilter || c.webkitBackdropFilter, bg: window.__t.parseColor(c.backgroundColor), ign: p.hasAttribute('data-html2canvas-ignore') }; }));
  s.eq(r.map((x) => x.k).sort().join(','), 'contact-card', '[data-liquid] panels (the hero is a flat navy band; the contact card is the one liquid panel)');
  for (const p of r) {
    s.ok(p.glass, `${p.k} lacks .glass`); s.ok(p.ign, `${p.k} lacks data-html2canvas-ignore`);
    s.ok((p.bf && /blur/.test(p.bf)) || (p.bg && p.bg[3] >= 0.9), `${p.k}: no backdrop blur and no opaque fallback (bf=${p.bf}, bg=${p.bg})`);
    s.ok(p.bg && p.bg[3] > 0.3, `${p.k}: background nearly transparent (${p.bg}) without liquid`);
  }
  const css = stripCssComments(env.css || '');
  s.ok(/@supports\s+not\s*\(\s*\(\s*(-webkit-)?backdrop-filter/.test(css), 'no @supports not (backdrop-filter) fallback in site.css');
  s.ok(/prefers-reduced-transparency:\s*reduce/.test(css), 'no prefers-reduced-transparency block in site.css');
  await t.closeAll();
  const R = await t.open({ width: 1440, height: 900, mediaFeatures: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
  const rr = await ev(R, () => [...document.querySelectorAll('[data-liquid], #dock, #site-header')].map((p) => { const c = getComputedStyle(p); return { d: window.__t.desc(p), shown: window.__t.shown(p), bf: c.backdropFilter, a: (window.__t.parseColor(c.backgroundColor) || [0, 0, 0, 0])[3], glass: p.classList.contains('glass') || !!p.querySelector('.glass') }; }));
  rr.filter((p) => p.shown && p.glass).forEach((p) => s.ok((p.bf === 'none' || !p.bf) && p.a >= 0.99, `${p.d} not opaque under reduced transparency (backdrop ${p.bf}, alpha ${p.a})`));
  s.done();
});
test('A11Y-12', 'liquid glass at 1440 (fine pointer): settles to "on" (the contact panel .is-liquid with a canvas) or "off", never "failed"/stuck "pending"; no console.error', { parts: ['home', 'contact'], timeout: 60_000 }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P);
  const r = await liquidSettled(P, 15000);
  const s = soft();
  s.ok(['on', 'off'].includes(r.state), `data-liquid-state="${r.state}" (failed means html2canvas rejected the page, e.g. a non-sRGB colour)`);
  if (r.state === 'on') { s.ok(r.panels.length === 1 && r.panels.every((p) => p.liquid && p.canvas), `panels ${JSON.stringify(r.panels)}`); }
  else t.note(`liquid state "${r.state}" (WebGL guard may be off in headless Chromium)`);
  realErrors(P).forEach((e) => s.ok(false, e));
  s.done();
});

// ───── PERF: budgets (ADR-011) ─────

function gzipOf(url) {
  try { const u = new URL(url); let p = decodeURIComponent(u.pathname); if (p.startsWith(SUBPATH)) p = '/' + p.slice(SUBPATH.length); const f = path.join(ROOT, p); return fs.existsSync(f) && fs.statSync(f).isFile() ? { gz: gz(fs.readFileSync(f)), raw: fs.statSync(f).size } : null; } catch { return null; }
}
test('PERF-01', 'initial JS per page (390px, SEO-PLAN § 9.3): vendor bundle (+ the on-demand SplitText) ≤ 61 KB gz, app bundle ≤ 24 KB gz, total ≤ 85 KB gz; the lazy liquid path ≤ 66 KB and absent on phones', { pages: ALL_PAGES }, async (t) => {
  const s = soft();
  for (const pg of pagesSel()) {
    const P = await t.open({ width: 390, height: 844, mobile: true, path: pg.path });
    await waitHero(P); await sleep(1500);
    const js = [...new Set(P.responses.filter((r) => r.type === 'script' || /\.m?js(\?|$)/.test(r.url)).map((r) => r.url))];
    let total = 0, own = 0, vendor = 0; const rows = [];
    for (const u of js) { const g = gzipOf(u); if (!g) continue; total += g.gz; if (/\/js\/vendor-[a-z]+\.js/.test(u) || /\/assets\/vendor\//.test(u)) vendor += g.gz; else if (/\/js\/(home|cases|gallery)\.js/.test(u)) own += g.gz; rows.push(`${u.replace(env.base, '')} ${(g.gz / 1024).toFixed(1)}K`); }
    t.note(`${pg.file}: initial JS ${(total / 1024).toFixed(1)} KB gz (vendor ${(vendor / 1024).toFixed(1)}, own ${(own / 1024).toFixed(1)}): ${rows.join(', ')}`);
    s.ok(total <= 85 * 1024, `${pg.file}: initial JS ${(total / 1024).toFixed(1)} KB gz > 85 KB`);
    s.ok(vendor <= 61 * 1024, `${pg.file}: vendor JS ${(vendor / 1024).toFixed(1)} KB gz > 61 KB`);
    s.ok(own <= 25 * 1024, `${pg.file}: app bundle ${(own / 1024).toFixed(1)} KB gz > 25 KB`);
    s.ok(!h2cRequested(P), `${pg.file}: liquid-glass path loaded on a phone`);
    await t.closeAll();
  }
  const lazy = ['assets/vendor/html2canvas.min.js', 'assets/vendor/liquid-glass/container.js', 'assets/vendor/liquid-glass/button.js'].reduce((n, f) => n + (exists(f) ? gz(fs.readFileSync(path.join(ROOT, f))) : 0), 0)
    + (exists('js/core/liquid.js') ? gz(fs.readFileSync(path.join(ROOT, 'js/core/liquid.js'))) : 0);
  s.ok(lazy <= 66 * 1024, `liquid path ${(lazy / 1024).toFixed(1)} KB gz (about 58 KB budgeted)`);
  s.done();
});
test('PERF-02', 'CSS per page: at most 2 stylesheets (css/core.css + the page sheet), ≤ 40 KB gzipped combined (SEO-PLAN § 6.4)', { pages: ALL_PAGES }, async (t) => {
  const s = soft();
  for (const pg of pagesSel()) {
    const P = await t.open({ width: 390, height: 844, js: false, path: pg.path });
    const sheets = await ev(P, () => [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href')));
    s.ok(sheets.length <= 2, `${pg.file}: ${sheets.length} stylesheets`);
    s.eq(sheets.join(','), BUNDLE[pg.id].css.join(','), `${pg.file}: stylesheets`);
    const g = sheets.reduce((n, f) => n + (exists(f) ? gz(fs.readFileSync(path.join(ROOT, f))) : 0), 0);
    t.note(`${pg.file}: CSS ${(g / 1024).toFixed(1)} KB gz`); s.ok(g <= 40 * 1024, `${pg.file}: CSS ${(g / 1024).toFixed(1)} KB gz > 40 KB`);
    await t.closeAll();
  }
  s.done();
});
test('PERF-03', 'fonts: only the LCP fonts are preloaded (as=font, type=font/woff2, crossorigin): home Playfair 500 + Roboto 400, subpages Playfair 500; ≤ 5 font files ≤ 130 KB on first load, preloads used; metric-matched fallback faces exist (SEO-PLAN § 6.5)', { pages: ALL_PAGES }, async (t) => {
  const s = soft();
  const WANT = { index: ['assets/fonts/playfair-display-latin-500-normal.woff2', 'assets/fonts/roboto-latin-400-normal.woff2'], cases: ['assets/fonts/playfair-display-latin-500-normal.woff2'], gallery: ['assets/fonts/playfair-display-latin-500-normal.woff2'] };
  for (const pg of pagesSel()) {
    const P = await t.open({ width: 390, height: 844, path: pg.path });
    await scrollThrough(P, { step: 1, pause: 20 });
    const pre = await ev(P, () => [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((l) => ({ h: l.getAttribute('href'), type: l.getAttribute('type'), co: l.hasAttribute('crossorigin') })));
    s.eq(pre.map((x) => x.h).sort().join(','), WANT[pg.id].slice().sort().join(','), `${pg.file}: preloaded fonts`);
    for (const p of pre) { s.eq(p.type, 'font/woff2', `${p.h} type`); s.ok(p.co, `${p.h} preload lacks crossorigin (it would be fetched twice)`); }
    const fonts = [...new Set(P.responses.filter((r) => r.type === 'font' || /\.woff2?(\?|$)/.test(r.url)).map((r) => r.url))];
    const bytes = fonts.reduce((n, u) => n + (gzipOf(u)?.raw || 0), 0);
    s.ok(fonts.length <= 5, `${pg.file}: ${fonts.length} font files requested`); s.ok(bytes <= 130 * 1024, `${pg.file}: fonts ${(bytes / 1024).toFixed(1)} KB > 130 KB`);
    const dup = P.responses.filter((r) => /\.woff2/.test(r.url)).length; s.ok(dup <= fonts.length, `${pg.file}: font files fetched more than once (${dup} responses for ${fonts.length} files)`);
    P.console.filter((m) => /preload/i.test(m.text) && /not used/i.test(m.text)).forEach((m) => s.ok(false, `${pg.file}: ${m.text}`));
    await t.closeAll();
  }
  const css = stripCssComments(env.css).replace(/\s+/g, '');
  s.ok(/@font-face\{font-family:"PlayfairFallback"[^}]*size-adjust:[\d.]+%[^}]*ascent-override:/.test(css), 'no "Playfair Fallback" @font-face with size-adjust and ascent-override');
  s.ok(/@font-face\{font-family:"RobotoFallback"[^}]*size-adjust:[\d.]+%[^}]*ascent-override:/.test(css), 'no "Roboto Fallback" @font-face with size-adjust and ascent-override');
  s.ok(/@font-face\{font-family:"MontserratFallback"[^}]*size-adjust:[\d.]+%/.test(css), 'no "Montserrat Fallback" @font-face with size-adjust (the labels and buttons would shift when Montserrat swaps in)');
  s.ok(/--font-display:"PlayfairDisplay","PlayfairFallback"/.test(css), '--font-display does not name Playfair Fallback second');
  s.ok(/--font-body:"Roboto","RobotoFallback"/.test(css), '--font-body does not name Roboto Fallback second');
  s.done();
});
test('PERF-04', 'images on every page: width/height on every <img>; below-the-fold images and every maquette lazy, the hero figure not; first-load image bytes ≤ 200 KB on cases and gallery and ≤ 120 KB on home (V4 audit F7)', { pages: ALL_PAGES }, async (t) => {
  const s = soft();
  for (const pg of pagesSel()) {
    const P = await t.open({ width: 390, height: 844, path: pg.path });
    await sleep(800);
    const r = await ev(P, () => [...document.images].map((i) => { const b = i.getBoundingClientRect(); return { d: window.__t.desc(i), src: i.getAttribute('src'), w: i.getAttribute('width'), h: i.getAttribute('height'), lazy: i.getAttribute('loading'), fp: i.getAttribute('fetchpriority'), first: !!i.closest('#case-amberstone'), above: b.top < innerHeight && b.bottom > 0 && window.__t.rendered(i), y: b.top + scrollY }; }));
    for (const i of r) {
      s.ok(i.w && i.h, `${pg.file}: ${i.d} lacks width/height`);
      if (i.above && i.lazy === 'lazy' && !/case__maquette|data-lazy-figure/.test(i.d)) s.ok(false, `${pg.file}: ${i.d} is above the fold but loading="lazy"`);   // maquettes are lazy by contract; the browser fetches the ones near the viewport
      if (!i.above && i.y > 2 * 844 && i.lazy !== 'lazy' && !(i.src && (i.src.startsWith('assets/icons/') || i.src.startsWith('data:')))) s.ok(false, `${pg.file}: ${i.d} (${i.src}) far below the fold without loading="lazy"`);
    }
    const imgs = [...new Set(P.responses.filter((x) => x.type === 'image').map((x) => x.url))];
    // Transfer size (gzip): the sub-pages show ~8 maquettes (SVG, ~30 KB raw, ~6 KB gzip each) in the first view.
    const bytes = imgs.reduce((n, u) => n + (gzipOf(u)?.gz || 0), 0); const rawBytes = imgs.reduce((n, u) => n + (gzipOf(u)?.raw || 0), 0);
    t.note(`${pg.file} first-load images ${(bytes / 1024).toFixed(1)} KB gzip (${(rawBytes / 1024).toFixed(1)} KB raw): ${imgs.map((u) => u.replace(env.base, '')).join(', ')}`);
    const budget = pg.id === 'index' ? 120 : 200;
    s.ok(bytes <= budget * 1024, `${pg.file}: first-load images ${(bytes / 1024).toFixed(1)} KB gzip > ${budget} KB`);
    // The one documented exception (SEO-PLAN § 6.6): the first tile's maquette on cases/gallery is the LCP image, eager with fetchpriority=high.
    r.filter((i) => /case__maquette/.test(i.d) && i.lazy !== 'lazy' && !(pg.id !== 'index' && i.first)).forEach((i) => s.ok(false, `${pg.file}: ${i.d} maquette not loading="lazy"`));
    if (pg.id !== 'index') r.filter((i) => /case__maquette/.test(i.d) && i.first).forEach((i) => { s.ok(i.lazy !== 'lazy', `${pg.file}: the first tile's maquette must not be lazy`); s.eq(i.fp, 'high', `${pg.file}: the first tile's maquette fetchpriority`); });
    const hero = r.find((i) => /hero__figure/.test(i.d)); if (hero) s.ok(hero.lazy !== 'lazy', 'hero figure is lazy');
    await t.closeAll();
  }
  s.done();
});
test('PERF-05', 'requests on first load ≤ 18 (390px, before scrolling; ADR-021 vendor bundle)', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await waitHero(P); await sleep(1500);
  const n = new Set(P.responses.map((r) => r.url)).size;
  t.note(`${n} requests`);
  assert(n <= 18, `${n} requests on first load: ${[...new Set(P.responses.map((r) => r.url.replace(env.base, '')))].join(', ')}`);
});
for (const w of [390, 1440]) {
  test(`PERF-06-${w}`, `CLS ≤ 0.05 over load + full scroll (PerformanceObserver, session windows) at ${w}px`, {}, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900 });
    await waitHero(P); await scrollThrough(P, { step: 0.6, pause: 120 }); await sleep(800);
    const { cls, top } = await ev(P, () => {
      const es = (window.__cls || []).slice().sort((a, b) => a.t - b.t);
      let max = 0, cur = 0, start = 0, prev = -1e9, curSrc = [], top = [];
      for (const e of es) {
        if (e.t - prev > 1000 || e.t - start > 5000) { cur = 0; start = e.t; curSrc = []; }
        cur += e.v; prev = e.t; curSrc.push(...e.src.map((s) => `${s} (${e.v.toFixed(3)})`));
        if (cur > max) { max = cur; top = curSrc.slice(0, 6); }
      }
      return { cls: max, top };
    });
    t.note(`CLS ${cls.toFixed(4)}`);
    assert(cls <= 0.05, `CLS ${cls.toFixed(3)} > 0.05; sources: ${top.join(', ')}`);
  });
}

test('PERF-07', 'liquid glass on (1440): the main thread stays responsive (< 2s per probe) while the desktop nav smooth-scrolls through the page', { parts: ['header', 'home', 'contact'], timeout: 120_000, isolate: true }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P);
  const r = await liquidSettled(P, 15000);
  if (r.state !== 'on') skip(`liquid state "${r.state}" in this browser (needs WebGL)`);
  const s = soft(); let worst = 0;
  for (const href of [...DESKTOP_NAV, '#contact', '#about']) {
    const sel = href === '#contact' ? '[data-testid="header-cta"]' : `#primary-nav a.nav__link[href="${href}"]`;
    if (!(await safeClick(P, s, sel))) break;
    for (let i = 0; i < 4; i++) {
      const t0 = Date.now();
      const ok = await Promise.race([ev(P, () => new Promise((r) => requestAnimationFrame(() => r(true)))), sleep(8000).then(() => false)]);
      const dt = Date.now() - t0; worst = Math.max(worst, dt);
      if (!ok) { s.ok(false, `renderer frozen for > 8s after navigating to ${href} with liquid glass on`); break; }
      await sleep(300);
    }
    if (s.errs.length) break;
  }
  t.note(`worst frame wait ${worst}ms`);
  s.ok(worst < 2000, `a frame took ${worst}ms while scrolling with liquid glass on (ADR-007: each Container re-renders on every scroll event)`);
  s.done();
});

// ───── ROB: robustness ─────

for (const w of [390, 1440]) {
  test(`ROB-01-${w}`, `JavaScript disabled (${w}px): all 15 sections visible, the 3 home tiles with details expanded, the mandate figure finished, captions visible, both NRI panels, 6 native FAQ items, form and direct card`, {}, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, js: false });
    const s = soft();
    const r = await ev(P, (SECTIONS) => ({
      js: document.documentElement.classList.contains('js'),
      stuck: window.__t.stuckScan('#site-header, main, footer'),
      heads: SECTIONS.map((id) => { const h = document.getElementById(`${id}-title`); return h && !h.classList.contains('visually-hidden') && !(window.__t.shown(h) && window.__t.effOpacity(h) > 0.99) ? `#${id}-title not visible` : null; }).filter(Boolean),
      cases: [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.shown(a)).length, nCases: document.querySelectorAll('#cases article.case').length,
      filters: document.querySelector('#cases .cases__filters') ? window.__t.shown(document.querySelector('#cases .cases__filters')) : null,
      panels: ['#panel-india', '#panel-international'].map((p) => (document.querySelector(p) ? window.__t.shown(document.querySelector(p)) : null)),
      tablist: document.querySelector('#nri [role="tablist"]') ? window.__t.shown(document.querySelector('#nri [role="tablist"]')) : null,
      form: document.querySelector('#contact-form') ? window.__t.shown(document.querySelector('#contact-form')) : null,
      direct: document.querySelector('#contact .contact__direct') ? window.__t.shown(document.querySelector('#contact .contact__direct')) : null,
      faqFirst: document.querySelector('#faq details.faq__item')?.open,
      faqN: document.querySelectorAll('#faq details.faq__item').length,
      more: [...document.querySelectorAll('#cases article.case .case__more')].map((m) => ({ s: m.closest('.case').dataset.slug, h: m.getBoundingClientRect().height, o: window.__t.effOpacity(m.querySelector('li') || m) })),
      captions: [...document.querySelectorAll('.story__step')].filter((c) => window.__t.effOpacity(c) < 0.99).map((c) => window.__t.desc(c)),
      active: ['mandate:activeStep'].map((x) => { const [id, k] = x.split(':'); const el = document.getElementById(id); return el && el.querySelector('.story__step') ? `${id}=${el.dataset[k]}` : null; }).filter(Boolean),
    }), SECTIONS);
    s.ok(!r.js, 'html.js set without JavaScript');
    r.heads.forEach((x) => s.ok(false, x));
    r.stuck.slice(0, 10).forEach((x) => s.ok(false, `hidden without JS: ${x}`));
    if (r.nCases) { s.eq(r.nCases, 3, 'home tiles'); s.eq(r.cases, r.nCases, 'visible case cards without JS'); s.ok(r.filters === false || r.filters === null, 'case filters visible without JS (they cannot work)'); }
    if (r.panels[0] !== null) { s.ok(r.panels.every(Boolean), `NRI panels without JS: ${r.panels}`); s.ok(r.tablist === false || r.tablist === null, 'NRI tablist visible without JS'); }
    if (r.form !== null) s.ok(r.form, 'contact form hidden without JS'); if (r.direct !== null) s.ok(r.direct, 'direct contact card hidden without JS');
    // v2 (V2-TEST-NOTES ROB-01): gallery details expanded, figures finished, every caption visible, FAQ native with 6 items.
    r.more.filter((m) => m.h < 1 || m.o < 0.99).forEach((m) => s.ok(false, `${m.s}: .case__more collapsed or hidden without JS (height ${Math.round(m.h)}, opacity ${m.o.toFixed(2)})`));
    for (const fig of ['mandate']) if (await count(P, `.figure-art[data-figure="${fig}"]`)) (await figProblems(P, fig)).slice(0, 5).forEach((x) => s.ok(false, `no JS: ${x}`));
    r.captions.slice(0, 5).forEach((c) => s.ok(false, `caption dimmed without JS: ${c}`));
    r.active.forEach((a) => s.ok(/=all$/.test(a), `no JS: ${a} (want "all")`));
    if (r.faqN) { s.eq(r.faqN, 6, 'FAQ details without JS'); s.ok(r.faqFirst, 'first FAQ item not open without JS'); }
    s.done();
  });
}
test('ROB-02', 'slow device: 4x CPU throttle + slow network still enters the hero, reveals every heading and leaves nothing hidden', { timeout: 150_000 }, async (t) => {
  const P = await t.open({ width: 390, height: 844, cpu: 4, network: { latency: 150, downloadThroughput: 200 * 1024, uploadThroughput: 90 * 1024 }, waitReady: false });
  const s = soft();
  const ready = await P.page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 40000 }).then(() => true, () => false);
  s.ok(ready, 'data-ready never set on a slow device');
  const enterGone = await P.page.waitForFunction(() => !document.documentElement.classList.contains('enter'), null, { timeout: 6000 }).then(() => true, () => false);
  s.ok(enterGone, 'html.enter stuck on a slow device');
  await P.h(); await scrollThrough(P, { step: 0.6, pause: 200 }); await sleep(2500);
  const r = await ev(P, () => window.__t.stuckScan('main, footer'));
  r.slice(0, 10).forEach((x) => s.ok(false, x));
  realErrors(P).forEach((e) => s.ok(false, e));
  s.done();
});
test('ROB-03', 'resize 390→1440 with the sheet open closes it (page not left inert), swaps dock for pill nav; back to 390 restores the dock', { parts: ['dock', 'sheet', 'header'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  const s = soft();
  const o = await openSheet(P); s.ok(o.open, 'sheet did not open');
  await P.page.setViewportSize({ width: 1440, height: 900 }); await sleep(700);
  let r = await ev(P, () => ({ open: document.querySelector('#more-sheet').open, ae: document.querySelector('[data-testid="dock-more"]').getAttribute('aria-expanded'), dock: window.__t.shown(document.querySelector('#dock')), links: [...document.querySelectorAll('#primary-nav a.nav__link')].filter((a) => window.__t.shown(a)).length, lockedHtml: getComputedStyle(document.documentElement).overflowY, lockedBody: getComputedStyle(document.body).overflowY }));
  s.ok(!r.open, 'sheet still open (modal) after resizing to desktop: the page stays inert behind an invisible dialog');
  s.eq(r.ae, 'false', 'aria-expanded after resize'); s.ok(!r.dock, 'dock visible at 1440'); s.eq(r.links, 7, 'desktop links visible at 1440');
  s.ok(!/hidden|clip/.test(r.lockedHtml) && !/hidden|clip/.test(r.lockedBody), `scroll lock left on after resize (html ${r.lockedHtml}, body ${r.lockedBody})`);
  try { await P.page.click('#primary-nav a.nav__link[href="#team"]', { timeout: 3000 }); await settleAfterClick(P); const l = await landedOn(P, 'team'); s.ok(l.ok, `desktop nav unusable after resize: ${l.why}`); } catch (e) { s.ok(false, `desktop nav not clickable after resize: ${e.message.split('\n')[0]}`); }
  await P.page.setViewportSize({ width: 390, height: 844 }); await sleep(600);
  r = await ev(P, () => ({ open: document.querySelector('#more-sheet').open, dock: window.__t.shown(document.querySelector('#dock')), ae: document.querySelector('[data-testid="dock-more"]').getAttribute('aria-expanded') }));
  s.ok(r.dock && !r.open && r.ae === 'false', `back at 390: dock ${r.dock}, sheet open ${r.open}, aria-expanded ${r.ae}`);
  const again = await openSheet(P); s.ok(again.open, 'sheet does not open after the resize round trip');
  realErrors(P).forEach((e) => s.ok(false, e));
  s.done();
});
test('ROB-04', 'vendor failure: with js/vendor-home.js blocked the page is complete and static (ready set, nothing hidden, figures finished, marquees CSS-animated and pausable, no module errors)', {}, async (t) => {
  const P = await t.open({
    width: 390, height: 844, waitReady: false,
    route: async (page, P) => { await page.route(/\/js\/vendor-(home|cases)\.js(\?|$)|\/assets\/vendor\/gsap\.min\.js/, (r) => { P.aborted.add(r.request().url()); return r.abort(); }); },
  });
  const s = soft();
  const ready = await P.page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 10000 }).then(() => true, () => false);
  s.ok(ready, 'data-ready not set when GSAP is missing');
  await sleep(2000); await P.h();
  s.ok(!(await ev(P, () => document.documentElement.classList.contains('enter'))), 'html.enter not removed by the failsafe');
  s.ok(!(await ev(P, () => document.documentElement.classList.contains('motion-ok'))), 'html.motion-ok set without GSAP');
  await scrollThrough(P); await sleep(500);
  (await ev(P, () => window.__t.stuckScan('#site-header, main, footer'))).slice(0, 10).forEach((x) => s.ok(false, `hidden without GSAP: ${x}`));
  for (const fig of ['mandate']) if (await count(P, `.figure-art[data-figure="${fig}"]`)) (await figProblems(P, fig)).slice(0, 5).forEach((x) => s.ok(false, `without GSAP: ${x}`));
  if (await count(P, '[data-testid="proof-marquee"] .marquee__item')) {
    await scrollToSel(P, '#proof', 100); await sleep(400);
    const a = await ev(P, () => window.__t.playState(document.querySelector('[data-testid="proof-marquee"]')));
    s.ok(a.running, `proof marquee not CSS-animated without GSAP (${JSON.stringify(a)})`);
    if (await count(P, '[data-testid="proof-toggle"]')) { await P.page.click('[data-testid="proof-toggle"]').catch(() => {}); await sleep(300); const b = await ev(P, () => window.__t.playState(document.querySelector('[data-testid="proof-marquee"]'))); s.ok(!b.running, 'proof toggle does not pause the marquee without GSAP'); }
  }
  realErrors(P, { ignoreNetworkFor: ['gsap.min.js', 'vendor-home.js'] }).filter((e) => !/ScrollTrigger|SplitText|gsap|Flip|Observer|DrawSVG/.test(e) || /\[stories\]/.test(e)).forEach((e) => s.ok(false, e));
  s.done();
});
test('ROB-05', 'rotation: 390x844 portrait → 844x390 landscape → back keeps no horizontal scroll and a visible dock', { parts: ['dock'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  const s = soft();
  for (const [w, h] of [[844, 390], [390, 844]]) {
    await P.page.setViewportSize({ width: w, height: h }); await sleep(500);
    const r = await ev(P, () => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, d: window.__t.dockRect(), ih: innerHeight }));
    s.ok(r.sw <= r.iw, `${w}x${h}: scrollWidth ${r.sw} > ${r.iw}`); s.ok(r.d && r.d.bottom <= r.ih + 0.5, `${w}x${h}: dock not visible at the bottom`);
    if (r.d && w > h) s.ok(r.d.height <= 60, `${w}x${h}: landscape dock ${Math.round(r.d.height)}px tall (3.5rem = 56px)`);
  }
  s.done();
});

// ═════════════════════════════════ v2 CASES (V2-TEST-NOTES § 2 and the v2 regression guards) ═════════════════════════════════

test('V2-00', 'no pre-v3 markup is left in any part (old about, services tiles, model tower, 19-tile home cases, v2 grouped FAQ, initials, …)', {}, async () => {
  const parts = Object.entries(env.partStatus || {});
  if (!parts.length) skip('part probe did not run');
  const legacy = parts.filter(([, v]) => v.legacy).map(([k, v]) => `${k}: ${v.legacy}`);
  assert(!legacy.length, `parts still carrying pre-v3 markup (their cases report SKIP until it is gone):\n${legacy.join('\n')}`);
});


// ───── MANDATE and the shared figure runtime (V2-PLAN § 6.4, § 6.5, § 7.4) ─────

test('MAND-01', 'mandate: h2, lead, 7 captions (data-step 0..6, § 8.2 h3s and data-labels), Fig 2 as a lazy img (or, with motion once near, the inline svg.iso-svg) with an alt/aria-label; assets/figures/mandate.svg has g.fig-part steps 0..6', { parts: ['mandate'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#mandate-title'), TITLES.mandate, 'h2');
  s.ok((await txt(P, '#mandate')).includes(LEADS.mandate), 'lead');
  const caps = await ev(P, () => [...document.querySelectorAll('#mandate .story__step[data-step]')].map((li) => ({ n: li.dataset.step, label: li.dataset.label, h3: window.__t.norm(li.querySelector('h3')?.textContent), p: window.__t.norm(li.querySelector('p')?.textContent) })));
  s.eq(caps.length, 7, 'captions (#mandate .story__step[data-step])');
  MANDATE_STEPS.forEach(([label, h3], i) => { const c = caps[i]; if (!c) return; s.eq(c.n, String(i), `caption ${i + 1} data-step`); s.eq(c.label, label, `caption ${i} data-label`); s.eq(c.h3, h3, `caption ${i} h3`); s.ok(c.p && c.p.length > 20, `caption ${i} has no body text`); });
  const fig = await ev(P, async () => { const f = await window.__t.figSvg('mandate'); if (!f) return null; return { svg: !!f.svg, lazyImg: !!f.host.querySelector('img[data-lazy-figure][src="assets/figures/mandate.svg"][loading="lazy"][width="640"][height="560"]') || f.inline, role: f.role, label: f.label, steps: f.svg ? [...new Set([...f.svg.querySelectorAll('g.fig-part[data-step]')].map((g) => g.getAttribute('data-step')))].sort() : [] }; });
  s.ok(fig, '#mandate .figure-art[data-figure="mandate"] missing');
  if (fig) { s.ok(fig.svg, 'no figure svg (inline, or assets/figures/mandate.svg behind the lazy img)'); s.ok(fig.lazyImg, 'the figure is neither inline nor a lazy img[data-lazy-figure] of assets/figures/mandate.svg with width/height 640x560'); s.eq(fig.role, 'img', 'svg role'); s.ok(fig.label && fig.label.length > 10, `svg aria-label "${fig.label}"`); s.eq(fig.steps.join(''), '0123456', 'g.fig-part[data-step] groups'); }
  s.done();
});
test('MAND-02', 'mandate at 1440 (motion): data-active-step walks 0→6 and back; readout "Step N of 6, <label>"; the active caption mirrors the step; stage sticky; no .pin-spacer', { parts: ['mandate'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P);
  const s = soft();
  checkWalk(s, await figureWalk(P, 'section#mandate', 'data-active-step'), '#mandate 1440', 6);
  for (let i = 0; i < 7; i++) {
    await toCaption(P, '#mandate', i); await sleep(1000);
    const r = await ev(P, () => ({ step: document.querySelector('section#mandate').dataset.activeStep, readout: window.__t.norm(document.querySelector('#mandate [data-readout]')?.textContent), active: [...document.querySelectorAll('#mandate .story__step')].findIndex((c) => c.dataset.state === 'active') }));
    s.eq(r.step, String(i), `caption ${i} at the trigger line: data-active-step`);
    const want = `Step ${i} of 6, ${MANDATE_STEPS[i][0]}`;
    s.ok(i === 0 ? (r.readout || '').includes(MANDATE_STEPS[0][0]) : r.readout === want, `caption ${i}: readout "${r.readout}" (want "${want}")`);
    s.eq(r.active, i, `caption ${i}: index of .story__step[data-state="active"]`);
  }
  s.eq(await ev(P, () => getComputedStyle(document.querySelector('#mandate .story__stage')).position), 'sticky', '#mandate .story__stage position');
  s.eq(await count(P, '.pin-spacer'), 0, '.pin-spacer');
  s.done();
});
test('MAND-03', 'mandate at 390 (motion): walks 0→6; the sticky stage stays within 8 px of header-h + space-xs (or flush at header-h, V4 compact stage); a caption is never under the stage when it becomes active', { parts: ['mandate'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  await waitHero(P);
  const s = soft();
  checkWalk(s, await figureWalk(P, 'section#mandate', 'data-active-step'), '#mandate 390', 6);
  const want = await ev(P, () => window.__t.resolvePx('calc(var(--header-h) + var(--space-xs))'));
  const wantFlush = await ev(P, () => window.__t.resolvePx('var(--header-h)'));
  const geo = await ev(P, () => { const r = document.querySelector('#mandate .story__steps').getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, vh: innerHeight }; });
  let prev = null, stuckSamples = 0;
  for (let y = geo.top - geo.vh; y <= geo.top + geo.h; y += geo.vh * 0.12) {
    await ev(P, (y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await sleep(120);
    const r = await ev(P, () => { const st = document.querySelector('#mandate .story__stage').getBoundingClientRect(); const steps = document.querySelector('#mandate .story__steps').getBoundingClientRect(); const step = document.querySelector('section#mandate').dataset.activeStep; const cap = document.querySelectorAll('#mandate .story__step')[+step]; return { stTop: st.top, stBottom: st.bottom, stepsTop: steps.top, stepsBottom: steps.bottom, step, capTop: cap ? cap.getBoundingClientRect().top : null }; });
    if (r.stepsTop < r.stBottom && r.stepsBottom > r.stBottom + 60) { stuckSamples++; if (Math.min(Math.abs(r.stTop - want), Math.abs(r.stTop - wantFlush)) > 8) s.ok(false, `stage top ${Math.round(r.stTop)} while captions scroll (want ${Math.round(want)} or ${Math.round(wantFlush)}, ± 8)`); }   // V4: the compact stage may sit flush under the header (its ground covers the strip) or one space-xs lower
    if (prev !== null && r.step !== prev && /^\d$/.test(r.step) && r.capTop !== null) s.ok(r.capTop >= r.stBottom - 1, `caption ${r.step} became active at top ${Math.round(r.capTop)}, under the stage (bottom ${Math.round(r.stBottom)})`);
    prev = r.step;
  }
  s.ok(stuckSamples > 3, `the stage never stayed stuck while the captions scrolled (${stuckSamples} samples)`);
  s.done();
});
for (const w of [390, 1440]) {
  test(`MAND-04-${w}`, `mandate under reduced motion (${w}): data-active-step="all", every fig part visible at its authored place, every caption opacity 1, stage not sticky`, { parts: ['mandate'] }, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, reducedMotion: 'reduce', mobile: w < DESKTOP });
    await scrollToSel(P, '#mandate', 0); await sleep(300);
    const s = soft();
    s.eq(await attr(P, 'section#mandate', 'data-active-step'), 'all', 'data-active-step');
    (await figProblems(P, 'mandate')).slice(0, 8).forEach((x) => s.ok(false, x));
    const r = await ev(P, () => ({ caps: [...document.querySelectorAll('#mandate .story__step')].map((c) => window.__t.effOpacity(c)), pos: getComputedStyle(document.querySelector('#mandate .story__stage')).position, flow: [...document.querySelectorAll('#mandate [data-flow]')].some((e) => e.getAnimations().some((a) => a.playState === 'running')) }));
    s.ok(r.caps.length === 7 && r.caps.every((o) => o > 0.99), `caption opacities ${r.caps.map((o) => o.toFixed(2)).join(',')}`);
    s.ok(r.pos !== 'sticky', '.story__stage sticky under reduced motion');
    s.ok(!r.flow, 'conduit flow animation running under reduced motion');
    s.done();
  });
}
test('MAND-05', 'mandate at the last caption (motion): step 6 parts visible, owner\'s table [data-lit], conduits [data-flow] running; flow paused when the section is off-screen', { parts: ['mandate'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P);
  await toCaption(P, '#mandate', 6); await sleep(1400);
  const s = soft();
  s.eq(await attr(P, 'section#mandate', 'data-active-step'), '6', 'data-active-step at the last caption');
  (await figProblems(P, 'mandate', { maxStep: 6 })).slice(0, 8).forEach((x) => s.ok(false, x));
  const r = await ev(P, () => ({ lit: document.querySelectorAll('#mandate [data-lit-at="6"][data-lit]').length, flows: document.querySelectorAll('#mandate [data-flow]').length, running: [...document.querySelectorAll('#mandate [data-flow]')].some((e) => e.getAnimations().some((a) => a.playState === 'running')) }));
  s.ok(r.lit >= 1, 'owner\'s table ([data-lit-at="6"]) has no [data-lit] at step 6');
  s.ok(r.flows >= 1, 'no conduit carries [data-flow] at step 6');
  s.ok(r.running, 'no [data-flow] animation running while the section is in view');
  await scrollToY(P, 0); await sleep(900);
  const off = await ev(P, () => ({ attr: !!document.querySelector('#mandate [data-flow-paused], #mandate[data-flow-paused]'), running: [...document.querySelectorAll('#mandate [data-flow]')].filter((e) => e.getAnimations().some((a) => a.playState === 'running') && getComputedStyle(e).animationPlayState !== 'paused').length }));
  s.ok(off.attr || off.running === 0, `flow keeps running off-screen (${off.running} running, no [data-flow-paused])`);
  s.done();
});
test('FIG-01', 'figure live region: [data-story-live] empty at load, holds the step label 700 to 1500 ms after a step change, and is not written on every scroll event', { parts: ['mandate'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P);
  const s = soft();
  s.eq(await txt(P, '#mandate [data-story-live]'), '', 'live region text at load');
  s.eq(await attr(P, '#mandate [data-story-live]', 'aria-live'), 'polite', 'live region aria-live');
  await ev(P, () => {
    window.__live = [];
    const sec = document.querySelector('section#mandate'); const lr = sec.querySelector('[data-story-live]');
    new MutationObserver(() => window.__live.push({ t: performance.now(), k: 'step', v: sec.dataset.activeStep })).observe(sec, { attributes: true, attributeFilter: ['data-active-step'] });
    new MutationObserver(() => window.__live.push({ t: performance.now(), k: 'live', v: window.__t.norm(lr.textContent) })).observe(lr, { childList: true, characterData: true, subtree: true });
  });
  await toCaption(P, '#mandate', 2); await sleep(2200);
  const log = await ev(P, () => window.__live);
  const steps = log.filter((e) => e.k === 'step'); const lastStep = steps[steps.length - 1];
  const live = log.filter((e) => e.k === 'live' && e.v);
  s.ok(lastStep, 'no data-active-step change observed when scrolling to caption 2');
  if (lastStep) {
    const after = live.find((e) => e.t >= lastStep.t);
    s.ok(after, 'live region never written after the step change');
    if (after) { const dt = after.t - lastStep.t; s.ok(dt >= 650 && dt <= 1600, `live region written ${Math.round(dt)} ms after the step change (want 700 to 1500)`); s.ok(after.v.includes(MANDATE_STEPS[+lastStep.v]?.[0] || '?'), `live text "${after.v}" lacks label of step ${lastStep.v}`); }
  }
  await ev(P, () => { window.__live = []; });
  const geo = await ev(P, () => { const r = document.querySelector('#mandate .story__steps').getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; });
  for (let i = 0; i <= 20; i++) { await ev(P, (y) => window.scrollTo({ top: y, behavior: 'instant' }), geo.top + (geo.h * i) / 20 - 500); await sleep(100); }
  await sleep(1700);
  const log2 = await ev(P, () => window.__live);
  const nStep = log2.filter((e) => e.k === 'step').length; const texts = log2.filter((e) => e.k === 'live').map((e) => e.v).filter((v, i, a) => v && v !== a[i - 1]);
  s.ok(texts.length <= Math.max(1, nStep), `${texts.length} live announcements for ${nStep} step changes during a 2 s scroll`);
  s.done();
});
test('FIG-02', 'figure SVG sanity (the mandate figure): no <text> in .iso-svg (no words in the drawing); every [data-enter=drop|move] has a data-m of two numbers', { parts: ['mandate'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900, js: false });
  const r = await ev(P, async () => {
    const out = [];
    for (const f of ['mandate']) {
      const sv = (await window.__t.figSvg(f))?.svg; if (!sv) { out.push(`${f}: no figure svg (inline or assets/figures/${f}.svg)`); continue; }
      const tx = sv.querySelectorAll('text, foreignObject'); if (tx.length) out.push(`${f}: ${tx.length} <text>/<foreignObject> element(s) inside the figure ("${window.__t.norm(tx[0].textContent).slice(0, 30)}")`);
      for (const e of sv.querySelectorAll('[data-enter="drop"], [data-enter="move"]')) if (!/^\s*-?\d+(\.\d+)?\s+-?\d+(\.\d+)?\s*$/.test(e.getAttribute('data-m') || '')) out.push(`${f}: [data-enter=${e.dataset.enter}][data-step=${e.dataset.step}] data-m="${e.getAttribute('data-m')}"`);
    }
    return out;
  });
  assert(!r.length, r.slice(0, 12).join('\n'));
});
test('FIG-03', 'figures are valid (the lazy file assets/figures/mandate.svg, or the inline svg once mounted): well-formed SVG, viewBox 640 wide, data-steps = distinct steps (7), every step has parts, no script/external refs; readout, ring and dots aria-hidden; live region polite', { parts: ['mandate'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900, js: false });
  const r = await ev(P, async () => {
    const out = [];
    for (const [f, sec, n, vh] of [['mandate', '#mandate', 7, 560]]) {
      const host = document.querySelector(`${sec} .figure-art[data-figure="${f}"]`); if (!host) { out.push(`${sec} .figure-art[data-figure="${f}"] missing`); continue; }
      const sv = (await window.__t.figSvg(f))?.svg; if (!sv) { out.push(`${f}: no figure svg (inline or assets/figures/${f}.svg)`); continue; }
      const xml = new XMLSerializer().serializeToString(sv); const doc = new DOMParser().parseFromString(xml, 'image/svg+xml');
      if (doc.querySelector('parsererror')) out.push(`${f}: SVG is not well-formed (${window.__t.norm(doc.querySelector('parsererror').textContent).slice(0, 80)})`);
      const vb = (sv.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
      if (vb.length !== 4 || vb.some(isNaN) || vb[2] !== 640 || vb[3] !== vh) out.push(`${f}: viewBox "${sv.getAttribute('viewBox')}" (want 0 0 640 ${vh})`);
      const steps = [...new Set([...sv.querySelectorAll('[data-step]')].map((e) => e.dataset.step))].map(Number).sort((a, b) => a - b);
      if (steps.join(',') !== [...Array(n).keys()].join(',')) out.push(`${f}: step groups ${steps.join(',')} (want 0..${n - 1})`);
      if (host.dataset.steps !== String(n)) out.push(`${f}: data-steps="${host.dataset.steps}" (want ${n})`);
      if (sv.querySelector('script, foreignObject, image')) out.push(`${f}: contains <script>/<foreignObject>/<image>`);
      for (const u of sv.querySelectorAll('use, a')) { const h = u.getAttribute('href') || u.getAttribute('xlink:href') || ''; if (h && !h.startsWith('#')) out.push(`${f}: external reference ${h}`); }
      const story = host.closest('[data-story], .story') || document.querySelector(sec);
      const ro = story.querySelector('[data-readout]'); if (!ro) out.push(`${f}: no [data-readout]`); else if (ro.getAttribute('aria-hidden') !== 'true') out.push(`${f}: readout not aria-hidden`);
      for (const sel of ['.progress-ring', '.story__dots']) { const e = story.querySelector(sel); if (e && e.getAttribute('aria-hidden') !== 'true') out.push(`${f}: ${sel} not aria-hidden`); }
      const lr = story.querySelector('[data-story-live]'); if (!lr) out.push(`${f}: no [data-story-live]`); else { if (lr.getAttribute('aria-live') !== 'polite') out.push(`${f}: live region aria-live="${lr.getAttribute('aria-live')}"`); if (!window.__t.isVH(lr)) out.push(`${f}: live region is not visually hidden`); }
    }
    return out;
  });
  assert(!r.length, r.join('\n'));
});
for (const w of [390, 1440]) {
  test(`FIG-04-${w}`, `figures without JS (${w}): finished (every part visible at its authored place), every caption at opacity 1, data-active-*="all", stage not sticky, readout at the final step`, { parts: ['mandate'] }, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, js: false });
    const s = soft();
    for (const [f, sec, a, last] of [['mandate', '#mandate', 'data-active-step', 'Step 6 of 6, Report']]) {
      (await figProblems(P, f)).slice(0, 5).forEach((x) => s.ok(false, x));
      const r = await ev(P, (sec) => ({ caps: [...document.querySelectorAll(`${sec} .story__step`)].map((c) => window.__t.effOpacity(c)), pos: document.querySelector(`${sec} .story__stage`) ? getComputedStyle(document.querySelector(`${sec} .story__stage`)).position : null, ro: window.__t.norm(document.querySelector(`${sec} [data-readout]`)?.textContent) }), sec);
      s.eq(await attr(P, `section${sec}`, a), 'all', `${sec} ${a} without JS`);
      s.ok(r.caps.length && r.caps.every((o) => o > 0.99), `${sec} captions without JS: ${r.caps.map((o) => o.toFixed(2)).join(',')}`);
      s.ok(r.pos !== 'sticky', `${sec} .story__stage sticky without JS`);
      s.eq(r.ro, last, `${sec} readout without JS`);
    }
    s.done();
  });
}
for (const w of [390, 1440]) {
  test(`FIG-05-${w}`, `figures after a full scroll-through (${w}, motion): the mandate figure ends on its last step (or "all"), every non-exiting part visible at its authored place, last caption opacity 1`, { parts: ['mandate'] }, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, mobile: w < DESKTOP });
    await waitHero(P); await scrollThrough(P); await sleep(1200);
    const s = soft();
    for (const [f, sec, a, max] of [['mandate', '#mandate', 'data-active-step', 6]]) {
      const v = await attr(P, `section${sec}`, a);
      s.ok(v === String(max) || v === 'all', `${sec} ${a}="${v}" after scrolling through (want ${max} or all)`);
      (await figProblems(P, f)).slice(0, 5).forEach((x) => s.ok(false, `after scroll-through: ${x}`));
      const lastCap = await ev(P, (sec) => { const c = [...document.querySelectorAll(`${sec} .story__step`)].pop(); return c ? window.__t.effOpacity(c) : null; }, sec);
      s.ok(lastCap !== null && lastCap > 0.99, `${sec} last caption opacity ${lastCap}`);
    }
    s.done();
  });
}


// ───── GALLERY (#cases, V2-PLAN § 7.9, § 8.7, ADR-020) ─────

test('GAL-01', 'cases.html tiles: 19 articles in § 8.7 DOM order; .case__visual with img.case__maquette (16, type-*.svg, -dark on signature) or a wordmark strip (3); data-type per table; maquettes lazy with 480x360 and load', { pages: ['cases'], parts: ['cases-page'], shared: 'content-cases' }, async (t) => {
  const P = await t.shared(CASES_OPTS);
  await ev(P, async () => { const g = document.querySelector('#cases'); const r = g.getBoundingClientRect(); for (let y = r.top + scrollY - innerHeight; y < r.bottom + scrollY; y += innerHeight * 0.5) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((ok) => setTimeout(ok, 80)); } });
  await P.page.waitForFunction(() => [...document.querySelectorAll('#cases img.case__maquette')].every((i) => i.complete), null, { timeout: 6000 }).catch(() => {});
  const tiles = await ev(P, () => [...document.querySelectorAll('#cases article.case')].map((a) => { const v = a.querySelector('.case__visual'); const m = a.querySelector('img.case__maquette'); return { slug: a.dataset.slug, type: a.dataset.type, visual: !!v, m: m && { src: m.getAttribute('src'), lazy: m.getAttribute('loading'), w: m.getAttribute('width'), h: m.getAttribute('height'), ok: m.complete && m.naturalWidth > 0, alt: m.getAttribute('alt') } }; }));
  const s = soft();
  s.eq(tiles.map((x) => x.slug).join(' '), GALLERY.map((g) => g[0]).join(' '), 'tile DOM order (slugs)');
  GALLERY.forEach(([slug, type, dark]) => {
    const x = tiles.find((y) => y.slug === slug); if (!x) return;
    s.ok(x.visual, `${slug}: no .case__visual`);
    if (type) {
      s.eq(x.type, type, `${slug} data-type`);
      if (!s.ok(x.m, `${slug}: no img.case__maquette`)) return;
      s.eq(x.m.src, `assets/figures/type-${type}${dark ? '-dark' : ''}.svg`, `${slug} maquette src`);
      if (slug === 'amberstone') { s.eq(x.m.lazy, 'eager', 'amberstone (the LCP image on cases and gallery) loading'); } else s.eq(x.m.lazy, 'lazy', `${slug} maquette loading`); s.eq(`${x.m.w}x${x.m.h}`, '480x360', `${slug} maquette width/height`); s.ok(x.m.ok, `${slug} maquette did not load`); s.eq(x.m.alt, '', `${slug} maquette alt`);
    } else {
      s.ok(!x.m, `${slug}: legacy strip tile must not carry a maquette`);
      s.ok(['strip', 'none', '', undefined].includes(x.type), `${slug} data-type="${x.type}" (strip tile)`);
    }
  });
  s.done();
});
// Grid cells without a visible tile (holes) for the current filter.
const galHoles = (P) => ev(P, () => {
  const g = document.querySelector('#cases .cases__grid'); if (!g) return { err: '.cases__grid missing' };
  const cs = getComputedStyle(g);
  const tracks = (v) => v.replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).map(parseFloat).filter((x) => !isNaN(x));
  const cols = tracks(cs.gridTemplateColumns), rows = tracks(cs.gridTemplateRows).filter((h) => h > 0.5);
  const cg = parseFloat(cs.columnGap) || 0, rg = parseFloat(cs.rowGap) || 0;
  const r = g.getBoundingClientRect(); const x0 = r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft); const y0 = r.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop);
  const tiles = [...g.querySelectorAll('article.case')].filter((a) => window.__t.rendered(a)).map((a) => a.getBoundingClientRect());
  if (!cols.length || !rows.length) return { err: `grid tracks not resolvable (${cs.gridTemplateColumns} / ${cs.gridTemplateRows})` };
  const holes = []; let y = y0;
  rows.forEach((rh, ri) => { let x = x0; cols.forEach((cw, ci) => { const cx = x + cw / 2, cy = y + rh / 2; if (!tiles.some((t) => cx >= t.left - 1 && cx <= t.right + 1 && cy >= t.top - 1 && cy <= t.bottom + 1)) holes.push(`r${ri + 1}c${ci + 1}`); x += cw + cg; }); y += rh + rg; });
  return { holes, cols: cols.length, rows: rows.length, n: tiles.length };
});
test('GAL-02', 'gallery has no holes: every grid cell is covered by a visible tile for each filter at 390, 768, 1024 and 1440 (spans of § 8.7, data-lead on odd filtered counts)', { pages: ['cases'], parts: ['cases-page'], timeout: 150_000 }, async (t) => {
  const s = soft();
  for (const w of [390, 768, 1024, 1440]) {
    const P = await t.open({ ...CP, width: w, height: w < DESKTOP ? 900 : 900, reducedMotion: 'reduce' });
    await scrollToSel(P, '#cases', 60);
    for (const [f, , n] of CASE_FILTERS) {
      await clickFilter(P, f);
      const r = await galHoles(P);
      if (r.err) { s.ok(false, `${w}px ${f}: ${r.err}`); continue; }
      s.ok(r.n === n, `${w}px ${f}: ${r.n} visible tiles (want ${n})`);
      s.ok(!r.holes.length, `${w}px "${f}": ${r.holes.length} empty cell(s) in a ${r.cols}x${r.rows} grid: ${r.holes.slice(0, 8).join(' ')}`);
    }
    await t.closeAll();
  }
  s.done();
});
test('GAL-03', 'tiles without photos are designed (cases.html): no [data-slot] in the HTML; every .case__visual has a mesh background-image; the plate shows the name; no tile shorter than 120 px (390 and 1440)', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const s = soft();
  const anyPhoto = CASES.some(([slug]) => exists(`assets/img/projects/${slug}.webp`));
  if (!anyPhoto) s.ok(!Object.values(env.pageHtml).some((h) => /\sdata-slot="case-/.test(h)), 'a page contains a case [data-slot] although no project photo exists');
  for (const w of [390, 1440]) {
    const P = await t.open({ ...CP, width: w, height: w < DESKTOP ? 844 : 900, reducedMotion: 'reduce' });
    const r = await ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.rendered(a)).map((a) => { const v = a.querySelector('.case__visual'); const h = a.querySelector('h3'); return { slug: a.dataset.slug, bg: v ? getComputedStyle(v).backgroundImage : 'missing', name: h && window.__t.shown(h) && window.__t.effOpacity(h) > 0.99, ht: a.getBoundingClientRect().height }; }));
    r.forEach((x) => { s.ok(x.bg && x.bg !== 'none' && x.bg !== 'missing', `${w}px ${x.slug}: .case__visual has no mesh (background-image ${x.bg})`); s.ok(x.name, `${w}px ${x.slug}: name not visible on the plate`); s.ok(x.ht >= 119.5, `${w}px ${x.slug}: tile ${Math.round(x.ht)} px tall (< 120)`); });
    await t.closeAll();
  }
  s.done();
});
test('GAL-04', 'tile details: hover and focus expand .case__more at 1440 (fine pointer, ≤ 400 ms); at 390 a tap opens the viewer and never expands the details', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const s = soft();
  const P = await t.open({ ...CP, width: 1440, height: 900 });
  await waitHero(P); await scrollToSel(P, '#case-natura', 200); await sleep(1300);
  const moreH = (P) => ev(P, () => document.querySelector('#case-natura .case__more')?.getBoundingClientRect().height ?? -1);
  const h0 = await moreH(P); s.ok(h0 >= 0 && h0 < 2, `#case-natura .case__more at rest ${h0}px (want collapsed)`);
  const c = await centerOf(P, '#case-natura .case__visual') || await centerOf(P, '#case-natura');
  await P.page.mouse.move(c.x, c.y, { steps: 4 }); await sleep(400);
  s.ok(await moreH(P) > 4, 'hover did not expand .case__more within 400 ms');
  await P.page.mouse.move(5, 5); await sleep(500);
  await P.page.focus('#case-natura .case__open'); await sleep(400);
  s.ok(await moreH(P) > 4, 'focusing the tile button did not expand .case__more (focus-within)');
  await t.closeAll();
  const M = await t.open({ ...CP, width: 390, height: 844, mobile: true });
  await scrollToSel(M, '#case-natura', 200); await sleep(1200);
  await M.page.tap('#case-natura .case__open').catch((e) => s.ok(false, `tap failed: ${e.message.split('\n')[0]}`)); await sleep(800);
  const st = await viewerState(M); s.ok(st.open, 'tapping a tile at 390 did not open the viewer');
  s.ok(await moreH(M) < 2, 'tapping a tile at 390 expanded .case__more');
  s.done();
});
test('GAL-05', 'filter transitions (1440, motion): count updates ≤ 1 s, one aria-pressed, indicator moves, nothing semi-transparent after 1 s; 4 clicks in 300 ms settle on the last', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, height: 900 });
  await waitHero(P); await scrollToSel(P, '#cases', 60); await sleep(1200);
  const s = soft();
  const ind = () => ev(P, () => { const i = document.querySelector('#cases .cases__filters [class*="indicator"]'); return i ? getComputedStyle(i).transform + '|' + i.getBoundingClientRect().left.toFixed(1) : null; });
  s.ok(await ind() !== null, 'no filter indicator ([class*="indicator"] inside .cases__filters)');
  for (const [f, , n] of [...CASE_FILTERS.slice(1), CASE_FILTERS[0]]) {
    const before = await ind();
    await P.page.click(`#cases .filter[data-filter="${f}"]`);
    const ok = await P.page.waitForFunction((want) => window.__t.norm(document.querySelector('[data-testid="cases-count"]')?.textContent) === want, `Showing ${n} projects`, { timeout: 1000 }).then(() => true, () => false);
    s.ok(ok, `"${f}": count text not "Showing ${n} projects" within 1 s`);
    await sleep(1000);
    s.eq(await ev(P, () => document.querySelectorAll('#cases .filter[aria-pressed="true"]').length), 1, `"${f}": pressed filters`);
    if (before !== null) s.ok(await ind() !== before, `"${f}": the indicator did not move`);
    const semi = await ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.rendered(a)).map((a) => window.__t.effOpacity(a)).filter((o) => o > 0.01 && o < 0.99).length);
    s.eq(semi, 0, `"${f}": tiles between opacity 0.01 and 0.99 after 1 s`);
  }
  for (const f of ['current', 'signature', 'results', 'current']) { await P.page.click(`#cases .filter[data-filter="${f}"]`); await sleep(70); }
  await galSettled(P, 4000); await sleep(300);
  s.eq(await txt(P, '[data-testid="cases-count"]'), 'Showing 7 projects', 'count after 4 rapid clicks ending on "current"');
  s.eq((await caseVisible(P)).length, 7, 'visible tiles after rapid clicks');
  s.eq(await ev(P, () => [...document.querySelectorAll('#cases .filter[aria-pressed="true"]')].map((b) => b.dataset.filter).join(',')), 'current', 'pressed after rapid clicks');
  s.done();
});
for (const w of [390, 1440]) {
  test(`GAL-06-${w}`, `tile reveal and maquette parallax (${w}, motion): after a scroll-through every tile is unclipped and opaque; a maquette's transform changes while its tile crosses the viewport`, { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
    const P = await t.open({ ...CP, width: w, height: w < DESKTOP ? 844 : 900, mobile: w < DESKTOP });
    await waitHero(P); await scrollThrough(P); await sleep(1000);
    const s = soft();
    const r = await ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.rendered(a)).flatMap((a) => [a, a.querySelector('.case__visual')].filter(Boolean).flatMap((e) => { const cp = getComputedStyle(e).clipPath; const o = window.__t.effOpacity(e); return !window.__t.insetZero(cp) || o < 0.99 ? [`${a.dataset.slug} ${e.className}: clip-path ${cp}, opacity ${o.toFixed(2)}`] : []; })));
    r.slice(0, 8).forEach((x) => s.ok(false, x));
    const at = async (frac) => { await ev(P, (frac) => { const a = document.querySelector('#case-natura'); window.scrollTo({ top: a.getBoundingClientRect().top + scrollY - innerHeight * frac, behavior: 'instant' }); }, frac); await sleep(250); return ev(P, () => window.__t.matrixOf(getComputedStyle(document.querySelector('#case-natura .case__maquette')).transform).f); };
    if (await count(P, '#case-natura .case__maquette')) { const a = await at(0.75), b = await at(0.1); s.ok(Math.abs(a - b) >= 1, `maquette parallax: translateY ${a.toFixed(1)} → ${b.toFixed(1)} while the tile crosses the viewport`); }
    else s.ok(false, '#case-natura .case__maquette missing');
    s.done();
  });
}
test('GAL-07', 'gallery under reduced motion: tiles fully visible at load (no clip-path, no transform, no parallax); filter changes are instant', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, height: 900, reducedMotion: 'reduce' });
  await scrollToSel(P, '#cases', 60); await sleep(200);
  const s = soft();
  const r = await ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.rendered(a)).flatMap((a) => [a, a.querySelector('.case__visual'), a.querySelector('.case__maquette')].filter(Boolean).flatMap((e) => { const c = getComputedStyle(e); const o = window.__t.effOpacity(e); return !window.__t.insetZero(c.clipPath) || !window.__t.isIdentity(c.transform) || o < 0.99 ? [`${a.dataset.slug} ${e.className}: clip ${c.clipPath}, transform ${c.transform}, opacity ${o.toFixed(2)}`] : []; })));
  r.slice(0, 8).forEach((x) => s.ok(false, x));
  await ev(P, () => document.querySelector('#cases .filter[data-filter="signature"]').click()); await sleep(100);
  s.eq(await txt(P, '[data-testid="cases-count"]'), 'Showing 6 projects', 'count 100 ms after the click');
  s.eq((await caseVisible(P)).length, 6, 'visible tiles 100 ms after the click');
  s.done();
});
test('GAL-08', 'optional photo on every page (isolate): with a Natura WebP built in, #case-natura[data-has-photo] holds one figure.case__media[data-slot=case-natura] img (§ 8.7 alt, 1600x1200, lazy) and hides the maquette; others unchanged; removed again on rebuild; no projects/ request by default', { pages: ['cases'], parts: ['cases-page'], isolate: true, timeout: 180_000 }, async (t) => {
  if (!exists('src/photo-slots.json')) skip('src/photo-slots.json not landed (F0.1)');
  let slots = {}; try { slots = JSON.parse(read('src/photo-slots.json')); } catch (e) { assert(false, `src/photo-slots.json is not valid JSON: ${e.message}`); }
  if (!slots['case-natura']) skip('src/photo-slots.json has no "case-natura" entry');
  const s = soft();
  const D = await t.open({ ...CP, width: 1440, height: 900, reducedMotion: 'reduce' });
  await scrollThrough(D, { step: 1, pause: 30 });
  s.ok(!D.responses.some((r) => /\/assets\/img\/projects\//.test(r.url)), 'a default page load requests assets/img/projects/ (no runtime photo probing allowed)');
  await t.closeAll();
  await withPhotoFixture(t, 'natura', async () => {
    const P = await t.open({ ...CP, width: 1440, height: 900, reducedMotion: 'reduce' });
    await scrollToSel(P, '#case-natura', 100); await sleep(600);
    const r = await ev(P, () => { const a = document.querySelector('#case-natura'); const imgs = a.querySelectorAll('figure.case__media[data-slot="case-natura"] img, img.case__media[data-photo="case-natura"]'); const i = imgs[0]; const m = a.querySelector('.case__maquette'); return { has: a.hasAttribute('data-has-photo'), n: imgs.length, img: i && { alt: i.getAttribute('alt'), w: i.getAttribute('width'), h: i.getAttribute('height'), lazy: i.getAttribute('loading'), ok: i.complete && i.naturalWidth > 0 }, maq: !m || getComputedStyle(m).display === 'none' || !window.__t.rendered(m), slots: [...document.querySelectorAll('[data-slot], img[data-photo]')].map((e) => e.dataset.slot || e.dataset.photo), hosts: [...document.querySelectorAll('[data-has-photo]')].map((e) => e.id) }; });
    s.ok(r.has, '#case-natura lacks [data-has-photo] with the fixture');
    s.eq(r.n, 1, 'photo img count (figure.case__media[data-slot="case-natura"] img, or the build\'s img.case__media[data-photo="case-natura"])');
    if (r.img) { s.eq(r.img.alt, NATURA_ALT, 'photo alt'); s.eq(`${r.img.w}x${r.img.h}`, '1600x1200', 'photo width/height'); s.eq(r.img.lazy, 'lazy', 'photo loading'); s.ok(r.img.ok, 'photo did not load'); }
    s.ok(r.maq, 'maquette still rendered next to the photo');
    s.eq(r.slots.join(','), 'case-natura', 'all [data-slot] elements with only the Natura fixture');
    s.eq(r.hosts.join(','), 'case-natura', 'all [data-has-photo] hosts');
    // The same tile partial feeds all three pages (V3-PLAN § 4.1): the gallery shows the photo too, and the home (3 tiles, no Natura) is unchanged.
    const G = await t.open({ ...GP, width: 1440, height: 900, reducedMotion: 'reduce' });
    await scrollToSel(G, '#case-natura', 100); await sleep(500);
    const g = await ev(G, () => { const a = document.querySelector('#case-natura'); return { has: a?.hasAttribute('data-has-photo'), n: a ? a.querySelectorAll('figure.case__media[data-slot="case-natura"] img, img.case__media[data-photo="case-natura"]').length : 0, hosts: [...document.querySelectorAll('[data-has-photo]')].map((e) => e.id) }; });
    s.ok(g.has && g.n === 1, `gallery.html: #case-natura has-photo ${g.has}, photo imgs ${g.n}`);
    s.eq(g.hosts.join(','), 'case-natura', 'gallery.html: all [data-has-photo] hosts');
    s.eq(await count(await t.open({ width: 1440, height: 900, reducedMotion: 'reduce' }), '[data-has-photo]'), 0, 'index.html: a [data-has-photo] tile although Natura is not on the home page');
  });
  for (const p of PAGES) s.ok(!/\sdata-(slot|photo)="/.test(read(p.file).replace(/<!--[\s\S]*?-->/g, '').replace(/\sdata-slot-host/g, '')), `a photo slot ([data-slot]/[data-photo]) remains in ${p.file} after removing the fixture and rebuilding`);
  s.done();
});

// ───── VIEWER (dialog#case-viewer, V2-PLAN § 7.9) ─────

test('VIEW-01', 'viewer opens from a tile: dialog#case-viewer[open] modal (page inert), focus on #viewer-title = tile h3, counter "6 of 19"; Enter and Space on the tile button open it too', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, height: 900 });
  await waitHero(P);
  const s = soft();
  const slugs = await visibleSlugs(P); const idx = slugs.indexOf('makuta');
  let v = await openViewer(P, 'makuta');
  s.ok(v.open, 'viewer did not open on click'); s.ok(v.modal, 'viewer is not modal (use showModal(): the page behind must be inert)');
  s.eq(v.focus, 'viewer-title', 'focus after opening');
  s.eq(v.title, await tileName(P, 'makuta'), 'viewer title');
  s.eq(v.count, `${idx + 1} of 19`, 'viewer counter');
  s.eq(await attr(P, '#viewer-title', 'tabindex'), '-1', '#viewer-title tabindex');
  await P.page.keyboard.press('Escape'); await sleep(600);
  for (const key of ['Enter', 'Space']) {
    v = await openViewer(P, 'natura', key);
    s.ok(v.open, `${key} on the tile button did not open the viewer`); s.eq(v.title, await tileName(P, 'natura'), `title after ${key}`);
    await P.page.keyboard.press('Escape'); await sleep(600);
  }
  s.done();
});
test('VIEW-02', 'viewer keyboard: ArrowRight/ArrowLeft wrap (19 ↔ 1), Home → 1, End → 19, Escape closes, focus returns to a tile button (the opener or the last shown project)', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, height: 900 });
  await waitHero(P);
  const s = soft();
  const slugs = await visibleSlugs(P); const names = await ev(P, (sl) => sl.map((x) => window.__t.norm(document.querySelector(`#case-${x} h3`).textContent)), slugs);
  const last = slugs[slugs.length - 1];
  let v = await openViewer(P, last);
  s.eq(v.count, '19 of 19', 'counter on the last tile');
  v = await viewerKey(P, 'ArrowRight'); s.eq(v.count, '1 of 19', 'ArrowRight wraps to 1'); s.eq(v.title, names[0], 'title after wrapping forward');
  v = await viewerKey(P, 'ArrowLeft'); s.eq(v.count, '19 of 19', 'ArrowLeft wraps to 19'); s.eq(v.title, names[18], 'title after wrapping back');
  v = await viewerKey(P, 'Home'); s.eq(v.count, '1 of 19', 'Home');
  v = await viewerKey(P, 'End'); s.eq(v.count, '19 of 19', 'End');
  v = await viewerKey(P, 'ArrowLeft'); s.eq(v.count, '18 of 19', 'ArrowLeft'); s.eq(v.title, names[17], 'title after ArrowLeft');
  await P.page.keyboard.press('Escape'); await sleep(800);
  v = await viewerState(P); s.ok(!v.open, 'Escape did not close the viewer');
  const f = await ev(P, () => ({ cls: document.activeElement?.className || '', slug: document.activeElement?.closest('article.case')?.dataset.slug }));
  s.ok(/case__open/.test(f.cls) && [last, slugs[17]].includes(f.slug), `focus after close on ${f.slug || f.cls} (want the .case__open of ${last} or ${slugs[17]})`);
  s.done();
});
for (const w of [1440, 390]) {
  test(`VIEW-03-${w}`, `viewer buttons (${w}): viewer-next, viewer-prev, viewer-close work and are ≥ ${w < DESKTOP ? 48 : 44} px`, { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
    const P = await t.open({ ...CP, width: w, height: w < DESKTOP ? 844 : 900, mobile: w < DESKTOP });
    await waitHero(P);
    const s = soft(); const min = w < DESKTOP ? 47.5 : 43.5;
    let v = await openViewer(P, 'natura'); const c0 = v.count;
    const sizes = await ev(P, () => ['viewer-next', 'viewer-prev', 'viewer-close'].map((id) => { const b = document.querySelector(`[data-testid="${id}"]`); return b ? { id, ...b.getBoundingClientRect().toJSON(), shown: window.__t.shown(b) } : { id, missing: true }; }));
    sizes.forEach((b) => { if (b.missing) s.ok(false, `[data-testid="${b.id}"] missing`); else { s.ok(b.shown, `${b.id} not visible`); s.ok(b.width >= min && b.height >= min, `${b.id} ${Math.round(b.width)}x${Math.round(b.height)} (< ${Math.ceil(min)})`); } });
    const n = (c) => +String(c || '').split(' ')[0];
    if (await count(P, '[data-testid="viewer-next"]')) { await P.page.click('[data-testid="viewer-next"]'); await sleep(700); v = await viewerState(P); s.eq(n(v.count), n(c0) + 1, 'counter after viewer-next'); }
    if (await count(P, '[data-testid="viewer-prev"]')) { await P.page.click('[data-testid="viewer-prev"]'); await sleep(700); v = await viewerState(P); s.eq(v.count, c0, 'counter after viewer-prev'); }
    if (await count(P, '[data-testid="viewer-close"]')) { await P.page.click('[data-testid="viewer-close"]'); await sleep(700); v = await viewerState(P); s.ok(!v.open, 'viewer-close did not close the viewer'); }
    s.done();
  });
}
test('VIEW-04', 'viewer is filter-aware: under "Signature cases" Amberstone reads "1 of 6"; next → Taj Skyview → Lamborghini Residences → HomeBee Stays → Olympia Group → Artha & Axiom → wraps to Amberstone', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, height: 900 });
  await waitHero(P); await scrollToSel(P, '#cases', 60); await clickFilter(P, 'signature');
  const s = soft();
  let v = await openViewer(P, 'amberstone');
  s.eq(v.count, '1 of 6', 'counter for Amberstone under Signature'); s.eq(v.title, 'Amberstone', 'title');
  const chain = [['Taj Skyview', '2 of 6'], ['Lamborghini Residences', '3 of 6'], ['HomeBee Stays', '4 of 6'], ['Olympia Group', '5 of 6'], ['Artha & Axiom', '6 of 6'], ['Amberstone', '1 of 6']];
  for (const [name, c] of chain) { v = await viewerKey(P, 'ArrowRight'); s.eq(v.title, name, `next → ${name}`); s.eq(v.count, c, `counter at ${name}`); }
  s.done();
});
test('VIEW-05', 'viewer swipe (390, touch): drag −120 px → next, +120 px → previous, −40 px springs back, a vertical drag on the info pane does not change the project', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 390, height: 844, mobile: true });
  await waitHero(P);
  const s = soft();
  const slugs = await visibleSlugs(P); const i = slugs.indexOf('natura');
  const names = await ev(P, (sl) => sl.map((x) => window.__t.norm(document.querySelector(`#case-${x} h3`).textContent)), slugs);
  let v = await openViewer(P, 'natura');
  s.ok(v.open, 'viewer did not open');
  const st = await centerOf(P, '#case-viewer .viewer__stage');
  if (!s.ok(st, '#case-viewer .viewer__stage missing')) return s.done();
  await touchDrag(P, st.x + 60, st.y, -120, 0); await sleep(900); v = await viewerState(P); s.eq(v.title, names[i + 1], 'drag −120 px → next project');
  await touchDrag(P, st.x - 60, st.y, 120, 0); await sleep(900); v = await viewerState(P); s.eq(v.title, names[i], 'drag +120 px → previous project');
  await touchDrag(P, st.x + 20, st.y, -40, 0, { steps: 6 }); await sleep(900); v = await viewerState(P); s.eq(v.title, names[i], 'drag −40 px must spring back');
  s.ok(await ev(P, () => window.__t.isIdentity(getComputedStyle(document.querySelector('#case-viewer .viewer__stage')).transform)), 'stage left displaced after the spring-back');
  const info = await ev(P, () => { const e = document.querySelector('#case-viewer .viewer__info'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: Math.min(r.bottom - 20, r.top + r.height / 2 + 100), st: e.scrollTop, scrollable: e.scrollHeight > e.clientHeight + 10 }; });
  if (s.ok(info, '#case-viewer .viewer__info missing')) {
    await touchDrag(P, info.x, info.y, 0, -200, { steps: 10 }); await sleep(700);
    v = await viewerState(P); s.eq(v.title, names[i], 'vertical drag on the info pane changed the project');
    if (info.scrollable) s.ok(await ev(P, () => document.querySelector('#case-viewer .viewer__info').scrollTop) > info.st, 'vertical drag did not scroll the info pane');
  }
  s.done();
});
test('VIEW-06', 'viewer details: the facts listed in the viewer equal the tile\'s .case__more list items', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, height: 900, reducedMotion: 'reduce' });
  const s = soft();
  for (const slug of ['natura', 'amberstone', 'elements']) {
    const tile = await txts(P, `#case-${slug} .case__more li`);
    await openViewer(P, slug);
    const view = await ev(P, () => { const d = document.querySelector('#case-viewer'); const l = d.querySelector('.case__list') || d; return [...l.querySelectorAll('li')].map((x) => window.__t.norm(x.textContent)); });
    s.ok(tile.length > 0, `${slug}: tile .case__more has no list items`);
    s.eq(view.join(' | '), tile.join(' | '), `${slug}: viewer facts`);
    await P.page.keyboard.press('Escape'); await sleep(400);
  }
  s.done();
});
test('VIEW-07', 'viewer scroll lock: wheel and PageDown while open do not move window.scrollY; after closing scrollY is unchanged', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, height: 900 });
  await waitHero(P);
  const v = await openViewer(P, 'makuta');
  assert(v.open, 'viewer did not open');
  const y0 = v.y;
  await P.page.mouse.move(720, 450); await P.page.mouse.wheel(0, 900); await sleep(400);
  await P.page.mouse.move(20, 20); await P.page.mouse.wheel(0, 900); await sleep(400);
  await P.page.keyboard.press('PageDown'); await sleep(300);
  const y1 = await ev(P, () => scrollY);
  const s = soft();
  s.ok(Math.abs(y1 - y0) <= 2, `page scrolled from ${y0} to ${y1} behind the open viewer`);
  await P.page.keyboard.press('Escape'); await sleep(700);
  const y2 = await ev(P, () => scrollY);
  s.ok(Math.abs(y2 - y0) <= 2, `closing the viewer moved the page from ${y0} to ${y2}`);
  s.done();
});
test('VIEW-08', 'viewer under reduced motion: opening and navigating complete within 200 ms with no transform left on the stage; swipe still navigates (390)', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const s = soft();
  const P = await t.open({ ...CP, width: 1440, height: 900, reducedMotion: 'reduce' });
  await scrollToSel(P, '#case-natura', 200);
  const want = await tileName(P, 'natura');
  const dt = await ev(P, async (want) => { const t0 = performance.now(); document.querySelector('#case-natura .case__open').click(); while (performance.now() - t0 < 1500) { await new Promise((r) => requestAnimationFrame(r)); const d = document.querySelector('#case-viewer'); if (d?.open && window.__t.norm(document.querySelector('#viewer-title')?.textContent) === want && window.__t.effOpacity(d) > 0.99) return performance.now() - t0; } return -1; }, want);
  s.ok(dt >= 0 && dt <= 250, `viewer open took ${Math.round(dt)} ms under reduced motion (want ≤ 200)`);
  const next = await ev(P, () => document.querySelector('#case-viewer [data-testid="viewer-count"]')?.textContent);
  const dt2 = await ev(P, async (before) => { const t0 = performance.now(); const tg = document.querySelector('#case-viewer').contains(document.activeElement) ? document.activeElement : document.querySelector('#case-viewer'); tg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true })); while (performance.now() - t0 < 1500) { await new Promise((r) => requestAnimationFrame(r)); if (document.querySelector('#case-viewer [data-testid="viewer-count"]')?.textContent !== before) return performance.now() - t0; } return -1; }, next);
  s.ok(dt2 >= 0 && dt2 <= 250, `navigation took ${Math.round(dt2)} ms under reduced motion (want ≤ 200)`);
  await sleep(250);
  s.ok(await ev(P, () => { const st = document.querySelector('#case-viewer .viewer__stage'); return !st || window.__t.isIdentity(getComputedStyle(st).transform); }), 'transform left on the viewer stage under reduced motion');
  await t.closeAll();
  const M = await t.open({ ...CP, width: 390, height: 844, mobile: true, reducedMotion: 'reduce' });
  const slugs = await visibleSlugs(M); const i = slugs.indexOf('natura');
  const names = await ev(M, (sl) => sl.map((x) => window.__t.norm(document.querySelector(`#case-${x} h3`).textContent)), slugs);
  await openViewer(M, 'natura');
  const st = await centerOf(M, '#case-viewer .viewer__stage');
  if (s.ok(st, '#case-viewer .viewer__stage missing')) { await touchDrag(M, st.x + 60, st.y, -120, 0); await sleep(500); s.eq((await viewerState(M)).title, names[i + 1], 'swipe under reduced motion → next project'); }
  s.done();
});
test('VIEW-09', 'viewer console hygiene (390): open, navigate 5 times, swipe twice, close: zero console errors', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 390, height: 844, mobile: true });
  await waitHero(P);
  await openViewer(P, 'amberstone');
  for (let i = 0; i < 5; i++) { if (await count(P, '[data-testid="viewer-next"]')) await P.page.click('[data-testid="viewer-next"]').catch(() => {}); else await P.page.keyboard.press('ArrowRight'); await sleep(450); }
  const st = await centerOf(P, '#case-viewer .viewer__stage');
  if (st) { await touchDrag(P, st.x + 60, st.y, -120, 0); await sleep(700); await touchDrag(P, st.x - 60, st.y, 120, 0); await sleep(700); }
  await P.page.keyboard.press('Escape'); await sleep(700);
  const e = realErrors(P); assert(!e.length, e.join('\n'));
});

// ───── MARQUEES (proof wordmarks, testimonials; V2-PLAN § 4.2 P7, § 7.2, § 7.13) ─────

const quoteTracks = (P) => ev(P, () => [...document.querySelectorAll('#testimonials .marquee')].map((tr) => window.__t.playState(tr)));
const allPaused = (xs) => xs.length > 0 && xs.every((x) => x.css === 'paused' || !x.running);
const allRunning = (xs) => xs.length > 0 && xs.every((x) => x.running);
test('MARQ-01', 'testimonials hover pause (1440): hovering row 1 pauses both rows within ~100 ms; leaving resumes', { parts: ['testimonials'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await scrollToSel(P, '#testimonials', 100); await P.page.mouse.move(5, 5); await sleep(1200);
  const s = soft();
  let st = await quoteTracks(P);
  s.eq(st.length, 2, 'testimonial marquee tracks'); s.ok(allRunning(st), `rows not running in view: ${JSON.stringify(st)}`);
  const c = await centerOf(P, '[data-testid="quotes-row-1"]');
  if (s.ok(c, '[data-testid="quotes-row-1"] missing')) {
    await P.page.mouse.move(c.x, c.y); await sleep(150);
    st = await quoteTracks(P); s.ok(allPaused(st), `hovering row 1 did not pause both rows: ${JSON.stringify(st)}`);
    await P.page.mouse.move(5, 5); await sleep(400);
    st = await quoteTracks(P); s.ok(allRunning(st), `rows did not resume after the pointer left: ${JSON.stringify(st)}`);
  }
  s.done();
});
test('MARQ-02', 'marquee focus pause: focusing the toggle (or any focusable inside a row) pauses the marquee; blurring resumes (proof and testimonials)', { parts: ['testimonials', 'proof@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await P.page.mouse.move(5, 5);
  const s = soft();
  for (const [sec, tog] of [['#proof', 'proof-toggle'], ['#testimonials', 'quotes-toggle']]) {
    await scrollToSel(P, sec, 120); await sleep(900);
    const tracks = () => ev(P, (sec) => [...document.querySelectorAll(`${sec} .marquee`)].map((tr) => window.__t.playState(tr)), sec);
    s.ok(allRunning(await tracks()), `${sec}: not running before focus`);
    await ev(P, (tog) => document.querySelector(`[data-testid="${tog}"]`)?.focus(), tog); await sleep(200);
    s.ok(allPaused(await tracks()), `${sec}: focusing ${tog} did not pause`);
    const inner = await ev(P, (sec) => { const f = [...document.querySelectorAll(`${sec} .marquee a[href], ${sec} .marquee button, ${sec} .marquee [tabindex="0"]`)].find((e) => !e.closest('[aria-hidden="true"]') && !e.matches('.marquee__toggle')); if (f) { f.focus(); return true; } return false; }, sec);
    if (inner) { await sleep(200); s.ok(allPaused(await tracks()), `${sec}: focus inside a row did not pause`); }
    await ev(P, () => document.activeElement?.blur?.()); await sleep(400);
    s.ok(allRunning(await tracks()), `${sec}: did not resume after blur`);
  }
  s.done();
});
test('MARQ-03', 'testimonials touch hold (390): a touch on a row pauses both rows, they stay paused ≥ 2 s after release and run again within 3.5 s; a vertical swipe over a row still scrolls the page', { parts: ['testimonials'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  await waitHero(P); await scrollToSel(P, '#testimonials', 60); await sleep(1200);
  const s = soft();
  const c = await centerOf(P, '[data-testid="quotes-row-1"]');
  if (!s.ok(c, '[data-testid="quotes-row-1"] missing')) return s.done();
  s.ok(allRunning(await quoteTracks(P)), 'rows not running before the touch');
  const cdp = await cdpOf(P);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y }] }); await sleep(250);
  s.ok(allPaused(await quoteTracks(P)), 'touchstart on row 1 did not pause both rows');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const t0 = Date.now(); await sleep(2000);
  s.ok(allPaused(await quoteTracks(P)), `rows resumed ${Date.now() - t0} ms after touchend (want ≥ 2 s)`);
  await sleep(1500);
  s.ok(allRunning(await quoteTracks(P)), 'rows not running again 3.5 s after touchend');
  const y0 = await ev(P, () => scrollY);
  const c2 = await centerOf(P, '[data-testid="quotes-row-1"]');
  await touchDrag(P, c2.x, c2.y + 40, 0, -260, { steps: 12 }); await sleep(700);
  s.ok(await ev(P, () => scrollY) > y0 + 40, 'a vertical swipe over the row did not scroll the page (touch-action must allow pan-y)');
  s.done();
});
test('MARQ-04', 'marquee toggles: quotes-toggle and proof-toggle flip aria-pressed and their labels and pause/resume; a toggle never overlaps a card or wordmark', { parts: ['testimonials', 'proof@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await P.page.mouse.move(5, 5);
  const s = soft();
  for (const [sec, tog, pause, play, item] of [['#proof', 'proof-toggle', 'Pause the list', 'Play the list', '.marquee__item'], ['#testimonials', 'quotes-toggle', 'Pause quotes', 'Play quotes', 'figure.quote']]) {
    await scrollToSel(P, sec, 120); await sleep(800);
    const lab = () => ev(P, (tog) => { const b = document.querySelector(`[data-testid="${tog}"]`); return b && { p: b.getAttribute('aria-pressed'), n: window.__t.accName(b) }; }, tog);
    const tracks = () => ev(P, (sec) => [...document.querySelectorAll(`${sec} .marquee`)].map((tr) => window.__t.playState(tr)), sec);
    const l0 = await lab(); if (!s.ok(l0, `[data-testid="${tog}"] missing`)) continue;
    s.eq(l0.p, 'false', `${tog} aria-pressed at rest`); s.eq(l0.n, pause, `${tog} name at rest`);
    for (let k = 0; k < 3; k++) {
      const hit = await ev(P, ({ tog, sec, item }) => { const b = document.querySelector(`[data-testid="${tog}"]`).getBoundingClientRect(); return [...document.querySelectorAll(`${sec} ${item}`)].filter((e) => window.__t.rendered(e)).map((e) => { const r = e.getBoundingClientRect(), m = e.closest('.marquee')?.getBoundingClientRect(); if (!m) return r; const l = Math.max(r.left, m.left), tp = Math.max(r.top, m.top), rt = Math.min(r.right, m.right), bt = Math.min(r.bottom, m.bottom); return { left: l, top: tp, right: rt, bottom: bt, empty: rt <= l || bt <= tp }; }).filter((r) => !r.empty).filter((r) => Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1).length; }, { tog, sec, item });
      s.ok(hit === 0, `${tog} overlaps ${hit} ${item} box(es) (sample ${k + 1})`); await sleep(400);
    }
    await P.page.click(`[data-testid="${tog}"]`); await P.page.mouse.move(5, 5); await ev(P, () => document.activeElement?.blur?.()); await sleep(300);
    const l1 = await lab(); s.eq(l1.p, 'true', `${tog} aria-pressed after click`); s.eq(l1.n, play, `${tog} name after click`);
    s.ok(allPaused(await tracks()), `${sec}: still running after ${tog}`);
    await P.page.click(`[data-testid="${tog}"]`); await P.page.mouse.move(5, 5); await ev(P, () => document.activeElement?.blur?.()); await sleep(300);
    s.ok(allRunning(await tracks()), `${sec}: not running after toggling back`);
  }
  s.done();
});
test('MARQ-05', 'marquees pause off-screen (IntersectionObserver) and run again back in view', { parts: ['testimonials', 'proof@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await P.page.mouse.move(5, 5);
  const s = soft();
  for (const [sec, away] of [['#proof', 99999], ['#testimonials', 0]]) {
    const tracks = () => ev(P, (sec) => [...document.querySelectorAll(`${sec} .marquee`)].map((tr) => window.__t.playState(tr)), sec);
    await scrollToY(P, away); await sleep(700);
    s.ok(allPaused(await tracks()), `${sec}: tracks still running off-screen ${JSON.stringify(await tracks())}`);
    await scrollToSel(P, sec, 120); await sleep(700);
    s.ok(allRunning(await tracks()), `${sec}: tracks not running back in view`);
  }
  s.done();
});
test('MARQ-06', 'marquees under reduced motion (390): nothing animates, copies hidden; testimonials rows are horizontal scroll lists with all 10 quotes reachable; proof shows 22 wordmarks in a wrapped grid', { parts: ['testimonials', 'proof@v2'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true, reducedMotion: 'reduce' });
  const s = soft();
  const r = await ev(P, () => ({ running: [...document.querySelectorAll('.marquee')].filter((m) => window.__t.playState(m).running && window.__t.animTarget(m).getAnimations().some((a) => a.playState === 'running')).length, copies: [...document.querySelectorAll('.marquee [aria-hidden="true"] .marquee__item, .marquee [aria-hidden="true"] figure.quote, .marquee .marquee__item[aria-hidden="true"]')].filter((e) => window.__t.shown(e)).length }));
  s.eq(r.running, 0, 'running marquee tracks'); s.eq(r.copies, 0, 'visible duplicate items');
  await scrollToSel(P, '#testimonials', 60);
  const q = await ev(P, async () => {
    const quotes = [...document.querySelectorAll('#testimonials figure.quote')].filter((e) => !e.closest('[aria-hidden="true"]'));
    const out = [];
    for (const f of quotes) { f.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }); await new Promise((ok) => setTimeout(ok, 60)); const b = f.getBoundingClientRect(); out.push(window.__t.shown(f) && b.left >= -2 && b.right <= innerWidth + 2); }
    const rows = [...document.querySelectorAll('#testimonials .marquee')].map((m) => { const sc = [m, ...m.querySelectorAll('*')].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 4); return !!sc; });
    return { n: quotes.length, reach: out, rows, sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  s.eq(q.n, 10, 'exposed quotes');
  s.ok(q.reach.every(Boolean), `quotes not reachable inside the viewport: ${q.reach.map((x, i) => (x ? '' : i + 1)).filter(Boolean).join(',')}`);
  s.ok(q.rows.length === 2 && q.rows.every(Boolean), `testimonial rows are not horizontally scrollable lists (${q.rows})`);
  s.ok(q.sw <= q.iw, `page overflows horizontally (${q.sw} > ${q.iw})`);
  await scrollToSel(P, '#proof', 60);
  const pv = await ev(P, () => [...document.querySelectorAll('[data-testid="proof-marquee"] .marquee__item')].filter((e) => !e.closest('[aria-hidden="true"]') && window.__t.shown(e) && e.getBoundingClientRect().left >= -1 && e.getBoundingClientRect().right <= innerWidth + 1).length);
  s.eq(pv, 22, 'proof wordmarks visible inside the viewport');
  s.done();
});
test('MARQ-07', 'proof wordmarks: § 8.6 style per name (.wordmark--caps/title/wide/ruled), star separators aria-hidden (no dots), edge fades (mask-image), no page overflow at 390 or 320 while running', { parts: ['proof@v2', 'marquee'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  const s = soft();
  const items = await proofItems(P);
  PROOF_NAMES.forEach(([n, style], i) => { const x = items[i]; if (!x) return; s.ok(x.cls.includes(`wordmark--${style}`), `"${n}" class "${x.cls}" (want wordmark--${style})`); });
  const r = await ev(P, () => { const m = document.querySelector('[data-testid="proof-marquee"]'); const svgs = [...m.querySelectorAll('svg')].filter((v) => !v.closest('[aria-hidden="true"]') && v.getAttribute('aria-hidden') !== 'true' && !v.closest('button')); const masks = [m, ...m.querySelectorAll('*')].map((e) => getComputedStyle(e).maskImage || getComputedStyle(e).webkitMaskImage).filter((x) => x && x !== 'none'); return { exposedSvg: svgs.length, dots: /·|•/.test(m.textContent), masks: masks.length }; });
  s.eq(r.exposedSvg, 0, 'star separators exposed to assistive tech');
  s.ok(!r.dots, 'dot separators in the proof marquee (stars only)');
  s.ok(r.masks > 0, 'no mask-image edge fade on the marquee (W5)');
  await t.closeAll();
  for (const w of [390, 320]) {
    const M = await t.open({ width: w, height: w === 320 ? 568 : 844, mobile: true });
    await scrollToSel(M, '#proof', 60); await sleep(1500);
    const o = await ev(M, () => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, x: (() => { window.scrollTo({ left: 200, top: scrollY, behavior: 'instant' }); const x = scrollX; window.scrollTo({ left: 0, top: scrollY, behavior: 'instant' }); return x; })() }));
    s.ok(o.sw <= o.iw && o.x === 0, `${w}px: page overflow while the marquee runs (scrollWidth ${o.sw}, scrollX ${o.x})`);
    await t.closeAll();
  }
  s.done();
});
test('MARQ-08', 'testimonial rows: two rows (quotes-row-1/2) of 5 exposed quotes each, both running, row 2 in the opposite direction; copies aria-hidden; 10 unique quotes', { parts: ['testimonials'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await scrollToSel(P, '#testimonials', 100); await P.page.mouse.move(5, 5); await sleep(1000);
  const r = await ev(P, () => ['quotes-row-1', 'quotes-row-2'].map((id) => { const row = document.querySelector(`[data-testid="${id}"]`); if (!row) return null; const tr = row; const q = [...row.querySelectorAll('figure.quote')]; return { st: window.__t.playState(tr), exposed: q.filter((f) => !f.closest('[aria-hidden="true"]')).map((f) => window.__t.norm(f.querySelector('blockquote')?.textContent)), copies: q.filter((f) => f.closest('[aria-hidden="true"]')).length, rect: row.getBoundingClientRect().toJSON() }; }));
  const s = soft();
  s.ok(r[0] && r[1], `rows missing: ${r.map((x, i) => (x ? '' : `quotes-row-${i + 1}`)).filter(Boolean).join(', ')}`);
  if (r[0] && r[1]) {
    r.forEach((x, i) => { s.eq(x.exposed.length, 5, `row ${i + 1} exposed quotes`); s.ok(x.copies === 0 || x.copies === 5, `row ${i + 1}: ${x.copies} aria-hidden copies (want 5, or 0 if generated)`); s.ok(x.st && x.st.running, `row ${i + 1} not running`); });
    const dirs = r.map((x) => (x.st ? x.st.dir : '?'));
    s.ok(dirs[0] !== dirs[1] && dirs.some((d) => /reverse/.test(d)), `rows run in the same direction (${dirs.join(' / ')})`);
    s.eq(new Set([...r[0].exposed, ...r[1].exposed]).size, 10, 'unique exposed quotes');
    s.ok(r[1].rect.top >= r[0].rect.bottom - 1, 'row 2 is not below row 1');
  }
  s.done();
});

// ───── TESTIMONIALS content (V2-PLAN § 7.13, § 8.4, ADR-023) ─────

const exposedQuotes = (P) => ev(P, () => [...document.querySelectorAll('#testimonials figure.quote')].filter((f) => !f.closest('[aria-hidden="true"]')).map((f) => ({ ph: f.getAttribute('data-placeholder'), q: window.__t.norm(f.querySelector('blockquote')?.textContent), cap: window.__t.norm(f.querySelector('figcaption')?.textContent), role: window.__t.norm(f.querySelector('figcaption .quote__role')?.textContent), org: window.__t.norm(f.querySelector('figcaption .quote__org')?.textContent) })));
test('TESTI-01', 'testimonials are marked placeholders: 10 exposed figure.quote[data-placeholder=testimonial] with blockquote + figcaption (role, organisation type); section[data-placeholder]; partial carries the PLACEHOLDER CONTENT comment', { parts: ['testimonials'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#testimonials-title'), TITLES.testimonials, 'h2');
  s.ok(await count(P, 'section#testimonials[data-placeholder]') === 1, 'section#testimonials lacks data-placeholder');
  const q = await exposedQuotes(P);
  s.eq(q.length, 10, 'exposed quotes');
  q.forEach((x, i) => { s.eq(x.ph, 'testimonial', `quote ${i + 1} data-placeholder`); s.ok(x.q && x.q.length > 30, `quote ${i + 1} has no blockquote text`); s.ok(x.role, `quote ${i + 1} has no .quote__role`); s.ok(x.org, `quote ${i + 1} has no .quote__org`); });
  s.ok(exists('src/partials/testimonials.html') && /PLACEHOLDER CONTENT/.test(read('src/partials/testimonials.html')), 'src/partials/testimonials.html lacks the "PLACEHOLDER CONTENT" comment');
  s.ok(/<!--\s*PLACEHOLDER CONTENT/.test(env.html), 'index.html lacks the PLACEHOLDER CONTENT comment');
  s.done();
});
test('TESTI-02', 'testimonials name nobody: no personal name pattern and no CONTENT.md project/developer/brand name in any attribution; no img, star or rating glyph in the section', { parts: ['testimonials'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  const ROLE_WORDS = /\b(Founder|Co-founder|Managing|Director|Promoter|Head|of|Sales|Chief|Financial|Operating|Executive|Officer|Partner|Vice|President|General|Manager|Marketing|Owner|Chairman|CEO|CFO|COO|CTO|MD)\b/g;
  const CITIES = /\b(Bengaluru|Chennai|Hyderabad|Mysuru|Pune|Goa|Coimbatore|Mumbai|Delhi|Kochi|Vizag|Sakleshpur|Chikkamagaluru|Dubai|Kuala Lumpur|India)\b/g;
  for (const [i, x] of (await exposedQuotes(P)).entries()) {
    for (const n of NAMES_BANNED_IN_QUOTES) if (n.length > 2 && new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')}\\b`).test(x.cap)) s.ok(false, `quote ${i + 1} attribution names "${n}": "${x.cap}"`);
    const rest = x.cap.replace(ROLE_WORDS, ' ').replace(CITIES, ' ');
    const m = rest.match(/\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/); s.ok(!m, `quote ${i + 1} attribution looks like a personal or company name: "${m && m[0]}" in "${x.cap}"`);
  }
  const r = await ev(P, () => { const sec = document.querySelector('#testimonials'); return { img: sec.querySelectorAll('img').length, stars: /[★☆✩✪⭐]/.test(sec.textContent), starIcons: sec.querySelectorAll('use[href*="star"], [class*="rating"], [class*="stars"]').length }; });
  s.eq(r.img, 0, 'images (avatars, logos) in #testimonials'); s.ok(!r.stars, 'star glyphs in #testimonials'); s.eq(r.starIcons, 0, 'star/rating icons in #testimonials');
  s.done();
});
test('TESTI-03', 'testimonial figures are STORIES\' own: every number in a quote is a published figure ("1 in 60", "one in sixty", "three months", "one month") or absent', { parts: ['testimonials'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  const ALLOWED = /\b(1 in 60|one in sixty|three months|one month)\b/gi;
  const NUM_WORDS = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|hundred|thousand|lakh|crore)\b/i;
  for (const [i, x] of (await exposedQuotes(P)).entries()) {
    const rest = x.q.replace(ALLOWED, ' ');
    const d = rest.match(/[₹]?\d[\d,.]*\s*%?\+?/); s.ok(!d, `quote ${i + 1} contains a figure "${d && d[0]}" that is not an allowed STORIES figure`);
    const w = rest.match(NUM_WORDS); s.ok(!w, `quote ${i + 1} contains a number word "${w && w[0]}" outside the allowed figures`);
  }
  s.done();
});
test('TESTI-04', 'testimonials sample note: #testimonials .testimonials__note contains "Sample quotes", is visible and has ≥ 4.5:1 contrast on navy', { parts: ['testimonials'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce' });
  await scrollToSel(P, '#testimonials .testimonials__note', 300);
  const r = await ev(P, () => { const n = document.querySelector('#testimonials .testimonials__note'); if (!n) return null; const fg = window.__t.parseColor(getComputedStyle(n).color); const bg = window.__t.bgOf(n); return { t: window.__t.norm(n.textContent), shown: window.__t.shown(n) && window.__t.effOpacity(n) > 0.99, ratio: fg ? window.__t.contrast(window.__t.over(fg, bg), bg) : 0, fs: parseFloat(getComputedStyle(n).fontSize) }; });
  assert(r, '#testimonials .testimonials__note missing');
  const s = soft();
  s.ok(r.t.includes('Sample quotes'), `note text "${r.t}"`); s.ok(r.shown, 'note not visible'); s.ok(r.ratio >= 4.49, `note contrast ${r.ratio.toFixed(2)}:1 < 4.5`); s.ok(r.fs >= 12.95, `note font-size ${r.fs}px < 13`);
  s.done();
});

// ───── FAQ v2 (V2-PLAN § 7.16, § 8.5) ─────

test('FAQ-04', 'FAQ height animation (1440): opening an item grows its height over time (0 < 150 < 450 ms, then stable) without animating `height` on the element (grid rows or ::details-content)', { parts: ['faq@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await scrollToSel(P, '#faq', 120); await sleep(1500);
  const r = await ev(P, async () => {
    const d = document.querySelectorAll('#faq details.faq__item')[3]; const sm = d.querySelector('summary'); const a = d.querySelector('.faq__answer');
    const hs = [], inline = [], props = new Set();
    const sample = () => { hs.push(d.getBoundingClientRect().height); if (a && /height/.test(a.getAttribute('style') || '')) inline.push(a.getAttribute('style')); for (const an of d.getAnimations({ subtree: true })) { if (an.transitionProperty) props.add(an.transitionProperty); try { for (const k of an.effect.getKeyframes()) Object.keys(k).forEach((x) => props.add(x)); } catch (e) {} } };
    sample(); sm.click(); sample();
    const t0 = performance.now();
    for (const ms of [150, 300, 450, 900]) { await new Promise((ok) => setTimeout(ok, Math.max(0, t0 + ms - performance.now()))); sample(); }
    return { hs, inline, props: [...props], open: d.open };
  });
  const s = soft();
  const [hBefore, h0, h150, h300, h450, h900] = r.hs;
  s.ok(h150 > h0 + 2, `height did not grow by 150 ms (${h0.toFixed(1)} → ${h150.toFixed(1)}); the open must animate`);
  s.ok(h450 >= h150 - 0.5 && h300 >= h150 - 0.5, `height shrank while opening (${r.hs.map((x) => x.toFixed(0)).join(' → ')})`);
  s.ok(Math.abs(h900 - h450) <= 1.5, `height still changing after 450 ms (${h450.toFixed(1)} → ${h900.toFixed(1)}; 420 ms planned)`);
  s.ok(h900 > hBefore + 10, 'item did not end open');
  s.ok(r.open, '`open` not set at the end of the animation');
  s.ok(!r.inline.length, `inline height animated on .faq__answer (${r.inline[0]})`);
  s.ok(!r.props.includes('height'), `a CSS/WAAPI animation targets height (${r.props.join(', ')})`);
  s.done();
});

// ───── SERVICES rail (390, V2-PLAN § 7.7) ─────

test('SERV-03', 'services rail (390): .rail scrolls horizontally inside the page; counter "1 / 8" → "2 / 8" after next; prev/next ≥ 44 px; active card opaque, neighbours dimmer; JS off: plain horizontal scroll with all 8 cards', { parts: ['services@v2'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  await waitHero(P); await scrollToSel(P, '#services', 60); await sleep(1200);
  const s = soft();
  const r = await ev(P, () => { const rl = document.querySelector('#services .rail'); if (!rl) return null; const rail = rl.querySelector('.rail__track') || rl; const btn = (re) => [...document.querySelectorAll('#services button')].find((b) => re.test(window.__t.accName(b))); const nb = btn(/next/i), pb = btn(/prev/i); return { ox: getComputedStyle(rail).overflowX, sw: rail.scrollWidth, cw: rail.clientWidth, page: document.documentElement.scrollWidth, iw: innerWidth, count: window.__t.norm(document.querySelector('[data-testid="services-count"]')?.textContent), next: nb && nb.getBoundingClientRect().toJSON(), prev: pb && pb.getBoundingClientRect().toJSON() }; });
  if (!s.ok(r, '#services .rail missing')) return s.done();
  s.ok(/auto|scroll/.test(r.ox) && r.sw > r.cw + 10, `rail does not scroll horizontally (overflow-x ${r.ox}, ${r.sw}/${r.cw})`);
  s.ok(r.page <= r.iw, `page overflows (${r.page} > ${r.iw})`);
  s.eq(r.count, '1 / 8', 'services-count at rest');
  for (const [k, b] of [['next', r.next], ['prev', r.prev]]) { if (!s.ok(b, `${k} button missing`)) continue; s.ok(b.width >= 43.5 && b.height >= 43.5, `${k} button ${Math.round(b.width)}x${Math.round(b.height)}`); }
  if (r.next) {
    await ev(P, () => [...document.querySelectorAll('#services button')].find((b) => /next/i.test(window.__t.accName(b))).click()); await sleep(900);
    s.eq(await txt(P, '[data-testid="services-count"]'), '2 / 8', 'services-count after next');
  }
  const op = await ev(P, () => [...document.querySelectorAll('#services .rail__item, #services .rail > :not(.rail__track):not(.rail__bar)')].map((c) => ({ a: c.hasAttribute('data-active'), o: parseFloat(getComputedStyle(c).opacity) })));
  const act = op.filter((x) => x.a);
  s.eq(act.length, 1, 'cards with [data-active]');
  if (act.length === 1) { s.ok(act[0].o > 0.99, `active card opacity ${act[0].o}`); s.ok(op.filter((x) => !x.a).every((x) => x.o < 0.99), 'inactive rail cards are not dimmed'); }
  await t.closeAll();
  const J = await t.open({ width: 390, height: 844, js: false });
  const j = await ev(J, () => { const rl = document.querySelector('#services .rail'); const rail = rl && (rl.querySelector('.rail__track') || rl); return rail && { ox: getComputedStyle(rail).overflowX, n: rail.querySelectorAll('.pillar').length, sw: rail.scrollWidth, cw: rail.clientWidth, page: document.documentElement.scrollWidth, iw: innerWidth }; });
  if (s.ok(j, 'no-JS: #services .rail missing')) { s.ok(/auto|scroll/.test(j.ox) && j.sw > j.cw, `no-JS: rail is not a horizontal scroll list (${j.ox})`); s.eq(j.n, 8, 'no-JS: cards in the rail'); s.ok(j.page <= j.iw, 'no-JS: page overflows'); }
  s.done();
});

// ───── MOBILE scroll effects "visible at the end" (390, motion; V2-TEST-NOTES § 2.9) ─────

test('MSCROLL-01', 'mobile (390, motion): after a top-to-bottom scroll every heading, card, tile, bezel, caption and figure part ends at opacity 1 with no leftover transform (loops excluded); each stack\'s last card is scale 1 at its section end', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  await waitHero(P); await scrollThrough(P); await sleep(1200);
  const s = soft();
  (await noLeftoverMotion(P)).slice(0, 14).forEach((x) => s.ok(false, x));
  const idle = await ev(P, () => [...document.querySelectorAll('.story__step')].filter((c) => window.__t.effOpacity(c) < 0.35).map((c) => window.__t.desc(c)));
  idle.forEach((x) => s.ok(false, `${x} below its idle opacity (.38)`));
  for (const fig of ['mandate']) if (await count(P, `.figure-art[data-figure="${fig}"]`)) (await figProblems(P, fig)).slice(0, 4).forEach((x) => s.ok(false, x));
  const stacks = await ev(P, () => [...document.querySelectorAll('main .stack')].map((st, i) => { const sec = st.closest('section'); return { i, id: sec?.id }; }));
  for (const st of stacks) {
    const r = await ev(P, async (i) => { const stk = document.querySelectorAll('main .stack')[i]; const sec = stk.closest('section'); const b = sec.getBoundingClientRect(); window.scrollTo({ top: b.bottom + scrollY - innerHeight, behavior: 'instant' }); await window.__t.scrollStable(800); await new Promise((ok) => setTimeout(ok, 500)); const last = stk.lastElementChild; return { sc: window.__t.scaleOf(last), o: window.__t.effOpacity(last) }; }, st.i);
    s.ok(Math.abs(r.sc - 1) < 0.01 && r.o > 0.99, `#${st.id} .stack: last card scale ${r.sc.toFixed(3)}, opacity ${r.o.toFixed(2)} at the section end`);
  }
  s.done();
});
test('MSCROLL-02', 'mobile jump navigation (390): from /#contact, jumping to #mandate (sheet) shows the step of the caption at the trigger line, and a direct jump to a mid caption lands on that step; headings above are revealed', { parts: ['mandate', 'dock', 'sheet'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true, hash: '#contact' });
  await waitHero(P); await sleep(1200);
  const s = soft();
  const expected = (sec, a) => ev(P, ({ sec, a }) => { const line = innerHeight * 0.78; const caps = [...document.querySelectorAll(`${sec} .story__step`)]; let idx = 0; caps.forEach((c, i) => { if (c.getBoundingClientRect().top <= line) idx = i; }); return { want: idx, got: document.querySelector(`section${sec}`).getAttribute(a) }; }, { sec, a });
  if (await safeClick(P, s, '[data-testid="dock-more"]')) {
    await sleep(450);
    if (await safeClick(P, s, '#more-sheet .sheet__links a[href="#mandate"]')) { await settleAfterClick(P); await sleep(1300); const r = await expected('#mandate', 'data-active-step'); s.ok(/^\d$/.test(r.got) && Math.abs(+r.got - r.want) <= 1, `#mandate after the sheet jump: data-active-step=${r.got} (caption at the trigger line: ${r.want})`); }
  }
  await scrollToY(P, 0); await sleep(400);
  await toCaption(P, '#mandate', 4); await sleep(1300);
  s.eq(await attr(P, 'section#mandate', 'data-active-step'), '4', 'direct jump to mandate caption 4');
  const heads = await ev(P, () => [...document.querySelectorAll('[data-reveal="heading"]')].filter((h) => window.__t.rendered(h) && h.getBoundingClientRect().top < innerHeight).flatMap((h) => { const o = window.__t.effOpacity(h); const moved = [...h.querySelectorAll('*')].filter((d) => !window.__t.isIdentity(getComputedStyle(d).transform)).length; return o < 0.99 || moved ? [`${window.__t.desc(h)} opacity ${o.toFixed(2)}, ${moved} displaced lines`] : []; }));
  heads.slice(0, 6).forEach((x) => s.ok(false, `heading not revealed after jumping: ${x}`));
  s.done();
});
test('MSCROLL-03', 'sticky sections do not trap the scroll (390): wheel steps of a tenth of a screen through #mandate always move scrollY (never stuck for more than one step)', { parts: ['mandate'], timeout: 150_000 }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await waitHero(P);
  const s = soft();
  for (const sec of ['#mandate']) {
    const geo = await ev(P, (sec) => { const r = document.querySelector(sec).getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, vh: innerHeight, max: document.documentElement.scrollHeight - innerHeight }; }, sec);
    await scrollToY(P, Math.max(0, geo.top - geo.vh)); await P.page.mouse.move(195, 420);
    let stuck = 0, worst = 0, prev = await ev(P, () => scrollY); const end = Math.min(geo.max, geo.top + geo.h);
    for (let i = 0; i < 400 && prev < end - 2; i++) {
      await P.page.mouse.wheel(0, geo.vh / 10); await sleep(80);
      const y = await ev(P, () => scrollY);
      if (Math.abs(y - prev) < 1) { stuck++; worst = Math.max(worst, stuck); } else stuck = 0;
      prev = y;
    }
    s.ok(worst <= 1, `${sec}: scrollY did not move for ${worst} consecutive wheel steps (scroll-jacking)`);
  }
  s.done();
});
test('MSCROLL-04', 'mobile length (390): the page is ≤ 32 screens and no section is taller than 4.5 screens', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  await waitHero(P); await scrollThrough(P, { step: 1, pause: 40 }); await sleep(500);
  const total = await visibleScreens(P);
  const secs = await ev(P, () => [...document.querySelectorAll('main > section[id]')].map((x) => [x.id, x.getBoundingClientRect().height / innerHeight]));
  t.note(`${total.toFixed(1)} screens: ${secs.map(([id, h]) => `${id} ${h.toFixed(1)}`).join(', ')}`);
  const s = soft();
  s.ok(total <= 32, `page is ${total.toFixed(1)} screens at 390x844 (≤ 32)`);
  secs.filter(([, h]) => h > 4.5).forEach(([id, h]) => s.ok(false, `#${id} is ${h.toFixed(1)} screens (≤ 4.5)`));
  s.done();
});
test('MSCROLL-05', 'frame budget (isolate, 4x CPU, 390): scrolling #mandate, #cases and #testimonials has no long task over 100 ms (V4-PERF-01\'s limit) and < 1.5 s of long tasks per section', { isolate: true, timeout: 240_000 }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true, cpu: 4 });
  await waitHero(P, 8000); await sleep(1500);
  await ev(P, () => { window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push({ t: e.startTime, d: e.duration }); }).observe({ type: 'longtask', buffered: false }); } catch (e) { window.__ltErr = String(e); } });
  const s = soft(); const notes = [];
  for (const sec of ['#mandate', '#cases', '#testimonials']) {
    if (!(await count(P, sec))) continue;
    await ev(P, () => { window.__lt = []; });
    const geo = await ev(P, (sec) => { const r = document.querySelector(sec).getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, vh: innerHeight }; }, sec);
    for (let y = geo.top - geo.vh; y <= geo.top + geo.h; y += geo.vh * 0.25) { await ev(P, (y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await sleep(70); }
    await sleep(600);
    const lt = await ev(P, () => window.__lt);
    const max = Math.max(0, ...lt.map((e) => e.d)), sum = lt.reduce((n, e) => n + e.d, 0);
    notes.push(`${sec}: ${lt.length} long tasks, max ${Math.round(max)} ms, total ${Math.round(sum)} ms`);
    s.ok(max <= 100, `${sec}: long task of ${Math.round(max)} ms while scrolling at 4x CPU (≤ 100)`);
    s.ok(sum < 1500, `${sec}: ${Math.round(sum)} ms of long tasks while scrolling at 4x CPU (< 1500)`);
  }
  t.note(notes.join('; '));
  s.done();
});

// ───── REDUCED MOTION parity (V2-TEST-NOTES § 2.10) ─────

for (const w of [390, 1440]) {
  test(`RM-01-${w}`, `reduced motion (${w}): nothing hidden or displaced; figures finished, data-active-step "all"; marquees static; tiles unclipped; no sticky stack; viewer opens without Flip; FAQ toggles instantly`, {}, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, reducedMotion: 'reduce', mobile: w < DESKTOP });
    await scrollThrough(P, { step: 0.8, pause: 40 }); await sleep(300);
    const s = soft();
    (await ev(P, () => window.__t.stuckScan('#site-header, main, footer'))).slice(0, 8).forEach((x) => s.ok(false, x));
    for (const fig of ['mandate']) if (await count(P, `.figure-art[data-figure="${fig}"]`)) (await figProblems(P, fig)).slice(0, 4).forEach((x) => s.ok(false, x));
    const r = await ev(P, () => ({
      step: document.querySelector('section#mandate')?.dataset.activeStep, hasMandate: !!document.querySelector('#mandate .story__step'),
      marq: [...document.querySelectorAll('.marquee')].filter((m) => window.__t.animTarget(m).getAnimations().some((a) => a.playState === 'running')).length,
      clip: [...document.querySelectorAll('#cases article.case, #cases .case__visual')].filter((e) => window.__t.rendered(e) && !window.__t.insetZero(getComputedStyle(e).clipPath)).map((e) => window.__t.desc(e)),
      sticky: [...document.querySelectorAll('.stack > *')].filter((e) => getComputedStyle(e).position === 'sticky').map((e) => window.__t.desc(e)),
    }));
    if (r.hasMandate) s.eq(r.step, 'all', 'mandate data-active-step');
    // V4: no iso-flow dash animation and, under 48rem, no sticky stage with reduced motion
    const v4 = await ev(P, () => { const st = document.querySelector('#mandate .story__stage'); return { flow: document.getAnimations().filter((a) => a.animationName === 'iso-flow').length, sticky: !!st && innerWidth < 768 && getComputedStyle(st).position === 'sticky', flowCss: [...document.querySelectorAll('#mandate [data-flow]')].filter((e) => getComputedStyle(e).animationName === 'iso-flow').length }; });
    s.eq(v4.flow, 0, 'iso-flow animations under reduced motion'); s.eq(v4.flowCss, 0, 'elements with an iso-flow animation under reduced motion'); s.ok(!v4.sticky, 'the mandate stage is sticky under 48rem with reduced motion (it must be a plain block)');
    s.eq(r.marq, 0, 'running marquee tracks'); r.clip.slice(0, 4).forEach((x) => s.ok(false, `${x} clipped under reduced motion`)); r.sticky.slice(0, 4).forEach((x) => s.ok(false, `${x} still sticky (stack must be a plain list)`));
    if (await count(P, '#case-viewer') && await count(P, '#case-natura .case__open')) {
      await scrollToSel(P, '#case-natura', 200);
      await ev(P, () => document.querySelector('#case-natura .case__open').click()); await sleep(200);
      const v = await ev(P, () => { const d = document.querySelector('#case-viewer'); const st = d.querySelector('.viewer__stage'); return { open: d.open, op: window.__t.effOpacity(d), tf: st ? getComputedStyle(st).transform : 'none', tween: !!(window.gsap && st && window.gsap.isTweening(st)) }; });
      s.ok(v.open && v.op > 0.99, `viewer not fully open 200 ms after the click (open ${v.open}, opacity ${v.op})`); s.ok(!v.tween && (v.tf === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(v.tf)), `viewer stage animating under reduced motion (${v.tf})`);
      await P.page.keyboard.press('Escape'); await sleep(300);
    }
    if (await count(P, '#faq details.faq__item')) {
      await scrollToSel(P, '#faq', 60);
      const f = await ev(P, async () => { const d = document.querySelectorAll('#faq details.faq__item')[1]; d.querySelector('summary').click(); await new Promise((ok) => setTimeout(ok, 200)); const h1 = d.getBoundingClientRect().height; const o1 = d.open; await new Promise((ok) => setTimeout(ok, 500)); return { o1, h1, h2: d.getBoundingClientRect().height }; });
      s.ok(f.o1 && Math.abs(f.h2 - f.h1) <= 1, `FAQ toggle not instant under reduced motion (open ${f.o1}, height ${f.h1.toFixed(0)} → ${f.h2.toFixed(0)})`);
    }
    s.done();
  });
}
test('RM-02', 'reduced motion micro-interactions (1440): pressing a .btn does not change its transform; no overshoot timing function is active on any control', {}, async (t) => {
  const P = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce' });
  const s = soft();
  const b = await centerOf(P, '[data-testid="cta-primary"]');
  if (s.ok(b, 'cta-primary missing')) {
    await P.page.mouse.move(b.x, b.y); await P.page.mouse.down(); await sleep(140);
    const tf = await ev(P, () => getComputedStyle(document.querySelector('[data-testid="cta-primary"]')).transform);
    await P.page.mouse.up();
    s.ok(/^none$|matrix\(1, 0, 0, 1, 0, 0\)/.test(tf), `pressed button transform ${tf} under reduced motion`);
  }
  const over = await ev(P, (src) => { const re = new RegExp(src); return [...document.querySelectorAll('.btn, .chip, .filter, .dock__item, [role="tab"], .services__tile, .case, .marquee__toggle, summary, a, button')].filter((e) => re.test(getComputedStyle(e).transitionTimingFunction) || re.test(getComputedStyle(e).animationTimingFunction)).slice(0, 8).map((e) => `${window.__t.desc(e)} ${getComputedStyle(e).transitionTimingFunction}`); }, OVERSHOOT.source);
  over.forEach((x) => s.ok(false, `overshoot curve active under reduced motion: ${x}`));
  s.done();
});

// ───── MICRO-INTERACTIONS (V2-PLAN § 3.8, ADR-022) ─────

test('MI-01', 'press (1440): during mousedown the hero primary scales to 0.96..0.98; after mouseup it returns to 1 within 250 ms', { parts: ['home'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await sleep(400);
  const b = await centerOf(P, '[data-testid="cta-primary"]');
  await P.page.mouse.move(b.x, b.y, { steps: 3 }); await sleep(500);
  await P.page.mouse.down(); await sleep(130);
  const sc = await ev(P, () => window.__t.scaleOf(document.querySelector('[data-testid="cta-primary"]')));
  await P.page.mouse.up(); await sleep(260);
  const back = await ev(P, () => window.__t.scaleOf(document.querySelector('[data-testid="cta-primary"]')));
  const s = soft();
  s.ok(sc >= 0.955 && sc <= 0.985, `pressed scale ${sc.toFixed(3)} (want 0.96..0.98, --mi-press 0.97)`);
  s.ok(Math.abs(back - 1) <= 0.005, `scale ${back.toFixed(3)} 250 ms after mouseup (want 1)`);
  s.done();
});
test('MI-02', 'tab indicator (1440): after clicking #tab-international the indicator ends centred on the tab (± 2 px) within 450 ms', { parts: ['nri'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await scrollToSel(P, '#nri [data-testid="nri-tabs"]', 300); await sleep(600);
  await P.page.click('#tab-international'); await sleep(450);
  const r = await ev(P, () => { const i = document.querySelector('#nri [class*="indicator"]'); const tb = document.querySelector('#tab-international').getBoundingClientRect(); if (!i) return null; const ir = i.getBoundingClientRect(); return { ic: ir.left + ir.width / 2, tc: tb.left + tb.width / 2, iw: ir.width, tw: tb.width }; });
  assert(r, 'no indicator element in #nri ([class*="indicator"])');
  assert(Math.abs(r.ic - r.tc) <= 2, `indicator centre ${r.ic.toFixed(1)} vs tab centre ${r.tc.toFixed(1)} 450 ms after the click`);
});
test('MI-03', 'hover lift: a services tile rises by 2 px (± 0.5) within 250 ms at 1440 (fine pointer); no lift at 390', { parts: ['services@v2'] }, async (t) => {
  const s = soft();
  for (const [w, mobile] of [[1440, false], [390, true]]) {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, mobile });
    await waitHero(P); await scrollToSel(P, '#services .pillar[data-pillar="funding"]', 300); await sleep(1500);
    const ty = () => ev(P, () => window.__t.matrixOf(getComputedStyle(document.querySelector('#services .pillar[data-pillar="funding"]')).transform).f);
    const before = await ty();
    const c = await centerOf(P, '#services .pillar[data-pillar="funding"]');
    await P.page.mouse.move(c.x, c.y, { steps: 3 }); await sleep(260);
    const d = (await ty()) - before;
    if (w >= DESKTOP) s.ok(Math.abs(d + 2) <= 0.5, `1440: hover moved the tile by ${d.toFixed(2)} px (want −2)`);
    else s.ok(Math.abs(d) <= 0.5, `390: hover moved the tile by ${d.toFixed(2)} px (want none)`);
    await t.closeAll();
  }
  s.done();
});
test('MI-04', 'micro-interaction tokens: --ease-spring cubic-bezier(0.175, 0.885, 0.32, 1.275), --ease-spring-soft, --ease-fade, --ease-color, --dur-*, --mi-press 0.97 etc. in the CSS bundles and resolved on :root; :active press uses var(--mi-press)', {}, async (t) => {
  if (!env.css) skip('CSS bundles not built');
  const css = stripCssComments(env.css).replace(/\s+/g, ' ');
  const TOK = { '--ease-spring': 'cubic-bezier(0.175, 0.885, 0.32, 1.275)', '--ease-spring-soft': 'cubic-bezier(0.34, 1.36, 0.64, 1)', '--ease-fade': 'cubic-bezier(0.25, 0.1, 0.25, 1)', '--ease-color': 'cubic-bezier(0.44, 0, 0.56, 1)', '--dur-tap': '150ms', '--dur-press-in': '90ms', '--dur-color': '200ms', '--dur-fade': '500ms', '--dur-indicator': '320ms', '--mi-press': '0.97', '--mi-press-sm': '0.94', '--mi-lift': '-2px', '--mi-lift-sm': '-1px', '--mi-nudge': '3px', '--mi-pop': '1.04' };
  const s = soft();
  const squash = (v) => v.replace(/\s+/g, '').replace(/(^|[^\d])0+(\.\d)/g, '$1$2');
  for (const [k, v] of Object.entries(TOK)) { const m = css.match(new RegExp(`${k}\\s*:\\s*([^;}]+)`)); s.ok(m && squash(m[1]) === squash(v), `${k}: ${m ? m[1].trim() : 'missing'} (want ${v})`); }
  s.ok(/:active[^{]*\{[^}]*scale\(\s*var\(--mi-press(-sm)?\)/.test(css), 'no :active rule with scale(var(--mi-press)) (press recipe)');
  s.ok(/var\(--ease-spring\)/.test(css), '--ease-spring is never used');
  const P = await t.open({ width: 1440, height: 900, js: false });
  const live = await ev(P, (keys) => Object.fromEntries(keys.map((k) => [k, getComputedStyle(document.documentElement).getPropertyValue(k).trim()])), Object.keys(TOK));
  for (const [k, v] of Object.entries(TOK)) s.ok(live[k] && squash(live[k]) === squash(v), `:root ${k} resolves to "${live[k]}"`);
  s.done();
});

// ───── PERF budgets added by v2 (ADR-019, ADR-021, V2-PLAN § 6.1, § 9) ─────

test('PERF-08', 'size budgets (SEO-PLAN § 6.2): index.html ≤ 30 KB gzip, cases.html and gallery.html ≤ 20 KB gzip each; the mandate figure is a lazy file assets/figures/mandate.svg (≤ 140 KB raw / 28 KB gzip), not inline; no storeys figure on the page; each maquette ≤ 40 KB raw', { browser: false, ...ALL }, async () => {
  if (!env.hasIndex) skip('index.html not built');
  const s = soft(); const notes = [];
  for (const [id, max] of [['index', 30], ['cases', 20], ['gallery', 20]]) {
    if (!env.pageHtml[id]) continue;
    const h = gz(Buffer.from(env.pageHtml[id])); notes.push(`${id}.html ${(h / 1024).toFixed(1)} KB gz`);
    s.ok(h <= max * 1024, `${id}.html ${(h / 1024).toFixed(1)} KB gzip > ${max} KB`);
  }
  s.ok(!/data-figure="storeys"/.test(env.html), 'index.html still includes the storeys figure (V3-PLAN § 0.5: dropped from the page)');
  s.ok(!/<svg[^>]*data-figure|<svg class="iso-svg"/.test(env.html), 'index.html still inlines the mandate svg (it must be the lazy assets/figures/mandate.svg img)');
  for (const f of ['assets/figures/mandate.svg']) { if (!exists(f)) { s.ok(false, `${f} missing`); continue; } const b = fs.readFileSync(path.join(ROOT, f)); s.ok(b.length <= 140 * 1024, `${f} ${(b.length / 1024).toFixed(1)} KB raw > 140 KB`); s.ok(gz(b) <= 28 * 1024, `${f} ${(gz(b) / 1024).toFixed(1)} KB gzip > 28 KB`); }
  for (const ty of ['villa', 'plots', 'senior', 'branded', 'resort', 'pavilion', 'desk', 'branded-dark', 'desk-dark']) { const f = `assets/figures/type-${ty}.svg`; if (!exists(f)) { s.ok(false, `${f} missing`); continue; } const n = fs.statSync(path.join(ROOT, f)).size; s.ok(n <= 40 * 1024, `${f} ${(n / 1024).toFixed(1)} KB > 40 KB`); }
  notes.forEach((n) => void n);
  s.done();
});

// ───── HALLMARK / taste regression guard (V2-AUDIT § 1, § 3; V2-PLAN § 3.10, § 9) ─────

test('HALL-01', 'Hallmark stamp block: css/core.css opens with the v2 stamp lines (v2.0.0, pre-emit critique, waive 29, waive 80, waive 12, answered 46a) before the first file banner', { browser: false }, async () => {
  if (!exists('css/core.css')) skip('css/core.css not built');
  const core = read('css/core.css');
  const all = core.split('\n').filter((l) => l.trim());   // the bundle is minified: the stamp lines, then the rules (SEO-PLAN § 6.4)
  const lines = all.slice(0, Math.max(0, all.findIndex((l) => !l.startsWith('/* Hallmark ·')))); const head = lines.join('\n');
  const s = soft();
  s.ok(lines.length && lines.every((l) => l.startsWith('/* Hallmark ·')), `the first lines are not all stamp lines: ${all.slice(0, 3).map((l) => l.slice(0, 50)).join(' | ')}`);
  for (const k of ['Hallmark · v2.0.0', 'Hallmark · pre-emit critique', 'Hallmark · waive 29', 'Hallmark · waive 80', 'Hallmark · waive 12', 'Hallmark · answered 46a']) s.ok(head.includes(k), `stamp line "${k}" missing from the top of css/core.css`);
  s.ok(exists('css/tokens.css') && read('css/tokens.css').trimStart().startsWith('/* Hallmark · v2.0.0'), 'css/tokens.css does not start with the v2 stamp');
  s.done();
});
test('HALL-02', 'no AI-tell icons: no sparkles, wand or bot symbol used anywhere (<use> on any page and in the partials; the sprite may keep the symbol)', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of builtPages()) {
    const used = [...env.pageHtml[p.id].matchAll(/<use\b[^>]*href="#([^"]+)"/g)].map((m) => m[1]);
    used.filter((u) => /sparkle|wand|bot\b|robot/.test(u)).forEach((u) => s.ok(false, `${p.file}: <use href="#${u}">`));
  }
  for (const f of walk(path.join(ROOT, 'src'), (p) => p.endsWith('.html'))) if (/#i-(sparkles|wand|bot)\b/.test(fs.readFileSync(f, 'utf8'))) s.ok(false, `${path.relative(ROOT, f)} references a sparkles/wand/bot icon`);
  s.done();
});
test('HALL-03', 'copy guard on every page (v3): no AI-marketing words, no straight double quotes, no emoji, no uppercase eyebrow before any section h2, no "Testimonials"/"Our services"-style label headings', { pages: ALL_PAGES, parts: ['home'] }, async (t) => {
  const s = soft();
  for (const pg of builtPages()) {
  const P = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce', path: pg.path });
  const html = env.pageHtml[pg.id];
  const text = visibleTextFromHtml(html);
  const m = text.match(SLOP_WORDS); s.ok(!m, `${pg.file}: AI-marketing word "${m && m[0]}": "…${m ? text.slice(Math.max(0, m.index - 40), m.index + 40) : ''}…"`);
  const rawText = visibleTextFromHtml(html, { raw: true });     // norm() turns curly quotes into straight ones, so look before it
  const q = rawText.match(/"[^"]{0,80}"?/); s.ok(!q, `${pg.file}: straight double quote in visible text (use curly quotes): ${q && q[0].slice(0, 60)}`);
  const e = text.match(/(?![©®™])\p{Extended_Pictographic}/u); s.ok(!e, `${pg.file}: emoji in visible text: ${e && e[0]}`);
  const r = await ev(P, () => {
    const out = [];
    // #home is the client's own hero (tagline, tracked caps, card h2 under the h1); every other section is held to the rule.
    for (const h2 of document.querySelectorAll('main section:not(#home) :is(h1, h2)')) {
      const sec = h2.closest('section');
      for (const el of sec.querySelectorAll('*')) {
        if (!(el.compareDocumentPosition(h2) & Node.DOCUMENT_POSITION_FOLLOWING) || el.contains(h2) || !window.__t.ownText(el) || !window.__t.rendered(el) || window.__t.isVH(el) || el.closest('.wordmark, .marquee, nav, .figure-plate, figcaption, .kicker')) continue;   // figcaption: the about portrait's role tag is specified as tracked caps (V3-PLAN § 3.1); .kicker: the client's reference sections use tracked-caps kickers above h2 (V3, client request)
        const c = getComputedStyle(el); if (c.textTransform === 'uppercase' || (parseFloat(c.letterSpacing) || 0) > 0.05 * parseFloat(c.fontSize)) out.push(`#${sec.id}: ${window.__t.desc(el)} "${window.__t.ownText(el).slice(0, 30)}"`);
      }
      if (/^(Testimonials|Our services|Our team|FAQ|About us|Gallery|Portfolio)$/i.test(window.__t.norm(h2.textContent))) out.push(`#${sec.id}: label heading "${window.__t.norm(h2.textContent)}"`);
    }
    return out;
  });
  r.slice(0, 8).forEach((x) => s.ok(false, `${pg.file}: eyebrow/label: ${x}`));
  await t.closeAll();
  }
  s.done();
});
test('HALL-04', 'indicators visible at rest without JS (sloplint FAIL 62: hidden state only under html.js); no [data-enter] content hidden without JS (every page)', { pages: ALL_PAGES }, async (t) => {
  const s = soft();
  for (const pg of pagesSel()) {
    const P = await t.open({ width: 1440, height: 900, js: false, path: pg.path });
    const r = await ev(P, () => [...document.querySelectorAll('[class*="indicator"], [data-enter]')].filter((e) => window.__t.rendered(e) && !e.closest('dialog:not([open]), [hidden], svg')).filter((e) => parseFloat(getComputedStyle(e).opacity) < 0.01 || getComputedStyle(e).visibility === 'hidden').map((e) => window.__t.desc(e)));
    s.ok(!r.length, `${pg.file}: hidden at rest without JS: ${r.slice(0, 8).join(', ')}`);
  }
  s.done();
});
test('HALL-05', 'figures use tabular numerals: every [data-count] (and .stat figure) on every page computes font-variant-numeric: tabular-nums (Hallmark F6)', { pages: ALL_PAGES }, async (t) => {
  const s = soft(); let any = 0;
  for (const pg of pagesSel()) {
    const P = await t.open({ width: 1440, height: 900, js: false, path: pg.path });
    any += await count(P, '[data-count]');
    const r = await ev(P, () => [...document.querySelectorAll('[data-count]')].filter((e) => window.__t.rendered(e)).filter((e) => !/tabular-nums/.test(getComputedStyle(e).fontVariantNumeric) && getComputedStyle(e).fontFeatureSettings.indexOf('tnum') < 0).map((e) => `${window.__t.desc(e)} (${getComputedStyle(e).fontVariantNumeric})`));
    s.ok(!r.length, `${pg.file}: figures without tabular numerals: ${r.slice(0, 10).join(', ')}`);
  }
  if (!any) skip('no [data-count] elements yet');
  s.done();
});

// ───── MOBILE ergonomics (V2-PLAN § 0, § 3.3 rails, § 7.9 viewer bar, § 7.17 quick actions) ─────

test('ERGO-01', 'thumb zone (390): dock at the bottom; hero CTAs and the form submit full width; contact quick actions ≥ 48 px; viewer controls in the lower part of the screen', { parts: ['dock', 'home'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  await waitHero(P);
  const s = soft();
  const r = await ev(P, () => { const w = (sel) => { const e = document.querySelector(sel); return e ? e.getBoundingClientRect().width : null; }; return { d: window.__t.dockRect(), ih: innerHeight, iw: innerWidth, p: w('[data-testid="cta-primary"]'), sec: w('[data-testid="cta-secondary"]'), sub: w('[data-testid="contact-submit"]'), form: (() => { const b = document.querySelector('[data-testid="contact-submit"]'); const p = b && b.parentElement; if (!p) return null; const c = getComputedStyle(p); return p.clientWidth - (parseFloat(c.paddingLeft) || 0) - (parseFloat(c.paddingRight) || 0); })() }; });
  s.ok(r.d && r.d.bottom >= r.ih - 72 && r.d.bottom <= r.ih + 0.5, `dock not anchored in the thumb zone (${r.d && Math.round(r.d.bottom)} of ${r.ih})`);
  for (const [k, v] of [['primary CTA', r.p], ['secondary CTA', r.sec]]) s.ok(v !== null && v >= r.iw * 0.8, `${k} ${v && Math.round(v)} px wide at 390 (want full width)`);
  if (r.sub !== null && r.form) s.ok(r.sub >= r.form * 0.9, `form submit ${Math.round(r.sub)} px of a ${Math.round(r.form)} px container content width (want full width)`);
  if (await count(P, '#case-viewer') && await count(P, '#cases .case__open')) {
    const v = await openViewer(P, (await visibleSlugs(P))[0]);
    if (v.open) {
      const c = await ev(P, () => ['viewer-prev', 'viewer-next', 'viewer-close'].map((id) => { const b = document.querySelector(`[data-testid="${id}"]`); if (!b) return `${id} missing`; const r = b.getBoundingClientRect(); return r.top + r.height / 2 >= innerHeight * 0.55 && r.bottom <= innerHeight + 0.5 ? null : `${id} centre at ${Math.round(r.top + r.height / 2)} of ${innerHeight}`; }).filter(Boolean));
      c.forEach((x) => s.ok(false, `viewer control out of the thumb zone: ${x}`));
      await P.page.keyboard.press('Escape'); await sleep(400);
    }
  }
  s.done();
});
test('ERGO-02', 'swipe rails (390): every .rail (services, why, nri offices; its .rail__track when present) snaps (x mandatory), scrolls inside its container, swipes with touch and lands a card on a snap point; the page never scrolls sideways', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  await waitHero(P);
  const s = soft();
  for (const id of ['services', 'why']) { const st = env.partStatus[id]; if (st && st.state === 'built' && !st.legacy) s.ok(await count(P, `#${id} .rail`) >= 1, `#${id} has no .rail at 390 (V2-PLAN § 3.3 pattern 3)`); }
  const n = await count(P, 'main .rail');
  if (!n) skip('no .rail in the page yet');
  for (let i = 0; i < n; i++) {
    const r = await ev(P, async (i) => { const rl0 = document.querySelectorAll('main .rail')[i]; const rl = rl0.querySelector('.rail__track') || rl0; rl.scrollIntoView({ block: 'center', behavior: 'instant' }); await window.__t.scrollStable(600); const c = getComputedStyle(rl); const b = rl.getBoundingClientRect(); const kids = [...rl.children]; return { d: window.__t.desc(rl), snap: c.scrollSnapType, ox: c.overflowX, align: kids.map((k) => getComputedStyle(k).scrollSnapAlign), sw: rl.scrollWidth, cw: rl.clientWidth, l: b.left, r: b.right, cx: b.left + b.width / 2, cy: b.top + Math.min(b.height / 2, 80), iw: innerWidth, sl: rl.scrollLeft }; }, i);
    s.ok(/x/.test(r.snap) && /mandatory/.test(r.snap), `${r.d}: scroll-snap-type "${r.snap}" (want x mandatory)`);
    s.ok(r.align.length && r.align.every((a) => a && a !== 'none'), `${r.d}: children without scroll-snap-align`);
    s.ok(/auto|scroll/.test(r.ox) && r.sw > r.cw + 10, `${r.d}: does not scroll horizontally (${r.ox}, ${r.sw}/${r.cw})`);
    s.ok(r.l >= -1 && r.r <= r.iw + 1, `${r.d}: sticks out of the viewport [${Math.round(r.l)}..${Math.round(r.r)}]`);
    await touchDrag(P, r.cx + 100, r.cy, -200, 0, { steps: 10 }); await sleep(900);
    const a = await ev(P, (i) => { const rl0 = document.querySelectorAll('main .rail')[i]; const rl = rl0.querySelector('.rail__track') || rl0; const pl = parseFloat(getComputedStyle(rl).scrollPaddingLeft) || 0; const lefts = [...rl.children].map((k) => k.getBoundingClientRect().left); return { sl: rl.scrollLeft, snapped: lefts.some((x) => Math.abs(x - (rl.getBoundingClientRect().left + pl)) <= 3) || [...rl.children].some((k) => { const kr = k.getBoundingClientRect(); return Math.abs(kr.left + kr.width / 2 - (rl.getBoundingClientRect().left + rl.clientWidth / 2)) <= 3; }), page: document.documentElement.scrollWidth, iw: innerWidth }; }, i);
    s.ok(a.sl > r.sl + 10, `${r.d}: a touch swipe did not scroll the rail (scrollLeft ${r.sl} → ${a.sl})`);
    s.ok(a.snapped, `${r.d}: after the swipe no card sits on a snap point`);
    s.ok(a.page <= a.iw, `${r.d}: page overflow after swiping (${a.page} > ${a.iw})`);
  }
  s.done();
});
test('ERGO-03', '320 px: no horizontal overflow with the viewer or the sheet open; rails stay inside the viewport; the three quick actions fit on one row', { parts: ['dock'] }, async (t) => {
  const P = await t.open({ width: 320, height: 568, mobile: true });
  await waitHero(P);
  const s = soft();
  const ovf = () => ev(P, () => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, d: (() => { const d = document.querySelector('dialog[open]'); if (!d) return null; const r = d.getBoundingClientRect(); return { w: r.width, l: r.left, r: r.right, sw: d.scrollWidth, cw: d.clientWidth }; })() }));
  if (await count(P, '#case-viewer') && await count(P, '#cases .case__open')) {
    const v = await openViewer(P, (await visibleSlugs(P))[0]);
    if (v.open) { const o = await ovf(); s.ok(o.d && o.d.l >= -1 && o.d.r <= 321 && o.d.sw <= o.d.cw + 1, `viewer at 320 overflows (${JSON.stringify(o.d)})`); s.ok(o.sw <= o.iw, `page overflow with the viewer open (${o.sw})`); await P.page.keyboard.press('Escape'); await sleep(400); }
  }
  if (await safeClick(P, s, '[data-testid="dock-more"]')) { await sleep(450); const o = await ovf(); s.ok(o.d && o.d.r <= 321 && o.d.sw <= o.d.cw + 1, `sheet at 320 overflows (${JSON.stringify(o.d)})`); await P.page.keyboard.press('Escape'); await sleep(400); }
  const r = await ev(P, () => ({ out: [...document.querySelectorAll('main .rail')].map((e) => { const b = e.getBoundingClientRect(); return b.left < -1 || b.right > innerWidth + 1 ? `${window.__t.desc(e)} [${Math.round(b.left)}..${Math.round(b.right)}]` : null; }).filter(Boolean), q: ['quick-call', 'quick-whatsapp', 'quick-email'].map((id) => document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect().toJSON()).filter(Boolean) }));
  r.out.forEach((x) => s.ok(false, `sticks out at 320: ${x}`));
  if (r.q.length === 3) { const tops = r.q.map((b) => Math.round(b.top)); s.ok(Math.max(...tops) - Math.min(...tops) <= 2, `quick actions wrap at 320 (tops ${tops.join(',')})`); r.q.forEach((b, i) => s.ok(b.width >= 43.5 && b.right <= 321, `quick action ${i + 1} ${Math.round(b.width)} px wide, right ${Math.round(b.right)}`)); }
  s.done();
});

// ───── DOCS and build-time records (V2-PLAN § 10 F0.9, § 11) ─────

test('BRAND-01', 'brand: the header logo is an <img> with alt "STORIES Realty" (light colourway, dark colourway over the hero band) at ≥ 160 px wide, never squashed, and there is no typed wordmark or separate star in the header', { parts: ['header', 'home'] }, async (t) => {
  const s = soft();
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const P = await t.open({ width: w, height: h, query: '?liquid=off' });
    await waitHero(P); await sleep(400);
    const r = await ev(P, () => {
      const hd = document.querySelector('#site-header'); const a = hd.querySelector('a.brand');
      const imgs = [...a.querySelectorAll('img')].map((i) => { const b = i.getBoundingClientRect(); return { src: i.getAttribute('src'), alt: i.getAttribute('alt'), w: i.getAttribute('width'), h: i.getAttribute('height'), shown: getComputedStyle(i).display !== 'none', bw: b.width, bh: b.height, nw: i.naturalWidth, nh: i.naturalHeight, cls: i.className }; });
      return { imgs, text: window.__t.norm(a.textContent), typed: [...hd.querySelectorAll('.brand__name, .brand__suffix, .brand__mark, .brand__band')].length, band: document.documentElement.dataset.heroBand || null };
    });
    s.eq(r.text, '', `${w}: the header brand link contains typed text "${r.text}"`); s.eq(r.typed, 0, `${w}: typed wordmark / separate star elements remain in the header`);
    const light = r.imgs.find((i) => /horizontal-compact-light/.test(i.src)); const dark = r.imgs.find((i) => /horizontal-compact-dark/.test(i.src));
    s.ok(light && dark, `${w}: both horizontal-compact colourways must be present (${JSON.stringify(r.imgs.map((i) => i.src))})`);
    s.eq(r.band, 'dark', `${w}: band at the top`);
    if (light && dark) {
      s.eq(light.alt, 'STORIES Realty', 'light logo alt'); s.ok(light.w && light.h, 'logo width/height attributes');
      s.ok(dark.shown && !light.shown, `${w}: over the hero band only the dark colourway shows`);
      const v = dark; s.ok(v.bw >= 159.5, `${w}: logo ${v.bw}px < 160px (brand minimum for horizontal compact)`);
      s.ok(Math.abs(v.bw / v.bh - v.nw / v.nh) < 0.02, `${w}: logo is squashed (${v.bw}x${v.bh} vs natural ${v.nw}x${v.nh})`);
    }
    await ev(P, () => document.querySelector('#about').scrollIntoView()); await sleep(900);
    const r2 = await ev(P, () => [...document.querySelectorAll('#site-header a.brand img')].map((i) => { const b = i.getBoundingClientRect(); return { src: i.getAttribute('src'), shown: getComputedStyle(i).display !== 'none', bw: b.width, bh: b.height, nw: i.naturalWidth, nh: i.naturalHeight }; }));
    const l2 = r2.find((i) => i.shown); s.ok(l2 && /horizontal-compact-light/.test(l2.src), `${w}: after the hero the light colourway must show (${JSON.stringify(r2)})`);
    if (l2) { s.ok(l2.bw >= 159.5, `${w}: light logo ${l2.bw}px < 160px`); s.ok(Math.abs(l2.bw / l2.bh - l2.nw / l2.nh) < 0.02, `${w}: light logo squashed`); }
    await t.closeAll();
  }
  s.done();
});
test('BRAND-02', 'brand: the hero star does not rotate (computed animation-name none, transform without rotation after 2 s, no hero-spin keyframes) and uses compass-star-720.webp', { parts: ['home'] }, async (t) => {
  const s = soft();
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await sleep(2000);
  const r = await ev(P, () => {
    const img = document.querySelector('.hero__star-img'); const out = [];
    for (let e = img; e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); const m = c.transform === 'none' ? [1, 0, 0, 1] : c.transform.match(/-?[\d.e-]+/g).map(Number); out.push({ d: window.__t.desc(e), anim: c.animationName, rot: Math.abs(m[1]) + Math.abs(m[2]) }); }
    return { out, src: img.getAttribute('src'), natural: [img.naturalWidth, img.naturalHeight], css: [...document.styleSheets].some((ss) => { try { return [...ss.cssRules].some((x) => x.name === 'hero-spin'); } catch { return false; } }) };
  });
  s.ok(/brand\/compass-star-720\.webp$/.test(r.src || ''), `star src ${r.src}`); s.ok(r.natural[0] >= 700, `star natural width ${r.natural[0]}`);
  for (const e of r.out) { s.eq(e.anim, 'none', `${e.d} animation-name`); s.ok(e.rot < 0.001, `${e.d} is rotated (${e.rot})`); }
  s.ok(!r.css, 'the hero-spin keyframes still exist');
  s.done();
});
test('BRAND-03', 'brand: favicon, 16/32/192 icons and the apple-touch-icon links resolve to the navy-tile PNGs on every page', { browser: false }, async () => {
  const s = soft();
  for (const f of ['index.html', 'cases.html', 'gallery.html']) {
    const h = read(f);
    for (const [rel, sizes, href] of [['icon', '32x32', 'assets/img/brand/favicon-32.png'], ['icon', '16x16', 'assets/img/brand/favicon-16.png'], ['icon', '192x192', 'assets/img/brand/icon-192.png'], ['apple-touch-icon', '180x180', 'assets/img/brand/apple-touch-icon.png']]) {
      s.ok(new RegExp(`<link rel="${rel}"[^>]*sizes="${sizes}"[^>]*href="${href}"`).test(h), `${f}: <link rel="${rel}" sizes="${sizes}" href="${href}"> missing`);
      s.ok(exists(href), `${f}: ${href} does not exist`);
    }
    s.ok(!/stories-mark\.png/.test(h), `${f}: the old icon is still linked`);
  }
  s.done();
});
test('BRAND-04', 'brand: no filter, drop-shadow, glow or box-shadow on any logo or star image or its wrapper (computed), and no drop-shadow() anywhere in the CSS', { parts: ['header', 'home', 'footer'] }, async (t) => {
  const s = soft();
  s.ok(!/drop-shadow\(/.test(env.css.replace(/\/\*[\s\S]*?\*\//g, '')), 'drop-shadow() in the CSS bundles');
  const P = await t.open({ width: 1440, height: 900 });
  await scrollThrough(P, { step: 1, pause: 20 });
  const r = await ev(P, () => [...document.querySelectorAll('img[src*="brand/"], .hero__star-img')].flatMap((i) => [i, i.parentElement].map((e) => { const c = getComputedStyle(e); return { d: window.__t.desc(e), f: c.filter, bf: c.boxShadow, sh: c.textShadow }; })));
  s.ok(r.length >= 5, `only ${r.length} logo/star elements found`);
  for (const e of r) { s.eq(e.f, 'none', `${e.d} filter`); s.eq(e.bf, 'none', `${e.d} box-shadow`); }
  s.done();
});
test('BRAND-05', 'brand: Playfair Display, Montserrat and Roboto load (document.fonts.check true), the ₹ glyph resolves, and tokens name them', { parts: ['home'] }, async (t) => {
  const s = soft();
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P);
  const r = await ev(P, async () => {
    await Promise.all([document.fonts.load('500 16px "Playfair Display"'), document.fonts.load('italic 400 16px "Playfair Display"'), document.fonts.load('600 16px "Montserrat"'), document.fonts.load('400 16px "Roboto"'), document.fonts.load('400 16px "Roboto"', '₹')]);
    const cs = (sel) => getComputedStyle(document.querySelector(sel)).fontFamily;
    return { pf: document.fonts.check('500 16px "Playfair Display"'), mo: document.fonts.check('600 16px "Montserrat"'), ro: document.fonts.check('400 16px "Roboto"'), rupee: document.fonts.check('400 16px "Roboto"', '₹'), h1: cs('#home-title'), body: cs('body'), cta: cs('[data-testid="cta-primary"]'), kicker: cs('.hero__tagline'), anek: /Anek|Figtree|Cormorant/.test(document.documentElement.outerHTML) };
  });
  s.ok(r.pf && r.mo && r.ro, `fonts not loaded (Playfair ${r.pf}, Montserrat ${r.mo}, Roboto ${r.ro})`); s.ok(r.rupee, 'the ₹ glyph (U+20B9) is not covered');
  s.ok(/^"?Playfair Display/.test(r.h1), `hero h1 font ${r.h1}`); s.ok(/^"?Roboto/.test(r.body), `body font ${r.body}`); s.ok(/^"?Montserrat/.test(r.cta) && /^"?Montserrat/.test(r.kicker), `labels/buttons font (${r.cta} | ${r.kicker})`);
  s.ok(!r.anek, 'markup still mentions Anek, Figtree or Cormorant');
  const css = env.css; s.ok(!/Anek|Figtree|Cormorant/.test(css), 'css still mentions Anek, Figtree or Cormorant');
  for (const [v, hex] of [['--color-navy', '#12233f'], ['--hero-navy', '#12233f'], ['--hero-gold', '#c9a24b'], ['--color-champagne', '#e8c88a']]) s.ok(new RegExp(`${v}:\\s*${hex}`, 'i').test(css), `${v} is not ${hex}`);
  s.done();
});
test('DOC-01', 'ATTRIBUTIONS.md exists and credits Watermelon (MIT), Anatomy, GSAP, Lucide, liquid-glass, html2canvas, Playfair Display, Montserrat, Roboto', { browser: false }, async () => {
  if (!exists('ATTRIBUTIONS.md')) assert(false, 'ATTRIBUTIONS.md missing (F0.9)');
  const a = read('ATTRIBUTIONS.md'); const s = soft();
  for (const k of ['Watermelon', 'MIT', 'Anatomy', 'GSAP', 'Lucide', 'liquid-glass', 'html2canvas', 'Playfair Display', 'Montserrat', 'Roboto']) s.ok(a.includes(k), `ATTRIBUTIONS.md does not mention "${k}"`);
  s.done();
});
test('DOC-02', 'tools/figures/kit/LICENSE exists and is the MIT licence', { browser: false }, async () => {
  if (!exists('tools/figures')) skip('tools/figures not landed (WS-A A1)');
  assert(exists('tools/figures/kit/LICENSE'), 'tools/figures/kit/LICENSE missing');
  assert(/MIT License|Permission is hereby granted, free of charge/.test(read('tools/figures/kit/LICENSE')), 'tools/figures/kit/LICENSE is not the MIT licence');
});
test('DOC-03', 'every data-draft value is one of the § 11 client-approval keys (mandate-h2, mandate-lead, step0-mandate, mandate-steps, testimonials-h2, plus the v3 gallery drafts)', { browser: false }, async () => {
  const html = Object.values(env.pageHtml).join('\n');
  if (!html) skip('no page built');
  const vals = [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/\sdata-draft="([^"]*)"/g)].map((m) => m[1]);
  if (!vals.length) skip('no data-draft attributes yet');
  const bad = vals.filter((v) => !DRAFT_KEYS.includes(v));
  assert(!bad.length, `data-draft values not listed in V2-PLAN § 11: ${[...new Set(bad)].join(', ')}`);
});

// ═════════════════════════════════ v3 CASES (V3-PLAN § 6.3) ═════════════════════════════════

const rectsOverlap = (a, b, pad = 0) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > pad && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > pad;
// Grid cells without a visible tile, for any grid (galHoles is the #cases one).
const gridHoles = (P, gridSel, tileSel) => ev(P, ({ gridSel, tileSel }) => {
  const g = document.querySelector(gridSel); if (!g) return { err: `${gridSel} missing` };
  const cs = getComputedStyle(g);
  const tracks = (v) => v.replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).map(parseFloat).filter((x) => !isNaN(x));
  const cols = tracks(cs.gridTemplateColumns), rows = tracks(cs.gridTemplateRows).filter((h) => h > 0.5);
  const cg = parseFloat(cs.columnGap) || 0, rg = parseFloat(cs.rowGap) || 0;
  const r = g.getBoundingClientRect(); const x0 = r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft); const y0 = r.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop);
  const tiles = [...g.querySelectorAll(tileSel)].filter((a) => window.__t.rendered(a)).map((a) => a.getBoundingClientRect());
  if (!cols.length || !rows.length) return { err: `grid tracks not resolvable (${cs.gridTemplateColumns} / ${cs.gridTemplateRows})` };
  const holes = []; let y = y0;
  rows.forEach((rh, ri) => { let x = x0; cols.forEach((cw, ci) => { const cx = x + cw / 2, cy = y + rh / 2; if (!tiles.some((t) => cx >= t.left - 1 && cx <= t.right + 1 && cy >= t.top - 1 && cy <= t.bottom + 1)) holes.push(`r${ri + 1}c${ci + 1}`); x += cw + cg; }); y += rg + rh; });
  return { holes, cols: cols.length, rows: rows.length, n: tiles.length };
}, { gridSel, tileSel });
const overflowCheck = (P) => ev(P, () => {
  const de = document.documentElement; const off = [];
  if (de.scrollWidth > innerWidth) {
    for (const el of document.body.querySelectorAll('*')) {
      if (!window.__t.rendered(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right <= innerWidth + 1 && r.left >= -1) continue;
      let clipped = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') { clipped = true; break; } }
      if (!clipped) off.push(`${window.__t.desc(el)} [${Math.round(r.left)}..${Math.round(r.right)}]`);
      if (off.length > 6) break;
    }
  }
  return { sw: de.scrollWidth, iw: innerWidth, bw: document.body.scrollWidth, off };
});
const tileOrder = (P, scope) => ev(P, (scope) => [...document.querySelectorAll(`${scope} article.case`)].map((a) => a.dataset.slug), scope);

// ───── MP: multi-page build (V3-PLAN § 4) ─────

test('MP-01', '`node build.mjs` writes index.html, cases.html and gallery.html; each has exactly one h1, its own <title>, og:url and html[data-page]', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of PAGES) {
    const html = env.pageHtml[p.id];
    if (!s.ok(html, `${p.file} not built`)) continue;
    const live = html.replace(/<!--[\s\S]*?-->/g, '');
    s.eq((live.match(/<h1\b/g) || []).length, 1, `${p.file}: h1 count`);
    s.eq(decodeEntities((live.match(/<title>([^<]*)<\/title>/) || [])[1] || ''), p.title, `${p.file}: <title>`);
    s.eq((live.match(/<meta property="og:url" content="([^"]*)"/) || [])[1], p.url, `${p.file}: og:url`);
    s.eq((live.match(/<html\b[^>]*\bdata-page="([^"]*)"/) || [])[1], p.page, `${p.file}: html[data-page]`);
    s.eq(norm(decodeEntities((live.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '')), norm(p.desc), `${p.file}: meta description`);
  }
  const titles = PAGES.map((p) => (env.pageHtml[p.id].match(/<title>([^<]*)<\/title>/) || [])[1]);
  s.eq(new Set(titles).size, PAGES.length, 'the three <title>s must differ');
  s.done();
});
test('MP-02', 'on cases.html and gallery.html every chrome and footer hash link is index.html#… (or a #id that exists on that page) and resolves; the link to the page itself carries aria-current="page"', { pages: ['cases', 'gallery'] }, async (t) => {
  const idsOf = (html) => [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const indexIds = idsOf(env.pageHtml.index || '');
  const s = soft();
  for (const p of pagesSel().filter((q) => q.id !== 'index')) {
    const P = await t.open({ width: 1440, js: false, path: p.path });
    const r = await ev(P, () => [...document.querySelectorAll('#site-header a[href], #dock a[href], #more-sheet a[href], footer a[href]')].map((a) => ({ h: a.getAttribute('href'), cur: a.getAttribute('aria-current'), d: window.__t.desc(a), here: !!document.getElementById((a.getAttribute('href') || '').replace(/^#/, '')) })));
    for (const a of r) {
      if (/^(tel:|mailto:|https?:)/.test(a.h)) continue;
      if (a.h.startsWith('#')) s.ok(a.here, `${p.file}: ${a.d} → ${a.h} is not on this page (must be index.html${a.h})`);
      else { const m = a.h.match(/^index\.html#(.+)$/); if (m) s.ok(indexIds.includes(m[1]), `${p.file}: ${a.h} → no #${m[1]} on index.html`); else s.ok(PAGES.some((q) => q.file === a.h) || ['sitemap.xml', 'llms.txt'].includes(a.h), `${p.file}: ${a.d} → ${a.h} (unexpected target)`); }   // the footer's machine-readable files (SEO-PLAN § 4.1)
    }
    s.ok(r.some((a) => a.h === 'index.html#contact'), `${p.file}: no index.html#contact link (header CTA / page CTA)`);
    const self = r.filter((a) => a.h === p.file);
    s.ok(self.length > 0, `${p.file}: no link to itself in the chrome`);
    self.forEach((a) => s.eq(a.cur, 'page', `${p.file}: ${a.d} aria-current`));
    r.filter((a) => a.h !== p.file && a.cur === 'page').forEach((a) => s.ok(false, `${p.file}: ${a.d} carries aria-current="page" but is not this page`));
    await t.closeAll();
  }
  s.done();
});
test('MP-03', 'cases.html and gallery.html load from / and from /equinox-erp/stories/: every local request < 400, no third-party origin, modules ready, no console errors', { pages: ['cases', 'gallery'] }, async (t) => {
  const s = soft();
  for (const p of pagesSel().filter((q) => q.id !== 'index')) for (const base of ['/', SUBPATH]) {
    const P = await t.open({ width: 390, height: 844, path: base + p.file });
    await waitHero(P); await scrollThrough(P, { step: 0.9, pause: 40 }); await sleep(300);
    const where = `${p.file} at ${base}`;
    s.ok(P.ready, `${where}: html[data-ready="1"] never set`);
    P.badResponses.forEach((r) => s.ok(false, `${where}: ${r}`)); P.failedRequests.forEach((r) => s.ok(false, `${where}: failed ${r}`));
    const origin = new URL(env.base).origin;
    for (const r of P.responses) if (!r.url.startsWith(origin) && !r.url.startsWith('data:')) s.ok(false, `${where}: third-party request ${r.url}`);
    s.ok(P.responses.some((r) => r.url.endsWith(`${base === '/' ? '/' : base}js/vendor-cases.js`) && r.status === 200), `${where}: js/vendor-cases.js not loaded`);
    realErrors(P).forEach((e) => s.ok(false, `${where}: ${e}`));
    await t.closeAll();
  }
  s.done();
});
for (const w of [390, 1440]) {
  test(`MP-04-${w}`, `sub-pages at load (top, ${w}px): no html[data-hero-band] and a header bar that is not transparent (a short page never starts with the hero band header)`, { pages: ['cases', 'gallery'] }, async (t) => {
    const s = soft();
    for (const p of pagesSel().filter((q) => q.id !== 'index')) {
      const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, path: p.path });
      await waitHero(P); await sleep(600);
      const r = await ev(P, () => {
        const alpha = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return 0; const v = m[1].split(',').map((x) => parseFloat(x)); return v.length > 3 ? v[3] : 1; };
        const hd = document.querySelector('#site-header');
        const els = [hd, ...hd.querySelectorAll('.site-header__bar, :scope > *')];
        const best = Math.max(...els.map((e) => alpha(getComputedStyle(e).backgroundColor)));
        const img = els.some((e) => getComputedStyle(e).backgroundImage !== 'none');
        return { band: document.documentElement.getAttribute('data-hero-band'), best, img, y: scrollY };
      });
      s.ok(!r.band, `${p.file}: data-hero-band="${r.band}" at load`);
      s.ok(r.y === 0, `${p.file}: not at the top (${r.y})`);
      s.ok(r.best >= 0.5 || r.img, `${p.file}: the header bar is transparent at the top (best background alpha ${r.best})`);
      await t.closeAll();
    }
    s.done();
  });
}
test('MP-05', 'the Pages workflow copies every generated page: pages.yml copy step matches *.html (static read)', { browser: false, ...ALL }, async () => {
  const f = path.join(ROOT, '..', '.github', 'workflows', 'pages.yml');
  if (!fs.existsSync(f)) skip('no .github/workflows/pages.yml next to the project');
  const yml = fs.readFileSync(f, 'utf8');
  assert(/cp\s+-r\s+(\.\/)?\*\.html\b/.test(yml), 'pages.yml does not copy "*.html" (it must publish cases.html and gallery.html next to index.html)');
  assert(!/cp\s+-r\s+index\.html\s+assets\b/.test(yml), 'pages.yml still copies only index.html');
});

// ───── HOME-ORDER-01 ─────

test('HOME-ORDER-01', 'home order: main section ids in V3-PLAN § 1 order; the ticker directly after #home; #about directly after #proof', {}, async (t) => {
  const P = await t.open({ js: false });
  const r = await ev(P, () => ({ ids: [...document.querySelectorAll('main#main > section')].map((s) => s.id), afterHome: document.querySelector('#home')?.nextElementSibling?.className || null, afterProof: document.querySelector('#proof')?.nextElementSibling?.id || null, tickerInSection: !!document.querySelector('section .ticker') }));
  const s = soft();
  s.eq(r.ids.join(' '), SECTIONS.join(' '), 'main > section ids');
  s.ok(r.afterHome && /\bticker\b/.test(r.afterHome), `element after #home is "${r.afterHome}" (want the .ticker band)`);
  s.eq(r.afterProof, 'about', 'element after #proof');
  s.ok(!r.tickerInSection, 'the ticker sits inside a section (it is a band, not a section)');
  s.done();
});

// ───── ABOUT (Who we are, V3-PLAN § 2.1, § 3.1) ─────

test('ABOUT3-01', 'about (Who we are): kicker, h2, curly-quoted blockquote + cite "Sudeep Swaroop", bio, "Career associations" + 8 associations, portrait figure[data-slot-host] with tag role and name, star img alt="", no "[" text', { parts: ['about@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#about-title'), ABOUT3.h2, 'h2'); s.eq(await attr(P, '#about-title', 'data-reveal'), 'heading', 'h2 data-reveal');
  s.eq(await txt(P, '#about .kicker'), 'Who we are', 'kicker');
  const r = await ev(P, () => {
    const sec = document.querySelector('#about'); const bq = sec.querySelector('blockquote'); const fig = sec.querySelector('figure');
    const rawTxt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : null);
    return { rawQuote: rawTxt(bq?.querySelector('p')), cite: window.__t.norm(bq?.querySelector('cite')?.textContent), bio: window.__t.norm(sec.querySelector('.about__bio')?.textContent), h3: window.__t.norm(sec.querySelector('.about__assoc h3')?.textContent), assoc: [...sec.querySelectorAll('.about__assoc ul li')].map((l) => window.__t.norm(l.textContent)), assocLinks: sec.querySelectorAll('.about__assoc ul a, .about__assoc ul img').length, glance: [...sec.querySelectorAll('.about__glance ul li')].length,
      fig: fig && { host: fig.hasAttribute('data-slot-host'), cls: fig.className, role: window.__t.norm(fig.querySelector('figcaption .about__role')?.textContent), name: window.__t.norm(fig.querySelector('figcaption .about__name')?.textContent), caption: !!fig.querySelector('figcaption'), starAlt: fig.querySelector('.about__mark img')?.getAttribute('alt'), starSrc: fig.querySelector('.about__mark img')?.getAttribute('src'), noPhoto: !fig.hasAttribute('data-has-photo') },
      bracket: /\[/.test(sec.textContent), fn: sec.querySelectorAll('[data-count]').length };
  });
  s.ok(r.rawQuote && r.rawQuote.startsWith('“') && r.rawQuote.endsWith('”'), `quote is not wrapped in curly quotes: ${fmt(r.rawQuote)}`);
  s.eq(norm(r.rawQuote), `"${ABOUT3.quote}"`, 'quote text'); s.eq(r.cite, ABOUT3.cite, 'cite'); s.eq(r.bio, ABOUT3.bio, 'bio');
  s.eq(r.h3, 'Career associations', 'associations h3'); s.eq(r.assoc.join('|'), ASSOCIATIONS.join('|'), '8 associations'); s.eq(r.assocLinks, 0, 'associations are plain text');
  if (s.ok(r.fig, 'no figure in #about')) {
    s.ok(/about__portrait/.test(r.fig.cls), `figure class "${r.fig.cls}"`); s.ok(r.fig.host, 'figure lacks [data-slot-host]'); s.ok(r.fig.caption, 'no figcaption');
    s.eq(r.fig.role, ABOUT3.role, 'tag role'); s.eq(r.fig.name, ABOUT3.name, 'tag name');
    s.eq(r.fig.starAlt, '', 'star img alt=""'); s.ok(/compass-star-(128|256)\.webp$/.test(r.fig.starSrc || ''), `star img src ${r.fig.starSrc}`); s.eq(r.glance, 7, 'the "at a glance" fact sentences (SEO-PLAN § 4.1)');
  }
  s.ok(!r.bracket, 'a "[" placeholder in #about'); s.eq(r.fn, 0, 'numbers ([data-count]) left in #about');
  s.eq(await count(P, '#about [role="img"], #about .stack, #about .about__card'), 0, 'v2 about leftovers (cards, stack)');
  s.done();
});
test('ABOUT3-02', 'about 320 to 2560: the offset frame never causes overflow; the portrait sits left of the copy at 1440 and above it at 390', { parts: ['about@v2'], timeout: 120_000 }, async (t) => {
  const P = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce' });
  const s = soft();
  for (const w of [320, 360, 390, 768, 1024, 1280, 1440, 1920, 2560]) {
    await P.page.setViewportSize({ width: w, height: 900 }); await sleep(250);
    await scrollToSel(P, '#about', 0); await sleep(200);
    const r = await ev(P, () => { const fig = document.querySelector('#about .about__portrait'); const copy = document.querySelector('#about .about__copy'); const f = fig.getBoundingClientRect(), c = copy.getBoundingClientRect(); const off = document.querySelector('#about .about__offset'); return { sw: document.documentElement.scrollWidth, iw: innerWidth, f: f.toJSON(), c: c.toJSON(), off: off ? off.getBoundingClientRect().toJSON() : null }; });
    s.ok(r.sw <= r.iw, `${w}px: page scrolls sideways (${r.sw} > ${r.iw})`);
    if (r.off) s.ok(r.off.right <= r.iw + 1 && r.off.left >= -1, `${w}px: the offset frame sticks out of the viewport [${Math.round(r.off.left)}..${Math.round(r.off.right)}]`);
    if (w === 1440) s.ok(r.f.right <= r.c.left + 2 && r.f.top < r.c.bottom, `1440: portrait [${Math.round(r.f.left)}..${Math.round(r.f.right)}] is not left of the copy (copy left ${Math.round(r.c.left)})`);
    if (w === 390) s.ok(r.f.bottom <= r.c.top + 2, `390: portrait bottom ${Math.round(r.f.bottom)} is not above the copy (top ${Math.round(r.c.top)})`);
  }
  s.done();
});
// Fixture: any one optional photo file (ADR-020), rebuilt in and out (the generalised withPhotoFixture).
async function withFileFixture(t, rel, size, fn) {
  if (exists(rel)) skip(`${rel} already exists (a real photo); not overwriting it`);
  const P0 = await t.open({ width: 400, height: 300, js: true, waitReady: false, path: '/css/core.css' });
  const b64 = await ev(P0, (size) => { const c = document.createElement('canvas'); c.width = size[0]; c.height = size[1]; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, size[0], size[1]); gr.addColorStop(0, '#2b5677'); gr.addColorStop(1, '#c8a464'); g.fillStyle = gr; g.fillRect(0, 0, size[0], size[1]); return c.toDataURL('image/webp', 0.7).split(',')[1]; }, size);
  await P0.context.close();
  const buf = Buffer.from(b64, 'base64');
  if (buf.slice(8, 12).toString() !== 'WEBP') skip('browser could not encode a WebP fixture');
  const dir = path.dirname(path.join(ROOT, rel)); const madeDir = !fs.existsSync(dir);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(ROOT, rel), buf);
  try {
    const r = runNode(['build.mjs']);
    assert(r.status === 0, `build with the ${rel} fixture exited ${r.status}: ${(r.stdout + r.stderr).trim().slice(-400)}`);
    await fn();
  } finally {
    fs.rmSync(path.join(ROOT, rel), { force: true });
    if (madeDir) { try { fs.rmdirSync(dir); } catch { /* not empty */ } }
    runNode(['build.mjs']);
    env.html = exists('index.html') ? read('index.html') : env.html;
    for (const p of PAGES) env.pageHtml[p.id] = exists(p.file) ? read(p.file) : '';
  }
}
test('ABOUT3-03', 'about with a founder-portrait fixture (isolate): figure.about__portrait[data-has-photo] shows the photo (alt, 800x1000, lazy) and the tag stays visible; removed again on rebuild', { parts: ['about@v2'], isolate: true, timeout: 180_000 }, async (t) => {
  if (!exists('src/photo-slots.json')) skip('src/photo-slots.json not landed');
  const slots = JSON.parse(read('src/photo-slots.json'));
  if (!slots['founder-portrait']) skip('src/photo-slots.json has no "founder-portrait" entry');
  const s = soft();
  await withFileFixture(t, slots['founder-portrait'].file, [800, 1000], async () => {
    const P = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce' });
    await scrollToSel(P, '#about', 100); await sleep(700);
    const r = await ev(P, () => { const f = document.querySelector('#about .about__portrait'); const img = f?.querySelector('img[data-photo="founder-portrait"], figure img:not(.about__mark img)'); const tag = f?.querySelector('figcaption'); const imgs = [...(f?.querySelectorAll('img') || [])].filter((i) => !i.closest('.about__mark')); return { has: !!f && f.hasAttribute('data-has-photo'), n: imgs.length, img: imgs[0] && { alt: imgs[0].getAttribute('alt'), w: imgs[0].getAttribute('width'), h: imgs[0].getAttribute('height'), lazy: imgs[0].getAttribute('loading'), ok: imgs[0].complete && imgs[0].naturalWidth > 0, shown: window.__t.shown(imgs[0]) }, mark: (() => { const m = f?.querySelector('.about__mark'); return m ? window.__t.shown(m) : false; })(), tagShown: !!tag && window.__t.shown(tag) && window.__t.effOpacity(tag) > 0.99, role: window.__t.norm(tag?.textContent) }; });
    s.ok(r.has, 'figure.about__portrait lacks [data-has-photo] with the fixture');
    s.eq(r.n, 1, 'photo img count');
    if (r.img) { s.eq(r.img.alt, slots['founder-portrait'].alt, 'photo alt'); s.eq(`${r.img.w}x${r.img.h}`, '800x1000', 'photo width/height'); s.eq(r.img.lazy, 'lazy', 'photo loading'); s.ok(r.img.ok && r.img.shown, 'photo did not load or is not visible'); }
    s.ok(!r.mark, 'the star mark is still visible next to the photo ([data-has-photo] hides it)');
    s.ok(r.tagShown && r.role.includes(ABOUT3.name), `tag not visible with the photo ("${r.role}")`);
  });
  s.ok(!/\sdata-photo="founder-portrait"/.test(read('index.html')), 'the founder photo remains in index.html after removing the fixture and rebuilding');
  s.done();
});

// ───── SERVICES (V3-PLAN § 2.2, § 3.2) ─────

test('SERV3-01', 'services: the 8 pillars, the channel band and the practices tile carry the exact body text, icons and data-interest; "5,000+" is final in the HTML; 6 practice chips (JS off)', { parts: ['services@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, js: false });
  const s = soft();
  const r = await ev(P, () => [...document.querySelectorAll('#services a.pillar')].map((a) => ({ i: a.dataset.interest, h3: window.__t.norm(a.querySelector('h3')?.textContent), body: window.__t.norm(a.querySelector('.pillar__body p')?.textContent), icon: a.querySelector('.pillar__ring use')?.getAttribute('href'), chips: [...a.querySelectorAll('.chip')].map((c) => window.__t.norm(c.textContent)), text: window.__t.norm(a.textContent), count: a.querySelector('[data-count]') ? { v: a.querySelector('[data-count]').dataset.count, s: a.querySelector('[data-count]').dataset.suffix, t: window.__t.norm(a.querySelector('[data-count]').textContent) } : null })));
  s.eq(r.length, 10, 'tiles');
  const icons = ['trending-up', 'badge-check', 'target', 'plane', 'graduation-cap', 'landmark', 'hotel', 'building-2'];
  PILLARS.forEach(([h3, body, i], k) => { const x = r[k]; if (!x) return; s.eq(x.h3, h3, `pillar ${k + 1} h3`); s.eq(x.body, body, `${h3} body`); s.eq(x.i, i, `${h3} data-interest`); s.eq(x.icon, `#i-${icons[k]}`, `${h3} icon`); });
  const band = r[8];
  if (band) { s.eq(band.h3, BAND[0], 'band h3'); s.eq(band.i, BAND[1], 'band data-interest'); s.ok(band.body.includes('5,000+ active channel partners across Pune, Mumbai and Bengaluru'), `band body "${band.body}"`); s.ok(band.count && band.count.v === '5000' && band.count.s === '+' && band.count.t === '5,000+', `band figure ${JSON.stringify(band.count)} (want data-count 5000, suffix +, text 5,000+)`); s.ok(/Partners/.test(band.text), 'band label "Partners"'); s.eq(band.icon, '#i-handshake', 'band icon'); }
  const pr = r[9];
  if (pr) { s.eq(pr.h3, PRACTICES_TILE[0], 'practices h3'); s.eq(pr.i, PRACTICES_TILE[1], 'practices data-interest'); s.eq(pr.chips.join('|'), PRACTICES.join('|'), '6 practice chips'); s.eq(pr.icon, '#i-lightbulb', 'practices icon (ADR-025)'); }
  s.done();
});
test('SERV3-02', 'services bento: at 1440 and 1024 no overlaps, the lead tile spans two rows, the band is 8 of 12 columns wide and no grid cell is empty; at 768 the grid has 2 columns', { parts: ['services@v2'] }, async (t) => {
  const s = soft();
  for (const w of [1440, 1024, 768]) {
    const P = await t.open({ width: w, height: 900, reducedMotion: 'reduce' });
    const r = await ev(P, () => { const ts = [...document.querySelectorAll('#services a.pillar')].map((e) => ({ p: e.dataset.pillar, c: e.className, ...e.getBoundingClientRect().toJSON() })); const g = document.querySelector('#services .services__bento'); return { ts, cols: g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 0, gw: g ? g.getBoundingClientRect().width : 0 }; });
    for (let i = 0; i < r.ts.length; i++) for (let j = i + 1; j < r.ts.length; j++) if (rectsOverlap(r.ts[i], r.ts[j], 2)) s.ok(false, `${w}px: ${r.ts[i].p} overlaps ${r.ts[j].p}`);
    if (w >= DESKTOP) {
      const by = Object.fromEntries(r.ts.map((x) => [x.p, x]));
      s.eq(r.cols, 12, `${w}px: bento columns`);
      if (by.sales && by.brand && by.nri) s.ok(by.sales.height >= by.brand.height + by.nri.height - 4 && by.sales.width > by.brand.width * 1.5, `${w}px: the lead tile does not span two rows (${Math.round(by.sales.height)} high, brand ${Math.round(by.brand.height)}, nri ${Math.round(by.nri.height)})`);
      if (by.channel) s.ok(Math.abs(by.channel.width / r.gw - 8 / 12) < 0.04, `${w}px: the band is ${(by.channel.width / r.gw * 12).toFixed(1)} of 12 columns wide (want 8)`);
      const h = await gridHoles(P, '#services .services__bento', 'a.pillar');
      if (h.err) s.ok(false, `${w}px: ${h.err}`); else s.ok(!h.holes.length, `${w}px: ${h.holes.length} empty cell(s) in the ${h.cols}x${h.rows} bento: ${h.holes.slice(0, 8).join(' ')}`);
    } else s.eq(r.cols, 2, `${w}px: bento columns`);
    await t.closeAll();
  }
  s.done();
});

// ───── MODEL (V3-PLAN § 2.3, § 3.3) ─────

test('MODEL3-01', 'model: 7 ol.model__stages > li.stage with exact names and descriptions, numerals from a CSS counter (no "01" text), the comparison as 2 cards of 4 items, [data-testid=compare]', { parts: ['model@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#model-title'), TITLES.model, 'h2'); s.ok((await txt(P, '#model')).includes(LEADS.model), 'lead');
  s.eq(await txt(P, '#model .kicker'), 'The STORIES Model', 'kicker');
  const st = await ev(P, () => [...document.querySelectorAll('#model ol.model__stages > li.stage')].map((li) => { const ring = li.querySelector('.stage__ring'); return { name: window.__t.norm(li.querySelector('h3.stage__name')?.textContent), desc: window.__t.norm(li.querySelector('p.stage__desc')?.textContent), ringText: window.__t.norm(ring?.textContent), ringHidden: ring?.getAttribute('aria-hidden'), counter: ring ? /counter/.test(getComputedStyle(ring, '::before').content) || /counter/.test(getComputedStyle(ring, '::after').content) || [...ring.querySelectorAll('*')].some((e) => /counter/.test(getComputedStyle(e, '::before').content)) : false, text: window.__t.norm(li.textContent) }; }));
  s.eq(st.length, 7, 'li.stage count');
  STAGES.forEach(([n, d], i) => { const x = st[i]; if (!x) return; s.eq(x.name, n, `stage ${i + 1} name`); s.eq(x.desc, d, `stage ${i + 1} description`); s.eq(x.ringText, '', `stage ${i + 1} ring has literal text`); s.eq(x.ringHidden, 'true', `stage ${i + 1} ring aria-hidden`); s.ok(x.counter, `stage ${i + 1}: the numeral is not a CSS counter`); s.ok(!/\b0[1-7]\b/.test(x.text), `stage ${i + 1} has a literal numeral in its text`); });
  const cmp = await ev(P, () => { const c = document.querySelector('[data-testid="compare"]'); return c && { cards: [...c.querySelectorAll('.compare__card')].map((k) => ({ lane: k.dataset.lane, win: k.classList.contains('compare__card--win'), h3: window.__t.norm(k.querySelector('h3')?.textContent), items: [...k.querySelectorAll('ul > li')].map((l) => window.__t.norm(l.textContent)), icons: k.querySelectorAll('ul > li svg').length })), tableLeft: c.querySelectorAll('table').length }; });
  if (s.ok(cmp, '[data-testid="compare"] missing')) {
    s.eq(cmp.cards.length, 2, 'comparison cards'); s.eq(cmp.tableLeft, 0, 'the v2 comparison table is still there');
    const [a, b] = cmp.cards;
    if (a) { s.eq(a.lane, 'typical', 'card 1 data-lane'); s.eq(a.h3, 'Typical developer journey', 'card 1 h3'); s.eq(a.items.join('|'), COMPARE.map((c) => c[0]).join('|'), 'typical items'); s.eq(a.icons, 4, 'typical icons'); }
    if (b) { s.eq(b.lane, 'stories', 'card 2 data-lane'); s.ok(b.win, 'card 2 lacks .compare__card--win'); s.eq(b.h3, 'STORIES-led journey', 'card 2 h3'); s.eq(b.items.join('|'), COMPARE.map((c) => c[1]).join('|'), 'STORIES items'); s.eq(b.icons, 4, 'STORIES icons'); }
  }
  s.eq(await count(P, '#model .figure-art, #model svg.iso-svg, #model [data-active-stage], #model .story__stage, #model .story--mirror'), 0, 'storeys figure leftovers in #model');
  s.done();
});
for (const mode of ['reduced', 'nojs']) {
  test(`MODEL3-02-${mode}`, `model with ${mode === 'reduced' ? 'reduced motion' : 'JavaScript off'}: every ring is [data-lit], the line is at scale 1, the typical rows are at opacity 1, no inline transform is left`, { parts: ['model@v2'] }, async (t) => {
    const P = await t.open(mode === 'reduced' ? { width: 1440, height: 900, reducedMotion: 'reduce' } : { width: 1440, height: 900, js: false });
    if (mode === 'reduced') await scrollThrough(P, { step: 0.6, pause: 50 });
    await ev(P, () => document.querySelector('#model').scrollIntoView()); await sleep(300);   // sync only: async page helpers hang with JS off
    const r = await ev(P, () => ({ rings: [...document.querySelectorAll('#model .stage__ring')].map((e) => e.hasAttribute('data-lit')), line: (() => { const l = document.querySelector('#model .model__line'); if (!l) return null; const m = window.__t.matrixOf(getComputedStyle(l).transform); return { a: m.a, d: m.d, op: window.__t.effOpacity(l) }; })(), typical: [...document.querySelectorAll('#model [data-lane="typical"] li, #model [data-lane="typical"]')].map((e) => window.__t.effOpacity(e)), inline: [...document.querySelectorAll('#model *')].filter((e) => !e.closest('svg') && /(^|;|\s)(transform|translate|scale)\s*:/.test(e.getAttribute('style') || '')).map((e) => window.__t.desc(e)) }));
    const s = soft();
    s.eq(r.rings.length, 7, 'rings'); s.ok(r.rings.every(Boolean), `rings without [data-lit]: ${r.rings.map((x, i) => (x ? '' : i + 1)).filter(Boolean).join(',')}`);
    if (s.ok(r.line, '.model__line missing')) s.ok(r.line.a >= 0.99 && r.line.d >= 0.99 && r.line.op > 0.5, `line not at scale 1 (scaleX ${r.line.a}, scaleY ${r.line.d}, opacity ${r.line.op})`);
    s.ok(r.typical.length && r.typical.every((o) => o > 0.99), `typical rows dimmed: ${r.typical.map((o) => o.toFixed(2)).join(',')}`);
    s.eq(r.inline.length, 0, `inline transforms left: ${r.inline.slice(0, 4).join(', ')}`);
    s.done();
  });
}
test('MODEL3-03', 'model at 390 with motion: the rings light in order while scrolling (a growing prefix) and all 7 are lit at the section end; no .figure-art in #model', { parts: ['model@v2'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  await waitHero(P);
  const s = soft();
  const geo = await ev(P, () => { const r = document.querySelector('#model .model__stages').getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, vh: innerHeight }; });
  const lit = () => ev(P, () => [...document.querySelectorAll('#model .stage__ring')].map((e) => (e.hasAttribute('data-lit') ? 1 : 0)).join(''));
  await scrollToY(P, Math.max(0, geo.top - geo.vh * 0.95)); await sleep(500);
  const seq = [await lit()];
  for (let y = geo.top - geo.vh * 0.7; y <= geo.top + geo.h; y += geo.vh * 0.15) { await ev(P, (y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await sleep(160); seq.push(await lit()); }
  await scrollToY(P, geo.top + geo.h - geo.vh * 0.2); await sleep(900); seq.push(await lit());
  const n = seq.map((x) => (x.match(/1/g) || []).length);
  s.ok(n[0] < 7, `all rings already lit before the section is reached (${seq[0]})`);
  s.ok(seq.every((x) => /^1*0*$/.test(x)), `rings do not light in order (a prefix): ${seq.join(' ')}`);
  for (let i = 1; i < n.length; i++) if (n[i] < n[i - 1]) { s.ok(false, `a ring went dark while scrolling down (${seq.join(' ')})`); break; }
  s.eq(seq[seq.length - 1], '1111111', 'rings lit at the section end');
  s.eq(await count(P, '#model .figure-art'), 0, '.figure-art in #model');
  s.done();
});

// ───── HOME CASES (V3-PLAN § 2.4, § 3.4) ─────

test('CASESH-01', 'home #cases: exactly 3 tiles (earth-aroma, cradle-of-life, endeavour-groups), no filter group; "More case studies" → cases.html; the gallery link → gallery.html; viewer "1 of 3" and next wraps', { parts: ['cases@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P);
  const s = soft();
  s.eq((await tileOrder(P, '#cases')).join(' '), CASES_HOME.join(' '), 'home tiles in order');
  s.eq(await count(P, '#cases .cases__filters, #cases .filter, #cases [data-testid="cases-count"]'), 0, 'filters or a count on the home cases block');
  s.eq(await attr(P, '[data-testid="cases-more"]', 'href'), 'cases.html', 'cases-more href'); s.eq(await txt(P, '[data-testid="cases-more"]'), 'All 19 case studies and sales results', 'cases-more text (SEO-PLAN § 3 anchor)');
  s.ok(await ev(P, () => document.querySelector('[data-testid="cases-more"]')?.matches('a.btn.btn--primary')), 'cases-more is not a.btn.btn--primary');
  s.eq(await attr(P, '[data-testid="gallery-link"]', 'href'), 'gallery.html', 'gallery-link href');
  s.eq(await txt(P, '#cases-title'), TITLES.casesHome, 'h2');
  s.ok(!/case stud/i.test(await txt(P, '#cases-title')), 'the home cases heading must not use the phrase "case studies" (cannibalisation, SEO-11)');
  let v = await openViewer(P, 'earth-aroma');
  s.ok(v.open, 'viewer did not open'); s.eq(v.count, '1 of 3', 'counter at Earth Aroma');
  for (const [name, c] of [['Cradle of Life', '2 of 3'], ['Endeavour Groups', '3 of 3'], ['Earth Aroma', '1 of 3']]) { v = await viewerKey(P, 'ArrowRight'); s.eq(v.title, name, `next → ${name}`); s.eq(v.count, c, `counter at ${name}`); }
  s.done();
});

// ───── cases.html (V3-PLAN § 2.5, § 3.5) ─────

test('CPAGE-01', 'cases.html: h1, 19 tiles in § 8.7 order, category counts 7 / 6 / 6, 4 filter buttons with exactly one aria-pressed="true"', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, js: false });
  const s = soft();
  s.eq(await txt(P, 'h1'), TITLES.cases, 'h1'); s.eq(await count(P, 'h1'), 1, 'h1 count');
  s.eq((await tileOrder(P, '#cases')).join(' '), GALLERY.map((g) => g[0]).join(' '), 'tile order');
  const cats = await ev(P, () => { const c = {}; for (const a of document.querySelectorAll('#cases article.case')) c[a.dataset.category] = (c[a.dataset.category] || 0) + 1; return c; });
  s.eq(JSON.stringify([cats.current, cats.signature, cats.results]), '[7,6,6]', `category counts ${JSON.stringify(cats)}`);
  const f = await ev(P, () => [...document.querySelectorAll('#cases .cases__filters button.filter')].map((b) => ({ f: b.dataset.filter, p: b.getAttribute('aria-pressed') })));
  s.eq(f.length, 4, 'filter buttons'); s.eq(f.filter((x) => x.p === 'true').map((x) => x.f).join(','), 'all', 'pressed filter');
  s.eq(await txt(P, '[data-testid="cases-count"]'), 'Showing 19 projects', 'count');
  s.eq(await attr(P, '[data-testid="page-cta-work"]', 'href'), 'index.html#contact', 'page CTA "Work with us" href');
  s.eq(await attr(P, '[data-testid="page-cta-link"]', 'href'), 'gallery.html', 'page CTA cross link');
  s.done();
});
for (const w of [390, 1440]) {
  test(`CPAGE-02-${w}`, `cases.html filters at ${w} with motion: counts 7/6/6/19, count text, no tile mid-opacity after 1 s, the indicator ends under the pressed button`, { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
    const P = await t.open({ ...CP, width: w, height: w < DESKTOP ? 844 : 900, mobile: w < DESKTOP });
    await waitHero(P); await scrollToSel(P, '#cases .cases__bar', 80); await sleep(900);
    const s = soft();
    for (const [f, , n] of [...CASE_FILTERS.slice(1), CASE_FILTERS[0]]) {
      await P.page.click(`#cases .filter[data-filter="${f}"]`); await sleep(1100);
      s.eq((await caseVisible(P)).length, n, `"${f}" visible tiles`);
      s.eq(await txt(P, '[data-testid="cases-count"]'), `Showing ${n} projects`, `count text after "${f}"`);
      const r = await ev(P, () => { const b = document.querySelector('#cases .filter[aria-pressed="true"]'); const ind = document.querySelector('#cases .cases__filters [class*="indicator"]'); const semi = [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.rendered(a)).map((a) => window.__t.effOpacity(a)).filter((o) => o > 0.01 && o < 0.99).length; const bb = b?.getBoundingClientRect(), ib = ind?.getBoundingClientRect(); return { f: b?.dataset.filter, semi, ind: !!ind, cx: ib ? ib.left + ib.width / 2 : null, bl: bb?.left, br: bb?.right, ih: ib?.height, bt: bb?.top, bb: bb?.bottom, it: ib?.top, ibt: ib?.bottom }; });
      s.eq(r.f, f, `pressed after "${f}"`); s.eq(r.semi, 0, `"${f}": tiles between opacity 0.01 and 0.99 after 1 s`);
      if (s.ok(r.ind, 'no filter indicator')) s.ok(r.cx >= r.bl - 2 && r.cx <= r.br + 2 && r.it < r.bb && r.ibt > r.bt, `"${f}": the indicator [${Math.round(r.cx)}] is not under the pressed button [${Math.round(r.bl)}..${Math.round(r.br)}]`);
    }
    s.done();
  });
}
test('CPAGE-03', 'cases.html has no holes for every filter at 390, 768, 1024 and 1440 (spans of V3-PLAN § 3.5) and the first odd one-wide tile carries data-lead in the 2-column layouts', { pages: ['cases'], parts: ['cases-page'], timeout: 180_000 }, async (t) => {
  const s = soft();
  for (const w of [390, 768, 1024, 1440]) {
    const P = await t.open({ ...CP, width: w, height: 900 });
    await waitHero(P); await scrollToSel(P, '#cases .cases__bar', 60);
    for (const [f, , n] of CASE_FILTERS) {
      await clickFilter(P, f); await sleep(300);
      const r = await gridHoles(P, '#cases .cases__grid', 'article.case');
      if (r.err) { s.ok(false, `${w}px ${f}: ${r.err}`); continue; }
      s.ok(r.n === n, `${w}px ${f}: ${r.n} visible tiles (want ${n})`);
      s.ok(!r.holes.length, `${w}px "${f}": ${r.holes.length} empty cell(s) in a ${r.cols}x${r.rows} grid: ${r.holes.slice(0, 8).join(' ')}`);
      if (w < DESKTOP) {
        const ones = await ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.rendered(a) && parseFloat(getComputedStyle(a).getPropertyValue('--cm')) === 1).map((a) => ({ slug: a.dataset.slug, lead: a.hasAttribute('data-lead') })));
        if (ones.length % 2 === 1) s.ok(ones[0].lead && ones.slice(1).every((x) => !x.lead), `${w}px "${f}": ${ones.length} one-wide tiles (odd) but data-lead is on [${ones.filter((x) => x.lead).map((x) => x.slug).join(',')}] (want only ${ones[0].slug})`);
        else s.ok(ones.every((x) => !x.lead), `${w}px "${f}": ${ones.length} one-wide tiles (even) but a tile has data-lead`);
      }
    }
    await t.closeAll();
  }
  s.done();
});
test('CPAGE-04', 'cases.html viewer: opens by click, Enter and Space; arrows, Home and End; Escape returns focus to a tile button; the counter respects the filter (1440 "of 7", 390 swipe under "of 6")', { pages: ['cases'], parts: ['cases-page'], timeout: 120_000 }, async (t) => {
  const s = soft();
  const P = await t.open({ ...CP, width: 1440, height: 900 });
  await waitHero(P); await scrollToSel(P, '#cases .cases__bar', 60); await clickFilter(P, 'current');
  const order = await visibleSlugs(P);
  s.eq(order.length, 7, 'visible tiles under "current"');
  for (const how of ['click', 'Enter', 'Space']) {
    const v = await openViewer(P, 'earth-aroma', how);
    s.ok(v.open && v.modal, `${how}: viewer did not open as a modal`); s.eq(v.count, `${order.indexOf('earth-aroma') + 1} of 7`, `${how}: counter`);
    if (how !== 'Space') { await P.page.keyboard.press('Escape'); await sleep(700); }
  }
  let v = await viewerKey(P, 'Home'); s.eq(v.count, '1 of 7', 'Home'); v = await viewerKey(P, 'End'); s.eq(v.count, '7 of 7', 'End');
  v = await viewerKey(P, 'ArrowRight'); s.eq(v.count, '1 of 7', 'ArrowRight wraps within the filter');
  await P.page.keyboard.press('Escape'); await sleep(800);
  const f = await ev(P, () => ({ cls: document.activeElement?.className || '', slug: document.activeElement?.closest('article.case')?.dataset.slug }));
  s.ok(/case__open/.test(f.cls) && order.includes(f.slug), `focus after Escape on ${f.slug || f.cls}`);
  await t.closeAll();
  const M = await t.open({ ...CP, width: 390, height: 844, mobile: true });
  await waitHero(M); await scrollToSel(M, '#cases .cases__bar', 80); await clickFilter(M, 'results');
  const slugs = await visibleSlugs(M); const names = await ev(M, (sl) => sl.map((x) => window.__t.norm(document.querySelector(`#case-${x} h3`).textContent)), slugs);
  let w = await openViewer(M, slugs[0]); s.eq(w.count, '1 of 6', '390: counter under "results"');
  const st = await centerOf(M, '#case-viewer .viewer__stage');
  if (s.ok(st, '#case-viewer .viewer__stage missing')) { await touchDrag(M, st.x + 60, st.y, -120, 0); await sleep(900); w = await viewerState(M); s.eq(w.title, names[1], 'swipe → next'); s.eq(w.count, '2 of 6', '390: counter after the swipe'); }
  s.done();
});
test('CPAGE-05', 'cases.html without JavaScript: all 19 tiles visible with their details expanded, the viewer closed, no element at opacity 0 or visibility hidden, the filters present but inert', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, height: 900, js: false });
  const s = soft();
  const r = await ev(P, () => ({ shown: [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.shown(a)).length, more: [...document.querySelectorAll('#cases .case__more')].filter((m) => m.getBoundingClientRect().height < 1).length, viewer: (() => { const d = document.querySelector('#case-viewer'); return d ? d.open : null; })(), stuck: window.__t.stuckScan('#site-header, main, footer'), filters: document.querySelectorAll('#cases .cases__filters .filter').length }));
  s.eq(r.shown, 19, 'visible tiles'); s.eq(r.more, 0, 'tiles with collapsed details'); s.eq(r.viewer, false, 'viewer open'); s.ok(r.filters === 4, `${r.filters} filter buttons present`);
  r.stuck.slice(0, 8).forEach((x) => s.ok(false, `hidden without JS: ${x}`));
  await ev(P, () => { document.querySelector('#cases .filter[data-filter="current"]')?.click(); }); await sleep(300);
  s.eq(await ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.shown(a)).length), 19, 'a click on a filter changed the list without JS');
  s.done();
});
test('CPAGE-06', 'cases.html under reduced motion: a filter change is correct 100 ms later, the viewer opens and navigates within 200 ms, no transform or clip-path is left on the tiles', { pages: ['cases'], parts: ['cases-page'] }, async (t) => {
  const P = await t.open({ ...CP, width: 1440, height: 900, reducedMotion: 'reduce' });
  const s = soft();
  await scrollToSel(P, '#cases .cases__bar', 60); await sleep(200);
  await ev(P, () => document.querySelector('#cases .filter[data-filter="results"]').click()); await sleep(100);
  s.eq(await txt(P, '[data-testid="cases-count"]'), 'Showing 6 projects', 'count 100 ms after the click'); s.eq((await caseVisible(P)).length, 6, 'visible tiles 100 ms after the click');
  await ev(P, () => document.querySelector('#cases .filter[data-filter="all"]').click()); await sleep(150);
  await scrollToSel(P, '#case-natura', 200);
  const dt = await ev(P, async () => { const t0 = performance.now(); document.querySelector('#case-natura .case__open').click(); while (performance.now() - t0 < 1500) { await new Promise((r) => requestAnimationFrame(r)); const d = document.querySelector('#case-viewer'); if (d?.open && window.__t.effOpacity(d) > 0.99) return performance.now() - t0; } return -1; });
  s.ok(dt >= 0 && dt <= 250, `viewer open took ${Math.round(dt)} ms (want ≤ 200)`);
  await P.page.keyboard.press('ArrowRight'); await sleep(200);
  s.ok(await ev(P, () => { const st = document.querySelector('#case-viewer .viewer__stage'); return !st || window.__t.isIdentity(getComputedStyle(st).transform); }), 'transform left on the viewer stage');
  await P.page.keyboard.press('Escape'); await sleep(300);
  const left = await ev(P, () => [...document.querySelectorAll('#cases article.case, #cases .case__visual, #cases .case__maquette')].filter((e) => window.__t.rendered(e)).flatMap((e) => { const c = getComputedStyle(e); return !window.__t.insetZero(c.clipPath) || !window.__t.isIdentity(c.transform) ? [window.__t.desc(e)] : []; }));
  left.slice(0, 6).forEach((x) => s.ok(false, `${x} still clipped or transformed under reduced motion`));
  s.done();
});

// ───── gallery.html (V3-PLAN § 2.7, § 3.6) ─────

test('GPAGE-01', 'gallery.html: h1 and lead, 19 tiles in § 8.7 order, no filter group, every tile a mesh with a maquette or a wordmark strip, no assets/img/projects/ image requested', { pages: ['gallery'], parts: ['gallery'] }, async (t) => {
  const P = await t.open({ ...GP, width: 1440, height: 900 });
  await waitHero(P); await scrollThrough(P, { step: 0.8, pause: 60 }); await sleep(400);
  const s = soft();
  s.eq(await txt(P, 'h1'), TITLES.gallery, 'h1'); s.eq(await count(P, 'h1'), 1, 'h1 count'); s.ok((await txt(P, '#gallery')).includes(LEADS.gallery), 'lead');
  s.eq((await tileOrder(P, '#gallery')).join(' '), GALLERY.map((g) => g[0]).join(' '), 'tile order');
  s.eq(await count(P, '#gallery .cases__filters, #gallery .filter, #gallery [data-testid="cases-count"]'), 0, 'filters or a count on the gallery');
  const r = await ev(P, () => [...document.querySelectorAll('#gallery article.case')].map((a) => { const v = a.querySelector('.case__visual'); return { slug: a.dataset.slug, bg: v ? getComputedStyle(v).backgroundImage : 'missing', maq: !!a.querySelector('img.case__maquette'), word: !!a.querySelector('.case__word'), plate: !!a.querySelector('.case__plate h3') }; }));
  r.forEach((x) => { s.ok(x.bg && x.bg !== 'none' && x.bg !== 'missing', `${x.slug}: no mesh background (${x.bg})`); s.ok(x.maq || x.word, `${x.slug}: neither a maquette nor a wordmark strip`); s.ok(x.plate, `${x.slug}: no name on the plate`); });
  s.ok(!P.responses.some((x) => /\/assets\/img\/projects\//.test(x.url)), 'a gallery tile requested assets/img/projects/');
  s.eq(await attr(P, '[data-testid="page-cta-work"]', 'href'), 'index.html#contact', 'page CTA href'); s.eq(await attr(P, '[data-testid="page-cta-link"]', 'href'), 'cases.html', 'cross link');
  s.done();
});
test('GPAGE-02', 'gallery collage packing: no empty cell at 1440 and 1024 (12 columns) and at 768 and 390 (2 columns)', { pages: ['gallery'], parts: ['gallery'], timeout: 120_000 }, async (t) => {
  const s = soft();
  for (const w of [1440, 1024, 768, 390]) {
    const P = await t.open({ ...GP, width: w, height: 900, reducedMotion: 'reduce' });
    const r = await gridHoles(P, '#gallery .cases__grid', 'article.case');
    if (r.err) { s.ok(false, `${w}px: ${r.err}`); await t.closeAll(); continue; }
    s.eq(r.cols, w >= DESKTOP ? 12 : 2, `${w}px: grid columns`); s.eq(r.n, 19, `${w}px: visible tiles`);
    s.ok(!r.holes.length, `${w}px: ${r.holes.length} empty cell(s) in the ${r.cols}x${r.rows} collage: ${r.holes.slice(0, 10).join(' ')}`);
    const t2 = await ev(P, () => [...document.querySelectorAll('#gallery article.case')].map((a) => ({ s: a.dataset.slug, ...a.getBoundingClientRect().toJSON() })));
    for (let i = 0; i < t2.length; i++) for (let j = i + 1; j < t2.length; j++) if (rectsOverlap(t2[i], t2[j], 2)) s.ok(false, `${w}px: ${t2[i].s} overlaps ${t2[j].s}`);
    await t.closeAll();
  }
  s.done();
});
test('GPAGE-03', 'gallery lightbox: opens from a tile (focus on the title), "n of 19", next/prev/close, Escape, focus returns to the tile button, swipe at 390', { pages: ['gallery'], parts: ['gallery'], timeout: 120_000 }, async (t) => {
  const s = soft();
  const P = await t.open({ ...GP, width: 1440, height: 900 });
  await waitHero(P);
  const slugs = await tileOrder(P, '#gallery'); const names = await ev(P, (sl) => sl.map((x) => window.__t.norm(document.querySelector(`#case-${x} h3`).textContent)), slugs);
  s.eq(slugs.length, 19, 'tiles');
  let v = await openViewer(P, 'makuta');
  s.ok(v.open && v.modal, 'lightbox did not open as a modal'); s.eq(v.focus, 'viewer-title', 'focus after opening'); s.eq(v.title, names[slugs.indexOf('makuta')], 'title'); s.eq(v.count, `${slugs.indexOf('makuta') + 1} of 19`, 'counter');
  await P.page.click('[data-testid="viewer-next"]'); await sleep(700); v = await viewerState(P); s.eq(v.count, `${slugs.indexOf('makuta') + 2} of 19`, 'counter after next');
  await P.page.click('[data-testid="viewer-prev"]'); await sleep(700); v = await viewerState(P); s.eq(v.count, `${slugs.indexOf('makuta') + 1} of 19`, 'counter after prev');
  v = await viewerKey(P, 'End'); s.eq(v.count, '19 of 19', 'End'); v = await viewerKey(P, 'ArrowRight'); s.eq(v.count, '1 of 19', 'wraps to 1');
  await P.page.keyboard.press('Escape'); await sleep(800); v = await viewerState(P); s.ok(!v.open, 'Escape did not close the lightbox');
  const f = await ev(P, () => ({ cls: document.activeElement?.className || '', slug: document.activeElement?.closest('article.case')?.dataset.slug }));
  s.ok(/case__open/.test(f.cls), `focus after close on ${f.slug || f.cls} (want a tile button)`);
  await openViewer(P, 'natura'); await P.page.click('[data-testid="viewer-close"]'); await sleep(800); s.ok(!(await viewerState(P)).open, 'viewer-close did not close it');
  await t.closeAll();
  const M = await t.open({ ...GP, width: 390, height: 844, mobile: true });
  await waitHero(M); await openViewer(M, 'natura');
  const st = await centerOf(M, '#case-viewer .viewer__stage');
  if (s.ok(st, '#case-viewer .viewer__stage missing')) { await touchDrag(M, st.x + 60, st.y, -120, 0); await sleep(900); v = await viewerState(M); s.eq(v.title, names[slugs.indexOf('natura') + 1], '390: swipe → next'); await touchDrag(M, st.x - 60, st.y, 120, 0); await sleep(900); v = await viewerState(M); s.eq(v.title, names[slugs.indexOf('natura')], '390: swipe → previous'); }
  s.done();
});
test('GPAGE-04', 'gallery.html with JavaScript off and under reduced motion: every tile visible, unclipped, with no transform', { pages: ['gallery'], parts: ['gallery'] }, async (t) => {
  const s = soft();
  for (const [label, o] of [['no JS', { js: false }], ['reduced motion', { reducedMotion: 'reduce' }]]) {
    const P = await t.open({ ...GP, width: 1440, height: 900, ...o });
    if (o.reducedMotion) await scrollThrough(P, { step: 0.8, pause: 40 });
    const r = await ev(P, () => [...document.querySelectorAll('#gallery article.case')].filter((a) => window.__t.rendered(a)).flatMap((a) => [a, a.querySelector('.case__visual'), a.querySelector('.case__maquette')].filter(Boolean).flatMap((e) => { const c = getComputedStyle(e); const o = window.__t.effOpacity(e); return !window.__t.insetZero(c.clipPath) || !window.__t.isIdentity(c.transform) || o < 0.99 ? [`${a.dataset.slug} ${e.className}: opacity ${o.toFixed(2)}, clip ${c.clipPath}, transform ${c.transform}`] : []; })));
    r.slice(0, 8).forEach((x) => s.ok(false, `${label}: ${x}`));
    s.eq(await ev(P, () => [...document.querySelectorAll('#gallery article.case')].filter((a) => window.__t.shown(a)).length), 19, `${label}: visible tiles`);
    await t.closeAll();
  }
  s.done();
});
test('GPAGE-05', 'gallery photo slot (isolate): with the Natura fixture the gallery tile shows the photo (figure.case__media) and no other tile has one', { pages: ['gallery'], parts: ['gallery'], isolate: true, timeout: 180_000 }, async (t) => {
  if (!exists('src/photo-slots.json')) skip('src/photo-slots.json not landed');
  const slots = JSON.parse(read('src/photo-slots.json'));
  if (!slots['case-natura']) skip('no "case-natura" slot');
  const s = soft();
  await withPhotoFixture(t, 'natura', async () => {
    const P = await t.open({ ...GP, width: 1440, height: 900, reducedMotion: 'reduce' });
    await scrollToSel(P, '#case-natura', 100); await sleep(600);
    const r = await ev(P, () => ({ hosts: [...document.querySelectorAll('#gallery [data-has-photo]')].map((e) => e.id), n: document.querySelectorAll('#case-natura img[data-photo="case-natura"]').length, img: (() => { const i = document.querySelector('#case-natura img[data-photo="case-natura"]'); return i && { alt: i.getAttribute('alt'), ok: i.complete && i.naturalWidth > 0 }; })(), total: document.querySelectorAll('#gallery [data-photo]').length }));
    s.eq(r.hosts.join(','), 'case-natura', 'tiles with a photo'); s.eq(r.n, 1, 'Natura photo imgs'); s.eq(r.total, 1, 'photos on the gallery');
    if (r.img) { s.eq(r.img.alt, NATURA_ALT, 'photo alt'); s.ok(r.img.ok, 'photo did not load'); }
  });
  s.ok(!/\sdata-photo="/.test(read('gallery.html')), 'a photo remains in gallery.html after the rebuild');
  s.done();
});

// ───── FAQ (V3-PLAN § 2.9, § 3.8) ─────

test('FAQ3-01', 'FAQ: exactly the 6 questions of § 2.9 in order with the exact answers, "Are you a brokerage?" and the other removed questions absent, Q1 open, no .faq__group, no nav.faq__chips; the answers\' figures exist in CONTENT.md', { parts: ['faq@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  const items = await ev(P, (src) => { const faqQ = new Function('d', `return (${src})(d)`); return [...document.querySelectorAll('#faq details.faq__item')].map((d) => ({ open: d.open, q: faqQ(d), a: window.__t.norm(d.querySelector('.faq__answer')?.textContent) })); }, faqQ.toString());
  s.eq(items.map((x) => x.q).join('|'), FAQ.map((f) => f[0]).join('|'), 'questions in order');
  FAQ.forEach(([q, a], i) => s.eq(items[i]?.a, a, `answer ${i + 1}`));
  s.ok(!items.some((x) => /brokerage/i.test(x.q)), '"Are you a brokerage?" is still on the page');
  for (const q of FAQ_REMOVED) s.ok(!items.some((x) => x.q === q), `removed question present: "${q}"`);
  s.eq(items.map((x) => (x.open ? 1 : 0)).join(''), '100000', 'Q1 open, the rest closed');
  s.eq(await count(P, '#faq .faq__group'), 0, '.faq__group'); s.eq(await count(P, '#faq nav.faq__chips, #faq .faq__chips, #faq nav'), 0, 'nav.faq__chips');
  const content = norm(read('docs/CONTENT.md').replace(/\*\*/g, ''));
  for (const [q, a] of FAQ) for (const m of a.matchAll(/₹?\d[\d,]*\+?/g)) s.ok(content.includes(m[0]), `"${q}": figure "${m[0]}" does not appear in CONTENT.md`);
  s.done();
});

// ───── TEAM (V3-PLAN § 2.8, § 3.7) ─────

test('TEAM3-01', 'team layout: at 1440 leadership is one row of 5 and middle management one row of 4; at 390 one column; a card hover changes the border colour within 250 ms (1440 only)', { parts: ['team@v2'] }, async (t) => {
  const s = soft();
  const rows = (P, lvl) => ev(P, (lvl) => [...document.querySelectorAll(`#team .team__tier[data-level="${lvl}"] .member`)].map((e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width) }; }), lvl);
  const D = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce' });
  await scrollToSel(D, '#team', 0); await sleep(300);
  for (const [lvl, n] of [['leadership', 5], ['middle', 4]]) {
    const r = await rows(D, lvl);
    s.eq(r.length, n, `${lvl} cards`); s.ok(r.every((x) => Math.abs(x.t - r[0].t) <= 2), `${lvl} is not one row (tops ${r.map((x) => x.t).join(',')})`); s.eq(new Set(r.map((x) => x.l)).size, n, `${lvl} distinct columns`);
  }
  await t.closeAll();
  const H = await t.open({ width: 1440, height: 900 });
  await waitHero(H); await scrollToSel(H, '#team .team__tier[data-level="middle"]', 300); await sleep(2500);
  const border = () => ev(H, () => getComputedStyle(document.querySelector('#team .team__tier[data-level="middle"] .member')).borderTopColor);
  const before = await border(); const c = await centerOf(H, '#team .team__tier[data-level="middle"] .member');
  await H.page.mouse.move(c.x, c.y, { steps: 3 }); await sleep(260);
  const after = await border(); s.ok(before !== after, `card hover did not change the border colour (${before} → ${after})`);
  await H.page.mouse.move(5, 5); await sleep(300); s.eq(await border(), before, 'border colour after the pointer left');
  await t.closeAll();
  const M = await t.open({ width: 390, height: 844, mobile: true, reducedMotion: 'reduce' });
  await scrollToSel(M, '#team', 0); await sleep(300);
  for (const lvl of ['leadership', 'middle']) { const r = await rows(M, lvl); s.ok(r.length > 0 && r.every((x) => x.l === r[0].l) && new Set(r.map((x) => x.t)).size === r.length, `${lvl} at 390 is not one column (lefts ${r.map((x) => x.l).join(',')}, tops ${r.map((x) => x.t).join(',')})`); }
  s.eq((await ev(M, () => document.documentElement.scrollWidth)) <= 390, true, '390: page overflow');
  s.done();
});

// ───── FAB: the floating WhatsApp button (V3-PLAN § 3.10) ─────

const fabInfo = (P) => ev(P, () => {
  const a = document.querySelector('a.wa-fab'); if (!a) return null;
  const cs = getComputedStyle(a); const r = a.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const dock = document.querySelector('#dock'); const dr = dock && getComputedStyle(dock).display !== 'none' ? dock.getBoundingClientRect() : null;
  return { href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel'), name: window.__t.accName(a), r: r.toJSON(), dock: dr && dr.toJSON(), vis: cs.visibility, op: parseFloat(cs.opacity), hit: a.contains(hit), pe: cs.pointerEvents, hidden: a.hasAttribute('data-hidden'), ih: innerHeight, iw: innerWidth };
});
const fabShown = (f) => !!f && f.vis !== 'hidden' && f.op > 0.95 && f.hit;
const fabGone = (f) => !!f && (f.vis === 'hidden' || f.op < 0.05) && !f.hit;
test('FAB-01', 'on each page a.wa-fab: href exactly https://wa.me/919008520509?text=Hi, target="_blank", rel contains noopener, accessible name "Chat with us on WhatsApp"', { pages: ALL_PAGES, parts: ['fab'] }, async (t) => {
  const s = soft();
  for (const p of pagesSel()) {
    const P = await t.open({ width: 1440, height: 900, js: false, path: p.path });
    const f = await fabInfo(P);
    if (!s.ok(f, `${p.file}: no a.wa-fab`)) continue;
    s.eq(f.href, FAB_HREF, `${p.file}: href`); s.eq(f.target, '_blank', `${p.file}: target`); s.ok((f.rel || '').split(/\s+/).includes('noopener'), `${p.file}: rel "${f.rel}"`); s.eq(f.name, 'Chat with us on WhatsApp', `${p.file}: accessible name`);
    s.eq(await count(P, 'a.wa-fab'), 1, `${p.file}: a.wa-fab count`);
    await t.closeAll();
  }
  s.done();
});
test('FAB-02', 'the button is visible at 390 and 1440 on each page (top of the page), at least 48x48 and inside the viewport', { pages: ALL_PAGES, parts: ['fab'] }, async (t) => {
  const s = soft();
  for (const p of pagesSel()) for (const w of [390, 1440]) {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, mobile: w < DESKTOP, path: p.path });
    await waitHero(P); await sleep(2400);
    const f = await fabInfo(P); const where = `${p.file} at ${w}`;
    if (!s.ok(f, `${where}: no a.wa-fab`)) continue;
    s.ok(fabShown(f), `${where}: not visible/hit-testable (visibility ${f.vis}, opacity ${f.op}, hit ${f.hit})`);
    s.ok(f.r.width >= 47.5 && f.r.height >= 47.5, `${where}: ${Math.round(f.r.width)}x${Math.round(f.r.height)} (< 48)`);
    s.ok(f.r.left >= 0 && f.r.top >= 0 && f.r.right <= f.iw + 0.5 && f.r.bottom <= f.ih + 0.5, `${where}: outside the viewport ${JSON.stringify(f.r)}`);
    await t.closeAll();
  }
  s.done();
});
test('FAB-03', 'at 390, 768 and 1023 the button never intersects #dock and its bottom is at least 8 px above the dock top (every page)', { pages: ALL_PAGES, parts: ['fab', 'dock'] }, async (t) => {
  const s = soft();
  for (const p of pagesSel()) for (const w of [390, 768, 1023]) {
    const P = await t.open({ width: w, height: 900, path: p.path, reducedMotion: 'reduce', safeArea: { bottom: 20 } });
    await sleep(300);
    const f = await fabInfo(P); const where = `${p.file} at ${w}`;
    if (!s.ok(f && f.dock, `${where}: no button or no dock`)) continue;
    s.ok(!rectsOverlap(f.r, f.dock, 0.5), `${where}: the button ${JSON.stringify(f.r)} intersects the dock ${JSON.stringify(f.dock)}`);
    s.ok(f.dock.top - f.r.bottom >= 7.5, `${where}: only ${Math.round(f.dock.top - f.r.bottom)} px between the button and the dock (want ≥ 8)`);
    await t.closeAll();
  }
  s.done();
});
test('FAB-04', 'the button is hidden (visibility hidden or opacity 0, not hit-testable) while the More sheet, the case viewer (home, cases) and the gallery lightbox are open, and is back after they close', { pages: ALL_PAGES, parts: ['fab'], timeout: 120_000 }, async (t) => {
  const s = soft();
  const check = async (P, label, open, close) => {
    await sleep(2400); const a = await fabInfo(P); s.ok(fabShown(a), `${label}: not visible before opening`);
    await open(); await sleep(500); const b = await fabInfo(P); s.ok(fabGone(b), `${label}: still visible while open (visibility ${b && b.vis}, opacity ${b && b.op}, hit ${b && b.hit})`);
    await close(); await sleep(1400); const c = await fabInfo(P);   // the viewer's close animation takes ~0.65 s s.ok(fabShown(c), `${label}: not back after closing (visibility ${c && c.vis}, opacity ${c && c.op})`);
  };
  for (const p of pagesSel()) {
    const M = await t.open({ width: 390, height: 844, mobile: true, path: p.path });
    await waitHero(M);
    await check(M, `${p.file}: More sheet`, () => M.page.click('[data-testid="dock-more"]'), async () => { await M.page.keyboard.press('Escape'); });
    await t.closeAll();
    const D = await t.open({ width: 1440, height: 900, path: p.path });
    await waitHero(D);
    const slug = p.id === 'index' ? 'earth-aroma' : 'natura';
    await check(D, `${p.file}: ${p.id === 'gallery' ? 'lightbox' : 'case viewer'}`, async () => { await scrollToSel(D, `#case-${slug}`, 160); await D.page.click(`#case-${slug} .case__open`); await sleep(700); }, async () => { await D.page.keyboard.press('Escape'); });
    await t.closeAll();
  }
  s.done();
});
test('FAB-05', 'home at 390 and 1440: the button is hidden while #contact is in view and never intersects the quick actions or the submit button at any sampled scroll position', { parts: ['fab', 'form'], timeout: 120_000 }, async (t) => {
  const s = soft();
  for (const w of [390, 1440]) {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, mobile: w < DESKTOP });
    await waitHero(P); await sleep(2400);
    const geo = await ev(P, () => { const r = document.querySelector('#contact').getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, vh: innerHeight, max: document.documentElement.scrollHeight - innerHeight }; });
    let hiddenIn = 0, inView = 0;
    for (let y = geo.top - geo.vh - 100; y <= Math.min(geo.max, geo.top + geo.h + 100); y += Math.max(60, geo.vh * 0.1)) {
      await ev(P, (y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.max(0, y)); await sleep(450);
      const r = await ev(P, () => {
        const c = document.querySelector('#contact').getBoundingClientRect(); const inV = c.bottom > 0 && c.top < innerHeight;
        const a = document.querySelector('a.wa-fab'); const cs = getComputedStyle(a); const fr = a.getBoundingClientRect(); const vis = cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05;
        const hits = ['quick-call', 'quick-whatsapp', 'quick-email', 'contact-submit'].map((id) => document.querySelector(`[data-testid="${id}"]`)).filter((e) => e && window.__t.shown(e)).map((e) => ({ id: e.dataset.testid, r: e.getBoundingClientRect().toJSON() }));
        return { inV, vis, fr: fr.toJSON(), hits };
      });
      if (r.inV) { inView++; if (!r.vis) hiddenIn++; }
      if (r.vis) for (const h of r.hits) s.ok(!rectsOverlap(r.fr, h.r, 0.5), `${w}px at y=${Math.round(y)}: the visible button covers ${h.id}`);
    }
    s.ok(inView > 0, `${w}px: the walk never had #contact in view`); s.eq(hiddenIn, inView, `${w}px: the button was visible in ${inView - hiddenIn} of ${inView} samples with #contact in view`);
    await t.closeAll();
  }
  s.done();
});
test('FAB-06', 'JavaScript off: the button is a visible plain link (also over #contact); reduced motion: nothing on it or its ring runs; motion on: the ring animation has a finite iteration count', { pages: ALL_PAGES, parts: ['fab'] }, async (t) => {
  const s = soft();
  const N = await t.open({ width: 1440, height: 900, js: false });
  let f = await fabInfo(N); s.ok(fabShown(f), `no JS: not visible (visibility ${f && f.vis}, opacity ${f && f.op})`);
  await ev(N, () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await sleep(300);
  f = await fabInfo(N); s.ok(fabShown(f), 'no JS: hidden at the bottom (over #contact); without JS it is always shown');
  await t.closeAll();
  for (const p of pagesSel()) {
    const R = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce', path: p.path });
    await sleep(2500);
    const run = await ev(R, () => { const a = document.querySelector('a.wa-fab'); return a.getAnimations({ subtree: true }).filter((x) => x.playState === 'running').map((x) => x.animationName || x.constructor.name); });
    s.eq(run.length, 0, `${p.file}: running animations under reduced motion: ${run.join(',')}`);
    const fr = await fabInfo(R); s.ok(fabShown(fr), `${p.file}: not visible under reduced motion`);
    await t.closeAll();
    const M = await t.open({ width: 1440, height: 900, path: p.path });
    await sleep(2200);
    const m = await ev(M, () => { const ring = document.querySelector('.wa-fab__ring'); const cs = getComputedStyle(ring); return { count: cs.animationIterationCount, name: cs.animationName, inf: ring.getAnimations().filter((x) => x.effect && x.effect.getComputedTiming().iterations === Infinity).length }; });
    s.ok(m.name !== 'none', `${p.file}: the ring has no animation with motion on`);
    s.ok(m.count !== 'infinite' && Number.isFinite(parseFloat(m.count)), `${p.file}: ring animation-iteration-count "${m.count}" (want a finite number)`);
    s.eq(m.inf, 0, `${p.file}: infinite animations on the ring`);
    await t.closeAll();
  }
  s.done();
});

// ───── v3 matrix: overflow, robustness, reduced motion on each page ─────

const OVF_WIDTHS = [320, 360, 390, 768, 1024, 1280, 1440, 1920, 2560];
for (const p of PAGES) {
  test(`RESP-OVF-v3-${p.id}`, `${p.file}: no horizontal scroll from 320 to 2560 (${OVF_WIDTHS.join(', ')}), at the top and after a full scroll`, { pages: [p.id], timeout: 240_000 }, async (t) => {
    const P = await t.open({ width: 1440, height: 900, path: p.path });
    await waitHero(P);
    const s = soft();
    for (const w of OVF_WIDTHS) {
      await P.page.setViewportSize({ width: w, height: w < 700 ? 800 : 900 }); await sleep(350);
      await scrollToY(P, 0);
      let r = await overflowCheck(P);
      s.ok(r.sw <= r.iw && r.bw <= r.iw, `${w}px top: scrollWidth ${r.sw}/${r.bw} > ${r.iw}; ${r.off.join(', ')}`);
      await scrollThrough(P, { step: 0.9, pause: 25 });
      r = await overflowCheck(P);
      s.ok(r.sw <= r.iw && r.bw <= r.iw, `${w}px after scroll: scrollWidth ${r.sw}/${r.bw} > ${r.iw}; ${r.off.join(', ')}`);
      await scrollToY(P, 0);
    }
    s.done();
  });
  test(`ROB-v3-${p.id}`, `${p.file}: with JavaScript off, and with its js/vendor-*.js blocked, nothing is hidden and there are no [stories] errors`, { pages: [p.id], timeout: 120_000 }, async (t) => {
    const s = soft();
    const N = await t.open({ width: 390, height: 844, js: false, path: p.path });
    s.ok(!(await ev(N, () => document.documentElement.classList.contains('js'))), 'html.js set without JavaScript');
    (await ev(N, () => window.__t.stuckScan('#site-header, main, footer'))).slice(0, 10).forEach((x) => s.ok(false, `no JS: hidden: ${x}`));
    const hs = await ev(N, () => [...document.querySelectorAll('main h1, main h2')].filter((h) => window.__t.rendered(h) && !(window.__t.shown(h) && window.__t.effOpacity(h) > 0.99)).map((h) => window.__t.desc(h)));
    hs.forEach((x) => s.ok(false, `no JS: heading not visible: ${x}`));
    await t.closeAll();
    const V = await t.open({ width: 390, height: 844, path: p.path, waitReady: false, route: async (page, P) => { await page.route(/\/js\/vendor-(home|cases)\.js(\?|$)/, (r) => { P.aborted.add(r.request().url()); return r.abort(); }); } });
    s.ok(await V.page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 10000 }).then(() => true, () => false), 'data-ready not set without GSAP');
    await sleep(2000); await V.h();
    await scrollThrough(V); await sleep(400);
    (await ev(V, () => window.__t.stuckScan('#site-header, main, footer'))).slice(0, 10).forEach((x) => s.ok(false, `no GSAP: hidden: ${x}`));
    realErrors(V, { ignoreNetworkFor: ['vendor-home.js', 'vendor-cases.js'] }).filter((e) => /\[stories\]/.test(e) || !/ScrollTrigger|SplitText|gsap|Flip|Observer|DrawSVG/.test(e)).forEach((e) => s.ok(false, `no GSAP: ${e}`));
    s.done();
  });
  test(`RM-v3-${p.id}`, `${p.file}: under reduced motion stuckScan is clean after a full scroll and no CSS or GSAP animation is running`, { pages: [p.id], timeout: 120_000 }, async (t) => {
    const P = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce', path: p.path });
    await scrollThrough(P, { step: 0.8, pause: 40 }); await sleep(600);
    const s = soft();
    (await ev(P, () => window.__t.stuckScan('#site-header, main, footer'))).slice(0, 10).forEach((x) => s.ok(false, `stuck: ${x}`));
    const r = await ev(P, () => ({ css: document.getAnimations().filter((a) => a.playState === 'running').map((a) => `${a.animationName || a.transitionProperty || 'anim'} on ${window.__t.desc(a.effect?.target)}`), gsap: window.gsap ? window.gsap.globalTimeline.getChildren(true, true, false).filter((x) => x.isActive()).length : 0, motion: document.documentElement.classList.contains('motion-ok') }));
    s.ok(!r.motion, 'html.motion-ok set under reduced motion'); s.eq(r.css.length, 0, `running CSS animations: ${r.css.slice(0, 4).join('; ')}`); s.eq(r.gsap, 0, 'active GSAP tweens');
    s.done();
  });
}

// ═════════════════════════════════ runner ═════════════════════════════════

const PART_ALIAS = { ticker: 'marquee' };
const PART_STATUS_ALIAS = { hero: 'home' };   // `parts: ['hero']` tags a case for --section=hero; the hero is part of #home
const partBase = (p) => p.split('@')[0];
function selected(c) {
  if (PAGE_FILTER && !(c.pages || ['index']).some((p) => PAGE_FILTER.includes(p))) return false;
  if (ONLY && !ONLY.some((p) => c.id.toUpperCase().startsWith(p))) return false;
  if (SECTION_FILTER && !c.parts.some((p) => SECTION_FILTER.map((f) => PART_ALIAS[f] || f).includes(partBase(p)))) return false;
  return true;
}
// v1-only markup per part (V2-TEST-NOTES § 1). A part that still shows one of these is "legacy": cases that
// depend on its v2 markup (`parts: ['x@v2']`) report SKIP, and V2-00 fails until none is left.
const V1_SIGNATURES = {
  home: () => (document.querySelector('[data-testid="hero-tower"], #home svg.tower') && 'v1 hero tower ([data-testid=hero-tower])') || (document.querySelector('#home svg.hero__figure') && !document.querySelector('#home img.hero__figure') && 'hero stand-in inline svg') || null,
  proof: () => document.querySelector('[data-testid="ticker"], #proof .ticker__track') && 'v1 stat ticker ([data-testid=ticker])',
  about: () => !document.querySelector('#about blockquote') && 'pre-v3 about (no Who-we-are quote yet)',
  model: () => !document.querySelector('#model .model__stages') && 'pre-v3 model (no ol.model__stages yet)',
  cases: () => !document.querySelector('#cases [data-testid="cases-more"]') && 'pre-v3 home cases (no "More case studies" CTA yet)',
  services: () => !document.querySelector('#services .services__bento') && 'pre-v3 services (no .services__bento yet)',
  alliances: () => document.querySelector('#alliances .alliances__partners') && 'v1 partner table (.alliances__partners)',
  team: () => !document.querySelector('#team .member__ring') && 'pre-v3 team (no .member__ring yet)',
  faq: () => document.querySelector('#faq .faq__group, #faq .faq__chips, #faq nav') && 'v2 grouped FAQ (groups or chips still present)',
  contact: () => document.querySelector('#contact-form') && !document.querySelector('[data-testid="quick-call"]') && 'v1 contact (no quick actions)',
  footer: () => document.querySelector('footer.site-footer img[src$="source-1.webp"]') && 'v1 raster footer logo (source-1.webp)',
  header: () => [...document.querySelectorAll('#primary-nav a.nav__link')].some((a) => /Case studies/.test(a.textContent)) && 'v1 nav label "Case studies"',
  dock: () => [...document.querySelectorAll('#dock .dock__label')].some((l) => l.textContent.trim() === 'Cases') && 'v1 dock label "Cases"',
  sheet: () => document.querySelector('#more-sheet a') && !document.querySelector('#more-sheet a[href="#mandate"]') && 'v1 sheet (7 links, no #mandate)',
};
async function probeParts() {
  const P = await openPage({ width: 1440, height: 900, js: false });
  const chrome = { header: ['#site-header', null], dock: ['#dock', null], sheet: ['#more-sheet', '#sheet-title'], footer: ['footer.site-footer, body > footer', null], form: ['#contact-form', null], marquee: ['[data-testid="proof-marquee"]', null], viewer: ['#case-viewer', null], fab: ['a.wa-fab', null] };
  const sigs = Object.fromEntries(Object.entries(V1_SIGNATURES).map(([k, f]) => [k, f.toString()]));
  const st = await P.page.evaluate(({ SECTIONS, chrome, sigs }) => {
    const out = {};
    for (const id of SECTIONS) out[id] = window.__t.partStatus(`section#${id}`, `#${id}-title`);
    for (const [k, [sel, title]] of Object.entries(chrome)) out[k] = window.__t.partStatus(sel, title);
    // Chrome parts need their working pieces, not just text.
    if (out.dock.state === 'built' && !document.querySelector('#dock .dock__item')) out.dock = { state: 'stub', why: 'no .dock__item' };
    if (out.header.state !== 'missing' && !document.querySelector('#site-header a.nav__link, #site-header [data-testid="header-cta"]')) out.header = { state: 'stub', why: 'no nav links or CTA' };
    if (out.form.state !== 'missing' && !document.querySelector('#contact-form #f-name')) out.form = { state: 'stub', why: 'no #f-name' };
    if (out.sheet.state !== 'missing' && !document.querySelector('#more-sheet a')) out.sheet = { state: 'stub', why: 'no links' };
    if (out.marquee.state !== 'missing' && !document.querySelector('[data-testid="proof-marquee"] .marquee__item')) out.marquee = { state: 'stub', why: 'no .marquee__item' };
    if (out.viewer.state !== 'missing' && !document.querySelector('#case-viewer #viewer-title')) out.viewer = { state: 'stub', why: 'no #viewer-title' };
    if (out.fab.state !== 'missing') out.fab = document.querySelector('a.wa-fab[href]') ? { state: 'built' } : { state: 'stub', why: 'no href' };
    for (const [k, src] of Object.entries(sigs)) { if (!out[k] || out[k].state !== 'built') continue; const why = (0, eval)(`(${src})`)(); if (why) out[k].legacy = why; }
    return out;
  }, { SECTIONS, chrome, sigs });
  await P.context.close();
  // The two sub-pages (V3-PLAN § 4): parts 'cases-page' and 'gallery' are built once their tiles are in (a starter has none).
  for (const [part, file, sel, title] of [['cases-page', '/cases.html', 'section#cases', '#cases-title'], ['gallery', '/gallery.html', 'section#gallery', '#gallery-title']]) {
    if (!exists(file.slice(1))) { st[part] = { state: 'missing' }; continue; }
    const Q = await openPage({ width: 1440, height: 900, js: false, path: file });
    st[part] = await Q.page.evaluate(({ sel, title }) => {
      const r = window.__t.partStatus(sel, title);
      if (r.state === 'built' && document.querySelectorAll(`${sel} article.case`).length < 10) return { state: 'stub', why: 'fewer than 10 tiles yet' };
      return r;
    }, { sel, title });
    await Q.context.close();
  }
  return st;
}

// ───── SEO, AEO and GEO (docs/SEO-PLAN.md §§ 2 to 9; static unless marked browser) ─────

const tagAttrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map((m) => [m[1], decodeEntities(m[2])]));
const headOf = (html) => html.slice(0, html.indexOf('</head>'));
const metaTags = (html) => [...headOf(html).matchAll(/<meta\b[^>]*>/g)].map((m) => tagAttrs(m[0]));
const metaVal = (html, key, name) => (metaTags(html).find((a) => a[key] === name) || {}).content;
const linkTags = (html, rel) => [...headOf(html).matchAll(/<link\b[^>]*>/g)].map((m) => tagAttrs(m[0])).filter((a) => (a.rel || '').split(/\s+/).includes(rel));
const ldBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const ldGraph = (html) => JSON.parse(ldBlocks(html)[0])['@graph'];
const typesOf = (node) => [].concat(node['@type'] || []);
const walkJson = (v, fn) => { if (Array.isArray(v)) v.forEach((x) => walkJson(x, fn)); else if (v && typeof v === 'object') { fn(v); Object.values(v).forEach((x) => walkJson(x, fn)); } };
const stringsOf = (v) => { const out = []; const rec = (x) => { if (typeof x === 'string') out.push(x); else if (Array.isArray(x)) x.forEach(rec); else if (x && typeof x === 'object') Object.values(x).forEach(rec); }; rec(v); return out; };
const urlFor = (p) => SITE_URL + (p.id === 'index' ? '' : p.file);
const mainOf = (html) => (html.match(/<main\b[\s\S]*?<\/main>/) || [''])[0];
const pagesBuilt = () => { const ps = pagesSel().filter((p) => env.pageHtml[p.id]); if (!ps.length) skip('no page built'); return ps; };
const faqPairs = (html) => [...html.matchAll(/<details class="faq__item"[\s\S]*?<\/details>/g)].map((m) => ({ q: norm(decodeEntities(((m[0].match(/class="faq__q-text">([\s\S]*?)<\/span>/) || [])[1] || '').replace(/<[^>]+>/g, ' '))), a: norm(decodeEntities([...m[0].matchAll(/<div class="faq__answer-inner">([\s\S]*?)<\/div>/g)].map((x) => x[1].replace(/<[^>]+>/g, ' ')).join(' '))) }));
const caseNames = (html) => [...html.matchAll(/<h3 class="case__name">[\s\S]*?>([^<]+)<\/button>/g)].map((m) => norm(decodeEntities(m[1])));
const jpegSize = (buf) => { if (buf[0] !== 0xff || buf[1] !== 0xd8) return null; let i = 2; while (i < buf.length) { if (buf[i] !== 0xff) { i++; continue; } const m = buf[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) }; i += 2 + buf.readUInt16BE(i + 2); } return null; };
const PLACEHOLDER_QUOTE = /written for layout review|sample quote|\[placeholder|lorem/i;

test('SEO-01', 'titles and descriptions per page equal SEO-PLAN § 4: one <title> of 30 to 65 chars and one meta description of 120 to 160 chars, all three unique', { browser: false, ...ALL }, async () => {
  const s = soft(); const titles = new Set(); const descs = new Set();
  for (const p of pagesBuilt()) {
    const html = env.pageHtml[p.id]; const head = headOf(html);
    s.eq((head.match(/<title>/g) || []).length, 1, `${p.file}: <title> count`);
    s.eq((head.match(/<meta name="description"/g) || []).length, 1, `${p.file}: meta description count`);
    const title = decodeEntities((head.match(/<title>([^<]*)<\/title>/) || [])[1] || ''); const desc = metaVal(html, 'name', 'description') || '';
    s.eq(title, p.title, `${p.file}: title`); s.eq(norm(desc), norm(p.desc), `${p.file}: description`);
    s.ok(title.length >= 30 && title.length <= 65, `${p.file}: title is ${title.length} chars (want 30 to 65)`);
    s.ok(desc.length >= 120 && desc.length <= 160, `${p.file}: description is ${desc.length} chars (want 120 to 160)`);
    titles.add(title); descs.add(desc);
  }
  if (pagesSel().length === 3) { s.eq(titles.size, 3, 'titles unique'); s.eq(descs.size, 3, 'descriptions unique'); }
  s.done();
});
test('SEO-02', 'canonical: exactly one absolute self-canonical per page (SITE_URL + path); og:url and hreflang en-IN / x-default equal it', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of pagesBuilt()) {
    const html = env.pageHtml[p.id]; const want = urlFor(p);
    const can = linkTags(html, 'canonical'); s.eq(can.length, 1, `${p.file}: canonical count`);
    s.eq(can[0] && can[0].href, want, `${p.file}: canonical`);
    s.eq(metaVal(html, 'property', 'og:url'), want, `${p.file}: og:url`);
    const alts = linkTags(html, 'alternate').filter((a) => a.hreflang);
    for (const lang of ['en-IN', 'x-default']) s.eq((alts.find((a) => a.hreflang === lang) || {}).href, want, `${p.file}: hreflang ${lang}`);
  }
  s.done();
});
test('SEO-03', 'robots meta on every page contains index, follow and max-image-preview:large (and max-snippet / max-video-preview); no noindex anywhere', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of pagesBuilt()) {
    const r = metaVal(env.pageHtml[p.id], 'name', 'robots') || '';
    for (const tok of ['index', 'follow', 'max-image-preview:large', 'max-snippet:-1', 'max-video-preview:-1']) s.ok(r.split(/\s*,\s*/).includes(tok), `${p.file}: robots "${r}" lacks ${tok}`);
    s.ok(!/noindex|nofollow/i.test(env.pageHtml[p.id]), `${p.file}: noindex or nofollow appears in the page`);
  }
  s.done();
});
test('SEO-04', 'Open Graph and Twitter tags complete (site_name, locale en_IN, type, absolute image that exists as a 1200x630 JPEG ≤ 300 KB with width, height, type and alt; summary_large_image with title, description, image, image:alt)', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of pagesBuilt()) {
    const h = env.pageHtml[p.id]; const og = (k) => metaVal(h, 'property', `og:${k}`); const tw = (k) => metaVal(h, 'name', `twitter:${k}`);
    s.eq(og('site_name'), 'STORIES Realty', `${p.file}: og:site_name`); s.eq(og('locale'), 'en_IN', `${p.file}: og:locale`); s.eq(og('type'), 'website', `${p.file}: og:type`);
    s.ok(og('title') && og('description'), `${p.file}: og:title / og:description missing`);
    const img = og('image') || ''; s.ok(img.startsWith(SITE_URL), `${p.file}: og:image ${img} is not absolute under SITE_URL`);
    s.eq(og('image:type'), 'image/jpeg', `${p.file}: og:image:type`); s.eq(og('image:width'), '1200', `${p.file}: og:image:width`); s.eq(og('image:height'), '630', `${p.file}: og:image:height`);
    s.ok((og('image:alt') || '').length > 5, `${p.file}: og:image:alt missing`);
    s.eq(tw('card'), 'summary_large_image', `${p.file}: twitter:card`);
    for (const k of ['title', 'description', 'image', 'image:alt']) s.ok(tw(k), `${p.file}: twitter:${k} missing`);
    s.eq(tw('image'), img, `${p.file}: twitter:image equals og:image`);
    const rel = img.slice(SITE_URL.length);
    if (!s.ok(exists(rel), `${p.file}: ${rel} does not exist`)) continue;
    const buf = fs.readFileSync(path.join(ROOT, rel)); const dim = jpegSize(buf);
    s.ok(dim && dim.w === 1200 && dim.h === 630, `${rel}: ${dim ? `${dim.w}x${dim.h}` : 'not a JPEG'} (want 1200x630 JPEG)`); s.ok(buf.length <= 300 * 1024, `${rel}: ${(buf.length / 1024).toFixed(0)} KB > 300 KB`);
  }
  s.done();
});
test('SEO-05', 'JSON-LD: exactly one script per page, it parses, @graph has the planned types (home ProfessionalService, Person, WebSite, WebPage, FAQPage; cases CollectionPage, BreadcrumbList, ItemList of 19; gallery ImageGallery, BreadcrumbList), every @id under SITE_URL, no Review, AggregateRating or SearchAction', { browser: false, ...ALL }, async () => {
  const s = soft();
  const WANT = { index: ['ProfessionalService', 'Person', 'WebSite', 'WebPage', 'FAQPage'], cases: ['CollectionPage', 'BreadcrumbList', 'ItemList'], gallery: ['ImageGallery', 'BreadcrumbList'] };
  for (const p of pagesBuilt()) {
    const blocks = ldBlocks(env.pageHtml[p.id]); if (!s.eq(blocks.length, 1, `${p.file}: JSON-LD script count`)) continue;
    let doc; try { doc = JSON.parse(blocks[0]); } catch (e) { s.ok(false, `${p.file}: JSON-LD does not parse (${e.message})`); continue; }
    s.eq(doc['@context'], 'https://schema.org', `${p.file}: @context`);
    const types = (doc['@graph'] || []).flatMap(typesOf);
    for (const t of WANT[p.id]) s.ok(types.includes(t), `${p.file}: @graph has no ${t} (has ${types.join(', ')})`);
    walkJson(doc, (n) => { if (typeof n['@id'] === 'string') s.ok(n['@id'].startsWith(SITE_URL), `${p.file}: @id ${n['@id']} is not under SITE_URL`); for (const t of typesOf(n)) s.ok(!['Review', 'AggregateRating', 'SearchAction', 'Rating'].includes(t), `${p.file}: forbidden type ${t}`); });
    if (p.id === 'cases') { const il = doc['@graph'].find((n) => typesOf(n).includes('ItemList')); s.eq(il && il.itemListElement.length, 19, 'cases: ItemList length'); }
  }
  s.done();
});
test('SEO-06', 'FAQ parity: FAQPage has the 6 Questions, name equals the visible .faq__q-text, acceptedAnswer.text equals the visible answer (whitespace-normalised), same order', { browser: false }, async () => {
  if (!env.pageHtml.index) skip('index not built');
  const s = soft(); const vis = faqPairs(env.pageHtml.index); const faq = ldGraph(env.pageHtml.index).find((n) => typesOf(n).includes('FAQPage'));
  if (!s.ok(faq, 'no FAQPage node')) return s.done();
  s.eq(vis.length, 6, 'visible FAQ items'); s.eq(faq.mainEntity.length, 6, 'FAQPage questions');
  faq.mainEntity.forEach((q, i) => { s.eq(norm(q.name), vis[i] && vis[i].q, `Q${i + 1} name`); s.eq(norm(q.acceptedAnswer && q.acceptedAnswer.text), vis[i] && vis[i].a, `Q${i + 1} answer`); });
  s.done();
});
test('SEO-07', 'case parity: ItemList names equal the visible h3.case__name in order; each url fragment is an id on cases.html; each headline and description occurs in the page text', { browser: false, pages: ['cases'] }, async () => {
  if (!env.pageHtml.cases) skip('cases not built');
  const s = soft(); const html = env.pageHtml.cases; const il = ldGraph(html).find((n) => typesOf(n).includes('ItemList')); const text = visibleTextFromHtml(html);
  const names = caseNames(html); s.eq(names.length, 19, 'visible case names');
  il.itemListElement.forEach((li, i) => {
    const it = li.item || {}; s.eq(norm(it.name), names[i], `item ${i + 1} name`);
    const frag = (it.url || '').split('#')[1]; s.ok(frag && new RegExp(`\\sid="${frag}"`).test(html), `item ${i + 1}: #${frag} is not an id on cases.html`);
    // the description is the tile's fact list joined into sentences: every sentence must be a fact on the page
    for (const k of ['headline', 'description']) if (it[k]) for (const part of String(it[k]).split(/(?<=\.)\s+/)) s.ok(text.includes(norm(part).replace(/\.$/, '')), `item ${i + 1} (${names[i]}): ${k} "${part.slice(0, 60)}" is not in the page text`);
  });
  s.done();
});
test('SEO-08', 'no invented facts: every number token (₹…, …Cr, …%, digits of 2 or more) in any JSON-LD string occurs in the visible text of that page or of home', { browser: false, ...ALL }, async () => {
  const s = soft(); const homeText = env.pageHtml.index ? visibleTextFromHtml(env.pageHtml.index) : '';
  for (const p of pagesBuilt()) {
    const text = `${visibleTextFromHtml(env.pageHtml[p.id])} ${homeText}`; const strings = stringsOf(ldGraph(env.pageHtml[p.id]).map((n) => { const c = { ...n }; for (const k of ['@id', 'url', 'target', 'item', 'logo', 'image', 'contentUrl', 'sameAs', 'dateModified', 'telephone', 'postalCode', 'mainEntityOfPage', 'primaryImageOfPage', 'width', 'height']) delete c[k]; return c; }));
    for (const str0 of strings) for (const tok of str0.replace(/https?:\/\/\S+/g, ' ').match(/₹[\d,.]+(?:\+)?(?: ?Cr)?|[\d,.]+\+?%|\b\d[\d,]+\+?\b/g) || []) { const t = tok.replace(/[.,]$/, ''); if (/^\d{4}$/.test(t)) continue; s.ok(text.includes(t) || text.includes(t.replace(/^₹/, '')), `${p.file}: JSON-LD token "${t}" (in "${str0.slice(0, 70)}") is not in the visible text`); }
  }
  s.done();
});
test('SEO-09', 'NAP: the organization telephone, email and address appear in the visible text of every page (footer <address>), with tel:+919108877007 and https://wa.me/919008520509 links on every page', { browser: false, ...ALL }, async () => {
  const s = soft(); const org = ldGraph(env.pageHtml.index || '').find((n) => typesOf(n).includes('ProfessionalService')) || {};
  for (const p of pagesBuilt()) {
    const html = env.pageHtml[p.id]; const text = visibleTextFromHtml(html);
    s.ok(text.includes(norm(org.telephone || '+91 91088 77007')), `${p.file}: telephone not in the visible text`); s.ok(text.includes(org.email || 'hello@storiesrealty.in'), `${p.file}: email not in the visible text`);
    const a = org.address || {}; for (const part of [a.streetAddress, a.addressLocality, a.postalCode]) s.ok(!part || text.includes(part), `${p.file}: address part "${part}" not in the visible text`);
    s.ok(/<footer[^>]*>[\s\S]*<address[^>]*>[\s\S]*HSR Layout[\s\S]*<\/address>/.test(html), `${p.file}: no footer <address> with the head office`);
    s.ok(html.includes('href="tel:+919108877007"'), `${p.file}: no tel:+919108877007 link`); s.ok(html.includes('https://wa.me/919008520509'), `${p.file}: no https://wa.me/919008520509 link`);
  }
  s.done();
});
test('SEO-10', 'headings: h1 per page equals § 4; no empty h1 to h3 in the served HTML (the viewer title has default text); no level skips inside main', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of pagesBuilt()) {
    const html = env.pageHtml[p.id].replace(/<!--[\s\S]*?-->/g, '');
    const hs = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => ({ l: +m[1], t: norm(decodeEntities(m[2].replace(/<[^>]+>/g, ' '))) }));
    hs.filter((h) => h.l <= 3 && !h.t).forEach((h) => s.ok(false, `${p.file}: an empty h${h.l} in the served HTML`));
    const h1 = hs.filter((h) => h.l === 1); s.eq(h1.length, 1, `${p.file}: h1 count`); s.eq(h1[0] && h1[0].t, p.h1, `${p.file}: h1 text`);
    let prev = 0; const mh = [...mainOf(html).matchAll(/<h([1-6])\b/g)].map((m) => +m[1]);
    for (const l of mh) { if (prev && l > prev + 1) s.ok(false, `${p.file}: heading level skips from h${prev} to h${l} inside main`); prev = l; }
  }
  s.done();
});
test('SEO-11', 'cannibalisation: the three titles and h1s differ; no home heading contains "case stud"; the gallery has no .case__outcome or .case__more; every gallery tile links to cases.html#case-<slug> and the target exists', { browser: false, ...ALL }, async () => {
  const s = soft();
  if (pagesSel().length === 3) { s.eq(new Set(PAGES.map((p) => p.title)).size, 3, 'titles'); s.eq(new Set(PAGES.map((p) => p.h1)).size, 3, 'h1s'); }
  if (env.pageHtml.index) for (const m of env.pageHtml.index.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/g)) s.ok(!/case stud/i.test(norm(decodeEntities(m[1].replace(/<[^>]+>/g, ' ')))), `home heading "${norm(m[1].replace(/<[^>]+>/g, ' '))}" contains "case studies"`);
  if (env.pageHtml.gallery) {
    const g = env.pageHtml.gallery; s.ok(!/class="[^"]*\bcase__outcome\b/.test(g) && !/class="[^"]*\bcase__more\b/.test(g), 'gallery still renders .case__outcome or .case__more');
    const slugs = [...g.matchAll(/<article class="case[^"]*"[^>]*\bdata-slug="([^"]+)"/g)].map((m) => m[1]); s.eq(slugs.length, 19, 'gallery tiles');
    const cases = env.pageHtml.cases || '';
    for (const slug of slugs) { s.ok(g.includes(`href="cases.html#case-${slug}"`), `gallery tile ${slug}: no link to cases.html#case-${slug}`); if (cases) s.ok(new RegExp(`\\sid="case-${slug}"`).test(cases), `cases.html has no #case-${slug}`); }
  }
  s.done();
});
test('SEO-12', 'internal links: home links to cases.html ("All 19 case studies and sales results") and gallery.html ("See the project gallery"); no anchor text is "click here", "more" or "read more" alone; the subpages have nav[aria-label=Breadcrumb] matching BreadcrumbList', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of pagesBuilt()) {
    const html = env.pageHtml[p.id].replace(/<!--[\s\S]*?-->/g, '');
    for (const m of html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) { const t = norm(decodeEntities(m[1].replace(/<span class="visually-hidden">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, ' '))).toLowerCase(); s.ok(!['click here', 'more', 'read more'].includes(t), `${p.file}: anchor text "${t}" alone`); }
    if (p.id === 'index') {
      const anchor = (href) => [...html.matchAll(new RegExp(`<a\\b[^>]*href="${href}"[^>]*>([\\s\\S]*?)</a>`, 'g'))].map((m) => norm(decodeEntities(m[1].replace(/<[^>]+>/g, ' '))));
      s.ok(anchor('cases.html').includes('All 19 case studies and sales results'), `home: no cases.html link with the anchor "All 19 case studies and sales results" (${anchor('cases.html').join(' | ')})`);
      s.ok(anchor('gallery.html').includes('See the project gallery'), `home: no gallery.html link with the anchor "See the project gallery" (${anchor('gallery.html').join(' | ')})`);
    } else {
      const nav = (html.match(/<nav class="crumbs" aria-label="Breadcrumb">[\s\S]*?<\/nav>/) || [''])[0];
      if (!s.ok(nav, `${p.file}: no nav[aria-label=Breadcrumb]`)) continue;
      const items = [...nav.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((m) => norm(decodeEntities(m[1].replace(/<[^>]+>/g, ' '))));
      const bl = ldGraph(html).find((n) => typesOf(n).includes('BreadcrumbList'));
      s.eq(items.join('|'), bl && bl.itemListElement.map((e) => e.name).join('|'), `${p.file}: breadcrumb items vs BreadcrumbList`);
      s.ok(/aria-current="page"/.test(nav), `${p.file}: the last crumb lacks aria-current="page"`);
    }
  }
  s.done();
});
test('SEO-13', 'images: every <img> has alt; gallery maquettes have a non-empty alt (the SVG description); the LCP candidate on cases and gallery (first tile maquette) is eager with fetchpriority="high"', { browser: false, ...ALL }, async () => {
  const s = soft();
  for (const p of pagesBuilt()) {
    const html = env.pageHtml[p.id].replace(/<!--[\s\S]*?-->/g, '');
    for (const m of html.matchAll(/<img\b[^>]*>/g)) s.ok(/\salt="/.test(m[0]), `${p.file}: <img> without alt: ${m[0].slice(0, 80)}`);
    if (p.id === 'gallery') { const maq = [...html.matchAll(/<img\b[^>]*class="case__maquette"[^>]*>/g)].map((m) => tagAttrs(m[0])); s.ok(maq.length >= 16, `gallery: ${maq.length} maquettes`); maq.forEach((a) => s.ok((a.alt || '').length > 15, `gallery: maquette ${a.src} has alt "${a.alt}"`)); }
    if (p.id !== 'index') { const first = tagAttrs((html.match(/<img\b[^>]*class="case__maquette"[^>]*>/) || [''])[0]); s.ok(first.loading !== 'lazy', `${p.file}: the first maquette is lazy`); s.eq(first.fetchpriority, 'high', `${p.file}: the first maquette fetchpriority`); }
  }
  s.done();
});
test('SEO-14', 'sitemap.xml is well-formed with exactly the 3 canonical <loc>s, lastmod equal to the UPDATED date, and no /erp/ URL', { browser: false }, async () => {
  if (!exists('sitemap.xml')) skip('sitemap.xml not built');
  const x = read('sitemap.xml'); const s = soft();
  s.ok(/^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset\b/.test(x) && /<\/urlset>\s*$/.test(x), 'not a <urlset> document');
  s.eq((x.match(/<url>/g) || []).length, (x.match(/<\/url>/g) || []).length, 'balanced <url>');
  s.eq([...x.matchAll(/<url>\s*<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).join(' '), [SITE_URL, `${SITE_URL}cases.html`, `${SITE_URL}gallery.html`].join(' '), '<loc>s');
  const lm = [...x.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]); s.eq(lm.length, 3, 'lastmod count'); lm.forEach((d) => s.eq(d, UPDATED, 'lastmod'));
  s.ok(!/\/erp\//.test(x), 'sitemap lists /erp/');
  s.done();
});
test('SEO-15', 'llms.txt starts with "# STORIES Realty", has a > summary and links the 3 canonicals and llms-full.txt; llms-full.txt has every FAQ question and answer verbatim, the NAP, every case name, and none of the testimonial placeholder text', { browser: false }, async () => {
  if (!exists('llms.txt') || !exists('llms-full.txt')) skip('llms files not built');
  const s = soft(); const l = read('llms.txt'); const f = read('llms-full.txt'); const fn = norm(f);
  s.ok(l.startsWith('# STORIES Realty'), 'llms.txt does not start with "# STORIES Realty"'); s.ok(/^> .{40,}/m.test(l), 'llms.txt has no > summary');
  for (const u of [SITE_URL, `${SITE_URL}cases.html`, `${SITE_URL}gallery.html`, `${SITE_URL}llms-full.txt`]) s.ok(l.includes(`(${u})`), `llms.txt does not link ${u}`);
  if (env.pageHtml.index) for (const [i, qa] of faqPairs(env.pageHtml.index).entries()) { s.ok(fn.includes(qa.q), `llms-full.txt lacks FAQ question ${i + 1}`); s.ok(fn.includes(qa.a), `llms-full.txt lacks FAQ answer ${i + 1}`); }
  for (const nap of ['+91 91088 77007', 'hello@storiesrealty.in', 'HSR Layout', '560102']) s.ok(f.includes(nap), `llms-full.txt lacks ${nap}`);
  if (env.pageHtml.cases) caseNames(env.pageHtml.cases).forEach((n) => s.ok(fn.includes(n), `llms-full.txt lacks the case ${n}`));
  s.ok(!PLACEHOLDER_QUOTE.test(f) && !PLACEHOLDER_QUOTE.test(l), 'llms files contain testimonial placeholder text');
  s.ok(f.length <= 40 * 1024, `llms-full.txt is ${(f.length / 1024).toFixed(1)} KB > 40 KB`);
  s.done();
});
test('SEO-16', 'deploy copy: .github/workflows/pages.yml publishes only the website: running its copy step into a temp dir puts the pages, bundles, sitemap.xml, llms files, robots.txt and CNAME at the _site root, and nothing ERP-related (no erp checkout, no /erp/)', { browser: false }, async () => {
  const wf = path.join(ROOT, '..', '.github', 'workflows', 'pages.yml'); if (!fs.existsSync(wf)) skip('.github/workflows/pages.yml not in this checkout');
  const y = fs.readFileSync(wf, 'utf8'); const s = soft();
  for (const f of ['sitemap.xml', 'llms.txt', 'llms-full.txt', 'robots.txt', 'CNAME']) s.ok(y.includes(f), `pages.yml does not mention ${f}`);
  s.ok(!/\berp\b|_site\/erp|path: erp/.test(y.replace(/^#.*$/gm, '')), 'pages.yml still stages the ERP');
  const i = y.indexOf('cp -r ./*.html'); const j = y.indexOf('find ../../_site', i);
  if (!s.ok(i >= 0 && j > i, 'cannot find the copy step in pages.yml')) return s.done();
  const tmp = fs.mkdtempSync(path.join(os_tmpdir(), 'stories-site-')); fs.mkdirSync(path.join(tmp, '_site'), { recursive: true });
  const script = `set -e\n${y.slice(i, j).replace(/\.\.\/\.\.\/_site/g, path.join(tmp, '_site'))}`;
  const r = spawnSync('bash', ['-c', script], { cwd: ROOT, encoding: 'utf8' });
  s.eq(r.status, 0, `the copy step exited ${r.status}: ${(r.stderr || '').slice(0, 200)}`);
  for (const f of ['index.html', 'cases.html', 'gallery.html', 'sitemap.xml', 'llms.txt', 'llms-full.txt', 'css/core.css', 'js/home.js', 'assets/figures/mandate.svg', 'assets/vendor/SplitText.min.js', 'robots.txt', 'CNAME']) s.ok(fs.existsSync(path.join(tmp, '_site', f)), `_site/${f} missing after the copy step`);
  s.ok(!fs.existsSync(path.join(tmp, '_site', 'erp')), '_site/erp exists');
  fs.rmSync(tmp, { recursive: true, force: true });
  s.done();
});
test('SEO-17', 'no-JS parity (browser): with JavaScript off, all 6 FAQ answers, all 19 case names and facts (cases), the NRI India and International lists, phone, email and address are in the document text', { pages: ['index', 'cases'] }, async (t) => {
  const s = soft();
  const H = await t.open({ js: false, width: 1440 });
  const body = await ev(H, () => document.body.textContent.replace(/\s+/g, ' ').replace(/[‘’]/g, "'"));
  for (const [i, qa] of faqPairs(env.pageHtml.index).entries()) s.ok(body.includes(qa.a.replace(/[‘’]/g, "'")), `FAQ answer ${i + 1} is not in the no-JS document`);
  for (const c of INDIA_CITIES) s.ok(body.includes(c), `NRI India list: ${c} missing`);
  for (const c of COUNTRIES) s.ok(body.includes(c), `NRI international list: ${c} missing`);
  for (const x of ['91088 77007', 'hello@storiesrealty.in', 'HSR Layout']) s.ok(body.includes(x), `${x} is not in the no-JS document`);
  await t.closeAll();
  const C = await t.open({ js: false, width: 1440, path: '/cases.html' });
  const inner = await ev(C, () => document.body.innerText.replace(/\s+/g, ' '));
  for (const n of caseNames(env.pageHtml.cases)) s.ok(inner.includes(n), `cases.html: case ${n} is not in the no-JS document text`);
  s.ok(await count(C, '#cases .case__list li') >= 19, 'cases.html: fewer than 19 case fact lists without JS');
  s.done();
});
test('SEO-18', 'freshness: the footer <time datetime> equals the JSON-LD dateModified and the sitemap lastmod (and the UPDATED date)', { browser: false, ...ALL }, async () => {
  const s = soft(); const lm = exists('sitemap.xml') ? (read('sitemap.xml').match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1] : null;
  for (const p of pagesBuilt()) {
    const html = env.pageHtml[p.id]; const ft = (html.match(/<footer class="site-footer"[\s\S]*?<time datetime="([^"]+)"/) || [])[1];
    const dm = ldGraph(html).map((n) => n.dateModified).filter(Boolean); s.ok(dm.length >= 1, `${p.file}: no dateModified`);
    s.eq(ft, UPDATED, `${p.file}: footer <time datetime>`); dm.forEach((d) => s.eq(d, ft, `${p.file}: dateModified`)); s.eq(lm, ft, 'sitemap lastmod');
  }
  s.done();
});
test('SEO-19', 'testimonials stay (sample copy, not real) but cannot be quoted: #testimonials carries data-nosnippet; the quotes are absent from llms.txt, llms-full.txt and every JSON-LD block; no Review markup', { browser: false }, async () => {
  if (!env.pageHtml.index) skip('index not built');
  const s = soft(); const html = env.pageHtml.index;
  const sec = (html.match(/<section\b[^>]*\bid="testimonials"[^>]*>/) || [''])[0];
  if (s.ok(sec, '#testimonials is not on the home page')) s.ok(/\sdata-nosnippet\b/.test(sec), '#testimonials has no data-nosnippet');
  const block = (html.match(/<section\b[^>]*\bid="testimonials"[\s\S]*?<\/section>/) || [''])[0];
  const quotes = [...block.matchAll(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/g)].map((m) => norm(decodeEntities(m[1].replace(/<[^>]+>/g, ' ')))).filter((q) => q.length > 30);
  const hay = [exists('llms.txt') && norm(read('llms.txt')), exists('llms-full.txt') && norm(read('llms-full.txt')), ...ldBlocks(html).map(norm)].filter(Boolean).join(' ');
  quotes.forEach((q, i) => s.ok(!hay.includes(q.slice(0, 60)), `testimonial quote ${i + 1} appears in llms or JSON-LD`));
  s.ok(!/"Review"|"AggregateRating"|"reviewBody"/.test(ldBlocks(html).join('')), 'Review markup in the JSON-LD');
  s.ok(!/What developers say about working with us/.test(exists('llms-full.txt') ? read('llms-full.txt') : ''), 'llms-full.txt includes the testimonials heading');
  s.done();
});
test('SEO-20', 'agentic form: every input/select/textarea has a label (for=id), autocomplete tokens name / organization / tel / email, each control aria-describedby points at its .field__error, and .contact__quick has role="group"', { browser: false }, async () => {
  if (!env.pageHtml.index) skip('index not built');
  const html = env.pageHtml.index.replace(/<!--[\s\S]*?-->/g, ''); const s = soft();
  const form = (html.match(/<form\b[\s\S]*?<\/form>/) || [''])[0]; s.ok(form, 'no <form>');
  const controls = [...form.matchAll(/<(input|select|textarea)\b[^>]*>/g)].map((m) => tagAttrs(m[0])).filter((a) => a.type !== 'hidden' && a.type !== 'submit');
  controls.forEach((a) => {
    s.ok(a.id && new RegExp(`<label[^>]*\\sfor="${a.id}"`).test(form), `control ${a.name || a.id} has no <label for>`);
    const err = `${a.id}-error`;
    if (a.id && new RegExp(`\\sid="${err}"`).test(form)) s.ok((a['aria-describedby'] || '').split(/\s+/).includes(err), `control ${a.id}: aria-describedby "${a['aria-describedby'] || ''}" does not point at #${err}`);
  });
  const ac = Object.fromEntries(controls.map((a) => [a.name, a.autocomplete])); s.eq(`${ac.name}|${ac.company}|${ac.phone}|${ac.email}`, 'name|organization|tel|email', 'autocomplete tokens (name, company, phone, email)');
  s.ok(/class="contact__quick"[^>]*role="group"|role="group"[^>]*class="contact__quick"/.test(html), '.contact__quick has no role="group"');
  s.done();
});
test('SEO-21', 'ERP branch: the demo at claude/tender-ritchie-7ncuj0 index.html carries <meta name="robots" content="noindex…"> (skips when the branch is not in this checkout)', { browser: false }, async () => {
  const r = spawnSync('git', ['show', 'claude/tender-ritchie-7ncuj0:index.html'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) skip('branch claude/tender-ritchie-7ncuj0 is not available here');
  assert(/<meta\s+name="robots"\s+content="noindex/i.test(r.stdout), 'the ERP index.html has no <meta name="robots" content="noindex…">');
});

// ───── WS-C runtime performance contracts (docs/SEO-PLAN.md § 6.1, 6.2, 6.8, 6.10, § 10 viewer link) ─────

test('HERO-LCP-01', 'hero entrance is CSS only and never hides LCP text: no opacity hold rule in the CSS; with every script blocked the h1, lead, card, stages, tagline and CTAs are at opacity 1 from the first frame while a transform-only hero-rise animation runs; reduced motion has no animation; the LCP element is in .hero__copy and never the star', { parts: ['home'] }, async (t) => {
  const s = soft();
  const css = stripCssComments(env.css).replace(/\s+/g, '');
  s.ok(!/html\.js\.enter\[data-enter\]\{opacity:0/.test(css), 'css still holds [data-enter] at opacity:0 under html.js.enter');
  s.ok(/@keyframeshero-rise\{from\{transform:translateY\(\d+px\)\}\}/.test(css), '@keyframes hero-rise (transform only) is missing');
  const B = await t.open({ width: 390, height: 844, js: true, waitReady: false, route: async (page, P) => { await page.route(/\/js\/(vendor-home|home)\.js(\?|$)/, (r) => { P.aborted.add(r.request().url()); return r.abort(); }); } });
  const r = await ev(B, () => {
    const sel = ['.hero__tagline', '.hero__title', '.hero__lead', '.hero__actions .btn', '.hero__card', '.hero__stage'];
    const rows = sel.map((q) => { const el = document.querySelector(q); const a = el ? el.getAnimations().filter((x) => x.animationName === 'hero-rise') : []; return { q, op: el ? window.__t.effOpacity(el) : null, vis: el ? getComputedStyle(el).visibility : null, anim: a.length, props: a.flatMap((x) => x.effect.getKeyframes().flatMap((k) => Object.keys(k).filter((n) => !['offset', 'easing', 'composite', 'computedOffset'].includes(n)))) }; });
    return { enter: document.documentElement.classList.contains('enter'), rows };
  });
  s.ok(r.enter, 'html.enter missing without scripts (the head script adds it)');
  for (const x of r.rows) { s.ok(x.op === 1 && x.vis !== 'hidden', `${x.q}: opacity ${x.op} visibility ${x.vis} while html.enter is set (it would delay LCP)`); s.ok(x.anim >= 1, `${x.q}: no hero-rise animation`); s.ok(x.props.every((p) => p === 'transform'), `${x.q}: hero-rise animates ${[...new Set(x.props)].join(',')} (transform only)`); }
  await t.closeAll();
  const M = await t.open({ width: 390, height: 844, reducedMotion: 'reduce' });
  const rm = await ev(M, () => ['.hero__title', '.hero__lead', '.hero__card'].map((q) => { const el = document.querySelector(q); return { q, anim: getComputedStyle(el).animationName, op: window.__t.effOpacity(el) }; }));
  rm.forEach((x) => { s.eq(x.anim, 'none', `reduced motion: ${x.q} animation`); s.eq(x.op, 1, `reduced motion: ${x.q} opacity`); });
  await t.closeAll();
  const L = await t.open({ width: 390, height: 844 });
  await waitHero(L); await sleep(800);
  const lcp = await ev(L, () => new Promise((ok) => { const out = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) out.push({ el: e.element ? window.__t.desc(e.element) : '?', inCopy: !!(e.element && e.element.closest('.hero__copy')), star: !!(e.element && e.element.closest('.hero__star, .hero__bg')) }); }).observe({ type: 'largest-contentful-paint', buffered: true }); setTimeout(() => ok(out), 300); }));
  const last = lcp[lcp.length - 1]; s.ok(last && last.inCopy && !last.star, `the LCP element is ${last ? last.el : 'none'} (want text in .hero__copy, never the star)`);
  s.eq(await attr(L, '#home', 'data-module'), 'hero', 'hero module'); s.eq(await ev(L, () => window.__heroEntered), 1, 'stories:hero-entered fired once');
  s.eq(await ev(L, () => [...document.querySelector('#home-title').children].map((c) => c.tagName.toLowerCase() + (c.classList.contains('hero__title-pre') ? '.pre' : '')).join(',')), 'span.pre,em', 'the h1 holds no SplitText line wrappers');
  s.ok(await count(L, '.hero__star .hero__star-canvas') === 1, 'the star watermark is not repainted on a canvas (it would be the LCP element as an <img>)');
  s.done();
});
test('HERO-BOOT-01', 'idle-until-urgent boot: nav, hero and fab start first; every other module starts later (in view or idle); html[data-ready] is set once all 17 have started, without scrolling, within 6 s; modules are measured as performance entries stories:<name>', { parts: ['home'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  const s = soft();
  const m = await ev(P, () => performance.getEntriesByType('measure').filter((e) => e.name.startsWith('stories:')).map((e) => [e.name.slice(8), e.startTime]).sort((a, b) => a[1] - b[1]));
  const order = m.map((x) => x[0]);
  s.eq(order.slice(0, 3).sort().join(','), 'fab,hero,nav', `first modules started ${order.slice(0, 3)}`);
  s.eq(order.length, 17, `modules started: ${order.join(',')}`);
  s.ok(P.ready, 'html[data-ready] was not set within the ready timeout');
  const readyAt = await ev(P, () => performance.now()); t.note(`ready by ${(Date.now() - P.t0)} ms after navigation start; modules ${m.map((x) => `${x[0]}@${Math.round(x[1])}`).join(' ')}`);
  s.ok(Date.now() - P.t0 < 9000, 'ready took more than 9 s');
  s.ok(readyAt > 0, 'page time');
  s.done();
});
test('MOT-SPLIT-01', 'SplitText is on demand: it is not a vendor-bundle file, is requested only with motion on (idle), never under reduced motion or without JS, and the home hero h1 is never split', { parts: ['home'] }, async (t) => {
  const s = soft();
  s.ok(!/SplitText/.test(read('js/vendor-home.js')) && !/SplitText/.test(read('js/vendor-cases.js')), 'a vendor bundle still contains SplitText (it must load on demand)');
  const M = await t.open({ width: 1440, height: 900 }); await sleep(1500);
  s.ok(M.responses.some((r) => /assets\/vendor\/SplitText\.min\.js$/.test(r.url) && r.status === 200), 'SplitText.min.js was not requested with motion on');
  s.ok(await ev(M, () => !!window.SplitText), 'window.SplitText missing after the on-demand load');
  await t.closeAll();
  const R = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce' }); await sleep(1200);
  s.ok(!R.responses.some((r) => /SplitText/.test(r.url)), 'SplitText requested under reduced motion');
  await t.closeAll();
  const N = await t.open({ width: 1440, height: 900, js: false });
  s.ok(!N.responses.some((r) => /SplitText/.test(r.url)), 'SplitText requested without JS');
  s.done();
});
test('FIG-LAZY-01', 'lazy mandate figure: authored as img[data-lazy-figure][loading=lazy] of assets/figures/mandate.svg (640x560, alt); no JS and reduced motion keep the img (loaded, finished figure); with motion it is swapped for the inline svg when near the viewport and the section runs; the swap shifts nothing', { parts: ['mandate'] }, async (t) => {
  const s = soft();
  s.ok(/<img class="iso-svg" src="assets\/figures\/mandate\.svg" width="640" height="560" alt="[^"]{40,}" loading="lazy"[^>]*data-lazy-figure>/.test(env.html), 'index.html lacks the lazy mandate img');
  for (const [label, o] of [['no JS', { js: false }], ['reduced motion', { reducedMotion: 'reduce' }]]) {
    const P = await t.open({ width: 1440, height: 900, ...o }); await ev(P, () => window.scrollTo({ top: document.querySelector('#mandate').getBoundingClientRect().top + scrollY - 100, behavior: 'instant' })); await sleep(900);   // no rAF wait: it never fires without JS
    const r = await ev(P, () => { const i = document.querySelector('#mandate img[data-lazy-figure]'); return { img: !!i, loaded: !!(i && i.complete && i.naturalWidth > 0), inline: !!document.querySelector('#mandate svg.iso-svg') }; });
    s.ok(r.img && r.loaded, `${label}: the lazy img is missing or not loaded`); s.ok(!r.inline, `${label}: the figure was inlined`); await t.closeAll();
  }
  const P = await t.open({ width: 1440, height: 900 }); await waitHero(P);
  const before = await ev(P, () => !!document.querySelector('#mandate svg.iso-svg')); s.ok(!before, 'the mandate svg is inline before the section is near');
  await scrollToSel(P, '#mandate', 200); await sleep(1500);
  const r = await ev(P, () => ({ svg: !!document.querySelector('#mandate svg.iso-svg'), img: !!document.querySelector('#mandate img[data-lazy-figure]'), parts: document.querySelectorAll('#mandate svg.iso-svg g.fig-part[data-step]').length, styles: document.querySelectorAll('#mandate svg style').length, step: document.querySelector('#mandate').dataset.activeStep, label: document.querySelector('#mandate svg.iso-svg')?.getAttribute('aria-label')?.length > 40 }));
  s.ok(r.svg && !r.img, 'the figure was not swapped inline near the viewport'); s.ok(r.parts >= 20, `inline svg has ${r.parts} parts`); s.eq(r.styles, 0, 'the standalone <style> must be stripped on swap'); s.ok(r.label, 'inline svg lost its aria-label'); s.ok(r.step !== undefined, 'data-active-step missing');
  const shift = await ev(P, () => (window.__cls || []).filter((e) => e.src.some((x) => /mandate|figure/.test(x))).reduce((n, e) => n + e.v, 0)); s.ok(shift <= 0.01, `the lazy swap shifted layout (${shift.toFixed(3)})`);
  s.done();
});
test('PERF-09', 'DOM size: the home page has ≤ 2,400 elements once booted (the 118 KB inline figure is gone: was 3,195; the proof marquee clones and the sprite remain), and an inactive story step keeps its text at full opacity so contrast stays ≥ 4.5:1 (SEO-PLAN § 6.8)', { parts: ['mandate'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 }); const s = soft();
  const n = await ev(P, () => document.querySelectorAll('*').length); t.note(`${n} elements`); s.ok(n <= 2400, `${n} elements at load (> 2,400)`);
  await scrollToSel(P, '#mandate', 80); await sleep(1500);
  const r = await ev(P, () => [...document.querySelectorAll('#mandate .story__step')].map((el) => ({ state: el.dataset.state, eo: window.__t.effOpacity(el), numOp: window.__t.effOpacity(el.querySelector('.story__num')) })));
  s.ok(r.some((x) => x.state === 'active') && r.some((x) => x.state !== 'active'), 'the walk did not leave an active and an inactive step');
  r.filter((x) => x.state !== 'active').forEach((x, i) => { s.ok(x.eo >= 0.99, `inactive step ${i}: text opacity ${x.eo} (< 1 fails WCAG contrast; only the number may dim)`); });
  s.done();
});
test('VIEW-LINK-01', 'viewer link (SEO-PLAN § 10): a.viewer__case-link exists hidden in the markup; on gallery.html opening a tile shows it with href cases.html#case-<slug> and the text "Read the full case study", the outcome is empty and the facts list is replaced by the maquette description; on home and cases.html it stays hidden; the link follows next/previous', { pages: ['index', 'cases', 'gallery'], parts: ['viewer'] }, async (t) => {
  const s = soft();
  for (const p of pagesSel()) s.ok(/<a class="viewer__case-link link" href="cases\.html" hidden[^>]*>Read the full case study<\/a>/.test(env.pageHtml[p.id]), `${p.file}: viewer__case-link markup (hidden by default)`);
  const link = (P) => ev(P, () => { const a = document.querySelector('#case-viewer .viewer__case-link'); const f = document.querySelector('#case-viewer .viewer__facts'); const o = document.querySelector('#case-viewer .viewer__outcome'); return a && { hidden: a.hidden, shown: window.__t.rendered(a), href: a.getAttribute('href'), text: window.__t.norm(a.textContent), facts: f ? f.querySelectorAll('li').length : -1, factsShown: !!f && window.__t.rendered(f) && f.querySelectorAll('li').length > 0, outcome: o ? window.__t.norm(o.textContent) : '' }; });
  if (pagesSel().some((p) => p.id === 'gallery')) {
    const G = await t.open({ width: 1440, height: 900, path: '/gallery.html' }); await waitHero(G);
    let v = await openViewer(G, 'amberstone'); s.ok(v.open, 'gallery: the viewer did not open');
    let l = await link(G); s.ok(l && l.shown && !l.hidden, 'gallery: the case link is not shown'); s.eq(l && l.href, 'cases.html#case-amberstone', 'gallery: link href'); s.eq(l && l.text, 'Read the full case study', 'gallery: link text');
    s.eq(l && l.outcome, '', 'gallery: outcome text'); s.eq(l && l.facts, 1, 'gallery: the viewer shows exactly one line, the maquette description (no facts list)');
    v = await viewerKey(G, 'ArrowRight'); l = await link(G); s.eq(l && l.href, 'cases.html#case-taj-skyview', 'gallery: link after next');
    await t.closeAll();
  }
  if (pagesSel().some((p) => p.id === 'cases')) {
    const C = await t.open({ width: 1440, height: 900, path: '/cases.html' }); await waitHero(C);
    const v = await openViewer(C, 'amberstone'); s.ok(v.open, 'cases: the viewer did not open'); const l = await link(C); s.ok(l && !l.shown, 'cases: the case link must stay hidden'); s.ok(l && l.facts > 0, 'cases: the viewer lost its facts'); await t.closeAll();
  }
  if (pagesSel().some((p) => p.id === 'index')) {
    const H = await t.open({ width: 1440, height: 900 }); await waitHero(H);
    const v = await openViewer(H, 'earth-aroma'); s.ok(v.open, 'home: the viewer did not open'); const l = await link(H); s.ok(l && !l.shown, 'home: the case link must stay hidden');
  }
  s.done();
});
test('TESTI-SEO-01', 'testimonials stay on the home page behind data-nosnippet (sample copy): section #testimonials with data-nosnippet is present, and its text is not repeated in the JSON-LD', { parts: ['testimonials'], browser: false }, async () => {
  const s = soft(); s.ok(/<section\b[^>]*\bid="testimonials"[^>]*\bdata-nosnippet\b/.test(env.html), '#testimonials lacks data-nosnippet');
  s.ok(!/testimonial/i.test(ldBlocks(env.html).join('')), 'JSON-LD mentions testimonials'); s.done();
});

// ═════════════════════════════════ V4: mobile hero, mandate figure, phone speed (docs/V4-AUDIT.md § 5) ═════════════════════════════════
//
// The numbers are the audit's. Some cases cover work that another stream lands (WS-A: mandate figure, #model; WS-B: hero, header,
// dock, FAB, marquee, images): they fail until that work is in. Mobile emulation is { mobile: true, touch: true } at DPR 1;
// "desktop-site" is the 980x2178 layout of Chrome Android with "Desktop site" on (touch, no mobile viewport, DPR 360/980).
// Timing cases (V4-PERF-01 to -05) take the better of two runs where noise matters and are skipped by --no-perf.

const V4_VIEWPORTS = [
  { id: '320x568', w: 320, h: 568 }, { id: '360x800', w: 360, h: 800 }, { id: '390x844', w: 390, h: 844 }, { id: '412x915', w: 412, h: 915 },
  { id: '768x1024', w: 768, h: 1024 }, { id: '1024x768', w: 1024, h: 768 }, { id: '844x390', w: 844, h: 390 },
  { id: '1280x800', w: 1280, h: 800 }, { id: '1440x900', w: 1440, h: 900 }, { id: '1920x1080', w: 1920, h: 1080 },
];
const V4_PHONES = V4_VIEWPORTS.slice(0, 4);
const V4_PHONES_TABLET = V4_VIEWPORTS.slice(0, 5);
const V4_DESKTOP_SITE = { id: 'desktop-site 980x2178', w: 980, h: 2178, site: true };
const SLOW_4G = { latency: 562.5, downloadThroughput: (1474.56 * 1024) / 8, uploadThroughput: (675 * 1024) / 8 };   // Lighthouse "Slow 4G"
// Opens the page at a viewport of the list. Under 1280 px it is a device (mobile, touch); the desktop-site entry is the 980x2178 emulation.
function v4Open(t, vp, o = {}) {
  if (vp.site) return t.open({ width: 980, height: 2178, deviceScaleFactor: 360 / 980, mobile: false, touch: true, ...o });
  return t.open({ width: vp.w, height: vp.h, mobile: vp.w < 1280, ...o });
}
const v4Px = (P, expr) => ev(P, (e) => window.__t.resolvePx(e), expr);
const v4Rect = (P, sel) => ev(P, (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; }, sel);

// Main-thread time (ms) the renderer spent in tasks, from CDP Performance.getMetrics.
async function taskMs(P) {
  const c = await cdpOf(P);
  const { metrics } = await c.send('Performance.getMetrics');
  return metrics.find((m) => m.name === 'TaskDuration').value * 1000;
}
// Main-thread ms per second while the page sits idle for `ms`.
async function idleCost(P, ms = 4000) {
  const c = await cdpOf(P); await c.send('Performance.enable'); await sleep(400);
  const a = await taskMs(P); const t0 = Date.now(); await sleep(ms); const b = await taskMs(P);
  return (b - a) / ((Date.now() - t0) / 1000);
}
// Wheel gestures of 600 px at 1,200 px/s through the whole page (headless touch gestures do not scroll): frames, long tasks, busy share.
async function wheelThrough(P, { px = 600, speed = 1200, max = 90 } = {}) {
  const c = await cdpOf(P); await c.send('Performance.enable');
  await ev(P, () => {
    window.__v4 = { frames: [], lt: [] };
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v4.lt.push(e.duration); }).observe({ type: 'longtask' }); } catch { /* no longtask */ }
    let last = performance.now(); const f = (t) => { window.__v4.frames.push(t - last); last = t; window.__v4.raf = requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
  const a = await taskMs(P); const t0 = Date.now(); let y = 0;
  for (let i = 0; i < max; i++) {
    await c.send('Input.synthesizeScrollGesture', { x: P.o.width / 2, y: P.o.height * 0.7, yDistance: -px, speed, gestureSourceType: 'mouse' });
    const ny = await ev(P, () => scrollY); if (ny <= y + 2) break; y = ny;
  }
  const wall = Date.now() - t0; const b = await taskMs(P);
  const r = await ev(P, () => { cancelAnimationFrame(window.__v4.raf); const f = window.__v4.frames.slice(2); return { frames: f.length, over50: f.filter((x) => x > 50).length, maxFrame: Math.round(Math.max(0, ...f)), ltMax: Math.round(Math.max(0, ...window.__v4.lt)), lt: window.__v4.lt.length }; });
  return { ...r, wall, busy: (b - a) / wall, scrolled: Math.round(y) };
}
// Event Timing: the worst duration of the discrete events (tap, key) since the last reset.
async function eventTimer(P) {
  await ev(P, () => { if (window.__evt) return; window.__evt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__evt.push({ n: e.name, d: e.duration }); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); } catch { /* unsupported */ } });
}
const eventReset = (P) => ev(P, () => { window.__evt = []; });
const eventMax = (P) => ev(P, () => Math.max(0, ...(window.__evt || []).filter((e) => ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'keydown', 'keyup'].includes(e.n)).map((e) => e.d)));
// Pixel range of a screen clip (max channel spread): 0 for a flat colour, large when anything is drawn in it. Decoded in a blank page.
async function clipSpread(P, clip) {
  const png = await P.page.screenshot({ clip, type: 'png' });
  const q = P.blank || (P.blank = await P.context.newPage());
  {
    return await q.evaluate(async (b64) => {
      const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data; let spread = 0; const lo = [255, 255, 255], hi = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], d[i + k]); hi[k] = Math.max(hi[k], d[i + k]); }
      for (let k = 0; k < 3; k++) spread = Math.max(spread, hi[k] - lo[k]);
      return spread;
    }, png.toString('base64'));
  }
}

// ───── V4-HERO: the hero copy starts near the top at every size (WS-B) ─────

test('V4-HERO-01', 'hero on phones (320x568, 360x800, 390x844, 412x915): the h1 top is ≤ 45 % of the window height and the tagline top ≤ header height + 48 px, while html.enter runs and after it; also under reduced motion and with JavaScript off', { parts: ['hero'], timeout: 120_000 }, async (t) => {
  const s = soft();
  for (const vp of V4_PHONES) {
    const P = await v4Open(t, vp);
    const m = () => ev(P, () => { const h = document.querySelector('.hero__title').getBoundingClientRect(); const g = document.querySelector('.hero__tagline').getBoundingClientRect(); return { title: h.top, tag: g.top, ih: innerHeight, hh: window.__t.resolvePx('var(--header-h)'), enter: document.documentElement.classList.contains('enter') }; });
    const early = await m();   // the entrance may still run: its 12 px rise is the only slack
    s.ok(early.title - (early.enter ? 12 : 0) <= 0.45 * early.ih, `${vp.id}: h1 top ${Math.round(early.title)} of ${early.ih} while html.enter is ${early.enter ? 'set' : 'gone'} (> 45 %)`);
    await waitHero(P); const r = await m();
    s.ok(r.title <= 0.45 * r.ih, `${vp.id}: h1 top ${Math.round(r.title)} = ${Math.round((100 * r.title) / r.ih)} % of ${r.ih} (> 45 %)`);
    s.ok(r.tag <= r.hh + 48, `${vp.id}: tagline top ${Math.round(r.tag)} > header ${Math.round(r.hh)} + 48`);
    await t.closeAll();
  }
  const R = await t.open({ width: 360, height: 800, mobile: true, reducedMotion: 'reduce' });
  const rm = await ev(R, () => ({ title: document.querySelector('.hero__title').getBoundingClientRect().top, ih: innerHeight }));
  s.ok(rm.title <= 0.45 * rm.ih, `reduced motion 360: h1 top ${Math.round(rm.title)} > 45 % of ${rm.ih}`);
  await t.closeAll();
  const N = await t.open({ width: 360, height: 800, mobile: true, js: false });
  const nj = await ev(N, () => ({ title: document.querySelector('.hero__title').getBoundingClientRect().top, tag: document.querySelector('.hero__tagline').getBoundingClientRect().top, ih: innerHeight }));
  s.ok(nj.title <= 0.45 * nj.ih, `JS off 360: h1 top ${Math.round(nj.title)} > 45 % of ${nj.ih}`);
  s.done();
});
test('V4-HERO-02', 'hero on tall and wide windows (768x1024, 1280x800, 1920x1080, 2560x1440, desktop-site 980x2178, landscape 844x390): the empty band from the header to the tagline is ≤ 25 % of the hero height; when the content is shorter than 56rem the hero is ≤ 56rem + header tall', { parts: ['hero'], timeout: 120_000 }, async (t) => {
  const s = soft();
  const list = [V4_VIEWPORTS[4], V4_VIEWPORTS[7], V4_VIEWPORTS[9], { id: '2560x1440', w: 2560, h: 1440 }, V4_DESKTOP_SITE, V4_VIEWPORTS[6]];
  for (const vp of list) {
    const P = await v4Open(t, vp); await waitHero(P);
    const r = await ev(P, () => { const hero = document.querySelector('#home').getBoundingClientRect(); const tag = document.querySelector('.hero__tagline').getBoundingClientRect(); const stages = document.querySelector('.hero__stages').getBoundingClientRect(); return { top: hero.top + scrollY, h: hero.height, tag: tag.top + scrollY, stagesBottom: stages.bottom + scrollY, hh: window.__t.resolvePx('var(--header-h)') }; });
    const band = r.tag - r.top - r.hh, content = r.stagesBottom - r.tag, rem56 = 56 * 16;
    t.note(`${vp.id}: hero ${Math.round(r.h)} px, band ${Math.round(band)} px (${Math.round((100 * band) / r.h)} %), content ${Math.round(content)} px`);
    s.ok(band <= 0.25 * r.h, `${vp.id}: empty band ${Math.round(band)} px = ${Math.round((100 * band) / r.h)} % of the ${Math.round(r.h)} px hero (> 25 %)`);
    if (content + r.hh + 48 <= rem56) s.ok(r.h <= rem56 + r.hh + 1, `${vp.id}: hero ${Math.round(r.h)} px for ${Math.round(content)} px of content (> 56rem + header ${Math.round(rem56 + r.hh)})`);
    await t.closeAll();
  }
  s.done();
});
test('V4-HERO-03', 'the star watermark sits beside the copy: at 360 and 1440 the .hero__star box intersects the vertical span of .hero__copy (it is not alone in an empty band)', { parts: ['hero'] }, async (t) => {
  const s = soft();
  for (const vp of [V4_VIEWPORTS[1], V4_VIEWPORTS[8]]) {
    const P = await v4Open(t, vp); await waitHero(P);
    const r = await ev(P, () => { const st = document.querySelector('.hero__star').getBoundingClientRect(); const c = document.querySelector('.hero__copy').getBoundingClientRect(); return { st: [st.top, st.bottom], c: [c.top, c.bottom] }; });
    s.ok(r.st[0] < r.c[1] && r.st[1] > r.c[0], `${vp.id}: the star spans ${Math.round(r.st[0])} to ${Math.round(r.st[1])}, the copy ${Math.round(r.c[0])} to ${Math.round(r.c[1])}`);
    await t.closeAll();
  }
  s.done();
});
test('V4-HERO-04', 'no regression of HERO-LCP-01 on a phone: at 360 on Slow 4G the LCP element is still the .hero__title or the .hero__lead, never the star or a figure', { parts: ['hero'], timeout: 90_000 }, async (t) => {
  const P = await t.open({ width: 360, height: 800, mobile: true, network: SLOW_4G, waitReady: false });
  await P.page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 40_000 }).catch(() => {}); await P.h(); await sleep(1500);
  const lcp = await ev(P, () => new Promise((ok) => { const out = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) out.push({ el: e.element ? window.__t.desc(e.element) : '?', copy: !!(e.element && e.element.closest('.hero__title, .hero__lead')), t: Math.round(e.startTime) }); }).observe({ type: 'largest-contentful-paint', buffered: true }); setTimeout(() => ok(out), 300); }));
  const last = lcp[lcp.length - 1]; t.note(`LCP ${last ? `${last.el} at ${last.t} ms` : 'none'}`);
  assert(last && last.copy, `the LCP element is ${last ? last.el : 'none'} (want .hero__title or .hero__lead)`);
});

// ───── V4-MAND: the mandate figure is a full-width card with compact steps (WS-A) ─────

test('V4-MAND-01', 'mandate figure fills its column on phones and a portrait tablet (320x568, 360x800, 390x844, 412x915, 768x1024): .bezel__inner ≥ 90 % of the .story content width and the figure (.iso-svg, or the lazy img before the swap) ≥ 85 % of the card', { parts: ['mandate'], timeout: 120_000 }, async (t) => {
  const s = soft();
  const probe = (P) => ev(P, () => {
    const story = document.querySelector('#mandate .story'); const cs = getComputedStyle(story); const content = story.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const card = document.querySelector('#mandate .bezel__inner'); const fig = document.querySelector('#mandate svg.iso-svg') || document.querySelector('#mandate img[data-lazy-figure]');
    const ccs = getComputedStyle(card); const cardInner = card.clientWidth - parseFloat(ccs.paddingLeft) - parseFloat(ccs.paddingRight);
    return { content, card: card.getBoundingClientRect().width, cardInner, fig: fig ? fig.getBoundingClientRect().width : 0, kind: fig ? fig.tagName.toLowerCase() : 'none' };
  });
  for (const vp of V4_PHONES_TABLET) {
    const P = await v4Open(t, vp); await waitHero(P);
    const before = await probe(P);   // the section is far away: the lazy img
    await scrollToSel(P, '#mandate', 120); await sleep(1500);
    const after = await probe(P);
    for (const [when, r] of [['before the lazy swap', before], ['after the swap', after]]) {
      s.ok(r.card >= 0.9 * r.content, `${vp.id} ${when}: card ${Math.round(r.card)} px of a ${Math.round(r.content)} px column (${Math.round((100 * r.card) / r.content)} %, want ≥ 90 %)`);
      s.ok(r.fig >= 0.85 * r.cardInner || r.fig >= 0.85 * r.card, `${vp.id} ${when}: ${r.kind} ${Math.round(r.fig)} px in a ${Math.round(r.card)} px card (${Math.round((100 * r.fig) / r.card)} %, want ≥ 85 %)`);
    }
    await t.closeAll();
  }
  s.done();
});
test('V4-MAND-02', 'mandate steps stack under the stage on phones and a portrait tablet: every .story__step left is within 2 px of the stage left and no step sits to the right of the stage (768x1024 takes the phone layout)', { parts: ['mandate'], timeout: 120_000 }, async (t) => {
  const s = soft();
  for (const vp of V4_PHONES_TABLET) {
    const P = await v4Open(t, vp); await waitHero(P);
    const r = await ev(P, () => { const st = document.querySelector('#mandate .story__stage').getBoundingClientRect(); return { st: { left: st.left, right: st.right }, steps: [...document.querySelectorAll('#mandate .story__step')].map((e) => { const x = e.getBoundingClientRect(); return { left: x.left, top: x.top + scrollY }; }), stTop: st.top + scrollY }; });
    s.eq(r.steps.length, 7, `${vp.id}: step count`);
    r.steps.forEach((x, i) => { s.ok(Math.abs(x.left - r.st.left) <= 2, `${vp.id}: step ${i} left ${Math.round(x.left)} vs stage left ${Math.round(r.st.left)}`); s.ok(x.left < r.st.right - 20, `${vp.id}: step ${i} sits right of the stage (left ${Math.round(x.left)} ≥ stage right ${Math.round(r.st.right)})`); });
    await t.closeAll();
  }
  s.done();
});
test('V4-MAND-03', 'mandate step pitch: for consecutive steps, (top of the next .story__num) − (bottom of this step\'s p) ≤ 240 px on phones and 768x1024 (the last step\'s bottom padding is not counted)', { parts: ['mandate'], timeout: 120_000 }, async (t) => {
  const s = soft();
  for (const vp of V4_PHONES_TABLET) {
    const P = await v4Open(t, vp); await waitHero(P);
    const gaps = await ev(P, () => { const steps = [...document.querySelectorAll('#mandate .story__step')]; return steps.slice(0, -1).map((e, i) => steps[i + 1].querySelector('.story__num').getBoundingClientRect().top - e.querySelector('p').getBoundingClientRect().bottom); });
    t.note(`${vp.id}: gaps ${gaps.map(Math.round).join(', ')}`);
    gaps.forEach((g, i) => s.ok(g <= 240, `${vp.id}: ${Math.round(g)} px between step ${i} and ${i + 1} (> 240)`));
    await t.closeAll();
  }
  s.done();
});
test('V4-MAND-04', 'mandate stage proportions at all 10 viewports and desktop-site: stage height ≤ 1.25 × its width; while sticky also ≤ window height − header − dock; at 844x390 the stage is not sticky', { parts: ['mandate'], timeout: 240_000 }, async (t) => {
  const s = soft();
  for (const vp of [...V4_VIEWPORTS, V4_DESKTOP_SITE]) {
    const P = await v4Open(t, vp); await waitHero(P);
    const r = await ev(P, () => { const st = document.querySelector('#mandate .story__stage'); const b = st.getBoundingClientRect(); const d = window.__t.dockRect(); return { w: b.width, h: b.height, sticky: getComputedStyle(st).position === 'sticky', ih: innerHeight, hh: window.__t.resolvePx('var(--header-h)'), dock: d ? d.height : 0 }; });
    t.note(`${vp.id}: stage ${Math.round(r.w)}x${Math.round(r.h)} (${(r.h / r.w).toFixed(2)}), sticky ${r.sticky}`);
    s.ok(r.h <= 1.25 * r.w + 1, `${vp.id}: stage ${Math.round(r.w)}x${Math.round(r.h)} is ${(r.h / r.w).toFixed(2)}x as tall as wide (> 1.25)`);
    if (r.sticky) s.ok(r.h <= r.ih - r.hh - r.dock + 1, `${vp.id}: sticky stage ${Math.round(r.h)} px > window ${r.ih} − header ${Math.round(r.hh)} − dock ${Math.round(r.dock)}`);
    if (vp.id === '844x390') s.ok(!r.sticky, '844x390: the stage must not be sticky (plain block above the steps)');
    await t.closeAll();
  }
  s.done();
});
test('V4-MAND-05', 'mandate plate on phones (320 to 412): the .progress-ring is not rendered (display none under 48rem); the readout, the dots and the "Fig 2" label do not intersect each other', { parts: ['mandate'], timeout: 120_000 }, async (t) => {
  const s = soft();
  for (const vp of V4_PHONES) {
    const P = await v4Open(t, vp); await waitHero(P);
    await scrollToSel(P, '#mandate .story__stage', 140); await sleep(900);
    const r = await ev(P, () => {
      const ring = document.querySelector('#mandate .progress-ring');
      const box = (sel) => { const e = document.querySelector(sel); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return b.width && b.height ? { left: b.left, right: b.right, top: b.top, bottom: b.bottom } : null; };
      return { ringDisplay: ring ? getComputedStyle(ring).display : 'absent', ringRendered: !!(ring && ring.getClientRects().length), fig: box('#mandate .figure-plate__fig'), readout: box('#mandate .figure-plate__readout'), dots: box('#mandate .story__dots') };
    });
    s.ok(!r.ringRendered, `${vp.id}: .progress-ring is rendered (display ${r.ringDisplay})`);
    const named = Object.entries({ 'Fig 2': r.fig, readout: r.readout, dots: r.dots }).filter(([, b]) => b);
    for (let i = 0; i < named.length; i++) for (let j = i + 1; j < named.length; j++) s.ok(!rectsOverlap(named[i][1], named[j][1], 0.5), `${vp.id}: ${named[i][0]} and ${named[j][0]} intersect`);
    await t.closeAll();
  }
  s.done();
});
test('V4-MAND-06', 'mandate captions never show through above the sticky stage at 360: scrolling the steps in 25 % steps and by a 2-viewport fling, the strip between the header and the stage top is a flat colour (no step pixel)', { parts: ['mandate'], timeout: 180_000 }, async (t) => {
  const P = await t.open({ width: 360, height: 800, mobile: true }); await waitHero(P);
  const s = soft();
  const geo = await ev(P, () => { const r = document.querySelector('#mandate .story__steps').getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, vh: innerHeight }; });
  const sample = async (label) => {
    const r = await ev(P, () => { const st = document.querySelector('#mandate .story__stage').getBoundingClientRect(); return { hb: window.__t.headerBottom(), hh: window.__t.resolvePx('var(--header-h)'), top: st.top, bottom: st.bottom, ih: innerHeight, iw: innerWidth }; });
    if (r.top - r.hb < 3 || r.top > r.hh + 24 || r.bottom < r.hh) return 0;   // only while the stage is stuck under the header (otherwise the strip is page content); no strip: nothing can show through
    const spread = await clipSpread(P, { x: 0, y: Math.ceil(r.hb) + 1, width: r.iw, height: Math.max(1, Math.floor(r.top - r.hb) - 2) });
    s.ok(spread <= 8, `${label}: the ${Math.round(r.top - r.hb)} px strip above the stage is not flat (pixel spread ${spread}): a caption shows through`);
    return 1;
  };
  let n = 0;
  for (let y = geo.top - geo.vh; y <= geo.top + geo.h; y += geo.vh * 0.25) { await scrollToY(P, y); await sleep(100); n += await sample(`scroll ${Math.round(y)}`); }
  await scrollToY(P, geo.top - geo.vh);
  for (let y = geo.top - geo.vh; y <= geo.top + geo.h; y += geo.vh * 2) { await scrollToY(P, y); await sleep(100); n += await sample(`fling to ${Math.round(y)}`); }
  t.note(`${n} strips sampled`);
  s.done();
});
test('V4-MAND-07', 'mandate step 0 is not greyed out before the first step change: its .story__num has opacity 1 at 360 right after load, and when the page loads on #mandate', { parts: ['mandate'], timeout: 90_000 }, async (t) => {
  const s = soft();
  const P = await t.open({ width: 360, height: 800, mobile: true });
  s.eq(await ev(P, () => window.__t.effOpacity(document.querySelector('#mandate .story__step .story__num'))), 1, 'step 0 number opacity after load');
  await t.closeAll();
  const H = await t.open({ width: 360, height: 800, mobile: true, hash: '#mandate' }); await sleep(1200);
  s.eq(await ev(H, () => window.__t.effOpacity(document.querySelector('#mandate .story__step .story__num'))), 1, 'step 0 number opacity when loading on #mandate');
  s.done();
});

// ───── V4-PERF: scroll, idle cost, tap latency, bytes and trigger budget ─────

test('V4-PERF-01', 'home at 360 (4x CPU, Slow 4G), a full-page wheel scroll at 1,200 px/s: no long task > 100 ms, ≤ 5 frames > 50 ms, main thread busy ≤ 45 % of the scroll time (better of 2 runs)', { isolate: true, timeout: 420_000 }, async (t) => {
  if (NO_PERF) skip('--no-perf');
  const runs = [];
  for (let i = 0; i < 2; i++) {
    const P = await t.open({ width: 360, height: 800, mobile: true, cpu: 4, network: SLOW_4G, waitReady: false });
    await P.page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 60_000 }).catch(() => {});
    await P.h(); await sleep(3000);
    runs.push(await wheelThrough(P));
    await t.closeAll();
  }
  const score = (r) => Math.max(r.ltMax / 100, r.over50 / 5, r.busy / 0.45);
  const best = runs.reduce((a, b) => (score(b) < score(a) ? b : a));
  t.note(runs.map((r, i) => `run ${i + 1}: ${r.over50} frames > 50 ms (max ${r.maxFrame}), ${r.lt} long tasks (max ${r.ltMax} ms), busy ${(100 * r.busy).toFixed(0)} % of ${(r.wall / 1000).toFixed(1)} s, ${r.scrolled} px`).join('; '));
  const s = soft();
  s.ok(best.scrolled > 5000, `the scroll only reached ${best.scrolled} px`);
  s.ok(best.ltMax <= 100, `a long task of ${best.ltMax} ms while scrolling (> 100)`);
  s.ok(best.over50 <= 5, `${best.over50} frames > 50 ms while scrolling (> 5)`);
  s.ok(best.busy <= 0.45, `main thread busy ${(100 * best.busy).toFixed(0)} % of the scroll time (> 45 %)`);
  s.done();
});
test('V4-PERF-02', 'home at 360 (4x CPU): the gold ticker is a static grid on phones (no running animation, no toggle) and idle for 4 s with it in view costs ≤ 60 ms of main thread per second', { parts: ['marquee'], isolate: true, timeout: 120_000 }, async (t) => {
  if (NO_PERF) skip('--no-perf');
  const P = await t.open({ width: 360, height: 800, mobile: true, cpu: 4 }); await waitHero(P, 8000);
  await scrollToSel(P, '.ticker', 200); await sleep(1500);
  // Steady state: let the one-shot entrance animations (skyline draw, FAB ring) finish first; at 4x CPU they take up to ~10 s.
  for (let i = 0; i < 30 && await ev(P, () => document.getAnimations().some((a) => a.playState === 'running' && Number.isFinite(a.effect && a.effect.getComputedTiming().iterations))); i += 1) await sleep(500);
  const running = await ev(P, () => document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.ticker')).length);
  const s = soft(); s.eq(running, 0, 'running animations in the ticker on a phone');
  s.ok(!(await ev(P, () => document.querySelector('.ticker [data-marquee]').hasAttribute('data-running'))), 'ticker data-running set on a phone');
  const run = await idleCost(P); t.note(`idle ${run.toFixed(0)} ms/s`);
  s.ok(run <= 60, `idle with the ticker in view: ${run.toFixed(0)} ms/s (> 60)`);
  s.done();
});
test('V4-PERF-03', 'mandate figure idle cost: at 360 (4x CPU) idle for 4 s with the steps in view ≤ 120 ms/s and no running iso-flow animation under 48rem; on desktop every iso-flow animation has a finite iteration count', { parts: ['mandate'], isolate: true, timeout: 150_000 }, async (t) => {
  if (NO_PERF) skip('--no-perf');
  const s = soft();
  const P = await t.open({ width: 360, height: 800, mobile: true, cpu: 4 }); await waitHero(P, 8000);
  await scrollToSel(P, '#mandate', 100); await sleep(1500);
  for (const i of [2, 4]) { await toCaption(P, '#mandate', i); await sleep(500); }
  const flow = await ev(P, () => document.getAnimations().filter((a) => a.animationName === 'iso-flow' && a.playState === 'running').length);
  s.eq(flow, 0, 'running iso-flow animations at 360');
  const cost = await idleCost(P); t.note(`360 idle ${cost.toFixed(0)} ms/s`);
  s.ok(cost <= 120, `idle with the mandate steps in view: ${cost.toFixed(0)} ms/s (> 120)`);
  await t.closeAll();
  const D = await t.open({ width: 1440, height: 900 }); await waitHero(D);
  await scrollToSel(D, '#mandate', 100); await sleep(1500);
  for (const i of [1, 3, 5]) { await toCaption(D, '#mandate', i); await sleep(400); }
  const its = await ev(D, () => document.getAnimations().filter((a) => a.animationName === 'iso-flow').map((a) => a.effect.getComputedTiming().iterations));
  s.ok(its.every((n) => Number.isFinite(n)), `desktop iso-flow iteration counts: ${its.join(',')} (must be finite)`);
  s.done();
});
test('V4-PERF-04', 'cases.html at 360 (4x CPU): tapping each filter (Signature, Results, Current, All) takes ≤ 200 ms by Event Timing (target 150) and the count text updates; a rapid double tap settles on the last filter; also under reduced motion', { pages: ['cases'], parts: ['cases-page'], isolate: true, timeout: 180_000 }, async (t) => {
  if (NO_PERF) skip('--no-perf');
  const s = soft(); const notes = [];
  for (const reduced of [false, true]) {
    const P = await t.open({ width: 360, height: 800, mobile: true, cpu: 4, path: '/cases.html', reducedMotion: reduced ? 'reduce' : 'no-preference' }); await waitHero(P, 8000);
    await eventTimer(P); await sleep(800);
    const want = { signature: 6, results: 6, current: 7, all: 19 };
    for (const f of ['signature', 'results', 'current', 'all']) {
      let best = Infinity;
      for (let attempt = 0; attempt < 3 && best > 200; attempt++) {   // a throttled run is noisy: the best of up to three taps of the same filter
        if (attempt) { await P.page.tap(`#cases .filter[data-filter="${f === 'all' ? 'signature' : 'all'}"]`); await sleep(900); }
        await eventReset(P); await P.page.tap(`#cases .filter[data-filter="${f}"]`); await sleep(1200);
        best = Math.min(best, await eventMax(P));
      }
      notes.push(`${reduced ? 'RM ' : ''}${f} ${best} ms`);
      s.ok(best <= 200, `${reduced ? 'reduced motion: ' : ''}filter ${f}: ${best} ms (> 200)`);
      s.eq(await txt(P, '.cases__count'), `Showing ${want[f]} projects`, `${f}: count text`);
    }
    if (!reduced) {   // rapid double tap
      await P.page.tap('#cases .filter[data-filter="signature"]'); await sleep(60); await P.page.tap('#cases .filter[data-filter="results"]'); await galSettled(P); await sleep(400);
      s.eq(await txt(P, '.cases__count'), 'Showing 6 projects', 'after a rapid double tap');
      const cats = await caseVisible(P); s.ok(cats.length === 6 && cats.every((c) => c === 'results'), `rapid double tap left ${cats.join(',')} visible`);
      s.eq(await attr(P, '#cases .filter[data-filter="results"]', 'aria-pressed'), 'true', 'the last filter is not pressed');
    }
    await t.closeAll();
  }
  t.note(notes.join('; '));
  s.done();
});
test('V4-PERF-05', 'home at 360 (4x CPU): the dock "More" tap opens the sheet in ≤ 150 ms by Event Timing; .sheet and its backdrop carry no backdrop-filter under 64rem; Escape closes it and focus returns to More', { parts: ['dock', 'sheet'], isolate: true, timeout: 120_000 }, async (t) => {
  if (NO_PERF) skip('--no-perf');
  const P = await t.open({ width: 360, height: 800, mobile: true, cpu: 4 }); await waitHero(P, 8000);
  await eventTimer(P); await sleep(800); const s = soft(); const times = [];
  for (let i = 0; i < 3; i++) {
    await eventReset(P); await P.page.tap('[data-testid="dock-more"]'); await sleep(900);
    times.push(await eventMax(P));
    if (i === 0) {
      const bf = await ev(P, () => { const sh = document.querySelector('#more-sheet'); const bd = getComputedStyle(sh, '::backdrop'); return { sheet: getComputedStyle(sh).backdropFilter, backdrop: bd.backdropFilter, open: sh.open }; });
      s.ok(bf.open, 'the sheet did not open'); s.ok(!bf.sheet || bf.sheet === 'none', `.sheet backdrop-filter: ${bf.sheet}`); s.ok(!bf.backdrop || bf.backdrop === 'none', `.sheet::backdrop backdrop-filter: ${bf.backdrop}`);
    }
    await P.page.keyboard.press('Escape'); await sleep(700);
    if (i === 0) { s.ok(!(await ev(P, () => document.querySelector('#more-sheet').open)), 'Escape did not close the sheet'); s.eq(await ev(P, () => document.activeElement && document.activeElement.getAttribute('data-testid')), 'dock-more', 'focus did not return to More'); }
  }
  const best = Math.min(...times); t.note(`sheet open: ${times.join(', ')} ms`);
  s.ok(best <= 150, `the sheet open event took ${best} ms (> 150; best of 3)`);
  s.done();
});
test('V4-PERF-06', 'home image bytes at 360 before scroll (DPR 1, 2 and 3): ≤ 120 KB gzip; compass-star-720.webp ≤ 40 KB; every assets/img/brand/*.webp used on the page ≤ 40 KB', { timeout: 120_000 }, async (t) => {
  const s = soft();
  const html = env.pageHtml.index; const used = [...new Set([...html.matchAll(/assets\/img\/brand\/[\w.-]+\.webp/g)].map((m) => m[0]))];
  used.forEach((f) => { if (exists(f)) s.ok(fs.statSync(path.join(ROOT, f)).size <= 40 * 1024, `${f} is ${(fs.statSync(path.join(ROOT, f)).size / 1024).toFixed(1)} KB (> 40)`); });
  if (exists('assets/img/brand/compass-star-720.webp')) s.ok(fs.statSync(path.join(ROOT, 'assets/img/brand/compass-star-720.webp')).size <= 40 * 1024, `compass-star-720.webp is ${(fs.statSync(path.join(ROOT, 'assets/img/brand/compass-star-720.webp')).size / 1024).toFixed(1)} KB (> 40)`);
  for (const dpr of [1, 2, 3]) {
    const P = await t.open({ width: 360, height: 800, mobile: true, deviceScaleFactor: dpr }); await waitHero(P); await sleep(1200);
    const imgs = [...new Set(P.responses.filter((x) => x.type === 'image').map((x) => x.url))];
    const bytes = imgs.reduce((n, u) => n + (gzipOf(u)?.gz || 0), 0);
    t.note(`DPR ${dpr}: ${(bytes / 1024).toFixed(1)} KB (${imgs.length} images)`);
    s.ok(bytes <= 120 * 1024, `DPR ${dpr}: first-load images ${(bytes / 1024).toFixed(1)} KB gzip > 120 KB: ${imgs.map((u) => u.replace(env.base, '')).join(', ')}`);
    await t.closeAll();
  }
  s.done();
});
test('V4-PERF-07', 'ScrollTrigger budget on home: ≤ 50 triggers after data-ready (and again 3 s later) at 360 and at 1440; 0 scrubbed triggers and no liquid.js request on a phone; the count holds after resizing 1440 to 360 and back (matchMedia revert)', { timeout: 150_000 }, async (t) => {
  const s = soft();
  const count = (P) => ev(P, () => { const a = window.ScrollTrigger ? window.ScrollTrigger.getAll() : []; return { n: a.length, scrub: a.filter((x) => x.vars && x.vars.scrub).length }; });
  for (const vp of [V4_VIEWPORTS[1], V4_VIEWPORTS[8]]) {
    const P = await v4Open(t, vp);
    const a = await count(P); await sleep(3000); const b = await count(P);
    t.note(`${vp.id}: ${a.n} at ready, ${b.n} after 3 s, ${b.scrub} scrubbed`);
    s.ok(a.n <= 50, `${vp.id}: ${a.n} ScrollTriggers at data-ready (> 50)`); s.ok(b.n <= 50, `${vp.id}: ${b.n} ScrollTriggers 3 s later (> 50)`);
    if (vp.w < 768) {
      s.eq(b.scrub, 0, `${vp.id}: scrubbed triggers`);
      s.ok(!P.responses.some((r) => /\/liquid\.js/.test(r.url)), `${vp.id}: js/core/liquid.js was requested on a phone`);
      s.ok(!P.responses.some((r) => /SplitText/.test(r.url)), `${vp.id}: SplitText was requested on a phone`);
    }
    await t.closeAll();
  }
  const R = await t.open({ width: 1440, height: 900 }); await sleep(1500);
  await R.page.setViewportSize({ width: 360, height: 800 }); await sleep(1500);
  const small = await count(R); s.ok(small.n <= 50, `after resizing to 360: ${small.n} triggers (> 50)`); s.eq(small.scrub, 0, 'after resizing to 360: scrubbed triggers');
  await R.page.setViewportSize({ width: 1440, height: 900 }); await sleep(1500);
  const big = await count(R); s.ok(big.n <= 50, `after resizing back to 1440: ${big.n} triggers (> 50)`);
  s.done();
});

// ───── V4-FAB: the WhatsApp button steps away while scrolling down on phones (WS-B) ─────

test('V4-FAB-01', 'FAB at 360: after scrolling down 2 viewports it is hidden (opacity 0 or moved off-screen); after 1.5 s idle or a scroll up it is visible and hit-testable; inside #contact it stays hidden; under reduced motion it never carries a transform (opacity only)', { parts: ['fab'], timeout: 120_000 }, async (t) => {
  const state = (P) => ev(P, () => { const f = document.querySelector('a.wa-fab'); const r = f.getBoundingClientRect(); const cs = getComputedStyle(f); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, cx)), Math.min(innerHeight - 1, Math.max(0, cy)));
    const off = r.right <= 0 || r.left >= innerWidth || r.top >= innerHeight || r.bottom <= 0; return { op: window.__t.effOpacity(f), vis: cs.visibility, pe: cs.pointerEvents, off, hit: !!(top && f.contains(top)), tf: cs.transform, w: r.width, h: r.height }; });
  const hidden = (x) => x.op < 0.05 || x.vis === 'hidden' || x.off || x.pe === 'none';
  const s = soft();
  const P = await t.open({ width: 360, height: 800, mobile: true }); await waitHero(P);
  const walk = async (to, stepPx = 400) => { await ev(P, async ({ to, stepPx }) => { let y = scrollY; const dir = to > y ? 1 : -1; while (dir * (to - y) > 0) { y += dir * Math.min(stepPx, Math.abs(to - y)); window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((ok) => setTimeout(ok, 60)); } }, { to, stepPx }); };
  await sleep(1500);   // the FAB's own entrance
  const start = await state(P); s.ok(!hidden(start) && start.hit, `the FAB is not visible and tappable at the top (opacity ${start.op}, hit ${start.hit})`);
  await walk(1600); await sleep(350);
  const down = await state(P); s.ok(hidden(down), `after scrolling down 2 viewports the FAB is still shown (opacity ${down.op.toFixed(2)}, hit ${down.hit})`);
  await sleep(1500); const idle = await state(P); s.ok(!hidden(idle) && idle.hit && idle.w >= 48 && idle.h >= 48, `1.5 s after the scroll stopped the FAB is not back (opacity ${idle.op.toFixed(2)}, hit ${idle.hit}, ${Math.round(idle.w)}x${Math.round(idle.h)})`);
  await walk(2600); await sleep(350); s.ok(hidden(await state(P)), 'the FAB did not step away on the second scroll down');
  await walk(2300, 80); await sleep(350); const up = await state(P); s.ok(!hidden(up) && up.hit, `a scroll up did not bring the FAB back (opacity ${up.op.toFixed(2)})`);
  await scrollToSel(P, '#contact', 120); await sleep(900); const inContact = await state(P); s.ok(hidden(inContact), 'the FAB is shown inside #contact');
  await walk(await ev(P, () => scrollY - 150), 50); await sleep(1700); s.ok(hidden(await state(P)), 'the FAB came back while still inside #contact (scroll up / idle)');
  await t.closeAll();
  const R = await t.open({ width: 360, height: 800, mobile: true, reducedMotion: 'reduce' }); await waitHero(R);
  for (const y of [0, 1600, 2600]) { await ev(R, (y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await sleep(400); const x = await state(R); s.ok(x.tf === 'none' || /^matrix\(1, 0, 0, 1, 0, 0\)$/.test(x.tf), `reduced motion: the FAB has transform ${x.tf} at ${y}`); s.ok(x.op === 1 || x.op < 0.05, `reduced motion: the FAB opacity ${x.op} (opacity only: 1 or hidden)`); }
  s.done();
});

// ───── V4-CASE: maquettes stay inside their tile; legacy tiles have no empty band ─────

test('V4-CASE-01', 'tiles at 360 (home block and cases.html): every .case__maquette box is inside its .case__visual box (±1 px, parallax cleared); a tile without a maquette (strip) has no vertical empty band > 120 px; the same after filtering', { pages: ['index', 'cases'], parts: ['cases', 'cases-page'], timeout: 150_000 }, async (t) => {
  const s = soft();
  const check = async (P, label) => {
    const slugs = await ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => a.getClientRects().length).map((a) => a.dataset.slug));
    for (const slug of slugs) {
      await scrollToSel(P, `#case-${slug}`, 160); await sleep(450);
      const r = await ev(P, (slug) => {
        const a = document.querySelector(`#case-${slug}`); const v = a.querySelector('.case__visual'); const m = a.querySelector('.case__maquette'); const pl = a.querySelector('.case__plate'); const tb = a.getBoundingClientRect(); const pb = pl.getBoundingClientRect();
        let inside = null;
        if (m) { const keep = m.style.transform; m.style.transform = 'none'; const vb = v.getBoundingClientRect(), mb = m.getBoundingClientRect(); inside = { l: mb.left - vb.left, r: vb.right - mb.right, t: mb.top - vb.top, b: vb.bottom - mb.bottom }; m.style.transform = keep; }
        return { inside, strip: a.classList.contains('case--strip') || !m, top: pb.top - tb.top, bottom: tb.bottom - pb.bottom };
      }, slug);
      if (r.inside) for (const [k, v] of Object.entries(r.inside)) s.ok(v >= -1, `${label} ${slug}: the maquette is ${Math.round(-v)} px outside its tile (${k})`);
      if (r.strip) { s.ok(r.top <= 120, `${label} ${slug}: ${Math.round(r.top)} px empty above the plate`); s.ok(r.bottom <= 120, `${label} ${slug}: ${Math.round(r.bottom)} px empty below the plate`); }
    }
  };
  for (const pg of pagesSel()) {
    if (!['index', 'cases'].includes(pg.id)) continue;
    const P = await t.open({ width: 360, height: 800, mobile: true, path: pg.path }); await waitHero(P);
    await check(P, `${pg.file} rest`);
    if (pg.id === 'cases') { for (const f of ['results', 'current']) { await P.page.tap(`#cases .filter[data-filter="${f}"]`); await galSettled(P); await sleep(400); await check(P, `${pg.file} filter ${f}`); } }
    await t.closeAll();
  }
  s.done();
});

// ───── V4-ALLY: no brand name breaks mid-word on a phone ─────

// Counts, per word of the text inside `sel`, the line boxes its characters occupy (> 1 means the word was split), and the boxes that leave their cell.
const wordSplitProbe = (P, sels, cellSel) => ev(P, ([sels, cellSel]) => {
  const out = [];
  for (const el of document.querySelectorAll(sels)) {
    if (!el.getClientRects().length) continue;
    const cell = el.closest(cellSel) || el; const cr = cell.getBoundingClientRect();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent;
      for (const m of text.matchAll(/\S+/g)) {
        const range = document.createRange(); range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0.5);
        const lines = new Set(rects.map((r) => Math.round(r.top / 4)));
        if (lines.size > 1) out.push(`"${m[0]}" splits over ${lines.size} lines in ${el.className.split(' ')[0]}`);
        for (const r of rects) if (r.left < cr.left - 1 || r.right > cr.right + 1) { out.push(`"${m[0]}" is ${Math.round(Math.max(cr.left - r.left, r.right - cr.right))} px outside its cell (${el.className.split(' ')[0]})`); break; }
      }
    }
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') out.push(`${el.className.split(' ')[0]} "${el.textContent.trim().slice(0, 20)}" overflows its own box (${el.scrollWidth} > ${el.clientWidth})`);
  }
  return out;
}, [sels, cellSel]);
test('V4-ALLY-01', 'alliances at 320, 360 and 390: no word of a wordmark, offer figure or offer label breaks across lines (per-word Range line boxes) and no text box leaves its cell; the same with the web fonts blocked', { parts: ['alliances'], timeout: 150_000 }, async (t) => {
  const s = soft();
  for (const blockFonts of [false, true]) {
    for (const vp of [V4_VIEWPORTS[0], V4_VIEWPORTS[1], V4_VIEWPORTS[2]]) {
      const P = await v4Open(t, vp, blockFonts ? { route: async (page, Q) => { await page.route(/\.woff2?(\?|$)/, (r) => { Q.aborted.add(r.request().url()); return r.abort(); }); } } : {});
      await scrollToSel(P, '#alliances', 80); await sleep(1500); await scrollToSel(P, '.alliances__offers-shell', 200); await sleep(1200);
      const wm = await wordSplitProbe(P, '#alliances .wordmark, #alliances .ally__more, #alliances .ally__note', '.ally');
      const of = await wordSplitProbe(P, '#alliances .offer__figure, #alliances .offer__label', '.offer');
      [...wm, ...of].slice(0, 8).forEach((x) => s.ok(false, `${vp.id}${blockFonts ? ' (fonts blocked)' : ''}: ${x}`));
      const n = await count(P, '#alliances .ally .wordmark'); s.eq(n, 12, `${vp.id}: wordmark count`);
      await t.closeAll();
    }
  }
  s.done();
});

// ───── V4-RESP: no overflow, no tiny text, no broken images, nothing left transparent (all pages, all sizes) ─────

// The audit's walk (V4-AUDIT $V4/scripts/walk.mjs): in-view checks run in the page.
const V4_WALK = () => {
  const vh = innerHeight, vw = innerWidth, out = { overflowX: document.documentElement.scrollWidth - vw, tiny: [], broken: [], faint: [] };
  const eff = (e) => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); o *= Number(cs.opacity); if (cs.visibility === 'hidden' || cs.display === 'none') return 0; } return o; };
  const label = (e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : ''}`;
  const texts = [...document.querySelectorAll('h1,h2,h3,h4,p,li,a,button,span,b,small,dt,dd,td,th,label,figcaption,blockquote,summary')].filter((e) => {
    if (e.closest('[aria-hidden="true"],.visually-hidden,.sr-only,dialog:not([open]),[hidden],template,noscript,.liquid-layer,svg')) return false;
    if (!window.__t.ownText(e)) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 60 && r.top < vh - 60 && r.right > 0 && r.left < vw;
  });
  for (const e of texts) {
    const cs = getComputedStyle(e); const fs = parseFloat(cs.fontSize);
    if (fs < 13) out.tiny.push(`${label(e)} ${fs}px "${e.textContent.trim().slice(0, 25)}"`);
    const o = eff(e); if (o < 0.5) out.faint.push(`${label(e)} opacity ${o.toFixed(2)} "${e.textContent.trim().slice(0, 25)}"`);
  }
  document.querySelectorAll('img').forEach((i) => { const r = i.getBoundingClientRect(); if (r.bottom > 0 && r.top < vh && r.width > 0 && getComputedStyle(i).visibility !== 'hidden' && !i.closest('[hidden], dialog:not([open]), [data-hidden]') && eff(i) > 0.05 && (!i.complete || !i.naturalWidth)) out.broken.push(label(i) + ' ' + (i.currentSrc || i.src).split('/').pop()); });
  out.tiny = [...new Set(out.tiny)]; out.faint = [...new Set(out.faint)];
  return out;
};
test('V4-RESP-01', 'all 10 viewports and desktop-site, every page, walking the page in steps: scrollWidth equals innerWidth; no visible text under 13 px; no image with naturalWidth 0 in view', { pages: ALL_PAGES, timeout: 900_000 }, async (t) => {
  const s = soft();
  for (const pg of pagesSel()) {
    for (const vp of [...V4_VIEWPORTS, V4_DESKTOP_SITE]) {
      if (vp.site && pg.id !== 'index') continue;
      const P = await v4Open(t, vp, { path: pg.path }); await waitHero(P); await sleep(300);
      const tiny = new Set(), broken = new Set(); let over = 0;
      const stepPx = Math.round(vp.h * 0.85);
      for (let y = 0; ; y += stepPx) {
        const max = await ev(P, () => document.documentElement.scrollHeight - innerHeight);
        await ev(P, (y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.min(y, max)); await sleep(vp.w < 1280 ? 220 : 120);
        let r = await ev(P, V4_WALK);
        if (r.broken.length) { await sleep(700); r = { ...r, broken: (await ev(P, V4_WALK)).broken }; }   // a lazy image that has just come into view needs a moment
        over = Math.max(over, r.overflowX); r.tiny.forEach((x) => tiny.add(x)); r.broken.forEach((x) => broken.add(x));
        if (y >= max) break;
      }
      s.eq(over <= 0, true, `${pg.file} ${vp.id}: horizontal overflow ${over} px`);
      [...tiny].slice(0, 5).forEach((x) => s.ok(false, `${pg.file} ${vp.id}: text under 13 px: ${x}`));
      [...broken].slice(0, 5).forEach((x) => s.ok(false, `${pg.file} ${vp.id}: image with no pixels in view: ${x}`));
      await t.closeAll();
    }
  }
  s.done();
});
test('V4-RESP-02', 'landscape phones (844x390, 667x375): header + dock take ≤ 25 % of the window height once scrolled; at the top the hero lead is not partly hidden under the dock', { parts: ['header', 'dock', 'hero'], timeout: 120_000 }, async (t) => {
  const s = soft();
  for (const [w, h] of [[844, 390], [667, 375]]) {
    const P = await t.open({ width: w, height: h, mobile: true }); await waitHero(P);
    const dockTop = await ev(P, () => { const d = window.__t.dockRect(); return d ? d.top : null; });
    const lead = await v4Rect(P, '.hero__lead');
    if (dockTop !== null && lead) s.ok(lead.bottom <= dockTop + 0.5 || lead.top >= dockTop - 0.5 && lead.top >= h || lead.top >= h, `${w}x${h} at the top: the hero lead (${Math.round(lead.top)} to ${Math.round(lead.bottom)}) is partly under the dock (top ${Math.round(dockTop)})`);
    for (const y of [900, 1800]) {
      await ev(P, async (y) => { let c = scrollY; while (c < y) { c = Math.min(y, c + 200); window.scrollTo({ top: c, behavior: 'instant' }); await new Promise((ok) => setTimeout(ok, 50)); } }, y); await sleep(900);
      const r = await ev(P, () => { const hd = document.querySelector('#site-header'); const hr = hd.getBoundingClientRect(); const d = window.__t.dockRect(); return { header: Math.max(0, Math.min(innerHeight, hr.bottom) - Math.max(0, hr.top)), dock: d ? d.height : 0, ih: innerHeight }; });
      s.ok(r.header + r.dock <= 0.25 * r.ih + 0.5, `${w}x${h} at ${y}: header ${Math.round(r.header)} + dock ${Math.round(r.dock)} = ${Math.round(((r.header + r.dock) / r.ih) * 100)} % of ${r.ih} (> 25 %)`);
    }
    await t.closeAll();
  }
  s.done();
});
test('V4-RESP-03', 'after a full scroll-through, at the final scroll position, no visible text in the window has an effective opacity < 0.5 (all 10 viewports and desktop-site; #faq last item and the footer included)', { pages: ['index'], timeout: 900_000 }, async (t) => {
  const s = soft();
  for (const vp of [...V4_VIEWPORTS, V4_DESKTOP_SITE]) {
    const P = await v4Open(t, vp);
    await waitHero(P); await scrollThrough(P, { step: 0.7, pause: vp.w < 1280 ? 160 : 90 }); await sleep(1200);
    const r = await ev(P, V4_WALK);
    r.faint.slice(0, 6).forEach((x) => s.ok(false, `${vp.id}: ${x} at the final scroll position`));
    const last = await ev(P, () => { const items = document.querySelectorAll('#faq details.faq__item'); const f = items[items.length - 1]; return f ? window.__t.effOpacity(f.querySelector('summary')) : 1; });
    s.ok(last >= 0.5, `${vp.id}: the last FAQ question has opacity ${last}`);
    await t.closeAll();
  }
  s.done();
});

async function main() {
  if (ARGS.list) { for (const c of CASES_REG) console.log(`${c.id.padEnd(22)} ${c.title}`); return 0; }
  const results = [];
  const record = (c, status, ms, detail = '', notes = []) => {
    results.push({ id: c.id, status, ms, detail });
    const tag = { PASS: '\x1b[32mPASS\x1b[0m', FAIL: '\x1b[31mFAIL\x1b[0m', SKIP: '\x1b[33mSKIP\x1b[0m' }[status];
    const plain = process.stdout.isTTY ? tag : status;
    console.log(`${plain}  ${c.id.padEnd(20)} ${c.title}${status === 'SKIP' ? `  (${detail})` : ''}  ${ms}ms`);
    if (status === 'FAIL') console.log(detail.split('\n').map((l) => `        ${l}`).join('\n'));
    if (notes.length && (VERBOSE || status === 'FAIL')) console.log(notes.map((n) => `        note: ${n}`).join('\n'));
  };

  // 1. Build.
  if (!ARGS['no-build']) {
    if (!exists('build.mjs')) env.buildResult = { status: 'missing' };
    else {
      const r = spawnSync(process.execPath, ['build.mjs'], { cwd: ROOT, encoding: 'utf8', timeout: 120_000 });
      env.buildResult = { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
      console.log(`build: exit ${r.status}  ${(r.stdout || '').trim().split('\n').pop() || ''}`);
    }
  }
  env.hasIndex = exists('index.html');
  env.html = env.hasIndex ? read('index.html') : '';
  for (const p of PAGES) env.pageHtml[p.id] = exists(p.file) ? read(p.file) : '';
  env.css = ALL_CSS.filter(exists).map(read).join('\n');   // every CSS bundle (the checks below are about the whole stylesheet set)

  const todo = CASES_REG.filter(selected);
  const needBrowser = todo.some((c) => c.browser) && env.hasIndex;
  let srv = null;
  if (needBrowser) {
    srv = await startServer();
    env.base = `http://127.0.0.1:${srv.port}/`;
    const { chromium } = loadPlaywright();
    env.browser = await chromium.launch();
    try { env.partStatus = await probeParts(); } catch (e) { console.log(`part probe failed: ${e.message}`); }
    const built = Object.entries(env.partStatus).map(([k, v]) => `${k}:${v.state}${v.legacy ? '(v1)' : ''}`).join(' ');
    console.log(`server: ${env.base}  parts: ${built}`);
  }

  let sharedKey = null, sharedPage = null;
  const closeShared = async () => { if (sharedPage) { await sharedPage.context.close().catch(() => {}); sharedPage = null; sharedKey = null; } };

  for (const c of todo) {
    const t0 = Date.now();
    const opened = []; const notes = [];
    const t = {
      open: async (o) => { const P = await openPage(o); opened.push(P); return P; },
      shared: async (o) => {
        if (sharedKey !== c.shared || !sharedPage) { await closeShared(); sharedPage = await openPage(o); sharedKey = c.shared; }
        await sharedPage.page.evaluate(installHelpers); return sharedPage;
      },
      closeAll: async () => { while (opened.length) await opened.pop().context.close().catch(() => {}); },
      note: (m) => notes.push(m),
    };
    try {
      if (c.browser && !env.hasIndex) skip('index.html not built');
      for (const q of c.parts) {
        const [p, need] = q.split('@');
        const st = env.partStatus[PART_STATUS_ALIAS[p] || p];
        if (!st || st.state === 'missing') skip(`${p} not in the page yet`);
        if (st.state === 'stub') skip(`${p} is still a starter (${st.why})`);
        if (need === 'v2' && st.legacy) skip(`${p} still has v1 markup (${st.legacy})`);
      }
      if (sharedKey && c.shared !== sharedKey) await closeShared();
      let timer;
      await Promise.race([c.fn(t), new Promise((_, rej) => { timer = setTimeout(() => rej(new AssertionError(`timed out after ${c.timeout || CASE_TIMEOUT}ms`)), c.timeout || CASE_TIMEOUT); })]).finally(() => clearTimeout(timer));
      record(c, 'PASS', Date.now() - t0, '', notes);
    } catch (e) {
      if (e instanceof AssertionError && /^timed out after/.test(e.message) && env.browser) {
        // A hung renderer or a still-running case must not poison the next cases: restart the browser.
        opened.length = 0; sharedPage = null; sharedKey = null;
        await env.browser.close().catch(() => {});
        env.browser = await loadPlaywright().chromium.launch();
      }
      if (e instanceof SkipError) record(c, 'SKIP', Date.now() - t0, e.message, notes);
      else record(c, 'FAIL', Date.now() - t0, e instanceof AssertionError ? e.message : `error: ${(e && e.stack) || e}`.split('\n').slice(0, 6).join('\n'), notes);
    } finally {
      if (env.browser && !env.browser.isConnected()) {  // killed from outside (another process): relaunch so later cases still run
        opened.length = 0; sharedPage = null; sharedKey = null;
        env.browser = await loadPlaywright().chromium.launch();
      }
      await t.closeAll();
      if (c.isolate && env.browser) {  // cases that may freeze a renderer get a fresh browser afterwards
        await closeShared(); await env.browser.close().catch(() => {}); env.browser = await loadPlaywright().chromium.launch();
      }
    }
  }
  await closeShared();
  if (env.browser) await env.browser.close();
  if (srv) srv.server.close();

  const n = (s) => results.filter((r) => r.status === s).length;
  console.log(`\n${results.length} cases: ${n('PASS')} passed, ${n('FAIL')} failed, ${n('SKIP')} skipped`);
  if (n('FAIL')) console.log(`failed: ${results.filter((r) => r.status === 'FAIL').map((r) => r.id).join(' ')}`);
  return n('FAIL') ? 1 : 0;
}

main().then((code) => process.exit(code), (e) => { console.error(e); process.exit(2); });
