import type { APIRoute } from 'astro';
import { getStoreCollections } from '../../../../lib/collections';
import {
  INDEX_SHARD_SIZE,
  INITIAL_GALLERY_ITEMS,
  toGalleryItems,
} from '../../../../lib/gallery-index';
import type { GalleryItem } from '../../../../types/offer';

/** Compact, sharded index for each store page. */
export function getStaticPaths() {
  const paths: Array<{
    params: { slug: string; page: string };
    props: { items: GalleryItem[] };
  }> = [];

  for (const collection of getStoreCollections()) {
    // The store page embeds the whole collection when it fits on the first
    // page, so a shard endpoint would never be requested.
    if (collection.items.length <= INITIAL_GALLERY_ITEMS) continue;
    const items = toGalleryItems(collection.items);
    for (let offset = 0, page = 1; offset < items.length; offset += INDEX_SHARD_SIZE, page += 1) {
      paths.push({
        params: { slug: collection.slug, page: String(page) },
        props: { items: items.slice(offset, offset + INDEX_SHARD_SIZE) },
      });
    }
  }

  return paths;
}

export const GET: APIRoute = ({ props }) => {
  const items = props.items as GalleryItem[];
  return new Response(JSON.stringify(items), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
