import rawItems from '../data/items.json';
import { ERA_BLURBS, OFFER_TYPE_ORDER, TAGS, type TagDefinition } from '../config/site';
import type { OfferRecord } from '../types/offer';
import { formatYearRange } from './format';
import { eraSortValue } from './era';
import { itemRegion, regionSortValue } from './region';

export { eraSortValue } from './era';

/** All offers in the archive. Replace src/data/items.json to change the niche. */
export const offers: OfferRecord[] = (rawItems as OfferRecord[]).filter(
  (item) => item?.id && item?.title,
);

const offerIndex = new Map(offers.map((item) => [item.id, item]));

export function getOfferById(id: string): OfferRecord | undefined {
  return offerIndex.get(id);
}

export type TagWithCount = TagDefinition & { count: number };

export function getTagsInUse(): TagWithCount[] {
  return TAGS.map((tag) => ({
    ...tag,
    count: offers.filter((item) => item.tags.includes(tag.name)).length,
  })).filter((tag) => tag.count > 0);
}

export function getErasInUse(): string[] {
  return [...new Set(offers.map((item) => item.era))].sort(
    (a, b) => eraSortValue(a) - eraSortValue(b),
  );
}

export function getStoresInUse(): string[] {
  return [...new Set(offers.map((item) => item.store))].sort((a, b) => a.localeCompare(b));
}

export function getOfferTypesInUse(): string[] {
  return [...new Set(offers.map((item) => item.offerType))].sort(
    (a, b) =>
      (OFFER_TYPE_ORDER.indexOf(a as (typeof OFFER_TYPE_ORDER)[number]) === -1
        ? 99
        : OFFER_TYPE_ORDER.indexOf(a as (typeof OFFER_TYPE_ORDER)[number])) -
      (OFFER_TYPE_ORDER.indexOf(b as (typeof OFFER_TYPE_ORDER)[number]) === -1
        ? 99
        : OFFER_TYPE_ORDER.indexOf(b as (typeof OFFER_TYPE_ORDER)[number])),
  );
}

export function getProvidersInUse(): string[] {
  return [...new Set(offers.map((item) => item.provider))].sort((a, b) => a.localeCompare(b));
}

export function offerRegion(item: OfferRecord): string {
  return itemRegion(item.store, item.title, item.description);
}

/** Region codes present in the archive, in the site's display order. */
export function getRegionsInUse(): string[] {
  return [...new Set(offers.map(offerRegion))].sort(
    (a, b) => regionSortValue(a) - regionSortValue(b) || a.localeCompare(b),
  );
}

export function getArchiveStats() {
  const years = offers.map((item) => item.year);
  return {
    total: offers.length,
    stores: getStoresInUse().length,
    eras: getErasInUse().length,
    categories: getTagsInUse().length,
    providers: getProvidersInUse().length,
    regions: getRegionsInUse().length,
    expiringSoon: offers.filter((item) => item.era === 'Expiring soon').length,
    yearRange: formatYearRange(years),
  };
}

export function eraBlurb(era: string): string {
  return ERA_BLURBS[era] ?? `A selection of offers from the ${era} bucket.`;
}

/** Same-store, same-expiry and shared-category neighbours for internal linking. */
export function getRelatedOffers(item: OfferRecord, limit = 6): OfferRecord[] {
  return offers
    .filter((candidate) => candidate.id !== item.id)
    .map((candidate) => {
      const sharedTags = candidate.tags.filter((tag) => item.tags.includes(tag)).length;
      const score =
        sharedTags * 4 +
        (candidate.store === item.store ? 3 : 0) +
        (candidate.era === item.era ? 1 : 0);
      const dateDistance = Math.abs(
        (candidate.year ?? 9999) - (item.year ?? 9999),
      );
      return { candidate, score, dateDistance };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => {
      // Cheap comparator: this runs for every offer page at build time.
      if (a.score !== b.score) return b.score - a.score;
      if (a.dateDistance !== b.dateDistance) return a.dateDistance - b.dateDistance;
      return a.candidate.title < b.candidate.title ? -1 : a.candidate.title > b.candidate.title ? 1 : 0;
    })
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}
