import taxonomyData from '../data/taxonomy.json';

export interface NavItem {
  label: string;
  href: string;
}

export interface TagDefinition {
  name: string;
  slug: string;
  description: string;
}

/**
 * Canonical URL comes from `site` in astro.config.mjs at build time.
 * Set the SITE_URL environment variable on Cloudflare Pages (or edit the
 * fallback in astro.config.mjs) and everything else follows.
 */
const siteUrl = (import.meta.env.SITE || 'https://coupongo.online')
  .replace(/^http:\/\//i, 'https://')
  .replace(/\/+$/, '');

/** Single source of truth for the site's identity, navigation and interface copy. */
export const SITE = {
  name: 'CouponGo',
  shortName: 'CouponGo',
  tagline: 'Promo codes and deals, gathered in one place.',
  description:
    'A curated coupon archive: verified promo codes, vouchers and deals from online stores, organised by store and category. Updated automatically from the Awin affiliate network.',
  url: siteUrl,
  locale: 'en_US',
  language: 'en',
  themeColor: '#008a04',
  ogImage: '/og-default.jpg',
  twitterHandle: '',
  pinterestVerification: '',
  itemsPerPage: 12,
  minItemsForCollection: 2,
  nav: [
    { label: 'Offers', href: '/' },
    { label: 'Stores', href: '/stores/' },
    { label: 'Categories', href: '/categories/' },
    { label: 'About', href: '/about/' },
  ] as NavItem[],
  /** Main editorial copy, kept here so the homepage can be re-themed in one file. */
  copy: {
    headerKicker: 'Coupons & Deals',
    openHeritage: 'Verified offers',
    featuredEyebrow: 'Featured deal',
    featuredCta: 'Get this deal',
    featuredSecondary: 'Shop the store',
    trendingEyebrow: 'Updated every 12 hours',
    trendingTitle: 'Trending deals',
    trendingIntro:
      'Verified promo codes and automatic deals from the stores people are shopping right now.',
    storesEyebrow: 'Shop by store',
    storesTitle: 'Popular stores',
    storesIntro: 'Jump straight to the brands you already know.',
    categoriesEyebrow: 'Browse by category',
    categoriesTitle: 'Find your next deal',
    categoriesIntro: 'From fashion and tech to travel and everyday essentials.',
    howEyebrow: 'How CouponGo works',
    howTitle: 'Save in three clicks',
    demoNotice:
      'Demo catalogue · add valid Awin credentials and run npm run fetch:data to sync live offers.',
    galleryEyebrow: 'The offers',
    galleryTitle: 'Trending deals',
    galleryIntro:
      'Search by store, category or promo code. Filter by store, expiry and offer type to find the right deal.',
    collectionsEyebrow: 'Curated paths',
    collectionsTitle: 'Stores to browse',
    aboutEyebrow: 'About CouponGo',
    aboutTitle: 'A cleaner way to find a working code.',
    readMore: 'Read more about the project',
    statWorks: 'Offers',
    statCountries: 'Stores',
    statYears: 'Categories',
  },
  ui: {
    searchPlaceholder: 'Search stores, brands or deals',
    searchLabel: 'Search coupons and stores',
    filtersLabel: 'Filter deals',
    filterCategory: 'Category',
    filterExpiry: 'Expiry',
    filterStore: 'Store',
    filterOfferType: 'Offer type',
    filterRegion: 'Country / Region',
    allCategories: 'All categories',
    allExpiries: 'All expiry',
    allStores: 'All stores',
    allOfferTypes: 'All offers',
    allRegions: 'All regions',
    regionLabel: 'Region',
    savedDeals: 'Saved deals',
    saveDeal: 'Save deal',
    savedDeal: 'Saved',
    remove: 'Remove',
    noSavedDeals: 'No saved deals yet. Tap the bookmark on any offer.',
    clearSaved: 'Clear all',
    countryLabel: 'Country / Region',
    activeFilters: 'Active',
    clearFilters: 'Clear filters',
    works: 'offers',
    of: 'of',
    loadMore: 'Load more deals',
    loadingIndex: 'Loading more deals…',
    noResultsTitle: 'No deals match those filters',
    noResultsBody: 'Try a broader search or clear the filters to see every deal.',
    quickView: 'Quick view',
    copyCode: 'Copy code',
    copied: 'Copied!',
    getDeal: 'Get deal',
    verifiedCode: 'Verified code',
    hotDeal: 'Hot deal',
    openSource: 'Open store page',
    relatedTitle: 'Related offers',
    backToArchive: 'Back to all offers',
    close: 'Close',
    skipToContent: 'Skip to content',
  },
} as const;

/** Tag metadata lives in src/data/taxonomy.json so the extractor can share it. */
export const TAGS: TagDefinition[] = taxonomyData.tags.map(({ name, slug, description }) => ({
  name,
  slug,
  description,
}));

/** Curated intros for expiry collections. Unknown buckets get an auto-generated intro. */
export const ERA_BLURBS: Record<string, string> = {
  'Expiring soon': 'Offers ending within the next seven days, before they disappear from the archive.',
  'This month': 'Offers ending within the next thirty days.',
  Later: 'Offers with a longer validity window, ready when you need them.',
  'No expiry': 'Standing deals and evergreen codes without a published end date.',
  Undated: 'Offers whose dates were not published by the advertiser.',
};

export const OFFER_TYPE_ORDER = ['Voucher', 'Promotion'] as const;
