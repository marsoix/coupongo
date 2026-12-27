import knownStoresFile from '../data/known-stores.json';
import { offers } from './offers';
import { itemRegion, storeRegion } from './region';
import type { OfferRecord } from '../types/offer';

/**
 * Build-time view of the persistent store registry
 * (src/data/known-stores.json, maintained by scripts/fetch-data.mjs).
 *
 * The registry is merged with the stores in the current feed so every store
 * that ever appeared in the feed is guaranteed a /store/[slug]/ page, even
 * when it has no active offers today. That keeps indexed URLs at HTTP 200
 * instead of 404 while a store is temporarily out of coupons.
 */

export interface KnownStore {
  slug: string;
  name: string;
  /** Country / region code derived from the store name ("DE", "RO", …), or "Global". */
  region: string;
  /** Most frequent taxonomy category across the store's offers. */
  category: string;
  /** Tracked affiliate link to the store, when the feed provided one. */
  affiliateUrl: string;
  /** Advertiser landing page, when the feed provided one. */
  homeUrl: string;
  firstSeen: string;
  lastSeen: string;
}

interface KnownStoreFileEntry {
  slug?: string;
  name?: string;
  region?: string;
  category?: string;
  affiliateUrl?: string;
  homeUrl?: string;
  firstSeen?: string;
  lastSeen?: string;
}

interface KnownStoresFileShape {
  generatedAt?: string;
  stores?: KnownStoreFileEntry[];
}

function normaliseEntry(entry: KnownStoreFileEntry): KnownStore | null {
  if (!entry?.slug || !entry?.name) return null;
  return {
    slug: entry.slug,
    name: entry.name,
    region: entry.region || 'Global',
    category: entry.category || '',
    affiliateUrl: entry.affiliateUrl || '',
    homeUrl: entry.homeUrl || '',
    firstSeen: entry.firstSeen || '',
    lastSeen: entry.lastSeen || '',
  };
}

function endDateValue(endDate: string | null): number {
  if (!endDate) return Number.POSITIVE_INFINITY;
  const time = new Date(`${endDate}T23:59:59Z`).getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

/** Tracked deeplink of the store's most current coded offer. */
function representativeOffer(items: OfferRecord[]): OfferRecord {
  return [...items].sort(
    (a, b) =>
      (a.code ? 0 : 1) - (b.code ? 0 : 1) || endDateValue(a.endDate) - endDateValue(b.endDate),
  )[0];
}

function mostCommonTag(items: OfferRecord[]): string {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? '';
}

/** Country for a store still present in the feed: name first, then its offers. */
function regionForStoreItems(items: OfferRecord[]): string {
  const named = storeRegion(items[0].store);
  if (named.code !== 'Global') return named.code;

  const counts = new Map<string, number>();
  for (const item of items) {
    const code = itemRegion(item.store, item.title, item.description);
    if (code === 'Global') continue;
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return best ?? 'Global';
}

/** Registry entry derived from the current feed for slugs the file lacks. */
function entryFromFeed(items: OfferRecord[]): KnownStore {
  const representative = representativeOffer(items) ?? items[0];
  return {
    slug: items[0].storeSlug,
    name: items[0].store,
    region: regionForStoreItems(items),
    category: mostCommonTag(items),
    affiliateUrl: representative?.affiliateUrl ?? '',
    homeUrl: representative?.url ?? representative?.affiliateUrl ?? '',
    firstSeen: '',
    lastSeen: '',
  };
}

let cachedRegistry: Map<string, KnownStore> | null = null;

/**
 * Every known store: the persisted registry first, then any store from the
 * current feed that the file does not cover yet (e.g. a first build after a
 * manual items.json update). The union never drops a store.
 */
function registry(): Map<string, KnownStore> {
  if (cachedRegistry) return cachedRegistry;

  cachedRegistry = new Map();
  const file = knownStoresFile as unknown as KnownStoresFileShape;
  for (const entry of file.stores ?? []) {
    const store = normaliseEntry(entry);
    if (store) cachedRegistry.set(store.slug, store);
  }

  const groups = new Map<string, OfferRecord[]>();
  for (const offer of offers) {
    const group = groups.get(offer.storeSlug);
    if (group) group.push(offer);
    else groups.set(offer.storeSlug, [offer]);
  }
  for (const [slug, items] of groups) {
    if (!cachedRegistry.has(slug)) cachedRegistry.set(slug, entryFromFeed(items));
  }

  return cachedRegistry;
}

/** All known stores, alphabetically by store name. */
export function getKnownStores(): KnownStore[] {
  return [...registry().values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** One known store by slug, with or without active offers today. */
export function getKnownStore(slug: string): KnownStore | undefined {
  return registry().get(slug);
}
