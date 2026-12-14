/** Full archive record: used on the static detail pages and in JSON-LD. */
export interface OfferRecord {
  /** Clean, URL-safe identifier used by the cover route and gallery data. */
  id: string;
  title: string;
  description: string;
  /** Advertiser / merchant name. */
  store: string;
  storeSlug: string;
  /** Voucher code, or null for a deal without a code. */
  code: string | null;
  /** Tracked affiliate link (deeplink or Awin tracking URL). */
  affiliateUrl: string;
  /** Advertiser landing page. */
  url: string;
  startDate: string | null;
  endDate: string | null;
  /** Display date: end date when known, otherwise start date. */
  date: string | null;
  year: number | null;
  /** Expiry bucket used by the filters, e.g. "Expiring soon" or "No expiry". */
  era: string;
  /** Affiliate network, e.g. "Awin". */
  provider: string;
  /** Official promotion identifier from the network. */
  officialId: string;
  /** "Voucher" (has a code) or "Promotion" (deal without a code). */
  offerType: string;
  /** Official advertiser / network URL. */
  sourceUrl: string;
  terms: string;
  tags: string[];
}

/**
 * Compact record shipped to the browser for the gallery.
 * Only the fields needed to render a card, filter the archive and open the
 * quick view are included, so a large coupon index stays small.
 */
export interface GalleryItem {
  id: string;
  title: string;
  store: string;
  storeSlug: string;
  code: string | null;
  affiliateUrl: string;
  endDate: string | null;
  year: number | null;
  era: string;
  officialId: string;
  offerType: string;
  tags: string[];
  /** Country / region code derived from the store, language or currency. */
  region: string;
  /** Whether /store/[slug]/ exists for this store. */
  storePage: boolean;
}

/** Interface copy consumed by the client-side gallery island. */
export interface GalleryUi {
  searchPlaceholder: string;
  searchLabel: string;
  filtersLabel: string;
  filterCategory: string;
  filterExpiry: string;
  filterStore: string;
  filterOfferType: string;
  filterRegion: string;
  allCategories: string;
  allExpiries: string;
  allStores: string;
  allOfferTypes: string;
  allRegions: string;
  saveDeal: string;
  savedDeal: string;
  activeFilters: string;
  clearFilters: string;
  works: string;
  of: string;
  loadMore: string;
  loadingIndex: string;
  noResultsTitle: string;
  noResultsBody: string;
  quickView: string;
  copyCode: string;
  copied: string;
  getDeal: string;
  verifiedCode: string;
  hotDeal: string;
  openSource: string;
  close: string;
}
