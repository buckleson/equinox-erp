// JSON-LD per page (docs/SEO-PLAN.md § 5), generated from the visible markup (tiles, FAQ) plus src/seo/site.json.
// Nothing here is typed by hand twice: case names, outcomes, facts and FAQ text come from the built page itself.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseTiles, parseFaqs } from './html.mjs';

const CATEGORY = { signature: 'Signature case', results: 'Sales result', current: 'Current mandate' };

export function buildJsonLd({ def, html, site, base, updated, root, pages }) {
  const B = base;
  const ORG = `${B}#organization`, SITE = `${B}#website`, FOUNDER = `${B}#founder`, LOGO = `${B}#logo`;
  const orgRef = { '@id': ORG };
  const address = { '@type': 'PostalAddress', ...site.address };
  const logo = { '@type': 'ImageObject', '@id': LOGO, url: B + site.logo.file, contentUrl: B + site.logo.file, width: site.logo.width, height: site.logo.height, caption: site.logo.caption };
  const shareUrl = B + site.share.file;
  const orgFull = {
    '@type': 'ProfessionalService', '@id': ORG,
    name: site.name, alternateName: site.alternateName, legalName: site.legalName, description: site.description, slogan: site.slogan,
    url: B, logo, image: shareUrl, telephone: site.telephone, email: site.email, address,
    areaServed: [
      ...site.areaServed.countries.map((name) => ({ '@type': 'Country', name })),
      ...site.areaServed.cities.map((name) => ({ '@type': 'City', name })),
      ...site.areaServed.international.map((name) => ({ '@type': 'Country', name })),
    ],
    founder: { '@id': FOUNDER },
    employee: [{ '@id': FOUNDER }, ...site.team.map((p) => ({ '@type': 'Person', name: p.name, jobTitle: p.jobTitle }))],
    knowsAbout: site.knowsAbout,
    contactPoint: [
      { '@type': 'ContactPoint', contactType: 'sales', telephone: site.telephone, email: site.email, areaServed: 'IN', availableLanguage: ['en'] },
      { '@type': 'ContactPoint', contactType: 'sales', name: 'WhatsApp', url: site.whatsapp, telephone: site.telephone, availableLanguage: ['en'] },
    ],
    location: [
      { '@type': 'Place', name: `Head office, ${site.address.addressLocality}`, address },
      ...site.offices.map((o) => ({ '@type': 'Place', name: o.name, address: { '@type': 'PostalAddress', ...o.address } })),
    ],
    hasOfferCatalog: {
      '@type': 'OfferCatalog', name: 'Service delivery pillars',
      itemListElement: site.services.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.name, description: s.description, provider: orgRef } })),
    },
    potentialAction: { '@type': 'CommunicateAction', name: 'Message STORIES Realty on WhatsApp', target: site.whatsapp },
  };
  const orgShort = { '@type': 'ProfessionalService', '@id': ORG, name: site.name, url: B, logo, telephone: site.telephone, email: site.email, address };
  const website = { '@type': 'WebSite', '@id': SITE, url: B, name: site.name, inLanguage: 'en-IN', publisher: orgRef };
  const founder = {
    '@type': 'Person', '@id': FOUNDER, name: site.founder.name, jobTitle: site.founder.jobTitle, worksFor: orgRef, url: `${B}#about`,
    description: site.founder.description, knowsAbout: site.founder.knowsAbout,
  };
  const url = B + def.path;
  const webpage = (type, name, extra) => ({
    '@type': type, '@id': `${url}#webpage`, url, name: def.title, description: def.description, inLanguage: 'en-IN', isPartOf: { '@id': SITE },
    about: orgRef, publisher: orgRef, dateModified: updated,
    primaryImageOfPage: { '@type': 'ImageObject', url: shareUrl, width: site.share.width, height: site.share.height },
    potentialAction: { '@type': 'ReadAction', target: [url] }, ...extra,
  });
  const crumbs = (name) => ({ '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`, itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: B }, { '@type': 'ListItem', position: 2, name, item: url }] });

  let graph;
  if (def.page === 'home') {
    const faqs = parseFaqs(html);
    graph = [orgFull, founder, website, webpage('WebPage', def.title, { mainEntity: orgRef }),
      { '@type': 'FAQPage', '@id': `${B}#faq`, url: `${B}#faq`, isPartOf: { '@id': `${B}#webpage` }, inLanguage: 'en-IN',
        mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }];
  } else if (def.page === 'cases') {
    const C = url;
    const items = parseTiles(html).map((t, i) => {
      const item = { '@type': 'CreativeWork', '@id': `${C}#${t.id}`, url: `${C}#${t.id}`, name: t.name, genre: CATEGORY[t.category] || t.category, creator: orgRef };
      if (t.outcome) item.headline = t.outcome;
      if (t.facts.length) item.description = `${t.facts.join('. ')}.`;
      if (t.time) item.temporalCoverage = t.category === 'current' ? `${t.time}/..` : t.time;
      return { '@type': 'ListItem', position: i + 1, item };
    });
    graph = [orgShort, website,
      webpage('CollectionPage', def.title, { breadcrumb: { '@id': `${C}#breadcrumb` }, mainEntity: { '@id': `${C}#projects` } }),
      crumbs('Case studies'),
      { '@type': 'ItemList', '@id': `${C}#projects`, name: 'Case studies, mandates and sales results', numberOfItems: items.length, itemListOrder: 'https://schema.org/ItemListUnordered', itemListElement: items }];
  } else {
    const G = url;
    const casesUrl = B + pages.find((p) => p.page === 'cases').path;
    const tiles = parseTiles(html);
    const byMaquette = new Map();
    for (const t of tiles) if (t.maquette) { const f = t.maquette.replace('-dark', ''); (byMaquette.get(f) || byMaquette.set(f, []).get(f)).push(t.name); }
    const media = [...byMaquette].map(([f, names]) => {
      const svg = existsSync(join(root, f)) ? readFileSync(join(root, f), 'utf8') : '';
      return { '@type': 'ImageObject', contentUrl: B + f, encodingFormat: 'image/svg+xml', width: 480, height: 360,
        caption: ((svg.match(/aria-label="([^"]+)"/) || [])[1] || '').replace(/'/g, '’'), description: `Illustration used for: ${names.join(', ')}.`,
        creditText: site.name, copyrightHolder: orgRef };
    });
    graph = [orgShort, website,
      webpage('ImageGallery', def.title, { breadcrumb: { '@id': `${G}#breadcrumb` }, associatedMedia: media,
        mainEntity: { '@type': 'ItemList', '@id': `${G}#projects`, numberOfItems: tiles.length,
          itemListElement: tiles.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: `${casesUrl}#${t.id}` })) } }),
      crumbs('Project gallery')];
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

// JSON for a <script type="application/ld+json"> body: compact, with < escaped so the text can never close the tag.
export const serializeJsonLd = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`);
