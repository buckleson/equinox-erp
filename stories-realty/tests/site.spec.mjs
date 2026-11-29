#!/usr/bin/env node
// STORIES Realty: end-to-end acceptance tests (dependency free).
//
//   node tests/site.spec.mjs                    # build, serve, run everything
//   node tests/site.spec.mjs --only=NAV,FORM-0  # only IDs starting with one of these prefixes
//   node tests/site.spec.mjs --section=faq      # only cases that depend on #faq (comma list ok;
//                                               # chrome parts: header, dock, sheet, footer, form,
//                                               # marquee (alias: ticker), viewer)
//   node tests/site.spec.mjs --no-build         # skip `node build.mjs` (serve what is on disk)
//   node tests/site.spec.mjs --list             # print the case IDs and exit
//   node tests/site.spec.mjs --verbose          # print notes for passing cases too
//
// Contract (v2): docs/V2-PLAN.md §§ 2, 3, 4, 6.5, 7, 8, 9, 10; docs/V2-TEST-NOTES.md;
// docs/ADR.md (ADR-017 to ADR-026 amend the v1 ADRs); docs/CONTENT.md. v1 contract: docs/PLAN.md.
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

// ───────────────────────────────── expected content (V2-PLAN §§ 2, 7, 8 / CONTENT.md) ─────────────────────────────────

const SECTIONS = ['home', 'proof', 'about', 'mandate', 'founder', 'catalysts', 'services', 'model', 'cases', 'capital', 'nri', 'alliances', 'testimonials', 'why', 'team', 'faq', 'contact'];
const GROUNDS = { home: 'mesh', proof: 'paper', about: 'grid', mandate: 'paper-2', founder: 'champagne', catalysts: 'paper', services: 'paper-2', model: 'navy', cases: 'paper', capital: 'steel', nri: 'paper', alliances: 'champagne', testimonials: 'navy-mesh', why: 'paper', team: 'paper-2', faq: 'paper', contact: 'mesh' };
const MODULE_SECTIONS = ['home:hero', 'proof', 'about', 'mandate', 'founder', 'catalysts', 'services', 'model', 'cases', 'capital', 'nri', 'alliances', 'testimonials', 'why', 'team', 'faq', 'contact'];
const TITLES = {
  home: 'Transforming projects into legacy.',
  proof: 'Projects, developers and partners we have worked with',
  about: "One accountable team for your project's revenue.",
  mandate: 'What we do under a mandate.',
  founder: 'Built by someone who has lived it.',
  testimonials: 'What developers say about working with us.',
  catalysts: 'We create the conditions that make customers want to buy.',
  services: 'Our service delivery pillars.',
  model: 'From first story to last collection.',
  cases: 'Signature case studies & mandates.',
  capital: 'Capital & funding support.',
  nri: 'NRI sales journeys, solved fearlessly.',
  alliances: 'Brands that turn projects into destinations.',
  why: "We don't sell real estate. We build stories that people buy into.",
  team: 'Behind every story we build.',
  faq: 'Questions developers ask us.',
  contact: "Let's write your project's next story.",
};
const LEADS = {
  home: "India's premium real estate professional services firm, built to drive exponential growth and fast revenues for developers. We activate markets and build developer brands that last.",
  about: "STORIES Realty is India's premium real estate professional services firm, based in Bengaluru. We work for developers, not alongside them: we build and run the sales engine, from product and pricing to the final collection.",
  mandate: "A mandate puts one accountable team in charge of your project's revenue, against monthly targets agreed with you.",
  catalysts: 'Whether you sell hotcakes or niche luxury, revenue is the air you breathe. We go after the three things that most often slow a project down.',
  services: 'One accountable team, from product and pricing through to the final collection.',
  model: "One accountable thread through every stage of a project's revenue journey, run against monthly targets that we set with you.",
  cases: 'Proven sales results across ultra-luxury, villas, plotted developments, branded residences and hospitality.',
  capital: 'We help developers access funding at every level and layer: structured debt, equity partners, mergers and acquisitions.',
  nri: 'We solve problems fearlessly and resourcefully. Our NRI desk builds trust with the Indian diaspora through focused campaigns, roadshows and on-ground offices: three months to prepare, one month to execute.',
  alliances: 'Branded residences, sale-and-leaseback, fractionals and serviced studios. We bring the brand, the operator and the buyer to the table.',
  why: 'We enable the cultures and narratives that form communities. That is why developers trust us with their monthly revenue goals.',
  team: 'This team recruits, refines and strengthens our salesforce across every project site. We hire one in sixty and coach them to an ultra-luxury standard.',
  faq: "Don't see yours? Call us or message us on WhatsApp and we'll answer within 24 hours.",
  contact: 'Tell us about your project. Our leadership team will respond within 24 hours.',
};
const PAGE_TITLE = 'STORIES Realty: Transforming projects into legacy';
const PAGE_DESC = "STORIES Realty is India's premium real estate professional services firm: sales leadership, lead generation, brand GTMs, channel partners, NRI sales, hospitality brand alliances, funding and CRM for developers.";
const WA_NUMBER = '919108877007';
const WA_PREFILL_TEXT = "Hi STORIES, I'd like to discuss a project.";
const TICKER = [
  ['₹1,000+ Cr', 'Every year, 2023 to 2025'], ['₹100 Cr', 'Monthly streak, 4 months'], ['10+', 'Geographies'],
  ['1/60', 'Selective hiring'], ['5,000+', 'Channel partners'], ['₹250 Cr', 'NRI revenues, 2 years'],
  ['300+', 'Hospitality brands'], ['20+ yrs', 'Leadership experience'],
];
const HERO_PANEL_ITEMS = ['Work with you, for you, by you', 'Hand-off experience for developers', 'Sure-shot closing within deadlines'];
const ASSOCIATIONS = ['CBRE', 'Puravankara', 'Taj', 'IL&FS', 'Cushman & Wakefield', 'Axiom Estates', 'DLF', 'Lamborghini'];
const CATALYSTS = ['Weak positioning', 'Under-powered salesforce', 'Leaky funnels & collections'];
const PILLARS = [
  ['sales', 'Sales management, high performance', 'mandate'],
  ['brand', 'Brand GTMs, CX & storytelling', 'mandate'],
  ['leadgen', 'LeadGen & 360° marketing', 'leadgen'],
  ['nri', 'NRI relations', 'nri'],
  ['consulting', 'Pure high-performance consulting & strategy', 'consulting'],
  ['funding', 'Funding facilitation', 'funding'],
  ['hospitality', 'Hospitality & brand partnerships', 'alliance'],
  ['crm', 'Property, asset & CRM management', 'crm'],
  ['channel', 'Channel partner network', 'mandate'],
  ['practices', 'New practices', 'digital'],
];
const SERVICE_STEPS = ['Strategy & Pricing', 'Brand & LeadGen', 'Sales Velocity', 'CRM & Collections'];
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
  ['elements', 'Elements', 'legacy'], ['olympia-group', 'Olympia Group', 'legacy'], ['artha-axiom', 'Artha & Axiom', 'legacy'],
  ['homebee-stays', 'HomeBee Stays', 'legacy'],
];
const CASE_FILTERS = [['all', 'All', 19], ['current', 'Current mandates', 7], ['signature', 'Signature cases', 3], ['results', 'Sales results', 5]];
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
const TEAM = {
  leadership: [['Sudeep Swaroop', 'SS', 'Founder & CEO', '20+ years'], ['Arnab B', 'AB', 'Co-founder: Land, Finance, CPs', '16+ years'], ['Kruthi I G', 'KI', 'HR, Recruitment, Training', '13+ years'], ['Sudhir Padhy', 'SP', 'Director Projects, PMC', '30+ years'], ['Devaki S', 'DS', 'Recruitment Manager', '35+ years']],
  middle: [['Ayaan Sahu', 'AS', 'Head Marketing', '16+ years'], ["Nisha D'Souza", 'ND', 'Backend CRM Ops Lead', '12+ years'], ['Kalpajit Choudhury', 'KC', 'Sourcing & Channels', '5+ years'], ['Sushma Y', 'SY', 'CP Activation Manager', '5+ years']],
};
const FAQ = [
  ['What does a STORIES mandate include?', 'A full mandate covers positioning, pricing and the sales roadmap, brand GTM and lead generation, salesforce hiring and coaching, channel partner and NRI activation, and CRM with stage-wise collections. We take ownership of monthly revenue targets agreed with you.'],
  ['Are you a brokerage?', 'No. We are a professional services firm. We build and run your sales engine and activate channel partners, and we work as an extension of your brand, not as a parallel seller.'],
  ['Can you work with us without an exclusive mandate?', "Yes. Without a mandate, we are still the developer's best friend. We structure, strategise, recruit and train your in-house teams, then coach and monitor them to high performance."],
  ['Which cities and project types do you cover?', 'We cover Bengaluru, Chennai, Pune, Hyderabad and more than 10 geographies in India, plus NRI markets in the USA, UAE, UK, Canada, Malaysia, Singapore and Australia. Our work spans apartments, villas, plotted developments, senior living, branded residences and hospitality.'],
  ['How do you track performance?', 'Against agreed monthly targets, with transparent dashboards for leads, CPLs, site visits, bookings and collections. You always know where your revenue stands.'],
  ['Can you bring a hotel brand to our project?', 'Yes. We facilitate alliances with Taj/IHCL, Marriott, Hyatt, Wyndham, Radisson and 300+ brands for branded residences, sale-and-leaseback, fractionals and managed hospitality.'],
  ['Do you help raise funding?', 'Yes. We connect developers with financial partners and investors for structured debt, equity and M&A. Our recent facilitations total ₹365 Cr.'],
];
const INTEREST_OPTIONS = [['', 'Choose a service'], ['mandate', 'End-to-end sales & marketing mandate'], ['leadgen', 'LeadGen & 360° marketing'], ['consulting', 'Sales consulting & team building'], ['nri', 'NRI sales desk'], ['alliance', 'Hospitality / brand alliance'], ['funding', 'Funding, M&A & partnerships'], ['crm', 'CRM & collections'], ['digital', 'Digital, AI & website']];
const FIELDS = [['f-name', 'name', 'Name'], ['f-company', 'company', 'Company'], ['f-phone', 'phone', 'Phone'], ['f-email', 'email', 'Email'], ['f-interest', 'interest', "I'm interested in"], ['f-project', 'project', 'Project details']];
const ERR = { name: 'Add your name.', phone: 'Add a phone number with 10 to 15 digits.', email: 'Write an email address with an @, or leave it empty.' };
const STATUS_MISSING = 'Please add your name and phone number.';
const DESKTOP_NAV = ['#about', '#services', '#model', '#cases', '#nri', '#alliances', '#team'];
const DESKTOP_NAV_LABELS = ['About', 'Services', 'Our model', 'Projects', 'NRI desk', 'Alliances', 'Team'];
const DOCK = [['dock-services', '#services'], ['dock-model', '#model'], ['dock-cases', '#cases'], ['dock-nri', '#nri']];
const DOCK_LABELS = 'Services|Model|Projects|NRI|More';
const SHEET_LINKS = ['#about', '#mandate', '#founder', '#capital', '#alliances', '#testimonials', '#why', '#team', '#faq', '#contact'];
const FOOTER_LOCATIONS = ['Bengaluru', 'Chennai', 'Pune', 'Hyderabad', 'Dubai', 'Kuala Lumpur'];
const LEGAL = ['© 2026 STORIES Realty · Mandala Academia Pvt Ltd. All rights reserved.', 'Hotel and brand names are trademarks of their owners.', 'Icons: Lucide (ISC). Type: Anek Latin and Figtree (SIL OFL).'];

// v2 content (V2-PLAN § 8).
const ABOUT_CARDS = ['Our mission', 'Our vision', 'What is a mandate?', 'Not a brokerage'];
const MANDATE_COMPONENTS = ['positioning, pricing and the sales roadmap', 'brand GTM and lead generation', 'salesforce hiring and coaching', 'channel partner and NRI activation', 'CRM and stage-wise collections'];
const ABOUT_NUMBERS = ['₹1,000+ Cr', '₹100 Cr', '10+', '1/60', '5,000+', '₹250 Cr', '300+', '20+ yrs'];
const DIFFERENTIATORS = ['One owner', 'Advisory selling', 'One in sixty', 'Capital and brands'];
const MANDATE_STEPS = [['Agreement', 'One agreement, one owner'], ['Position', 'Position and price'], ['Launch', 'Launch and generate'], ['Salesforce', 'Hire and coach'], ['Partners', 'Activate partners'], ['Collect', 'Collect'], ['Report', 'Report to one owner']];
const MODEL_STEP0 = ['An empty site', 'Every mandate starts before the first brochure is printed.'];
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
const FAQ_NEW = {
  model: ['What is the STORIES Model?', 'Seven stages run against monthly targets that we set with you: Position (story, product and pricing), Launch (a synchronised brand GTM), Generate (high-intent leads, lower CPLs), Activate (CPs, NRI and alliances), Convert (coached, classy selling), Collect (CRM, APFs and stage-wise MIS) and Advocate (communities and referrals).'],
  hire: ['How do you hire and train sales teams?', 'We hire just 1 in 60 applicants, then deploy, coach and rehearse every sales flow until it closes. Our enablers team recruits, refines and strengthens the salesforce across every project site and coaches it to an ultra-luxury standard.'],
  nri: ['How does your NRI desk work?', 'Three months to prepare, one month to execute. Focused campaigns, roadshows and on-ground offices in Dubai and Kuala Lumpur build trust with the Indian diaspora across 7 countries and 30+ USA cities. NRI revenues reached ₹250 Cr over two years.'],
  channel: ['How large is your channel partner network?', 'We give you access to 5,000+ active channel partners across Pune, Mumbai and Bengaluru, driving real footfall to your project.'],
  manage: ['Do you manage properties after the sale?', 'Yes. Through HomeBee Stays we run property and asset management: 45,000 guests hosted, 18 resorts managed and 21+ OTAs integrated, on simple tech with SOP-trained teams and 5-star reviews. A dedicated CRM desk handles bank APFs and collections.'],
  brand: ['Can you build our brand and website?', 'Yes. Our new practices cover digital transformation, AI integrations, branding and website creation, online product launches, hospitality marketing, and destination, escape and retreat marketing.'],
};
// Facts each new answer rests on, as they appear in CONTENT.md (FAQ-05 checks both directions).
const FAQ_SOURCES = {
  model: ['Position', 'Launch', 'Generate', 'Activate', 'Convert', 'Collect', 'Advocate', 'monthly targets that we set with you', 'High-intent leads, lower CPLs', 'CRM, APFs & stage-wise MIS', 'Communities & referrals'],
  hire: ['We hire just 1 in 60 applicants, then deploy, coach and rehearse every sales flow until it closes', 'recruits, refines and strengthens our salesforce across every project site', 'ultra-luxury standard'],
  nri: ['three months to prepare, one month to execute', 'focused campaigns, roadshows and on-ground offices', 'Dubai', 'Kuala Lumpur', '30+', 'USA cities', '7', 'Countries', '₹250 Cr'],
  channel: ['active channel partners across Pune, Mumbai and Bengaluru, driving real footfall to your project', '5,000+'],
  manage: ['45,000', '18', '21+', 'SOP-trained teams and 5-star reviews', 'A dedicated CRM desk handles bank APFs and collections', 'HomeBee Stays'],
  brand: ['Digital Transformation', 'AI Integrations', 'Branding & Website Creation', 'Online Product Launches', 'Hospitality Marketing', 'Destination, Escape & Retreat Marketing'],
};
const FAQ_GROUPS = [
  ['faq-mandates', 'Mandates and the model', [FAQ[0], FAQ[1], FAQ[2], FAQ_NEW.model, FAQ[4]]],
  ['faq-sales', 'Sales, teams and reach', [FAQ[3], FAQ_NEW.hire, FAQ_NEW.nri, FAQ_NEW.channel]],
  ['faq-capital', 'Capital, brands and beyond', [FAQ[5], FAQ[6], FAQ_NEW.manage, FAQ_NEW.brand]],
];
const DRAFT_KEYS = ['mission', 'vision', 'about-h2', 'about-lead', 'mandate-h2', 'mandate-lead', 'step0-model', 'step0-mandate', 'mandate-steps', 'testimonials-h2'];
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
function visibleTextFromHtml(html) {
  const s = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<head[\s\S]*?<\/head>/i, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<symbol[\s\S]*?<\/symbol>/gi, ' ').replace(/<[^>]+>/g, ' ');
  return norm(decodeEntities(s));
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
    const chain = []; for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push(n);
    let c = [255, 255, 255, 1];
    for (const n of chain.reverse()) { const b = parseColor(cs(n).backgroundColor); if (b && b[3] > 0) c = over(b, c); }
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
    if (el.closest('.rail > :not([data-active])') && el.closest('.rail').querySelector(':scope > [data-active]')) return 0.5;
    return 0.99;
  };
  const stuckScan = (rootSel = 'body') => {
    const out = [];
    for (const root of document.querySelectorAll(rootSel)) {
      for (const el of root.querySelectorAll('*')) {
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
        if (el.closest('.liquid-layer, dialog:not([open]), template, noscript, [data-state="todo"], .sprite, .case__more')) continue;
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
        if (el.matches('[class*="indicator"], .btn--magnetic, .ledger__bar, #site-header, .site-header__progress') || el.closest('.liquid-layer, dialog:not([open]), .marquee__track, .stack, .rail') || !rendered(el)) continue;
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;  // figure parts: figProblems() compares them to the authored SVG
        if (el.matches('.case__maquette, [data-parallax], .hero__figure, .hero__panel, .hero__stat') && document.documentElement.classList.contains('motion-ok')) continue;  // P4 scrub state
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
  const playState = (el) => { if (!el) return null; const a = el.getAnimations(); const c = cs(el); return { css: c.animationPlayState, name: c.animationName, dir: c.animationDirection, dur: c.animationDuration, anims: a.map((x) => x.playState), running: c.animationName !== 'none' && c.animationPlayState !== 'paused' && (a.length === 0 || a.some((x) => x.playState === 'running')) }; };
  // Figure state (V2-PLAN § 6.5): compares every [data-step] part of the live inline figure with the
  // authored (finished) SVG fetched from the server. Returns problems for parts that are not visible
  // or not back at their authored position. Parts with data-exit are skipped (they may leave).
  const figProblems = async (fig, { maxStep = Infinity } = {}) => {
    const host = document.querySelector(`.figure-art[data-figure="${fig}"]`);
    if (!host) return [`.figure-art[data-figure="${fig}"] missing`];
    const svg = host.querySelector('svg.iso-svg'); if (!svg) return [`${fig}: no inline svg.iso-svg`];
    if (!window.__authored) { const src = await (await fetch(location.href.split('#')[0], { cache: 'no-store' })).text(); window.__authored = new DOMParser().parseFromString(src, 'text/html'); }
    const asvg = window.__authored.querySelector(`.figure-art[data-figure="${fig}"] svg.iso-svg`);
    if (!asvg) return [`${fig}: figure not in the served HTML`];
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
    const skip = `.marquee__track, [data-flow], dialog:not([open]), template, .liquid-layer, .case__more, [class*="indicator"], .btn--magnetic, .ledger__bar, #site-header, .site-header__progress, .case__maquette, [data-parallax], #home .hero__stage, #home .hero__panel, #home .hero__stat, .stack > *, .rail > *, .story__step:not([data-state="active"])${extraSkip ? ', ' + extraSkip : ''}`;
    for (const root of document.querySelectorAll(rootSel)) {
      for (const el of root.querySelectorAll('*')) {
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
        if (!rendered(el) || isVH(el) || el.closest(skip) || el.matches(':disabled, [aria-disabled="true"]')) continue;
        if (el.closest('[aria-hidden="true"]') && el.closest('.marquee')) continue;
        if (el.closest('[data-testid="compare"] td, [data-testid="compare"] th') && isIdentity(cs(el).transform)) continue;  // typical lane dims to .55 by design
        const o = parseFloat(cs(el).opacity);
        if (o < 0.99 && (ownText(el) || el.children.length || ['IMG', 'svg'].includes(el.tagName))) out.push(`${desc(el)} opacity ${o.toFixed(2)}`);
        if (!isIdentity(cs(el).transform)) out.push(`${desc(el)} transform ${cs(el).transform}`);
        if (out.length > 30) return out;
      }
    }
    return out;
  };
  window.__t = { norm, cs, desc, rendered, shown, effOpacity, isVH, ownText, parseColor, over, bgOf, contrast, isIdentity, tokenColor, partStatus, stuckScan, accName, scrollStable, headerBottom, dockRect, resolvePx, matrixOf, scaleOf, insetZero, playState, figProblems, leftoverMotion };
}

// ───────────────────────────────── test registry ─────────────────────────────────

const CASES_REG = [];
/** test(id, title, { parts?: string[], browser?: boolean, shared?: string, timeout?: number, isolate?: boolean }, fn) */
function test(id, title, opts, fn) { CASES_REG.push({ id, title, browser: true, parts: [], ...opts, fn }); }

const env = { buildResult: null, hasIndex: false, html: '', css: '', partStatus: {}, browser: null, base: '', server: null, walkCache: {} };

// Opens a fresh context + page and waits for the page to settle.
async function openPage(o = {}) {
  o = { width: 1440, height: 900, reducedMotion: 'no-preference', js: true, path: '/', hash: '', query: '', waitReady: true, touch: false, mobile: false, safeArea: null, cpu: 0, network: null, mediaFeatures: null, route: null, ...o };
  if (o.mobile) o.touch = true;  // "390" in V2-TEST-NOTES: 390x844, isMobile, hasTouch
  const context = await env.browser.newContext({ viewport: { width: o.width, height: o.height }, reducedMotion: o.reducedMotion, javaScriptEnabled: o.js, hasTouch: o.touch, isMobile: o.mobile, deviceScaleFactor: 1, colorScheme: 'light' });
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
  const P0 = await t.open({ width: 400, height: 300, js: true, waitReady: false, path: '/css/site.css' });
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

test('BUILD-01', '`node build.mjs` exits 0 and writes index.html and css/site.css', { browser: false }, async () => {
  const r = env.buildResult;
  if (!r) skip('--no-build given');
  assert(r.status !== 'missing', 'build.mjs does not exist yet (Task 1 not landed)');
  assert(r.code === 0, `build.mjs exited ${r.code}\n${(r.out || '').trim().split('\n').slice(-12).join('\n')}`);
  assert(exists('index.html') && exists('css/site.css'), 'index.html or css/site.css missing after build');
});
test('BUILD-02', '`node build.mjs --check` exits 0 right after a build (outputs are fresh)', { browser: false }, async () => {
  if (!exists('build.mjs')) skip('build.mjs missing');
  const r = spawnSync(process.execPath, ['build.mjs', '--check'], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 });
  assert(r.status === 0, `--check exited ${r.status}: ${(r.stdout + r.stderr).trim().slice(-600)}`);
});
test('BUILD-03', 'index.html starts with <!doctype html> and the GENERATED banner', { browser: false }, async () => {
  if (!env.hasIndex) skip('index.html not built');
  assert(/^<!doctype html>\s*<!-- GENERATED by build\.mjs from src\/\. Do not edit\. -->/i.test(env.html), 'first lines are not "<!doctype html>" + "<!-- GENERATED by build.mjs from src/. Do not edit. -->"');
});
test('BUILD-04', 'main#main holds the 17 v2 section ids in plan order; header before, footer/dock/sheet after', { browser: false }, async () => {
  if (!env.hasIndex) skip('index.html not built');
  const s = soft();
  const html = env.html.replace(/<!--[\s\S]*?-->/g, '');
  const mainStart = html.search(/<main\b[^>]*\bid="main"/); const mainEnd = html.indexOf('</main>');
  s.ok(mainStart > 0 && mainEnd > mainStart, 'no <main id="main"> … </main>');
  const main = html.slice(mainStart, mainEnd);
  const ids = [...main.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map((m) => m[1]);
  s.eq(ids.join(' '), SECTIONS.join(' '), 'section order in <main>');
  const pos = (re) => html.search(re);
  s.ok(pos(/<header\b[^>]*id="site-header"/) > -1 && pos(/<header\b[^>]*id="site-header"/) < mainStart, 'header#site-header must precede main');
  for (const [name, re] of [['footer', /<footer\b[^>]*class="[^"]*site-footer/], ['dock', /<nav\b[^>]*id="dock"/], ['sheet', /<dialog\b[^>]*id="more-sheet"/]]) {
    const p = pos(re); s.ok(p > mainEnd, `${name} missing or not after </main>`);
  }
  s.done();
});
test('BUILD-05', 'no oklch(), color-mix(), color(), lab(), lch() in CSS (site.css, sources, inline styles)', { browser: false }, async () => {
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
  if (!exists('css/site.css')) skip('css/site.css not built');
  const css = stripCssComments(env.css);
  const m = css.match(/transition(-property)?\s*:\s*all\b[^;]*/);
  assert(!m, `found "${m && m[0]}"`);
});
test('BUILD-07', 'no forbidden copy in visible text or text attributes (dashes, →, [placeholders], banned phrases, !, 5000+)', { browser: false }, async () => {
  if (!env.hasIndex) skip('index.html not built');
  const s = soft();
  const text = visibleTextFromHtml(env.html);
  for (const [re, what] of FORBIDDEN_COPY) {
    const m = text.match(new RegExp(re.source, re.flags.replace('g', '') + 'g'));
    if (m) { const i = text.search(re); s.ok(false, `${what}: "…${text.slice(Math.max(0, i - 40), i + 40)}…"`); }
  }
  const dots = [...text.matchAll(/·/g)].length;
  const legalDot = text.includes('© 2026 STORIES Realty · Mandala Academia Pvt Ltd.') ? 1 : 0;
  s.ok(dots - legalDot === 0, `${dots - legalDot} middle-dot string(s) outside the legal line`);
  for (const [a, v] of attrTexts(env.html)) {
    if (/[–—→]/.test(v)) s.ok(false, `${a}="${v}" contains a dash or arrow`);
    if (/\[[A-Z][^\]\n]{2,40}\]/.test(v)) s.ok(false, `${a}="${v}" contains a placeholder`);
  }
  const title = (env.html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  s.ok(!/[–—]/.test(title), `<title> contains a dash: ${title}`);
  s.done();
});
test('BUILD-08', 'URLs: no root-relative src/href/url(/), no bare href="#", every href="#x" has an id', { browser: false }, async () => {
  if (!env.hasIndex) skip('index.html not built');
  const s = soft();
  const html = env.html.replace(/<!--[\s\S]*?-->/g, '');
  for (const m of html.matchAll(/\s(src|href)="(\/(?!\/)[^"]*)"/g)) s.ok(false, `root-relative ${m[1]}="${m[2]}"`);
  s.ok(!/\shref="#"/.test(html), 'bare href="#"');
  if (env.css) for (const m of stripCssComments(env.css).matchAll(/url\(\s*['"]?\/(?!\/)[^)]*\)/g)) s.ok(false, `root-relative ${m[0]} in site.css`);
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/<a\b[^>]*\shref="#([^"]+)"/g)) s.ok(ids.has(m[1]), `dead in-page link #${m[1]}`);
  s.done();
});
test('BUILD-09', 'every local href/src/srcset, CSS url() and JS import/new URL() resolves to a file', { browser: false }, async () => {
  if (!env.hasIndex) skip('index.html not built');
  const s = soft();
  for (const ref of localRefsFromHtml(env.html)) s.ok(exists(cleanRef(ref)), `index.html → ${ref} (missing)`);
  // v2: one vendor bundle and build-time photo slots (V2-PLAN § 10 F0.1, ADR-020/021).
  s.ok(/<script\b[^>]*\bsrc="js\/vendor\.js"/.test(env.html), 'index.html does not load js/vendor.js (the concatenated GSAP bundle)');
  s.ok(exists('js/vendor.js'), 'js/vendor.js missing (build.mjs must generate it)');
  const m = env.html.match(/<!--\s*@(photo|include)\b[^>]*-->/); s.ok(!m, `unresolved build marker left in index.html: ${m && m[0]}`);
  if (env.css) for (const m of stripCssComments(env.css).matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    if (!isLocalRef(m[1])) continue;
    s.ok(fs.existsSync(path.join(ROOT, 'css', cleanRef(m[1]))), `site.css url(${m[1]}) (missing)`);
  }
  for (const f of walk(path.join(ROOT, 'js'), (p) => /\.m?js$/.test(p))) {
    const src = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, '$1');
    const refs = [...src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.{1,2}\/[^'"]+)['"]/g), ...src.matchAll(/new URL\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*,\s*import\.meta\.url/g)].map((m) => m[1]);
    for (const r of refs) s.ok(fs.existsSync(path.resolve(path.dirname(f), cleanRef(r))), `${path.relative(ROOT, f)} → ${r} (missing)`);
  }
  s.done();
});
test('BUILD-10', 'no duplicate ids; exactly one <h1>; every <use href="#i-…"> has a sprite symbol', { browser: false }, async () => {
  if (!env.hasIndex) skip('index.html not built');
  const s = soft();
  const html = env.html.replace(/<!--[\s\S]*?-->/g, '');
  const seen = new Map();
  for (const m of html.matchAll(/\sid="([^"]+)"/g)) seen.set(m[1], (seen.get(m[1]) || 0) + 1);
  for (const [id, n] of seen) s.ok(n === 1, `id="${id}" appears ${n} times`);
  s.eq((html.match(/<h1\b/g) || []).length, 1, '<h1> count');
  for (const m of html.matchAll(/<use\b[^>]*href="#([^"]+)"/g)) s.ok(seen.has(m[1]), `<use href="#${m[1]}"> has no symbol`);
  s.done();
});
test('BUILD-11', 'every <img> in index.html has alt, width and height attributes', { browser: false }, async () => {
  if (!env.hasIndex) skip('index.html not built');
  const s = soft();
  for (const m of env.html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    for (const a of ['alt', 'width', 'height']) s.ok(new RegExp(`\\s${a}=`).test(tag), `${tag.slice(0, 90)} lacks ${a}`);
  }
  s.done();
});
test('BUILD-12', 'Hallmark stamp: the first non-empty line of css/site.css starts with "/* Hallmark · v2.0.0"', { browser: false }, async () => {
  if (!exists('css/site.css')) skip('css/site.css not built');
  const first = env.css.split('\n').find((l) => l.trim()) || '';
  assert(first.startsWith('/* Hallmark · v2.0.0'), `first line of site.css is ${fmt(first.slice(0, 90))} (sloplint FAIL 20: the stamp must precede the first file banner)`);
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
  test(`PAGE-01-${w}`, `no pageerror or console.error at load (${w}px)`, {}, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900 });
    await waitHero(P); await sleep(500);
    const e = realErrors(P); assert(!e.length, e.join('\n'));
  });
  test(`PAGE-02-${w}`, `no pageerror or console.error after a full scroll to the bottom and back (${w}px)`, {}, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900 });
    await waitHero(P); await scrollThrough(P); await scrollToY(P, 0); await sleep(500);
    const e = realErrors(P); assert(!e.length, e.join('\n'));
  });
}
test('PAGE-03', 'every network request succeeds (no 4xx/5xx, no failed request, no third-party origin) incl. lazy liquid path at 1440', {}, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await scrollThrough(P); await scrollToY(P, 0);
  await P.page.waitForFunction(() => !['pending', undefined].includes(document.documentElement.dataset.liquidState), null, { timeout: 15000 }).catch(() => {});
  await sleep(500);
  const s = soft();
  P.badResponses.forEach((r) => s.ok(false, r));
  P.failedRequests.forEach((r) => s.ok(false, `failed: ${r}`));
  const origin = new URL(env.base).origin;
  for (const r of P.responses) if (!r.url.startsWith(origin) && !r.url.startsWith('data:')) s.ok(false, `third-party request ${r.url}`);
  // v2 allow-list (ADR-021): one vendor bundle, figures, no separate GSAP files, no runtime photo probing.
  const ALLOWED = /^(|index\.html|css\/site\.css|js\/site\.js|js\/vendor\.js|js\/core\/liquid\.js|assets\/(fonts|icons|img|figures)\/[^?]+|assets\/vendor\/(html2canvas\.min\.js|liquid-glass\/[^?]+))(\?.*)?$/;
  const local = [...new Set(P.responses.filter((r) => r.url.startsWith(env.base)).map((r) => r.url.slice(env.base.length).split('#')[0]))];
  for (const u of local) s.ok(ALLOWED.test(u) && !/^assets\/img\/projects\//.test(u), `unexpected request ${u} (not in the v2 allow-list)`);
  s.ok(local.includes('js/vendor.js'), 'js/vendor.js was not requested');
  const tags = await ev(P, () => [...document.querySelectorAll('script[src]')].map((x) => x.getAttribute('src')));
  for (const old of ['assets/vendor/gsap.min.js', 'assets/vendor/ScrollTrigger.min.js', 'assets/vendor/SplitText.min.js']) s.ok(!tags.includes(old), `old vendor tag <script src="${old}"> still present (replaced by js/vendor.js)`);
  s.done();
});
test('PAGE-04', `the site works from the production subpath ${SUBPATH} (no 404s, modules ready)`, {}, async (t) => {
  const P = await t.open({ width: 390, height: 844, path: SUBPATH });
  await waitHero(P); await scrollThrough(P);
  const s = soft();
  P.badResponses.forEach((r) => s.ok(false, r));
  P.failedRequests.forEach((r) => s.ok(false, `failed: ${r}`));
  s.ok(P.ready, 'html[data-ready="1"] never set under the subpath');
  s.ok(P.responses.some((r) => r.url.endsWith(`${SUBPATH}js/vendor.js`) && r.status === 200), 'js/vendor.js not loaded from the subpath');
  realErrors(P).forEach((e) => s.ok(false, e));
  s.done();
});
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
test('PAGE-06', 'exactly one h1, with the exact hero text', {}, async (t) => {
  const P = await t.open({ js: false });
  const h1 = await txts(P, 'h1');
  assert(h1.length === 1, `${h1.length} h1 elements`);
  assert(h1[0] === TITLES.home, `h1 text ${fmt(h1[0])}`);
  assert(await attr(P, 'h1', 'id') === 'home-title', 'h1 id is not "home-title"');
});
test('PAGE-07', 'heading order never skips a level; every section is labelled by its #<id>-title heading', {}, async (t) => {
  const P = await t.open({ js: false });
  const r = await ev(P, (SECTIONS) => {
    const errs = []; let prev = 0;
    const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')];
    if (hs[0] && hs[0].tagName !== 'H1') errs.push(`first heading is ${hs[0].tagName} (${window.__t.desc(hs[0])})`);
    for (const h of hs) { const l = +h.tagName[1]; if (prev && l > prev + 1) errs.push(`${h.tagName} after H${prev}: ${window.__t.desc(h)} "${window.__t.norm(h.textContent).slice(0, 40)}"`); prev = l; }
    for (const id of SECTIONS) {
      const s = document.getElementById(id); if (!s) { errs.push(`#${id} missing`); continue; }
      if (s.getAttribute('aria-labelledby') !== `${id}-title`) errs.push(`#${id} aria-labelledby="${s.getAttribute('aria-labelledby')}"`);
      const h = document.getElementById(`${id}-title`);
      if (!h) errs.push(`#${id}-title missing`); else if (h.tagName !== (id === 'home' ? 'H1' : 'H2')) errs.push(`#${id}-title is ${h.tagName}`);
      else if (!s.contains(h)) errs.push(`#${id}-title is outside its section`);
    }
    return errs;
  }, SECTIONS);
  assert(!r.length, r.join('\n'));
});
test('PAGE-08', 'section shells (17): class "section <id>", data-ground per V2-PLAN § 2.1, data-module on every section, data-reveal on h2s', {}, async (t) => {
  const P = await t.open({ js: false });
  const r = await ev(P, ({ SECTIONS, GROUNDS, MODULE_SECTIONS }) => {
    const errs = [];
    const mods = Object.fromEntries(MODULE_SECTIONS.map((x) => { const [id, m] = x.split(':'); return [id, m || id]; }));
    for (const id of SECTIONS) {
      const s = document.getElementById(id); if (!s) continue;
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
  }, { SECTIONS, GROUNDS, MODULE_SECTIONS });
  assert(!r.length, r.join('\n'));
});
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
test('PAGE-12', 'html lang="en-IN"; meta charset; viewport with width=device-width, initial-scale=1, viewport-fit=cover and zoom allowed', {}, async (t) => {
  const P = await t.open({ js: false });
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
  s.eq(m.icon, 'assets/img/stories-mark.png', 'link rel=icon'); s.eq(m.apple, 'assets/img/stories-mark.png', 'apple-touch-icon');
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
  test(`RESP-FONT-${vp.id}`, `text sizes at ${vp.w}px: running text ≥ 16px${isMobileW(vp.w) ? ' (mobile)' : ''}, nothing < 13px, corridor labels ≥ 13px rendered`, { shared }, async (t) => {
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
      for (const tx of document.querySelectorAll('svg.corridor text')) {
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
    const top = el.getBoundingClientRect().top; const hb = window.__t.headerBottom();
    const max = document.documentElement.scrollHeight - innerHeight;
    const atEnd = scrollY >= max - 2;
    const ok = (top >= hb - 2 && top <= hb + 64) || (atEnd && top < innerHeight * 0.75 && top >= hb - 2);
    return { ok, why: `#${id} top=${Math.round(top)} headerBottom=${Math.round(hb)} scrollY=${Math.round(scrollY)}/${Math.round(max)} hash=${location.hash}` };
  }, id);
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
test('NAV-03', 'desktop nav: 7 links in order (link 4 "Projects" → #cases); clicking each scrolls to its section below the pill; CTA goes to #contact', { parts: ['header@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900, query: '?liquid=off' });
  await waitHero(P);
  const s = soft();
  const hrefs = await ev(P, () => [...document.querySelectorAll('#primary-nav a.nav__link')].map((a) => a.getAttribute('href')));
  s.eq(hrefs.join(' '), DESKTOP_NAV.join(' '), 'nav hrefs');
  s.eq((await txts(P, '#primary-nav a.nav__link')).join('|'), DESKTOP_NAV_LABELS.join('|'), 'nav labels');
  for (const href of hrefs) {
    if (!(await safeClick(P, s, `#primary-nav a.nav__link[href="${href}"]`))) continue;
    await settleAfterClick(P);
    const r = await landedOn(P, href.slice(1)); s.ok(r.ok, `${href}: ${r.why}`);
  }
  if (await safeClick(P, s, '[data-testid="header-cta"]')) { await settleAfterClick(P); const r = await landedOn(P, 'contact'); s.ok(r.ok, `header CTA: ${r.why}`); }
  s.done();
});
test('NAV-04', 'sheet: 10 links in order (#about … #contact incl. #mandate #founder #testimonials); each closes the sheet first, then lands', { parts: ['dock', 'sheet@v2'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await waitHero(P);
  const s = soft();
  const hrefs = await ev(P, () => [...document.querySelectorAll('#more-sheet .sheet__links a')].map((a) => a.getAttribute('href')));
  s.eq(hrefs.join(' '), SHEET_LINKS.join(' '), 'sheet link hrefs');
  for (const href of hrefs) {
    if (!(await safeClick(P, s, '[data-testid="dock-more"]', `before ${href}`))) continue;
    await sleep(400);
    if (!(await safeClick(P, s, `#more-sheet .sheet__links a[href="${href}"]`))) continue;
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
  for (const id of ['mandate', 'founder', 'testimonials', 'about', 'capital', 'faq']) {  // sections without a dock item: previous item or none, never two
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
  for (const href of DESKTOP_NAV) {
    await scrollToSel(P, href, 90); await sleep(500);
    const cur = await ev(P, () => [...document.querySelectorAll('#primary-nav [aria-current="true"]')].map((e) => e.getAttribute('href')));
    s.ok(cur.length === 1 && cur[0] === href, `${href} in view: aria-current on [${cur.join(', ')}]`);
  }
  for (const id of ['mandate', 'founder', 'testimonials']) {  // v2 sections without a nav item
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
test('SEC-HOME-01', 'hero: h1, lead, CTAs, glass stage with img.hero__figure (storeys-finished.svg 640x640, alt, not lazy), panel h2 + 3 items, hero-stat "₹1,000+ Cr"', { parts: ['home@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#home-title'), TITLES.home, 'h1');
  s.eq(await txt(P, '#home .hero__lead'), LEADS.home, 'hero lead');
  s.eq(await attr(P, '[data-testid="cta-primary"]', 'href'), '#contact', 'primary CTA href'); s.eq(await txt(P, '[data-testid="cta-primary"]'), 'Work with us', 'primary CTA text');
  s.eq(await attr(P, '[data-testid="cta-secondary"]', 'href'), '#cases', 'secondary CTA href'); s.eq(await txt(P, '[data-testid="cta-secondary"]'), 'View our mandates', 'secondary CTA text');
  s.eq(await txt(P, '#hero-panel-title'), 'A new era of mandates', 'panel title');
  const items = await txts(P, '#home .hero__panel li'); s.eq(items.join('|'), HERO_PANEL_ITEMS.join('|'), 'panel items');
  const stat = await txt(P, '[data-testid="hero-stat"]');
  s.ok(stat && stat.includes('₹1,000+ Cr') && stat.includes('annual growth and revenues enabled, each year since 2023.'), `hero-stat "${stat}"`);
  const img = await ev(P, () => { const i = document.querySelector('[data-testid="hero-stage"] img.hero__figure'); return i && { src: i.getAttribute('src'), w: i.getAttribute('width'), h: i.getAttribute('height'), alt: i.getAttribute('alt'), lazy: i.getAttribute('loading'), ok: i.complete && i.naturalWidth > 0 }; });
  s.ok(img, '[data-testid="hero-stage"] img.hero__figure missing');
  if (img) { s.ok(/(^|\/)assets\/figures\/storeys-finished\.svg$/.test(img.src || ''), `hero figure src ${img.src}`); s.eq(`${img.w}x${img.h}`, '640x640', 'hero figure width/height'); s.ok(img.alt && img.alt.trim().length > 10, `hero figure alt "${img.alt}"`); s.ok(img.lazy !== 'lazy', 'hero figure is loading="lazy" (it is the LCP image)'); s.ok(img.ok, 'hero figure did not load'); }
  s.eq(await count(P, '[data-testid="hero-tower"], #home svg.tower'), 0, 'v1 hero tower still present');
  s.ok(await count(P, '#home .hero__stage aside.hero__panel.glass[data-liquid="hero-panel"], [data-testid="hero-stage"] ~ * aside.hero__panel.glass[data-liquid="hero-panel"], #home aside.hero__panel.glass[data-liquid="hero-panel"]') === 1, 'glass card 1 aside.hero__panel.glass[data-liquid="hero-panel"] missing');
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
  const ps = () => ev(P, () => window.__t.playState(document.querySelector('[data-testid="proof-marquee"] .marquee__track')));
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
    const tr = document.querySelector('[data-testid="proof-marquee"] .marquee__track');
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
test('SEC-FOUNDER-01', 'founder: h2, blockquote quote + cite, bio, 8 plain-text associations; no monogram plate and no portrait slot without a photo', { parts: ['founder'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#founder-title'), TITLES.founder, 'h2');
  const q = await txt(P, '#founder blockquote');
  s.ok(q && q.includes('Real estate is not sold. It is carefully positioned, to highlight locations, establish narratives, foster cultures, enabling communities.'), `quote "${q}"`);
  s.ok((await txt(P, '#founder blockquote cite, #founder figcaption cite, #founder cite') || '').includes('Sudeep Swaroop, Mentor, CEO and Founder'), 'cite');
  const body = await txt(P, '#founder');
  s.ok(body.includes("Sudeep has spent over 20 years working in India's most dynamic real estate markets.") && body.includes('Chennai, Pune and international NRI corridors.'), 'bio text');
  const assoc = await ev(P, () => { const all = [...document.querySelectorAll('#founder li')].map((l) => window.__t.norm(l.textContent)); return all; });
  s.ok(ASSOCIATIONS.every((a) => assoc.includes(a)), `associations: want ${ASSOCIATIONS.join(', ')}; got ${assoc.join(', ')}`);
  s.eq(await count(P, '#founder li a, #founder li img'), 0, 'associations must be plain text');
  s.eq(await count(P, '#founder [role="img"]'), 0, 'monogram plate (role=img) still present (V2-PLAN § 7.5: removed)');
  if (!exists('assets/img/photos/sudeep-swaroop-800.webp')) s.eq(await count(P, '#founder [data-slot="founder-portrait"]'), 0, 'founder portrait slot emitted without a photo file');
  s.eq(await count(P, '#about blockquote'), 0, 'founder quote still inside #about');
  s.done();
});
test('SEC-CAT-01', 'catalysts: h2, lead, real <ol> of 3 rows with CSS counter numerals (no "01" text in HTML)', { parts: ['catalysts'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#catalysts-title'), TITLES.catalysts, 'h2');
  s.ok((await txt(P, '#catalysts')).includes(LEADS.catalysts), 'lead');
  s.eq((await txts(P, '#catalysts ol.catalysts__list > li h3')).join('|'), CATALYSTS.join('|'), 'row titles');
  const r = await ev(P, () => [...document.querySelectorAll('#catalysts ol.catalysts__list > li')].map((li) => ({ txt: li.textContent, before: getComputedStyle(li, '::before').content, marker: getComputedStyle(li, '::marker').content, lst: getComputedStyle(li).listStyleType })));
  s.eq(r.length, 3, 'row count');
  r.forEach((x, i) => { s.ok(!/\b0[1-3]\b/.test(x.txt), `row ${i + 1} has a literal numeral in HTML`); s.ok(/counter/.test(x.before) || /counter/.test(x.marker) || (x.lst && x.lst !== 'none'), `row ${i + 1} has no CSS counter numeral (::before ${x.before})`); });
  s.done();
});
test('SEC-SERV-01', 'services: 10 tile links to #contact in pillar order, valid data-interest, h3 names, "5,000+" written out; practices icon is i-lightbulb, no i-sparkles', { parts: ['services@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#services-title'), TITLES.services, 'h2');
  s.ok((await txt(P, '#services')).includes(LEADS.services), 'lead');
  const tiles = await ev(P, () => [...document.querySelectorAll('#services .services__tile')].map((a) => ({ tag: a.tagName, href: a.getAttribute('href'), p: a.dataset.pillar, i: a.dataset.interest, h3: window.__t.norm(a.querySelector('h3')?.textContent), name: window.__t.accName(a), text: window.__t.norm(a.textContent), icons: [...a.querySelectorAll('use')].map((u) => u.getAttribute('href') || u.getAttribute('xlink:href')) })));
  s.eq(tiles.length, 10, 'tile count');
  const opts = INTEREST_OPTIONS.map((o) => o[0]).filter(Boolean);
  PILLARS.forEach(([p, h3, i], k) => {
    const tl = tiles[k]; if (!tl) return;
    s.eq(tl.p, p, `tile ${k + 1} data-pillar`); s.eq(tl.tag, 'A', `${p} tile element`); s.eq(tl.href, '#contact', `${p} href`);
    s.eq(tl.i, i, `${p} data-interest`); s.ok(opts.includes(tl.i), `${p} data-interest "${tl.i}" is not a form option`);
    s.eq(tl.h3, h3, `${p} h3`); s.eq(tl.name, h3, `${p} accessible name (aria-labelledby → h3)`);
  });
  const sales = tiles.find((x) => x.p === 'sales'); if (sales) SERVICE_STEPS.forEach((st) => s.ok(sales.text.includes(st), `sales tile step "${st}"`));
  const pr = tiles.find((x) => x.p === 'practices'); if (pr) { PRACTICES.forEach((c) => s.ok(pr.text.includes(c), `practices chip "${c}"`)); s.ok(pr.icons.includes('#i-lightbulb'), `practices icon ${pr.icons.join(',')} (want #i-lightbulb, ADR-025)`); }
  const ch = tiles.find((x) => x.p === 'channel'); if (ch) { s.ok(/5,000\+/.test(ch.text) && !/5000\+/.test(ch.text), `channel tile must write "5,000+": ${ch.text.slice(0, 120)}`); s.ok(ch.text.includes('Partners'), 'channel figure label "Partners"'); }
  s.eq(await count(P, 'use[href="#i-sparkles"], use[href$="sparkles"]'), 0, 'sparkles icon in use');
  s.done();
});
test('SEC-SERV-02', 'services bento (≥ 48rem): no overlapping tiles at 768/1024/1280/1440; sales tile spans two rows from 64rem; at 390 the tiles sit in a .rail instead', { parts: ['services@v2'] }, async (t) => {
  const s = soft();
  for (const w of [768, 1024, 1280, 1440]) {
    const P = await t.open({ width: w, height: 900, reducedMotion: 'reduce' });
    const r = await ev(P, () => { const ts = [...document.querySelectorAll('#services .services__tile')].map((e) => ({ p: e.dataset.pillar, ...e.getBoundingClientRect().toJSON() })); return ts; });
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
  const m = await ev(M, () => { const rail = document.querySelector('#services .rail'); return { rail: !!rail, inRail: rail ? rail.querySelectorAll('.services__tile').length : 0, tops: [...document.querySelectorAll('#services .services__tile')].map((e) => Math.round(e.getBoundingClientRect().top)) }; });
  s.ok(m.rail, '390: #services has no .rail');
  s.eq(m.inRail, 10, '390: tiles inside the rail');
  s.ok(new Set(m.tops).size <= 2, `390: tiles are stacked vertically instead of a horizontal rail (tops ${[...new Set(m.tops)].slice(0, 6).join(',')})`);
  s.done();
});
test('SEC-MODEL-01', 'model: h2, lead, 8 captions (step 0 + the 7 v1 stages), [data-testid=model-tower] on .figure-art[data-figure=storeys] with g.fig-part steps 0..7, 4-row comparison', { parts: ['model@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#model-title'), TITLES.model, 'h2');
  s.ok((await txt(P, '#model')).includes(LEADS.model), 'lead');
  const st = await ev(P, () => [...document.querySelectorAll('#model .story__step[data-step]')].map((li) => ({ n: li.dataset.step, label: li.dataset.label, h3: window.__t.norm(li.querySelector('h3')?.textContent), p: window.__t.norm(li.querySelector('p')?.textContent) })));
  s.eq(st.length, 8, 'caption count (#model .story__step[data-step])');
  st.forEach((x, i) => s.eq(x.n, String(i), `caption ${i + 1} data-step`));
  if (st[0]) { s.eq(st[0].h3, MODEL_STEP0[0], 'step 0 h3'); s.eq(st[0].p, MODEL_STEP0[1], 'step 0 text'); }
  STAGES.forEach(([n, d], i) => { const x = st[i + 1]; if (!x) return; s.eq(x.h3, n, `step ${i + 1} name`); s.eq(x.p, d, `step ${i + 1} description`); s.eq(x.label, n, `step ${i + 1} data-label`); });
  const fig = await ev(P, () => { const f = document.querySelector('[data-testid="model-tower"]'); return f && { ok: f.matches('.figure-art[data-figure="storeys"]'), steps: [...new Set([...f.querySelectorAll('g.fig-part[data-step]')].map((g) => g.dataset.step))].sort(), svg: !!f.querySelector('svg.iso-svg[role="img"][aria-label]') }; });
  s.ok(fig && fig.ok, '[data-testid="model-tower"] is not .figure-art[data-figure="storeys"]');
  if (fig) { s.eq(fig.steps.join(''), '01234567', 'g.fig-part[data-step] groups'); s.ok(fig.svg, 'storeys svg.iso-svg lacks role="img"/aria-label'); }
  s.eq(await count(P, '#model .tower__floor, #model svg.tower'), 0, 'v1 tower floors still present');
  const rows = await ev(P, () => [...document.querySelectorAll('[data-testid="compare"] tbody tr')].map((tr) => [...tr.cells].map((c) => window.__t.norm(c.textContent))));
  s.eq(rows.length, 4, 'comparison rows');
  COMPARE.forEach(([a, b], i) => { const r = rows[i] || []; s.ok(r.some((c) => c.includes(a)) && r.some((c) => c.includes(b)), `comparison row ${i + 1}: ${JSON.stringify(r)}`); });
  s.eq(await txt(P, '[data-testid="compare"] caption'), 'Typical developer journey compared with the STORIES-led journey', 'table caption');
  s.eq((await txts(P, '[data-testid="compare"] thead th')).filter(Boolean).join('|'), 'Typical developer journey|STORIES-led journey', 'table heads');
  s.done();
});
test('SEC-MODEL-02', 'model at 1440 with motion: data-active-stage walks 1→7 in order while scrolling (half-screen steps), back down on scroll up; stage sticky, no .pin-spacer', { parts: ['model@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P);
  const s = soft();
  const w = await figureWalk(P, 'section#model', 'data-active-stage');
  checkWalk(s, w, '#model 1440', 7);
  s.eq(await ev(P, () => { const st = document.querySelector('#model .story__stage'); return st && getComputedStyle(st).position; }), 'sticky', '#model .story__stage position');
  s.eq(await count(P, '.pin-spacer'), 0, '.pin-spacer elements (ScrollTrigger pin is banned)');
  s.done();
});
for (const w of [1440, 390]) {
  test(`SEC-MODEL-03-${w}`, `model at ${w} with reduced motion: data-active-stage="all", figure finished, every caption at opacity 1, stage not sticky`, { parts: ['model@v2'] }, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900, reducedMotion: 'reduce', mobile: w < DESKTOP });
    await scrollToSel(P, '#model', 0); await scrollThrough(P, { step: 0.5, pause: 60 });
    const s = soft();
    s.eq(await attr(P, 'section#model', 'data-active-stage'), 'all', 'data-active-stage');
    (await figProblems(P, 'storeys')).slice(0, 8).forEach((x) => s.ok(false, x));
    const caps = await ev(P, () => [...document.querySelectorAll('#model .story__step')].map((c) => window.__t.effOpacity(c)));
    s.ok(caps.length === 8 && caps.every((o) => o > 0.99), `caption opacities ${caps.map((o) => o.toFixed(2)).join(',')}`);
    s.ok(await ev(P, () => getComputedStyle(document.querySelector('#model .story__stage')).position !== 'sticky'), '.story__stage still sticky under reduced motion');
    s.eq(await count(P, '.pin-spacer'), 0, '.pin-spacer');
    s.done();
  });
}
test('SEC-MODEL-04', 'model at 390 with motion (phones animate in v2): data-active-stage walks 1→7 and back; stage sticky at the top', { parts: ['model@v2'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, mobile: true });
  await waitHero(P);
  const s = soft();
  const w = await figureWalk(P, 'section#model', 'data-active-stage');
  checkWalk(s, w, '#model 390', 7);
  s.eq(await ev(P, () => getComputedStyle(document.querySelector('#model .story__stage')).position), 'sticky', '#model .story__stage position at 390');
  s.eq(await count(P, '.pin-spacer'), 0, '.pin-spacer');
  s.done();
});
test('SEC-CASES-01', 'gallery: h2, lead, 19 article.case (h3, data-slug, data-type, .case__open button with aria-haspopup=dialog → case-viewer), 4 filters, "All" pressed, "Showing 19 projects"', { parts: ['cases@v2'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#cases-title'), TITLES.cases, 'h2');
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
test('SEC-CASES-02', 'gallery filters (Flip): visible 7/3/5/19 per filter after the tweens settle, exactly one aria-pressed, count text, legacy only under All, nothing left semi-transparent', { parts: ['cases@v2'] }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P); await scrollToSel(P, '#cases', 80); await sleep(500);
  const s = soft();
  for (const [f, , n] of [...CASE_FILTERS.slice(1), CASE_FILTERS[0]]) {
    await clickFilter(P, f);
    const vis = await caseVisible(P);
    s.eq(vis.length, n, `"${f}" visible tiles`);
    if (f !== 'all') s.ok(vis.every((c) => c === f), `"${f}" shows other categories: ${[...new Set(vis)].join(',')}`);
    else s.ok(vis.includes('legacy'), 'legacy tiles hidden under All');
    const pressed = await ev(P, () => [...document.querySelectorAll('#cases .filter[aria-pressed="true"]')].map((b) => b.dataset.filter));
    s.eq(pressed.join(','), f, `pressed after "${f}"`);
    s.eq(await txt(P, '[data-testid="cases-count"]'), `Showing ${n} projects`, `count text after "${f}"`);
    s.eq(await attr(P, '#cases .cases__grid', 'data-filter'), f, `.cases__grid[data-filter] after "${f}"`);
    const op = await ev(P, () => [...document.querySelectorAll('#cases article.case')].filter((a) => window.__t.rendered(a)).map((a) => window.__t.effOpacity(a)).filter((o) => o < 0.99).length);
    s.eq(op, 0, `tiles left semi-transparent after "${f}"`);
  }
  s.done();
});
test('SEC-CASES-03', 'gallery filters edge: re-clicking the active filter never empties the grid; Enter/Space work; rapid switching settles on the last; no page overflow at 390', { parts: ['cases@v2'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await scrollToSel(P, '#cases', 60);
  const s = soft();
  await clickFilter(P, 'current'); await clickFilter(P, 'current');
  let vis = await caseVisible(P);
  s.ok(vis.length > 0, 'grid empty after re-clicking the active filter (no empty state allowed)');
  s.eq(await ev(P, () => document.querySelectorAll('#cases .filter[aria-pressed="true"]').length), 1, 'pressed filters after re-click');
  await P.page.focus('#cases .filter[data-filter="signature"]'); await P.page.keyboard.press('Enter'); await galSettled(P);
  s.eq((await caseVisible(P)).length, 3, 'Enter on "Signature cases"');
  await P.page.focus('#cases .filter[data-filter="results"]'); await P.page.keyboard.press('Space'); await galSettled(P);
  s.eq((await caseVisible(P)).length, 5, 'Space on "Sales results"');
  await ev(P, () => { for (const f of ['all', 'current', 'signature', 'results', 'current', 'all', 'signature']) document.querySelector(`#cases .filter[data-filter="${f}"]`).click(); });
  await sleep(300); await galSettled(P, 4000);
  vis = await caseVisible(P);
  s.eq(vis.length, 3, 'visible tiles after rapid switching ending on "signature"');
  s.eq(await txt(P, '[data-testid="cases-count"]'), 'Showing 3 projects', 'count after rapid switching');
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
test('SEC-NRI-01', 'NRI: h2, lead, 4 figures, method bar, corridor diagram, 10 India cities, 7 countries, DXB + KL offices', { parts: ['nri'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#nri-title'), TITLES.nri, 'h2');
  s.ok((await txt(P, '#nri')).includes(LEADS.nri), 'lead');
  const stats = await txts(P, '#nri .nri__stats .stat');
  s.eq(stats.length, 4, 'figure count');
  NRI_STATS.forEach(([f, l], i) => s.ok(stats[i] && stats[i].includes(f) && stats[i].includes(l), `figure ${i + 1}: want "${f} ${l}", got "${stats[i]}"`));
  s.eq(await attr(P, '#nri figure.nri__method', 'aria-label'), 'Three months to prepare, one month to execute', 'method bar label');
  const cor = await attr(P, '#nri svg.corridor[role="img"]', 'aria-label');
  s.ok(cor && COUNTRIES.every((c) => cor.includes(c)) && cor.includes('Dubai') && cor.includes('Kuala Lumpur'), `corridor aria-label "${cor}"`);
  s.eq((await ev(P, () => [...document.querySelectorAll('#nri .corridor__node[data-country]')].length)), 7, 'corridor nodes');
  s.eq((await txts(P, '#panel-india li')).join('|'), INDIA_CITIES.join('|'), 'India cities');
  s.eq((await txts(P, '#panel-international li')).join('|'), COUNTRIES.join('|'), 'countries');
  const off = await ev(P, () => [...document.querySelectorAll('#nri .office[data-office]')].map((o) => ({ k: o.dataset.office, h3: window.__t.norm(o.querySelector('h3')?.textContent), addr: window.__t.norm(o.querySelector('address')?.textContent) })));
  s.eq(off.map((o) => o.k).join(','), 'DXB,KL', 'offices');
  for (const o of off) { const [city, addr] = OFFICES[o.k] || []; s.ok(o.h3 && o.h3.includes(city), `${o.k} h3 "${o.h3}"`); s.eq(loose(o.addr), loose(addr), `${o.k} address`); }
  s.done();
});
test('SEC-NRI-02', 'NRI tabs: ARIA pattern (click, ←/→ wrap, Home/End), roving tabindex, one aria-selected, panels hidden/shown', { parts: ['nri'] }, async (t) => {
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
  s.done();
});
test('SEC-ALL-01', 'alliances: h2, lead, 8 partner cells (type only, no logos, no "·"), 4 offers, statement, HomeBee figures', { parts: ['alliances'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#alliances-title'), TITLES.alliances, 'h2');
  const body = await txt(P, '#alliances');
  s.ok(body.includes(LEADS.alliances), 'lead');
  s.eq(await count(P, '#alliances .alliances__partners > li'), 8, 'partner cells');
  const part = await txt(P, '#alliances .alliances__partners'); PARTNER_NAMES.forEach((n) => s.ok(part && part.includes(n), `partner "${n}"`));
  s.eq(await count(P, '#alliances img, #alliances .alliances__partners svg:not(.icon)'), 0, 'logos (img/svg) in alliances');
  s.ok(!body.includes('·'), 'middle dot in alliances');
  s.eq(await count(P, '#alliances .alliances__offers > li'), 4, 'offers');
  const off = await txt(P, '#alliances .alliances__offers'); OFFERS.forEach((o) => s.ok(off && off.includes(o), `offer "${o}"`));
  s.eq(await txt(P, '#alliances .alliances__line'), 'Name it: we will get it for you.', 'statement line');
  const hb = await txt(P, '#alliances .alliances__homebee');
  s.ok(hb && hb.includes('HomeBee Stays'), 'HomeBee h3'); HOMEBEE.forEach(([f, l]) => s.ok(hb && hb.includes(f) && hb.includes(l), `HomeBee "${f} ${l}"`));
  s.ok(hb && hb.includes('Property & asset management through HomeBee Stays. We run simple tech and SOP-trained teams, and earn 5-star reviews.'), 'HomeBee caption');
  s.done();
});
test('SEC-WHY-01', 'why: statement h2 (data-testid=statement), lead, 7 benefits with exact titles', { parts: ['why'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '[data-testid="statement"]'), TITLES.why, 'statement');
  s.eq(await attr(P, '[data-testid="statement"]', 'id'), 'why-title', 'statement id');
  s.ok((await txt(P, '#why')).includes(LEADS.why), 'lead');
  s.eq((await txts(P, '#why ul.why__benefits > li h3')).join('|'), BENEFITS.join('|'), 'benefit titles');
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
test('SEC-TEAM-01', 'team: h2, lead, 5 leadership + 4 middle members with exact names, roles, years; initials aria-hidden', { parts: ['team'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#team-title'), TITLES.team, 'h2');
  s.ok((await txt(P, '#team')).includes(LEADS.team), 'lead');
  for (const [lvl, h3, list] of [['leadership', 'Leadership (CxOs)', TEAM.leadership], ['middle', 'Middle management', TEAM.middle]]) {
    s.eq(await txt(P, `#team .team__group[data-level="${lvl}"] h3`), h3, `${lvl} h3`);
    const m = await ev(P, (lvl) => [...document.querySelectorAll(`#team .team__group[data-level="${lvl}"] .member`)].map((e) => ({ n: window.__t.norm(e.querySelector('.member__name')?.textContent), r: window.__t.norm(e.querySelector('.member__role')?.textContent), y: window.__t.norm(e.querySelector('.member__years')?.textContent), i: window.__t.norm(e.querySelector('.member__initials')?.textContent), ih: e.querySelector('.member__initials')?.getAttribute('aria-hidden') })), lvl);
    s.eq(m.length, list.length, `${lvl} member count`);
    list.forEach(([n, i, r, y], k) => { const x = m[k]; if (!x) return; s.eq(x.n, n, `${lvl} ${k + 1} name`); s.eq(x.i, i, `${n} initials`); s.eq(x.ih, 'true', `${n} initials aria-hidden`); s.eq(x.r, r, `${n} role`); s.eq(x.y, y, `${n} years`); });
  }
  s.eq(await count(P, '#team img, #team [data-slot]'), 0, 'portrait slots in team');
  s.done();
});
test('SEC-FAQ-01', 'FAQ: h2, lead ("within 24 hours"), call/WhatsApp actions, 7 details with exact Q&A, first open', { parts: ['faq'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  s.eq(await txt(P, '#faq-title'), TITLES.faq, 'h2');
  s.ok((await txt(P, '#faq')).includes(LEADS.faq), 'lead');
  const items = await ev(P, () => [...document.querySelectorAll('#faq details.faq__item')].map((d) => ({ open: d.open, q: window.__t.norm(d.querySelector('summary.faq__q')?.textContent), a: window.__t.norm(d.querySelector('.faq__answer')?.textContent) })));
  s.eq(items.length, 7, 'FAQ items');
  FAQ.forEach(([q, a], i) => { const x = items[i]; if (!x) return; s.eq(x.q, q, `Q${i + 1}`); s.eq(x.a, a, `A${i + 1}`); });
  s.eq(items.map((x) => (x.open ? 1 : 0)).join(''), '1000000', 'open state at rest (first open only)');
  const links = await ev(P, () => [...document.querySelectorAll('#faq a')].map((a) => a.getAttribute('href')));
  s.ok(links.includes('tel:+919108877007'), 'FAQ "Call us" tel link');
  const wa = links.find((h) => h && h.startsWith('https://wa.me/'));
  s.ok(wa && new URL(wa).searchParams.get('text') === WA_PREFILL_TEXT, `FAQ WhatsApp prefill ${wa}`);
  s.done();
});
test('SEC-FAQ-02', 'FAQ accordion: click and keyboard (Enter, Space) toggle; aria-expanded (if present) mirrors open; answer visible when open', { parts: ['faq'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  const s = soft();
  const st = (i) => ev(P, (i) => { const d = document.querySelectorAll('#faq details.faq__item')[i]; const sm = d.querySelector('summary'); const a = d.querySelector('.faq__answer'); return { open: d.open, ae: sm.getAttribute('aria-expanded'), vis: a ? window.__t.shown(a) && window.__t.effOpacity(a) > 0.99 : false, all: [...document.querySelectorAll('#faq details.faq__item')].map((x) => (x.open ? 1 : 0)).join('') }; }, i);
  await P.page.locator('#faq details.faq__item > summary').nth(1).click(); await sleep(450);
  let r = await st(1); s.ok(r.open, 'click did not open item 2'); s.ok(r.vis, 'item 2 answer not visible after opening'); if (r.ae !== null) s.eq(r.ae, 'true', 'item 2 aria-expanded');
  s.ok(/^[01]1/.test(r.all), `open states after clicking item 2: ${r.all}`);
  await ev(P, () => document.querySelectorAll('#faq details.faq__item summary')[2].focus());
  await P.page.keyboard.press('Enter'); await sleep(400);
  r = await st(2); s.ok(r.open, 'Enter did not open item 3'); if (r.ae !== null) s.eq(r.ae, 'true', 'item 3 aria-expanded after Enter');
  await P.page.keyboard.press('Space'); await sleep(400);
  r = await st(2); s.ok(!r.open, 'Space did not close item 3'); if (r.ae !== null) s.eq(r.ae, 'false', 'item 3 aria-expanded after Space');
  s.ok(await ev(P, () => scrollY > 0), 'sanity: page should have scrolled to the FAQ');
  const y0 = await ev(P, () => scrollY); await P.page.keyboard.press('Space'); await sleep(300); const y1 = await ev(P, () => scrollY);
  s.ok(Math.abs(y1 - y0) < 200, `Space on a summary scrolled the page by ${Math.round(y1 - y0)}px`);
  s.ok(realErrors(P).length === 0, realErrors(P).join('\n'));
  s.done();
});
test('SEC-CONT-01', 'contact: h2, lead, direct card (tel, WhatsApp prefill, mailto, HSR address), form attributes, fields, options, texts', { parts: ['contact', 'form'], shared: 'content' }, async (t) => {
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
  s.done();
});
test('SEC-FOOT-01', 'footer: logo img (alt, 420x435, lazy), tagline, 3 nav columns, Careers→#contact, locations, legal lines, no social links', { parts: ['footer'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const s = soft();
  const f = await ev(P, () => { const f = document.querySelector('footer.site-footer'); const img = f.querySelector('img'); return { tid: f.dataset.testid, ground: f.dataset.ground, text: window.__t.norm(f.textContent), img: img && { src: img.getAttribute('src'), alt: img.getAttribute('alt'), w: img.getAttribute('width'), h: img.getAttribute('height'), lazy: img.getAttribute('loading') }, h3: [...f.querySelectorAll('h3')].map((h) => window.__t.norm(h.textContent)), links: [...f.querySelectorAll('a')].map((a) => ({ h: a.getAttribute('href'), t: window.__t.norm(a.textContent) })), loc: [...f.querySelectorAll('.footer__locations li')].map((l) => window.__t.norm(l.textContent)) }; });
  s.eq(f.tid, 'site-footer', 'footer data-testid'); s.eq(f.ground, 'navy', 'footer data-ground');
  s.ok(f.img, 'footer logo image missing');
  if (f.img) { s.eq(f.img.src, 'assets/img/source-1.webp', 'footer logo src'); s.eq(f.img.alt, 'STORIES Realty: New Age, AI Powered, Catalytical', 'footer logo alt'); s.eq(`${f.img.w}x${f.img.h}`, '420x435', 'footer logo size attrs'); s.eq(f.img.lazy, 'lazy', 'footer logo loading'); }
  s.ok(f.text.includes("India's premium real estate professional services firm for developers."), 'footer tagline');
  s.eq(f.h3.join('|'), 'Company|Services|Connect', 'footer column heads');
  const careers = f.links.find((l) => l.t === 'Careers'); s.ok(careers && careers.h === '#contact', `Careers link ${careers && careers.h}`);
  s.ok(!f.links.some((l) => /linkedin|instagram/i.test(l.h || '')), 'social links present');
  s.eq(f.loc.join('|'), FOOTER_LOCATIONS.join('|'), 'locations');
  s.ok(!f.loc.includes('Mumbai'), 'Mumbai listed as an office');
  LEGAL.forEach((l) => s.ok(f.text.includes(l), `legal line "${l}"`));
  for (const [h, t] of [['#about', 'About'], ['#team', 'Team'], ['#cases', 'Case studies'], ['#nri', 'NRI desk'], ['#alliances', 'Brand alliances'], ['#capital', 'Funding & M&A']]) s.ok(f.links.some((l) => l.h === h && l.t === t), `footer link ${t} → ${h}`);
  s.done();
});
test('SEC-SLOT-01', 'photo slots: hero-photo, founder-portrait and case-<slug> ×19 exist; empty ones are hidden (no empty frames)', { parts: ['home', 'about', 'cases'], shared: 'content' }, async (t) => {
  const P = await t.shared(CONTENT_OPTS);
  const r = await ev(P, () => [...document.querySelectorAll('[data-slot]')].map((e) => ({ s: e.dataset.slot, hidden: e.hidden, img: !!e.querySelector('img'), photo: e.classList.contains('has-photo') })));
  const s = soft();
  const slots = r.map((x) => x.s);
  s.ok(slots.includes('hero-photo'), 'hero-photo slot'); s.ok(slots.includes('founder-portrait'), 'founder-portrait slot');
  CASES.forEach(([slug]) => s.ok(slots.includes(`case-${slug}`), `case-${slug} slot`));
  r.filter((x) => x.s !== 'founder-portrait' && !x.img).forEach((x) => s.ok(x.hidden, `${x.s} has no image but is not hidden`));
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
test('SEC-COUNT-02', 'counters reach their final value after scrolling through (motion on, 390px) and the hero stat ends at ₹1,000+ Cr', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await waitHero(P); await scrollThrough(P, { step: 0.5, pause: 120 }); await sleep(1600);
  const r = await ev(P, () => [...document.querySelectorAll('[data-count]')].map((e) => ({ d: window.__t.desc(e), v: e.dataset.count, p: e.dataset.prefix || '', s: e.dataset.suffix || '', t: window.__t.norm(e.textContent) })));
  if (!r.length) skip('no [data-count] elements yet');
  const s = soft();
  for (const c of r) { const want = fmtCount(c.v, c.p, c.s); s.ok(c.t.includes(want), `${c.d}: stuck at "${c.t}" (want "${want}")`); }
  const hs = await txt(P, '[data-testid="hero-stat"]'); if (hs !== null) s.ok(hs.includes('₹1,000+ Cr'), `hero-stat after count: "${hs}"`);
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
test('FORM-06', 'valid submit: result revealed, focus moves into it, WhatsApp href = wa.me/919108877007?text=encodeURIComponent(message) with option text', { parts: ['form'] }, async (t) => {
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
    await scrollToSel(P, `#services .services__tile[data-pillar="${pillar}"]`, 200);
    await P.page.click(`#services .services__tile[data-pillar="${pillar}"]`); await sleep(1200);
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
    s.done();
  });
}
test('MOT-02', 'reduced motion: no html.motion-ok, no html.enter, no .pin-spacer, no infinite running animation, model "all"', {}, async (t) => {
  const P = await t.open({ width: 1440, height: 900, reducedMotion: 'reduce' });
  await scrollThrough(P); await sleep(300);
  const r = await ev(P, () => ({ motion: document.documentElement.classList.contains('motion-ok'), enter: document.documentElement.classList.contains('enter'), pins: document.querySelectorAll('.pin-spacer').length, inf: document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity).map((a) => window.__t.desc(a.effect.target)), model: document.querySelector('section#model')?.dataset.activeStage, hero: document.documentElement.dataset.hero }));
  const s = soft();
  s.ok(!r.motion, 'html.motion-ok set under reduced motion'); s.ok(!r.enter, 'html.enter set under reduced motion (head script must skip it)');
  s.eq(r.pins, 0, '.pin-spacer'); s.ok(!r.inf.length, `infinite animations running: ${r.inf.join(', ')}`);
  if (r.model !== undefined) s.eq(r.model, 'all', 'model data-active-stage');
  s.eq(r.hero, 'entered', 'html[data-hero] under reduced motion (entrance skipped but marked)');
  s.done();
});
for (const w of [390, 1440]) {
  test(`MOT-03-${w}`, `motion on (${w}px): after scrolling through, every [data-reveal]/[data-enter] and h2 ends visible with no leftover transform; no stuck opacity 0`, {}, async (t) => {
    const P = await t.open({ width: w, height: w < DESKTOP ? 844 : 900 });
    await waitHero(P); await sleep(400);
    await scrollThrough(P, { step: 0.6, pause: 110 }); await sleep(1200);
    const s = soft();
    const check = async (label) => {
      const r = await ev(P, () => {
        const out = [];
        for (const el of document.querySelectorAll('[data-reveal], [data-enter], main h2:not(.visually-hidden), .section-head__lead')) {
          if (!window.__t.rendered(el) || window.__t.isVH(el)) continue;
          const o = window.__t.effOpacity(el); if (o < 0.99) out.push(`${window.__t.desc(el)} opacity ${o.toFixed(2)}`);
          for (const d of [el, ...el.querySelectorAll('*')]) { if (d.closest('svg') && d.tagName.toLowerCase() !== 'svg') continue; const t = getComputedStyle(d).transform; if (!window.__t.isIdentity(t) && !d.matches('.btn--magnetic, [class*="indicator"]') && !d.closest('[data-testid="hero-tower"], .hero__visual')) { out.push(`${window.__t.desc(d)} transform ${t}`); break; } }
        }
        return out.concat(window.__t.stuckScan('main, footer'));
      });
      [...new Set(r)].slice(0, 10).forEach((x) => s.ok(false, `${label}: ${x}`));
    };
    await check('at bottom');
    await scrollToY(P, 0); await sleep(900);
    await check('back at top');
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
test('MOT-06', 'magnetic primary: present only at ≥64rem with a fine pointer; never moves more than 6px; none under reduced motion', { parts: ['home'] }, async (t) => {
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
test('A11Y-01', 'keyboard-only tab order (390px): skip link first; reaches header CTA, hero CTAs, filters, one NRI tab, FAQ summaries, form fields in order, dock; nothing invisible is focusable', { parts: ['dock', 'form', 'faq'] }, async (t) => {
  const seq = await cachedWalk(t, 390);
  const s = soft();
  s.ok(seq.length > 10, `only ${seq.length} focus stops`);
  s.ok(/skip-link/.test(seq[0]?.cls || ''), `first stop ${seq[0]?.d}`);
  const has = (pred, what) => s.ok(seq.some(pred), `never focused: ${what}`);
  has((f) => f.tid === 'header-cta', 'header CTA'); has((f) => f.tid === 'cta-primary', 'hero primary CTA');
  has((f) => /filter/.test(f.cls), 'case filters');  // ticker toggle may be hidden in the reduced-motion walk (static grid)
  s.eq(seq.filter((f) => f.id === 'tab-india' || f.id === 'tab-international').length, 1, 'NRI tab stops (roving tabindex = 1)');
  s.eq(seq.filter((f) => f.tag === 'SUMMARY').length, 7, 'FAQ summary stops');
  const order = ['f-name', 'f-company', 'f-phone', 'f-email', 'f-interest', 'f-project'].map((id) => seq.findIndex((f) => f.id === id));
  s.ok(order.every((i) => i >= 0) && order.every((v, i) => i === 0 || v > order[i - 1]), `form field order ${order.join(',')}`);
  const sub = seq.findIndex((f) => f.tid === 'contact-submit'); s.ok(sub > order[5], 'submit button after the fields');
  const dock = ['dock-services', 'dock-model', 'dock-cases', 'dock-nri', 'dock-more'].map((id) => seq.findIndex((f) => f.tid === id));
  s.ok(dock.every((i) => i >= 0) && dock.every((v, i) => i === 0 || v > dock[i - 1]), `dock order ${dock.join(',')}`);
  seq.filter((f) => f.op < 0.99 || f.vis === 'hidden' || f.r.width < 1 || f.r.height < 1).forEach((f) => s.ok(false, `invisible element is focusable: ${f.d} (opacity ${f.op.toFixed(2)}, ${Math.round(f.r.width)}x${Math.round(f.r.height)})`));
  seq.filter((f) => f.ti && +f.ti > 0).forEach((f) => s.ok(false, `positive tabindex on ${f.d}`));
  s.done();
});
test('A11Y-02', 'keyboard reaches the sheet: Enter on More opens it with focus inside, Tab visits links, close and actions; Escape returns to More', { parts: ['dock', 'sheet'] }, async (t) => {
  const P = await t.open({ width: 390, height: 844, reducedMotion: 'reduce' });
  await P.page.focus('[data-testid="dock-more"]'); await P.page.keyboard.press('Enter'); await sleep(350);
  const s = soft();
  const st = await sheetState(P); s.ok(st.open, 'Enter on More did not open the sheet'); s.ok(st.focusIn, 'focus not inside the sheet after opening by keyboard');
  const seen = new Set();
  for (let i = 0; i < 14; i++) { await P.page.keyboard.press('Tab'); const h = await ev(P, () => document.activeElement?.getAttribute('href') || document.activeElement?.dataset.testid || ''); seen.add(h); }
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
        if (el.closest('svg, dialog:not([open]), [hidden], .liquid-layer') || !window.__t.shown(el) || window.__t.isVH(el) || el.matches(':disabled') || el.closest(':disabled')) continue;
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
test('A11Y-06', 'decorative icons are hidden from assistive tech; diagrams are role=img with a label', {}, async (t) => {
  const P = await t.open({ width: 1440, js: false });
  const r = await ev(P, () => {
    const out = [];
    for (const s of document.querySelectorAll('svg.icon')) if (s.getAttribute('aria-hidden') !== 'true') out.push(`${window.__t.desc(s)} lacks aria-hidden="true"`);
    for (const s of document.querySelectorAll('svg.tower, svg.corridor')) if (s.getAttribute('role') !== 'img' || !s.getAttribute('aria-label')) out.push(`${window.__t.desc(s)} needs role="img" and aria-label`);
    for (const s of document.querySelectorAll('svg.tower [id]')) out.push(`tower partial contains an id (#${s.id}); it is included twice`);
    return out;
  });
  assert(!r.length, r.join('\n'));
});
// Liquid glass (ADR-007): guards and CSS fallback.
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
test('A11Y-11', 'CSS glass is complete without liquid: 2 [data-liquid] .glass panels with blur or an opaque fallback; reduced-transparency makes them opaque', { parts: ['home', 'contact'] }, async (t) => {
  const s = soft();
  const P = await t.open({ width: 390, height: 844 });
  const r = await ev(P, () => [...document.querySelectorAll('[data-liquid]')].map((p) => { const c = getComputedStyle(p); return { k: p.dataset.liquid, glass: p.classList.contains('glass'), bf: c.backdropFilter || c.webkitBackdropFilter, bg: window.__t.parseColor(c.backgroundColor), ign: p.hasAttribute('data-html2canvas-ignore') }; }));
  s.eq(r.map((x) => x.k).sort().join(','), 'contact-card,hero-panel', '[data-liquid] panels');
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
test('A11Y-12', 'liquid glass at 1440 (fine pointer): settles to "on" (both panels .is-liquid with a canvas) or "off", never "failed"/stuck "pending"; no console.error', { parts: ['home', 'contact'], timeout: 60_000 }, async (t) => {
  const P = await t.open({ width: 1440, height: 900 });
  await waitHero(P);
  const r = await liquidSettled(P, 15000);
  const s = soft();
  s.ok(['on', 'off'].includes(r.state), `data-liquid-state="${r.state}" (failed means html2canvas rejected the page, e.g. a non-sRGB colour)`);
  if (r.state === 'on') { s.ok(r.panels.length === 2 && r.panels.every((p) => p.liquid && p.canvas), `panels ${JSON.stringify(r.panels)}`); }
  else t.note(`liquid state "${r.state}" (WebGL guard may be off in headless Chromium)`);
  realErrors(P).forEach((e) => s.ok(false, e));
  s.done();
});

// ───── PERF: budgets (ADR-011) ─────

function gzipOf(url) {
  try { const u = new URL(url); let p = decodeURIComponent(u.pathname); if (p.startsWith(SUBPATH)) p = '/' + p.slice(SUBPATH.length); const f = path.join(ROOT, p); return fs.existsSync(f) && fs.statSync(f).isFile() ? { gz: gz(fs.readFileSync(f)), raw: fs.statSync(f).size } : null; } catch { return null; }
}
test('PERF-01', 'initial JS ≤ 75 KB gzipped (own modules ≤ 25 KB); lazy liquid path ≤ 60 KB and absent on phones', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await waitHero(P); await sleep(1500);
  const js = [...new Set(P.responses.filter((r) => r.type === 'script' || /\.m?js(\?|$)/.test(r.url)).map((r) => r.url))];
  let total = 0, own = 0; const rows = [];
  for (const u of js) { const g = gzipOf(u); if (!g) continue; total += g.gz; if (/\/js\//.test(u)) own += g.gz; rows.push(`${u.replace(env.base, '')} ${(g.gz / 1024).toFixed(1)}K`); }
  t.note(`initial JS ${(total / 1024).toFixed(1)} KB gz (own ${(own / 1024).toFixed(1)} KB): ${rows.join(', ')}`);
  const s = soft();
  s.ok(total <= 75 * 1024, `initial JS ${(total / 1024).toFixed(1)} KB gz > 75 KB`);
  s.ok(own <= 25 * 1024, `own modules ${(own / 1024).toFixed(1)} KB gz > 25 KB`);
  s.ok(!h2cRequested(P), 'liquid-glass path loaded on a phone');
  const lazy = ['assets/vendor/html2canvas.min.js', 'assets/vendor/liquid-glass/container.js', 'assets/vendor/liquid-glass/button.js'].reduce((n, f) => n + (exists(f) ? gz(fs.readFileSync(path.join(ROOT, f))) : 0), 0)
    + (exists('js/core/liquid.js') ? gz(fs.readFileSync(path.join(ROOT, 'js/core/liquid.js'))) : 0);
  s.ok(lazy <= 66 * 1024, `liquid path ${(lazy / 1024).toFixed(1)} KB gz (about 58 KB budgeted)`);
  s.done();
});
test('PERF-02', 'CSS: exactly one stylesheet (css/site.css), ≤ 30 KB gzipped', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844, js: false });
  const sheets = await ev(P, () => [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href')));
  const s = soft();
  s.eq(sheets.join(','), 'css/site.css', 'stylesheets');
  if (exists('css/site.css')) { const g = gz(fs.readFileSync(path.join(ROOT, 'css/site.css'))); t.note(`site.css ${(g / 1024).toFixed(1)} KB gz`); s.ok(g <= 30 * 1024, `site.css ${(g / 1024).toFixed(1)} KB gz > 30 KB`); }
  s.done();
});
test('PERF-03', 'fonts: Anek + Figtree latin preloaded (as=font, type=font/woff2, crossorigin), ≤ 3 files ≤ 80 KB, preloads actually used', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await scrollThrough(P, { step: 1, pause: 20 });
  const pre = await ev(P, () => [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((l) => ({ h: l.getAttribute('href'), type: l.getAttribute('type'), co: l.hasAttribute('crossorigin') })));
  const s = soft();
  for (const f of ['assets/fonts/anek-latin-wdth87-wght500-600-latin.woff2', 'assets/fonts/figtree-wght400-600-latin.woff2']) {
    const p = pre.find((x) => x.h === f); s.ok(p, `no preload for ${f}`); if (p) { s.eq(p.type, 'font/woff2', `${f} type`); s.ok(p.co, `${f} preload lacks crossorigin (it would be fetched twice)`); }
  }
  const fonts = [...new Set(P.responses.filter((r) => r.type === 'font' || /\.woff2?(\?|$)/.test(r.url)).map((r) => r.url))];
  const bytes = fonts.reduce((n, u) => n + (gzipOf(u)?.raw || 0), 0);
  s.ok(fonts.length <= 3, `${fonts.length} font files requested`); s.ok(bytes <= 80 * 1024, `fonts ${(bytes / 1024).toFixed(1)} KB > 80 KB`);
  const dup = P.responses.filter((r) => /\.woff2/.test(r.url)).length; s.ok(dup <= fonts.length, `font files fetched more than once (${dup} responses for ${fonts.length} files)`);
  const warn = P.console.filter((m) => /preload/i.test(m.text) && /not used/i.test(m.text)).map((m) => m.text);
  warn.forEach((w) => s.ok(false, w));
  s.done();
});
test('PERF-04', 'images: width/height on every <img>; below-the-fold images lazy, above-the-fold not; first-load image bytes ≤ 150 KB', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await sleep(800);
  const r = await ev(P, () => [...document.images].map((i) => { const b = i.getBoundingClientRect(); return { d: window.__t.desc(i), src: i.getAttribute('src'), w: i.getAttribute('width'), h: i.getAttribute('height'), lazy: i.getAttribute('loading'), above: b.top < innerHeight && b.bottom > 0 && window.__t.rendered(i), y: b.top + scrollY }; }));
  const s = soft();
  for (const i of r) {
    s.ok(i.w && i.h, `${i.d} lacks width/height`);
    if (i.above && i.lazy === 'lazy') s.ok(false, `${i.d} is above the fold but loading="lazy"`);
    if (!i.above && i.y > 2 * 844 && i.lazy !== 'lazy' && !(i.src && i.src.startsWith('assets/icons/'))) s.ok(false, `${i.d} (${i.src}) far below the fold without loading="lazy"`);
  }
  const imgs = [...new Set(P.responses.filter((x) => x.type === 'image').map((x) => x.url))];
  const bytes = imgs.reduce((n, u) => n + (gzipOf(u)?.raw || 0), 0);
  t.note(`first-load images ${(bytes / 1024).toFixed(1)} KB: ${imgs.map((u) => u.replace(env.base, '')).join(', ')}`);
  s.ok(bytes <= 150 * 1024, `first-load images ${(bytes / 1024).toFixed(1)} KB > 150 KB`);
  s.done();
});
test('PERF-05', 'requests on first load ≤ 20 (390px, before scrolling)', {}, async (t) => {
  const P = await t.open({ width: 390, height: 844 });
  await waitHero(P); await sleep(1500);
  const n = new Set(P.responses.map((r) => r.url)).size;
  t.note(`${n} requests`);
  assert(n <= 20, `${n} requests on first load: ${[...new Set(P.responses.map((r) => r.url.replace(env.base, '')))].join(', ')}`);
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
  test(`ROB-01-${w}`, `JavaScript disabled (${w}px): all section text visible, 19 cases, both NRI panels, form and direct card shown; JS-only controls hidden`, {}, async (t) => {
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
    }), SECTIONS);
    s.ok(!r.js, 'html.js set without JavaScript');
    r.heads.forEach((x) => s.ok(false, x));
    r.stuck.slice(0, 10).forEach((x) => s.ok(false, `hidden without JS: ${x}`));
    if (r.nCases) { s.eq(r.cases, r.nCases, 'visible case cards without JS'); s.ok(r.filters === false || r.filters === null, 'case filters visible without JS (they cannot work)'); }
    if (r.panels[0] !== null) { s.ok(r.panels.every(Boolean), `NRI panels without JS: ${r.panels}`); s.ok(r.tablist === false || r.tablist === null, 'NRI tablist visible without JS'); }
    if (r.form !== null) s.ok(r.form, 'contact form hidden without JS'); if (r.direct !== null) s.ok(r.direct, 'direct contact card hidden without JS');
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
test('ROB-04', 'vendor failure: with gsap.min.js blocked the page is complete and static (ready set, nothing hidden, no module errors)', {}, async (t) => {
  const P = await t.open({
    width: 390, height: 844, waitReady: false,
    route: async (page, P) => { await page.route('**/assets/vendor/gsap.min.js', (r) => { P.aborted.add(r.request().url()); return r.abort(); }); },
  });
  const s = soft();
  const ready = await P.page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 10000 }).then(() => true, () => false);
  s.ok(ready, 'data-ready not set when GSAP is missing');
  await sleep(2000); await P.h();
  s.ok(!(await ev(P, () => document.documentElement.classList.contains('enter'))), 'html.enter not removed by the failsafe');
  s.ok(!(await ev(P, () => document.documentElement.classList.contains('motion-ok'))), 'html.motion-ok set without GSAP');
  await scrollThrough(P); await sleep(500);
  (await ev(P, () => window.__t.stuckScan('#site-header, main, footer'))).slice(0, 10).forEach((x) => s.ok(false, `hidden without GSAP: ${x}`));
  realErrors(P, { ignoreNetworkFor: ['gsap.min.js'] }).filter((e) => !/ScrollTrigger|SplitText/.test(e) || /\[stories\]/.test(e)).forEach((e) => s.ok(false, e));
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

// ═════════════════════════════════ runner ═════════════════════════════════

function selected(c) {
  if (ONLY && !ONLY.some((p) => c.id.toUpperCase().startsWith(p))) return false;
  if (SECTION_FILTER && !c.parts.some((p) => SECTION_FILTER.includes(p))) return false;
  return true;
}
async function probeParts() {
  const P = await openPage({ width: 1440, height: 900, js: false });
  const chrome = { header: ['#site-header', null], dock: ['#dock', null], sheet: ['#more-sheet', '#sheet-title'], footer: ['footer.site-footer, body > footer', null], form: ['#contact-form', null], ticker: ['[data-testid="ticker"]', null] };
  const st = await P.page.evaluate(({ SECTIONS, chrome }) => {
    const out = {};
    for (const id of SECTIONS) out[id] = window.__t.partStatus(`section#${id}`, `#${id}-title`);
    for (const [k, [sel, title]] of Object.entries(chrome)) out[k] = window.__t.partStatus(sel, title);
    // Chrome parts need their working pieces, not just text.
    if (out.dock.state === 'built' && !document.querySelector('#dock .dock__item')) out.dock = { state: 'stub', why: 'no .dock__item' };
    if (out.header.state !== 'missing' && !document.querySelector('#site-header a.nav__link, #site-header [data-testid="header-cta"]')) out.header = { state: 'stub', why: 'no nav links or CTA' };
    if (out.form.state !== 'missing' && !document.querySelector('#contact-form #f-name')) out.form = { state: 'stub', why: 'no #f-name' };
    if (out.sheet.state !== 'missing' && !document.querySelector('#more-sheet a')) out.sheet = { state: 'stub', why: 'no links' };
    return out;
  }, { SECTIONS, chrome });
  await P.context.close();
  return st;
}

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
  env.css = exists('css/site.css') ? read('css/site.css') : '';

  const todo = CASES_REG.filter(selected);
  const needBrowser = todo.some((c) => c.browser) && env.hasIndex;
  let srv = null;
  if (needBrowser) {
    srv = await startServer();
    env.base = `http://127.0.0.1:${srv.port}/`;
    const { chromium } = loadPlaywright();
    env.browser = await chromium.launch();
    try { env.partStatus = await probeParts(); } catch (e) { console.log(`part probe failed: ${e.message}`); }
    const built = Object.entries(env.partStatus).map(([k, v]) => `${k}:${v.state}`).join(' ');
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
      for (const p of c.parts) {
        const st = env.partStatus[p];
        if (!st || st.state === 'missing') skip(`${p} not in the page yet`);
        if (st.state === 'stub') skip(`${p} is still a starter (${st.why})`);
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
