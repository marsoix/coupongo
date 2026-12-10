import type { GalleryItem, OfferRecord } from '../types/offer';

/**
 * Size of each JSON shard served from /data/archive-index/ and the
 * per-store / per-category endpoints. Keeping shards small lets the browser
 * render the first page immediately and stream the rest afterwards.
 */
export const INDEX_SHARD_SIZE = 250;

/** How many compact records are embedded in the initial HTML payload. */
export const INITIAL_GALLERY_ITEMS = 24;

/** Strip a full offer record down to the fields the gallery actually uses. */
export function toGalleryItem(item: OfferRecord): GalleryItem {
  return {
    id: item.id,
    title: item.title,
    store: item.store,
    storeSlug: item.storeSlug,
    code: item.code,
    affiliateUrl: item.affiliateUrl,
    endDate: item.endDate,
    year: item.year,
    era: item.era,
    officialId: item.officialId,
    offerType: item.offerType,
    tags: item.tags,
  };
}

export function toGalleryItems(items: OfferRecord[]): GalleryItem[] {
  return items.map(toGalleryItem);
}

export function shardCount(total: number): number {
  return Math.max(1, Math.ceil(total / INDEX_SHARD_SIZE));
}

export function archiveIndexShardPaths(total: number): string[] {
  return Array.from({ length: shardCount(total) }, (_, index) => `/data/archive-index/${index + 1}.json`);
}

export function storeIndexShardPaths(slug: string, total: number): string[] {
  return Array.from(
    { length: shardCount(total) },
    (_, index) => `/data/stores/${slug}/${index + 1}.json`,
  );
}

export function categoryIndexShardPaths(slug: string, total: number): string[] {
  return Array.from(
    { length: shardCount(total) },
    (_, index) => `/data/categories/${slug}/${index + 1}.json`,
  );
}
