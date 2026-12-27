# CouponGo

A static, SEO-friendly coupon and deals portal: promo codes, vouchers and offers organised by store and category. Built with **Astro + React + TypeScript + Tailwind CSS** and designed to stay fast as the catalogue grows.

Live domain: [coupongo.online](https://coupongo.online)

The site is fully static: no backend, database, accounts or tracking. It deploys for free on Cloudflare Pages.

## Features

- Groupon-style commercial layout: white and light-grey surfaces, dark text and a vibrant green accent for buttons, badges, discounts and promo codes.
- Compact header with the CouponGo logo, a rounded live-search field that filters stores and offers as you type, a quick Country / Region selector, a Saved Deals counter, navigation links and a light/dark toggle.
- Horizontally scrollable category strip directly under the header.
- Compact horizontal offer list (badge · store/category · clean title · expiry · action) that fits 7–9 deals per desktop screen and stacks cleanly on mobile.
- Country / Region detection for every store and offer, derived from advertiser names (`Acer ES`, `2GO Software DE`, `TAFER Hotels & Resorts (US)`), feed language and currency. The region filter is the first control in the filter bar, persists in `localStorage` and also scopes the featured banner and the All stores dropdown.
- Value badge per offer (`-20%`, `20% OFF`, `FREE SHIPPING`, `VERIFIED DEAL`…) plus a US / UK / ES / DE / Global region label.
- Saved Deals: a bookmark button on every offer stores it in `localStorage`, with a counter and quick panel in the header.
- Cleaned offer titles: dangling feed titles such as `XMAS Deal:` are completed with the real offer description.
- One-click promo-code copying with a `Copied!` confirmation (and direct shop opening on the deal row).
- Store pages at `/store/[slug]/` and category pages at `/category/[slug]/`; offers open in a quick-view dialog instead of per-coupon pages.
- Affiliate links marked `rel="nofollow sponsored"`.
- Instant client-side search by store, category, title or code.
- Combinable filters for region, category, store, expiry and offer type.
- Quick-view dialog with code copy, offer details and a direct shop link, opened from every offers list (`/`, `/store/[slug]/`, `/category/[slug]/`).
- Region-aware `<title>` and meta descriptions for regional stores (`Acer ES` → Spain · EUR €) to avoid country cannibalisation.
- JSON-LD (`WebSite` + `SearchAction`, `Organization`, `ItemList`/`Offer`, `CollectionPage`, `BreadcrumbList`), dynamic Open Graph/Twitter tags, canonical HTTPS URLs, `sitemap.xml` and `robots.txt` for `coupongo.online`.
- Cloudflare Pages `_headers` file with caching and security defaults.
- `npm run audit`: checks dist size/file count, canonical URLs, duplicate metadata, JSON-LD validity, broken internal links and sitemap consistency.

## Design system

The visual language is defined with CSS custom properties in
`src/styles/global.css` and exposed to Tailwind through `@theme inline`:

| Token | Light | Use |
| --- | --- | --- |
| `--paper` | `#ffffff` | Page background |
| `--surface` | `#f5f7f8` | Secondary sections, tints |
| `--ink` | `#111827` | Primary text |
| `--accent` | `#008a04` | Buttons, badges, promo codes, banners |
| `--accent-text` | `#006d03` | Green text on white/grey (contrast-safe) |
| `--accent-soft` | `#e9f7ea` | Soft green chips and code boxes |

`--accent` is only used for backgrounds with white text; for small green text
on light surfaces use `text-accent-text` (or `text-accent-soft-ink` on a soft
green background) so every combination stays above WCAG AA 4.5:1. Dark mode
re-maps the same tokens to a near-black palette with a brighter green accent.

Offer rows render a compact horizontal layout: a value badge (saving extracted from
the title plus the region code), the store and category, the cleaned offer title,
expiry/verification meta, and the primary action (`Get code` copies the code and
opens the shop; `Get deal` follows the affiliate link) next to a bookmark button
for Saved Deals. Collection cards for stores and categories keep the
deterministic pastel brand block (`brand-tone-0` … `brand-tone-5`, chosen by
`brandTone(slug)`) with the store mark and a region suffix when the advertiser is
regional. The store mark is the official Awin logo when `store-logos.json` has
one for that slug, otherwise the two-letter monogram.

## Scalable gallery index

The gallery does **not** ship the whole catalogue to the browser. Each offer is
reduced to a compact `GalleryItem` and split into 250-record JSON shards:

- The homepage embeds only the first 8 compact records in the HTML.
- After hydration, `Gallery.tsx` fetches `/data/archive-index/1.json`, `2.json`, … progressively and merges them by id.
- Store and category pages embed the first 8 records and fetch `/data/stores/[slug]/[page].json` and `/data/categories/[slug]/[page].json` for the rest. Shard endpoints are only generated for collections that actually need them.
- Full offer details (code, terms, promotion ID, expiry and affiliate link) live in the quick-view dialog, so no per-coupon HTML pages are generated.

## Data ingestion

`scripts/fetch-data.mjs` reads the Awin credentials from `.env` and calls:

```text
POST https://api.awin.com/publisher/{AWIN_PUBLISHER_ID}/promotions
Authorization: Bearer {AWIN_API_TOKEN}

{
  "filters": { "membership": "all", "type": "all", "status": "active" },
  "pagination": { "page": 1, "pageSize": 200 }
}
```

It pages through every available result (Awin's limit is 20 calls per minute, so
requests are paced), keeps only offers that have not expired, normalises the
advertiser, voucher code, tracked deeplink, promotion ID and dates, and writes
`src/data/items.json`.

### Dataset size guardrails

The raw feed can hold tens of thousands of promotions, but every offer becomes
a gallery record, a data shard and an internal link, so the catalogue is capped
before it is written:

1. **Coded offers first.** Offers with a voucher code are always preferred over no-code deals.
2. **Per-store cap.** `MAX_OFFERS_PER_STORE` (default 20) stops one advertiser from filling the archive.
3. **Enough coded offers.** Once a store has `MIN_CODED_PER_STORE` (default 1) coded offers, its no-code offers are dropped.
4. **Global cap.** The best `MAX_OFFERS` (default 2000) records survive, coded offers and the nearest expiry first.

```dotenv
MAX_OFFERS=2000            # offers written to src/data/items.json
MAX_OFFERS_PER_STORE=20    # max offers kept per store
MIN_CODED_PER_STORE=1      # coded offers before a store's no-code offers are dropped
```

With the default limits the site builds ~1,350 static pages in about a minute
and the `dist` folder stays around 42 MiB (1,426 files in the sample dataset),
far below Cloudflare Pages' 20,000-file and 25 MiB per-file limits. Every store
that has ever appeared in the feed gets its own page (see "Known-stores
registry" below); stores currently offering deals render the full collection
page, stores without active offers render a "no active codes" page. The current
totals are printed by `npm run audit`.

It then reads the joined programmes feed
(`GET /publishers/{publisherId}/programmes`) to pick up each advertiser's
official `logoUrl` and writes `src/data/store-logos.json`, keyed by store slug.
Only HTTPS logos hosted by Awin are kept. The logo step is optional: if the
endpoint rejects the token or a store has no logo, the site renders the
two-letter monogram instead and the sync still succeeds.

Each record contains:

```ts
{
  id, title, description, store, storeSlug, code, affiliateUrl, url,
  startDate, endDate, date, year, era, provider, officialId, offerType,
  sourceUrl, terms, tags
}
```

The quick view renders a deterministic pastel brand block from
`brandTone(slug)` instead of per-offer cover images, so no image assets are
generated per offer and the offer list stays dense with zero image requests.

### Known-stores registry

`src/data/known-stores.json` is a persistent registry of every store that has
ever appeared in the Awin feed (slug, name, country, main category and the
store's affiliate / landing URL). On every sync `npm run fetch:data` merges the
stores of the current feed into the registry: old entries are never removed, a
store that reappears is refreshed in place (keeping its original `firstSeen`),
and `lastSeen` records the sync in which it was last present. The demo
catalogue never touches the registry.

The registry drives `/store/[slug]/`:

- `getStaticPaths()` generates a page for **every** known store, active or not,
  so a store that temporarily runs out of coupons (like `aliexpress-de` in the
  sample dataset) keeps its indexed URL at HTTP 200 instead of falling back to
  `404.astro`.
- Stores with active offers (including single-offer stores) render the normal
  collection page.
- Stores with **zero** active offers render a "No active codes for [Store]
  right now — deals update every 12 hours" page with a sponsored button to the
  store (`affiliateUrl`/`homeUrl` from the registry), 6–8 related active offers
  (same category or country, topped up with popular deals) and links to
  `/stores/` and `/`.

`npm run seed:stores` rebuilds the registry from the git history of
`src/data/items.json` (useful for the initial backfill or to recover after the
file was lost); `node scripts/test-known-stores.mjs` checks the merge rules.

### Credentials and demo mode

`AWIN_PUBLISHER_ID` and `AWIN_API_TOKEN` are read from `.env`. When they are
missing, placeholders, or rejected by Awin, the script writes a clearly labelled
demo catalogue (`src/data/dataset-meta.json` with `"demo": true`) so the site can
still be built and previewed. Set `REQUIRE_LIVE_DATA=1` to fail instead.
Transient Awin server errors are retried, and if the feed fails partway through
the offers already collected are written rather than falling back to the demo
catalogue.

```dotenv
AWIN_PUBLISHER_ID=your-awin-publisher-id
AWIN_API_TOKEN=your-awin-api-token
# SITE_URL=https://coupongo.online
# REQUIRE_LIVE_DATA=1
# Dataset caps (see "Dataset size guardrails" above)
# MAX_OFFERS=2000
# MAX_OFFERS_PER_STORE=20
# MIN_CODED_PER_STORE=1
```

## Routes

| Route | Content |
| --- | --- |
| `/` | Region-aware featured banner, live-search compact deals list, categories and stores |
| `/store/[slug]/` | Every known store: full offer gallery when it has active offers, otherwise a "no active codes" page (HTTP 200) with a store link and related deals |
| `/category/[slug]/` | All offers in one category, quick view per offer |
| `/stores/` | Store directory grouped by country / region |
| `/categories/` | Category directory |
| `/about/` | About, data sources and disclosure |
| `/sitemap.xml` | Sitemap index (plus `/sitemap-0.xml`) |

Per-coupon pages were removed from the build: opening a card or offer title
anywhere opens the quick-view dialog instead, which keeps the page count (and
the sitemap) proportional to stores and categories rather than to the offer
count.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Astro (static output) |
| Interactive UI | React islands |
| Language | TypeScript |
| Styling | Tailwind CSS (v4 via `@tailwindcss/vite`) |
| Data | Awin publisher API |
| Hosting | Cloudflare Pages |

## Requirements

- Node.js **20.12+** (Node 22/24 recommended)
- npm 9+

## Commands

```bash
npm install
npm run fetch:data   # sync offers from Awin
npm run dev          # local dev server
npm run build        # static build to dist/
npm run audit        # dist size, canonicals, metadata, JSON-LD, links and sitemap
npm run preview      # preview the built site
npx tsc --noEmit     # type check
```

## GitHub Actions

`.github/workflows/sync-coupons.yml` runs every 12 hours (and on demand). It
installs dependencies, fetches the latest Awin offers with the
`AWIN_PUBLISHER_ID` and `AWIN_API_TOKEN` repository secrets, type-checks,
builds the site, commits the refreshed dataset back to the repository and
uploads the build as an artifact.

Add the two secrets under **Settings → Secrets and variables → Actions**.

## Project structure

```text
.
├── .github/workflows/sync-coupons.yml
├── public/
│   ├── _headers
│   ├── favicon.svg
│   └── og-default.svg / og-default.jpg
├── scripts/
│   ├── audit-build.mjs           # dist size, canonical/metadata/link/sitemap audit
│   └── fetch-data.mjs            # Awin extractor with MAX_OFFERS caps
├── src/
│   ├── components/
│   │   ├── gallery/
│   │   │   ├── CopyCode.tsx
│   │   │   ├── FeaturedDeal.tsx
│   │   │   ├── FilterSelect.tsx
│   │   │   ├── Gallery.tsx
│   │   │   ├── OfferCard.tsx
│   │   │   ├── QuickView.tsx
│   │   │   ├── SaveDeal.tsx
│   │   │   └── icons.tsx
│   │   ├── Breadcrumbs.astro
│   │   ├── CategoryBar.astro
│   │   ├── CategoryIcon.astro
│   │   ├── CollectionCard.astro
│   │   ├── Footer.astro
│   │   ├── Header.astro
│   │   └── OfferTile.astro
│   ├── config/site.ts
│   ├── data/
│   │   ├── dataset-meta.json
│   │   ├── items.json
│   │   ├── store-logos.json
│   │   └── taxonomy.json
│   ├── layouts/BaseLayout.astro
│   ├── lib/
│   │   ├── collections.ts
│   │   ├── era.ts
│   │   ├── filter-offers.ts
│   │   ├── format.ts
│   │   ├── gallery-index.ts
│   │   ├── logos.ts
│   │   ├── offers.ts
│   │   ├── region.ts
│   │   ├── saved-deals.ts
│   │   ├── seo.ts
│   │   ├── share.ts
│   │   ├── slug.ts
│   │   └── titles.ts
│   ├── pages/
│   │   ├── categories/index.astro
│   │   ├── category/[slug].astro
│   │   ├── data/archive-index/[page].json.ts
│   │   ├── data/categories/[slug]/[page].json.ts
│   │   ├── data/stores/[slug]/[page].json.ts
│   │   ├── stores/index.astro
│   │   ├── store/[slug].astro
│   │   ├── 404.astro
│   │   ├── about.astro
│   │   ├── index.astro
│   │   └── robots.txt.ts
│   ├── styles/global.css
│   └── types/offer.ts
├── astro.config.mjs
├── package.json
└── tsconfig.json
```

## Deploying to Cloudflare Pages

1. Push this folder to a Git repository (GitHub/GitLab).
2. In the Cloudflare dashboard go to **Workers & Pages → Create → Pages → Connect to Git**.
3. Select the repository and use:
   - **Framework preset:** Astro
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Node version:** `NODE_VERSION=20.12` or higher
4. Add `SITE_URL=https://coupongo.online` if the domain differs from the fallback.
5. Deploy.

No adapter or server runtime is required. `public/_headers` is copied to `dist/_headers` and picked up by Cloudflare Pages automatically.

## Affiliate disclosure

CouponGo is an affiliate publisher. When you use an offer link, CouponGo may
receive a commission from the advertiser at no extra cost to you. Codes and
deals can change or expire without notice, and the advertiser's terms always
apply.
