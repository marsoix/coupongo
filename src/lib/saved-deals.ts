/**
 * Saved Deals: a tiny localStorage-backed shortlist shared by the header
 * panel, the offer rows and the quick view.
 */

export const SAVED_DEALS_KEY = 'cg-saved';
export const SAVED_DEALS_EVENT = 'cg:saved-change';
export const REGION_KEY = 'cg-region';
export const REGION_EVENT = 'cg:region';

export interface SavedDeal {
  id: string;
  title: string;
  store: string;
  storeSlug: string;
  code: string | null;
  affiliateUrl: string;
  region: string;
  endDate: string | null;
  savedAt: number;
  /** Valid link even when the store has no generated page. */
  storeHref?: string;
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readSavedDeals(): SavedDeal[] {
  const store = storage();
  if (!store) return [];
  try {
    const parsed: unknown = JSON.parse(store.getItem(SAVED_DEALS_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedDeal =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as SavedDeal).id === 'string' &&
        typeof (item as SavedDeal).title === 'string' &&
        typeof (item as SavedDeal).storeSlug === 'string',
    );
  } catch {
    return [];
  }
}

export function isDealSaved(id: string): boolean {
  return readSavedDeals().some((deal) => deal.id === id);
}

function persist(deals: SavedDeal[]): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(SAVED_DEALS_KEY, JSON.stringify(deals));
  } catch {
    return;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<SavedDeal[]>(SAVED_DEALS_EVENT, { detail: deals }));
  }
}

/** Returns the new saved state (true when the deal was added). */
export function toggleSavedDeal(deal: Omit<SavedDeal, 'savedAt'>): boolean {
  const current = readSavedDeals();
  const exists = current.some((item) => item.id === deal.id);
  const next = exists
    ? current.filter((item) => item.id !== deal.id)
    : [{ ...deal, savedAt: Date.now() }, ...current].slice(0, 60);
  persist(next);
  return !exists;
}

export function removeSavedDeal(id: string): void {
  persist(readSavedDeals().filter((deal) => deal.id !== id));
}

export function clearSavedDeals(): void {
  persist([]);
}

export function readStoredRegion(): string | null {
  const store = storage();
  if (!store) return null;
  try {
    return store.getItem(REGION_KEY);
  } catch {
    return null;
  }
}

export function persistRegion(region: string): void {
  const store = storage();
  try {
    store?.setItem(REGION_KEY, region);
  } catch {
    /* no-op */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<string>(REGION_EVENT, { detail: region }));
  }
}
