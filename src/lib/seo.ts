import { SITE } from '../config/site';
import type { OfferRecord } from '../types/offer';
import type { CollectionSummary } from './collections';
import { categoryPath, storePath, truncate } from './format';

export function absoluteUrl(pathOrUrl: string): string {
  try {
    return new URL(pathOrUrl, SITE.url).toString();
  } catch {
    return pathOrUrl;
  }
}

export function pageTitle(title?: string): string {
  if (!title || title === SITE.name) return SITE.name;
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

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    alternateName: SITE.shortName,
    url: SITE.url,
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
    name: SITE.name,
    url: SITE.url,
    logo: absoluteUrl('/favicon.svg'),
    description: SITE.description,
  };
}

export function offerJsonLd(item: OfferRecord, canonical: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Offer',
    '@id': `${canonical}#offer`,
    name: item.title,
    description: item.description,
    url: canonical,
    availability: 'https://schema.org/InStock',
    validThrough: item.endDate ?? undefined,
    priceCurrency: 'USD',
    price: '0',
    category: item.tags[0],
    identifier: item.officialId,
    seller: {
      '@type': 'Organization',
      name: item.store,
      url: absoluteUrl(storePath(item.storeSlug)),
    },
    offeredBy: {
      '@type': 'Organization',
      name: SITE.name,
      url: SITE.url,
    },
    sameAs: item.sourceUrl,
    isPartOf: {
      '@type': 'WebSite',
      name: SITE.name,
      url: SITE.url,
    },
  };
}

export function collectionJsonLd(collection: CollectionSummary, canonical: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#collection`,
    name: `${collection.title} Coupons`,
    description: collection.metaDescription,
    url: canonical,
    isPartOf: {
      '@type': 'WebSite',
      name: SITE.name,
      url: SITE.url,
    },
    about: collection.tag
      ? { '@type': 'Thing', name: collection.tag.name, description: collection.tag.description }
      : { '@type': 'Organization', name: collection.store },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: collection.items.length,
      itemListElement: collection.items.slice(0, 24).map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: absoluteUrl(storePath(item.storeSlug)),
        name: item.title,
      })),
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
    isPartOf: { '@type': 'WebSite', name: SITE.name, url: SITE.url },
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
    isPartOf: { '@type': 'WebSite', name: SITE.name, url: SITE.url },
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
    isPartOf: { '@type': 'WebSite', name: SITE.name, url: SITE.url },
  };
}

export function categoryHref(slug: string): string {
  return categoryPath(slug);
}
