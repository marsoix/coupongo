import { SITE, TAGS, type TagDefinition } from '../config/site';
import { formatYearRange, truncate } from './format';
import { eraBlurb, getErasInUse, getTagsInUse, offers } from './offers';
import { getKnownStores, type KnownStore } from './known-stores';
import { itemRegion, regionInfo, regionSortValue, storeRegion, type RegionInfo } from './region';
import { slugify } from './slug';
import type { OfferRecord } from '../types/offer';

export type CollectionKind = 'store' | 'category';

export interface CollectionSummary {
  slug: string;
  kind: CollectionKind;
  title: string;
  eyebrow: string;
  description: string;
  intro: string;
  metaDescription: string;
  items: OfferRecord[];
  yearRange: string;
  storeCount: number;
  categoryCount: number;
  tag?: TagDefinition;
  store?: string;
  /** Store market, when the advertiser is tied to one country. */
  region?: RegionInfo;
  /** Region codes represented in the collection, most common first. */
  regions: string[];
}

let cachedStores: CollectionSummary[] | null = null;
let cachedCategories: CollectionSummary[] | null = null;

function statsSentence(items: OfferRecord[]): string {
  const stores = new Set(items.map((item) => item.store)).size;
  const categories = new Set(items.flatMap((item) => item.tags)).size;
  const years = formatYearRange(items.map((item) => item.year));
  return `This collection gathers ${items.length} offers (${years}) from ${stores} ${
    stores === 1 ? 'store' : 'stores'
  } across ${categories} ${categories === 1 ? 'category' : 'categories'}.`;
}

/** Region codes in a collection, most common first (Global excluded). */
function topRegions(items: OfferRecord[], limit = 4): string[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const code = itemRegion(item.store, item.title, item.description);
    if (code === 'Global') continue;
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || regionSortValue(a[0]) - regionSortValue(b[0]))
    .slice(0, limit)
    .map(([code]) => code);
}

function makeCollection(input: {
  slug: string;
  kind: CollectionKind;
  title: string;
  eyebrow: string;
  description: string;
  items: OfferRecord[];
  tag?: TagDefinition;
  store?: string;
  region?: RegionInfo;
}): CollectionSummary {
  const region = input.region;
  const regional = region && region.code !== 'Global';
  const regionName = regional ? region.name : '';
  const money = regional && region.currency ? `${region.currency} ${region.currencySymbol}`.trim() : '';
  const regions = topRegions(input.items);
  const intro = `${input.description}${
    regional ? ` Offers for ${regionName}${money ? ` (${money})` : ''}.` : ''
  } ${statsSentence(input.items)}`;

  const seoLead = `${input.title}${regional ? ` (${regionName})` : ''} coupons and promo codes`;
  const seoRegion = regional
    ? ` For ${regionName}${money ? ` (${money})` : ''}.`
    : regions.length > 1
      ? ` Popular in ${regions.slice(0, 3).map((code) => regionInfo(code).name).join(', ')}.`
      : '';

  return {
    ...input,
    intro,
    metaDescription: truncate(`${seoLead}: ${input.description}${seoRegion}`, 158),
    yearRange: formatYearRange(input.items.map((item) => item.year)),
    storeCount: new Set(input.items.map((item) => item.store)).size,
    categoryCount: new Set(input.items.flatMap((item) => item.tags)).size,
    regions,
  };
}

/** Every store that currently has offers, ordered by catalogue size. */
export function getStoreCollections(): CollectionSummary[] {
  if (cachedStores) return cachedStores;

  const groups = new Map<string, { store: string; items: OfferRecord[] }>();
  for (const offer of offers) {
    const existing = groups.get(offer.storeSlug);
    if (existing) existing.items.push(offer);
    else groups.set(offer.storeSlug, { store: offer.store, items: [offer] });
  }

  cachedStores = [...groups.entries()]
    .filter(([, group]) => group.items.length >= SITE.minItemsForCollection)
    .map(([slug, group]) =>
      makeCollection({
        slug,
        kind: 'store',
        title: group.store,
        eyebrow: 'Store',
        description: `Current promo codes, vouchers and deals from ${group.store}.`,
        items: group.items,
        store: group.store,
        region: storeRegion(group.store),
      }),
    )
    .sort((a, b) => b.items.length - a.items.length || a.title.localeCompare(b.title));

  return cachedStores;
}

/** Every category with offers, generated from the taxonomy. */
export function getCategoryCollections(): CollectionSummary[] {
  if (cachedCategories) return cachedCategories;

  cachedCategories = getTagsInUse()
    .map((tag) => {
      const items = offers.filter((item) => item.tags.includes(tag.name));
      return makeCollection({
        slug: tag.slug,
        kind: 'category',
        title: tag.name,
        eyebrow: 'Category',
        description: tag.description,
        items,
        tag,
      });
    })
    .filter((collection) => collection.items.length >= SITE.minItemsForCollection);

  return cachedCategories;
}

export function getCollection(kind: CollectionKind, slug: string): CollectionSummary | undefined {
  return (kind === 'store' ? getStoreCollections() : getCategoryCollections()).find(
    (collection) => collection.slug === slug,
  );
}

/**
 * Collection for any store that still has at least one current offer,
 * bypassing the thin-store threshold. Single-offer stores therefore render
 * the normal store page instead of the "no active codes" state.
 */
export function getStoreCollectionForSlug(slug: string): CollectionSummary | undefined {
  const cached = getCollection('store', slug);
  if (cached) return cached;

  const items = offers.filter((offer) => offer.storeSlug === slug);
  if (items.length === 0) return undefined;
  const store = items[0].store;
  return makeCollection({
    slug,
    kind: 'store',
    title: store,
    eyebrow: 'Store',
    description: `Current promo codes, vouchers and deals from ${store}.`,
    items,
    store,
    region: storeRegion(store),
  });
}

let cachedStoreSlugs: Set<string> | null = null;

/** Whether a store has a generated page (every store in the registry does). */
export function hasStorePage(slug: string): boolean {
  if (!cachedStoreSlugs) {
    cachedStoreSlugs = new Set([
      ...getStoreCollections().map((collection) => collection.slug),
      ...getKnownStores().map((store) => store.slug),
    ]);
  }
  return cachedStoreSlugs.has(slug);
}

/** Other stores sharing the most categories with this one. */
export function getRelatedStores(collection: CollectionSummary, limit = 4): CollectionSummary[] {
  const categories = new Set(collection.items.flatMap((item) => item.tags));
  return getStoreCollections()
    .filter((candidate) => candidate.slug !== collection.slug)
    .map((candidate) => ({
      candidate,
      shared: candidate.items.filter((item) => item.tags.some((tag) => categories.has(tag))).length,
    }))
    .sort((a, b) => b.shared - a.shared || a.candidate.title.localeCompare(b.candidate.title))
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}

/** Other categories sharing the most offers with this one. */
export function getRelatedCategories(collection: CollectionSummary, limit = 4): CollectionSummary[] {
  const ids = new Set(collection.items.map((item) => item.id));
  return getCategoryCollections()
    .filter((candidate) => candidate.slug !== collection.slug)
    .map((candidate) => ({
      candidate,
      shared: candidate.items.filter((item) => ids.has(item.id)).length,
    }))
    .sort((a, b) => b.shared - a.shared || a.candidate.title.localeCompare(b.candidate.title))
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}

/** Categories represented by a store, for internal linking on store pages. */
export function getStoreCategories(collection: CollectionSummary, limit = 8): CollectionSummary[] {
  const names = new Set(collection.items.flatMap((item) => item.tags));
  return getCategoryCollections()
    .filter((candidate) => names.has(candidate.title))
    .sort((a, b) => b.items.length - a.items.length)
    .slice(0, limit);
}

/** Stores with the most offers in a category, for internal linking on category pages. */
export function getCategoryStores(collection: CollectionSummary, limit = 8): CollectionSummary[] {
  const slugs = new Set(collection.items.map((item) => item.storeSlug));
  return getStoreCollections()
    .filter((candidate) => slugs.has(candidate.slug))
    .sort((a, b) => b.items.length - a.items.length || a.title.localeCompare(b.title))
    .slice(0, limit);
}

/** Used by the collection page to pick the right related block. */
export function getCollectionEraLinks(): Array<{ title: string; slug: string }> {
  return getErasInUse().map((era) => ({ title: era, slug: slugify(era) }));
}

/**
 * Active offers for a store page without current offers: same category or
 * same country first, then the most popular current offers as a fallback so
 * the section always has something to show.
 */
export function getRelatedOffersForStore(store: KnownStore, limit = 8): OfferRecord[] {
  if (offers.length === 0) return [];

  const storeSize = new Map<string, number>();
  for (const offer of offers) {
    storeSize.set(offer.storeSlug, (storeSize.get(offer.storeSlug) ?? 0) + 1);
  }

  const picked = offers
    .map((offer) => {
      const sharedCategory = store.category !== '' && offer.tags.includes(store.category);
      const sameRegion =
        store.region !== 'Global' &&
        itemRegion(offer.store, offer.title, offer.description) === store.region;
      return { offer, score: (sharedCategory ? 3 : 0) + (sameRegion ? 2 : 0) };
    })
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        (storeSize.get(b.offer.storeSlug) ?? 0) - (storeSize.get(a.offer.storeSlug) ?? 0) ||
        a.offer.title.localeCompare(b.offer.title),
    )
    .slice(0, limit)
    .map((entry) => entry.offer);

  if (picked.length < limit) {
    const seen = new Set(picked.map((offer) => offer.id));
    for (const collection of getStoreCollections()) {
      if (picked.length >= limit) break;
      const candidate = collection.items.find((offer) => !seen.has(offer.id));
      if (candidate) {
        picked.push(candidate);
        seen.add(candidate.id);
      }
    }
  }

  return picked;
}

export { eraBlurb };
