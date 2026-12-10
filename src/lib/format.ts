/** Small shared formatting helpers used by pages and components. */

export function formatYear(year: number | null | undefined): string {
  return year ? String(year) : 'Undated';
}

export function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function formatYearRange(years: Array<number | null>): string {
  const known = years.filter((year): year is number => typeof year === 'number');
  if (known.length === 0) return 'Undated';
  const min = Math.min(...known);
  const max = Math.max(...known);
  return min === max ? String(min) : `${min}–${max}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'No expiry';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function storePath(slug: string): string {
  return `/store/${slug}/`;
}

export function categoryPath(slug: string): string {
  return `/category/${slug}/`;
}

export function truncate(value: string, max = 160): string {
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 40 ? lastSpace : max).trimEnd()}…`;
}

/** Deterministic tint index so a store always gets the same brand panel. */
export function brandTone(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash % 6;
}

/** Two-letter monogram used inside the brand panel. */
export function storeInitials(name: string): string {
  const words = name.replace(/[&+]/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'CG';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Pull the promise out of an offer title ("20% off", "$25 off", "Free shipping")
 * so cards can show a single green saving line.
 */
export function discountLabel(title: string): string {
  const bogo = title.match(/buy\s+one,?\s+get\s+one\s+(\d+%\s*off)/i);
  if (bogo) return `BOGO ${bogo[1].toLowerCase()}`;

  const patterns = [
    /\d+%\s*off/i,
    /\$\d+(?:\.\d+)?\s*off/i,
    /free\s+shipping/i,
    /\d+\s*for\s*\d+/i,
    /free\s+(?:gift|returns|delivery|trial|month[s]?|next-day delivery)/i,
    /save\s+\$?\d+%?/i,
    /\d+%\s*(?:discount|savings?)/i,
  ];

  for (const pattern of patterns) {
    const match = title.match(pattern);
    if (match) return capitalise(match[0].replace(/\s+/g, ' ').trim());
  }

  return 'Deal';
}

/** Compact expiry text for dense deal cards. */
export function expiryLabel(value: string | null | undefined): string {
  if (!value) return 'No expiry';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `Expires ${new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date)}`;
}
