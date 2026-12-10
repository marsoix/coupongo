import type { GalleryItem } from '../types/offer';
import { eraSortValue } from './era';

export interface OfferFilters {
  query: string;
  tag: string;
  era: string;
  store: string;
  offerType: string;
}

export const EMPTY_FILTERS: OfferFilters = {
  query: '',
  tag: '',
  era: '',
  store: '',
  offerType: '',
};

export interface FilterOption {
  value: string;
  count: number;
}

export interface FilterOptions {
  tags: FilterOption[];
  eras: FilterOption[];
  stores: FilterOption[];
  offerTypes: FilterOption[];
}

function fold(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function countValues(values: string[]): FilterOption[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].map(([value, count]) => ({ value, count }));
}

export function getFilterOptions(items: GalleryItem[]): FilterOptions {
  return {
    tags: countValues(items.flatMap((item) => item.tags)).sort((a, b) => a.value.localeCompare(b.value)),
    eras: countValues(items.map((item) => item.era)).sort(
      (a, b) => eraSortValue(a.value) - eraSortValue(b.value),
    ),
    stores: countValues(items.map((item) => item.store)).sort((a, b) =>
      a.value.localeCompare(b.value),
    ),
    offerTypes: countValues(items.map((item) => item.offerType)).sort((a, b) =>
      a.value.localeCompare(b.value),
    ),
  };
}

export function filterOffers(items: GalleryItem[], filters: OfferFilters): GalleryItem[] {
  const tokens = fold(filters.query.trim()).split(/\s+/).filter(Boolean);

  return items.filter((item) => {
    if (filters.tag && !item.tags.includes(filters.tag)) return false;
    if (filters.era && item.era !== filters.era) return false;
    if (filters.store && item.store !== filters.store) return false;
    if (filters.offerType && item.offerType !== filters.offerType) return false;

    if (tokens.length > 0) {
      const haystack = fold(
        [
          item.title,
          item.store,
          item.officialId,
          item.code ?? '',
          item.era,
          item.year ? String(item.year) : '',
          item.offerType,
          ...item.tags,
        ].join(' '),
      );
      if (!tokens.every((token) => haystack.includes(token))) return false;
    }

    return true;
  });
}

export function hasActiveFilters(filters: OfferFilters): boolean {
  return Object.values(filters).some(Boolean);
}
