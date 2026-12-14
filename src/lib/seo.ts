import { SITE, TAGS } from '../config/site';
import type { OfferRecord } from '../types/offer';
import { hasStorePage, type CollectionSummary } from './collections';
import { categoryPath, storePath, truncate } from './format';
import { itemRegion, regionInfo } from './region';
import { cleanOfferTitle } from './titles';

/** Absolute URL with the canonical HTTPS origin. */
export function absoluteUrl(pathOrUrl: string): string {
  try {
    const url = new URL(pathOrUrl, SITE.url);
    url.protocol = 'https:';
    url.hash = '';
    return url.toString();
  } catch {
    return pathOrUrl;
  }
}

/**
 * Canonical URL for a route: HTTPS, absolute, no query string or fragment and
 * with the trailing slash the site actually serves.
 */
export function canonicalUrl(pathOrUrl: string): string {
  const url = new URL(pathOrUrl, SITE.url);
  url.protocol = 'https:';
  url.search = '';
  url.hash = '';
  if (!url.pathname.endsWith('/') && !/\.[a-z0-9]+$/i.test(url.pathname)) {
    url.pathname = `${url.pathname}/`;
  }
  return url.toString();
}

export function pageTitle(title?: string): string {
  if (!title) return SITE.name;
  if (title === SITE.name || title.includes(SITE.name)) return title;
  return `${title} · ${SITE.name}`;
}

export function offerMetaDescription(item: OfferRecord): string {
  if (item.description) return truncate(item.description, 158);
  const code = item.code ? ` Use code ${item.code}.` : '';
  return truncate(
    `${item.title} at ${item.store}.${code} Official offer ${item.officialId}, valid through ${item.endDate ?? 'further notice'}.`,
    158,
  );
}

/** Escape `<` so metadata containing `</script>` cannot break an inline JSON-LD block. */
export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

function websiteRef() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE.url}/#website`,
    name: SITE.name,
    url: `${SITE.url}/`,
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE.url}/#website`,
    name: SITE.name,
    alternateName: SITE.shortName,
    url: `${SITE.url}/`,
    description: SITE.description,
    inLanguage: 'en',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE.url}/?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE.url}/#organization`,
    name: SITE.name,
    url: `${SITE.url}/`,
    logo: absoluteUrl('/favicon.svg'),
    description: SITE.description,
  };
}

/** Store page when it exists, otherwise the category page that lists the offer. */
function offerLandingUrl(item: OfferRecord): string {
  if (hasStorePage(item.storeSlug)) return absoluteUrl(storePath(item.storeSlug));
  const tag = TAGS.find((candidate) => candidate.name === item.tags[0]);
  return tag ? absoluteUrl(categoryPath(tag.slug)) : `${SITE.url}/`;
}

function itemOfferJsonLd(item: OfferRecord, position: number) {
  const region = regionInfo(itemRegion(item.store, item.title, item.description));

  return {
    '@type': 'ListItem',
    position,
    item: {
      '@type': 'Offer',
      name: cleanOfferTitle(item.title, item.description, item.store),
      url: offerLandingUrl(item),
      priceCurrency: region.currency || 'USD',
      price: '0',
      availability: 'https://schema.org/InStock',
      validThrough: item.endDate ?? undefined,
      category: item.tags[0],
      seller: { '@type': 'Organization', name: item.store },
    },
  };
}

/** ItemList of offers for home and category/store listing pages. */
export function offersItemListJsonLd(items: OfferRecord[], canonical: string, limit = 6) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    '@id': `${canonical}#offers`,
    name: `${SITE.name} offers`,
    url: canonical,
    numberOfItems: items.length,
    itemListElement: items.slice(0, limit).map((item, index) => itemOfferJsonLd(item, index + 1)),
  };
}

export function offerJsonLd(item: OfferRecord, canonical: string) {
  const region = regionInfo(itemRegion(item.store, item.title, item.description));
  return {
    '@context': 'https://schema.org',
    '@type': 'Offer',
    '@id': `${canonical}#offer`,
    name: cleanOfferTitle(item.title, item.description, item.store),
    description: item.description,
    url: canonical,
    availability: 'https://schema.org/InStock',
    validThrough: item.endDate ?? undefined,
    priceCurrency: region.currency || 'USD',
    price: '0',
    category: item.tags[0],
    identifier: item.officialId,
    seller: {
      '@type': 'Organization',
      name: item.store,
      url: offerLandingUrl(item),
    },
    offeredBy: {
      '@type': 'Organization',
      name: SITE.name,
      url: `${SITE.url}/`,
    },
    sameAs: item.sourceUrl,
    isPartOf: websiteRef(),
  };
}

export function collectionJsonLd(collection: CollectionSummary, canonical: string) {
  const region = collection.region && collection.region.code !== 'Global' ? collection.region : null;
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#collection`,
    name: `${collection.title} Coupons${region ? ` · ${region.name}` : ''}`,
    description: collection.metaDescription,
    url: canonical,
    inLanguage: 'en',
    isPartOf: websiteRef(),
    about: collection.tag
      ? { '@type': 'Thing', name: collection.tag.name, description: collection.tag.description }
      : {
          '@type': 'Organization',
          name: collection.store,
          ...(region
            ? {
                address: {
                  '@type': 'PostalAddress',
                  addressCountry: region.code === 'UK' ? 'GB' : region.code,
                },
              }
            : {}),
        },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: collection.items.length,
      itemListElement: collection.items
        .slice(0, 6)
        .map((item, index) => itemOfferJsonLd(item, index + 1)),
    },
  };
}

export function breadcrumbJsonLd(crumbs: Array<{ name: string; href: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.href),
    })),
  };
}

export function storesIndexJsonLd(canonical: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#stores`,
    name: 'Stores',
    description: 'Browse every store with coupons and deals in the CouponGo archive.',
    url: canonical,
    isPartOf: websiteRef(),
  };
}

export function categoriesIndexJsonLd(canonical: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#categories`,
    name: 'Categories',
    description: 'Browse every coupon category in the CouponGo archive.',
    url: canonical,
    isPartOf: websiteRef(),
  };
}

export function aboutJsonLd(canonical: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    '@id': `${canonical}#about`,
    name: `About · ${SITE.name}`,
    description: SITE.description,
    url: canonical,
    isPartOf: websiteRef(),
  };
}

export function categoryHref(slug: string): string {
  return categoryPath(slug);
}
