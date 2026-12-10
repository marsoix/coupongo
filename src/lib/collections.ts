import { SITE, TAGS, type TagDefinition } from '../config/site';
import { formatYearRange, truncate } from './format';
import { eraBlurb, getErasInUse, getTagsInUse, offers } from './offers';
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

function makeCollection(input: {
  slug: string;
  kind: CollectionKind;
  title: string;
  eyebrow: string;
  description: string;
  items: OfferRecord[];
  tag?: TagDefinition;
  store?: string;
}): CollectionSummary {
  const intro = `${input.description} ${statsSentence(input.items)}`;
  return {
    ...input,
    intro,
    metaDescription: truncate(intro, 158),
    yearRange: formatYearRange(input.items.map((item) => item.year)),
    storeCount: new Set(input.items.map((item) => item.store)).size,
    categoryCount: new Set(input.items.flatMap((item) => item.tags)).size,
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
    .filter(([, group]) => group.items.length >= SITE.minItemsForCollection || group.items.length === 1)
    .map(([slug, group]) =>
      makeCollection({
        slug,
        kind: 'store',
        title: group.store,
        eyebrow: 'Store',
        description: `Current promo codes, vouchers and deals from ${group.store}.`,
        items: group.items,
        store: group.store,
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

/** Used by the collection page to pick the right related block. */
export function getCollectionEraLinks(): Array<{ title: string; slug: string }> {
  return getErasInUse().map((era) => ({ title: era, slug: slugify(era) }));
}

export { eraBlurb };
