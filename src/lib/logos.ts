import logoData from '../data/store-logos.json';

const LOGOS = logoData as Record<string, string>;

/**
 * Official Awin advertiser logo for a store slug, when the feed supplied one.
 * Logos are optional: callers fall back to the two-letter monogram.
 */
export function storeLogo(slug: string): string | null {
  const logo = LOGOS[slug];
  if (typeof logo !== 'string' || logo.length === 0) return null;
  return logo.startsWith('https://') || logo.startsWith('/') ? logo : null;
}
