import type { APIRoute } from 'astro';
import { offers } from '../../../lib/offers';
import { INDEX_SHARD_SIZE, toGalleryItems } from '../../../lib/gallery-index';
import type { GalleryItem } from '../../../types/offer';

/**
 * Compact archive index, split into shards.
 * The homepage embeds only the first page of records and fetches these shards
 * after hydration, keeping the HTML payload small for archives of 1,000–3,000+
 * offers.
 */
export function getStaticPaths() {
  const items = toGalleryItems(offers);
  const paths: Array<{ params: { page: string }; props: { items: GalleryItem[] } }> = [];
  for (let offset = 0; offset < items.length; offset += INDEX_SHARD_SIZE) {
    paths.push({
      params: { page: String(paths.length + 1) },
      props: { items: items.slice(offset, offset + INDEX_SHARD_SIZE) },
    });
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
