#!/usr/bin/env node
/**
 * Fetch live promotions from the Awin publisher API and write the CouponGo
 * dataset.
 *
 *   POST https://api.awin.com/publisher/{publisherId}/promotions
 *   Authorization: Bearer <AWIN_API_TOKEN>
 *
 * Reads AWIN_PUBLISHER_ID and AWIN_API_TOKEN from .env, pages through every
 * available result, drops offers whose end date has passed and normalises the
 * records into src/data/items.json. The joined programmes feed supplies the
 * advertiser logo URLs, which are written to src/data/store-logos.json, and
 * every store in the feed is merged into the persistent registry
 * src/data/known-stores.json (old entries are never removed) so store pages
 * survive syncs in which a store has no active offers.
 *
 * When the credentials are missing or a placeholder (or the API rejects them),
 * the script writes a clearly labelled demo catalogue instead so the site can
 * still be built and previewed. Set REQUIRE_LIVE_DATA=1 to fail instead.
 *
 * Usage:
 *   1. Copy .env.example to .env and add real Awin credentials.
 *   2. npm run fetch:data
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildStoreEntries,
  formatKnownStores,
  mergeStoreEntries,
  readKnownStores,
} from './lib/known-stores.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUTPUT_FILE = path.join(ROOT, 'src', 'data', 'items.json');
const META_FILE = path.join(ROOT, 'src', 'data', 'dataset-meta.json');
const STORE_LOGOS_FILE = path.join(ROOT, 'src', 'data', 'store-logos.json');
const TAXONOMY_FILE = path.join(ROOT, 'src', 'data', 'taxonomy.json');
const KNOWN_STORES_FILE = path.join(ROOT, 'src', 'data', 'known-stores.json');
const AWIN_API = 'https://api.awin.com';

/** Awin allows 20 API calls per minute per token. */
const PAGE_SIZE = 200;
const PAGE_DELAY_MS = 3200;
const MAX_PAGES = 100;

/**
 * Build-budget defaults. Every offer becomes a cover asset and data shard, so
 * a multi-thousand-offer feed needs to be trimmed to keep `dist` small.
 */
const DEFAULT_MAX_OFFERS = 2000;
const DEFAULT_MAX_OFFERS_PER_STORE = 20;
const DEFAULT_MIN_CODED_PER_STORE = 1;

function loadDotEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const equals = trimmed.indexOf('=');
    if (equals === -1) continue;
    const key = trimmed.slice(0, equals).trim();
    let value = trimmed.slice(equals + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function flatten(value) {
  if (value == null) return [];
  if (typeof value === 'string' || typeof value === 'number') return [String(value)];
  if (Array.isArray(value)) return value.flatMap(flatten);
  if (typeof value === 'object') {
    if ('def' in value) return flatten(value.def);
    return Object.values(value).flatMap(flatten);
  }
  return [];
}

function decodeEntities(value) {
  return String(value)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

function cleanText(value) {
  return flatten(value)
    .map((entry) =>
      decodeEntities(entry)
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean);
}

function firstText(value, maxLength = 320) {
  const text = cleanText(value).sort((a, b) => b.length - a.length)[0] ?? '';
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > maxLength * 0.6 ? lastSpace : maxLength).trimEnd()}…`;
}

function slugify(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function fold(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function isoDate(value) {
  const match = String(value ?? '').match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
}

/** Only accept HTTPS logos served by Awin's own image hosts. */
function normalizeLogoUrl(value) {
  const raw = flatten(value)
    .map((entry) => decodeEntities(entry).trim())
    .find(Boolean);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    const trusted =
      host === 'awin.com' ||
      host.endsWith('.awin.com') ||
      host === 'awin1.com' ||
      host.endsWith('.awin1.com');
    return trusted ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Advertiser id / store slug → official logo URL, taken from the Awin feed. */
function buildAdvertiserLogoIndex(programmes) {
  const index = new Map();
  for (const programme of programmes) {
    const logo = normalizeLogoUrl(
      programme?.logoUrl ?? programme?.logo ?? programme?.advertiserLogoUrl,
    );
    if (!logo) continue;
    if (programme?.id != null) index.set(`id:${programme.id}`, logo);
    const name = firstText(programme?.name, 120);
    if (name) index.set(`slug:${slugify(name)}`, logo);
  }
  return index;
}

function logoForPromotion(promotion, store, logoIndex) {
  const advertiser = promotion?.advertiser ?? {};
  const direct = normalizeLogoUrl(
    advertiser.logoUrl ??
      advertiser.logo ??
      promotion?.advertiserLogoUrl ??
      promotion?.advertiserLogo ??
      promotion?.logoUrl,
  );
  if (direct) return direct;

  const advertiserId = advertiser.id ?? promotion?.advertiserId;
  if (advertiserId != null) {
    const byId = logoIndex.get(`id:${advertiserId}`);
    if (byId) return byId;
  }
  return logoIndex.get(`slug:${slugify(store)}`) ?? null;
}

function yearFromDate(value) {
  const match = String(value ?? '').match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : null;
}

/** Expiry bucket used by the gallery filters. */
function expiryBucket(endDate) {
  if (!endDate) return 'No expiry';
  const end = new Date(`${endDate}T23:59:59Z`);
  if (Number.isNaN(end.getTime())) return 'Undated';
  const days = (end.getTime() - Date.now()) / 86400000;
  if (days <= 7) return 'Expiring soon';
  if (days <= 31) return 'This month';
  return 'Later';
}

function isExpired(endDate) {
  if (!endDate) return false;
  const end = new Date(`${endDate}T23:59:59Z`);
  return !Number.isNaN(end.getTime()) && end.getTime() < Date.now();
}

function positiveInt(value, fallback) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function endDateValue(endDate) {
  if (!endDate) return Number.POSITIVE_INFINITY;
  const time = new Date(`${endDate}T23:59:59Z`).getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

/** Coded offers first, then the nearest expiry, then a stable store/title order. */
function compareOffers(a, b) {
  const coded = (a.code ? 0 : 1) - (b.code ? 0 : 1);
  if (coded !== 0) return coded;
  const expiry = endDateValue(a.endDate) - endDateValue(b.endDate);
  if (expiry !== 0) return expiry;
  return a.store.localeCompare(b.store) || a.title.localeCompare(b.title);
}

/**
 * Keep the catalogue inside the build budget:
 *   1. Sort every store's offers with coded offers first.
 *   2. Once a store has enough coded offers, drop its no-code offers.
 *   3. Cap the offers kept per store so one advertiser cannot dominate.
 *   4. Take the best `maxOffers` records globally (coded, then nearest expiry).
 */
function selectOffers(records, { maxOffers, maxPerStore, minCodedPerStore }) {
  const groups = new Map();
  for (const record of records) {
    const group = groups.get(record.storeSlug);
    if (group) group.push(record);
    else groups.set(record.storeSlug, [record]);
  }

  const candidates = [];
  for (const group of groups.values()) {
    group.sort(compareOffers);
    const coded = group.filter((record) => Boolean(record.code));
    const pool = coded.length >= minCodedPerStore ? coded : group;
    candidates.push(...pool.slice(0, maxPerStore));
  }

  candidates.sort(compareOffers);
  return candidates.slice(0, maxOffers);
}

function loadTaxonomy() {
  try {
    const data = JSON.parse(readFileSync(TAXONOMY_FILE, 'utf8'));
    return data.tags.map((tag) => ({
      name: tag.name,
      keywords: (tag.keywords ?? []).map((keyword) => fold(keyword)),
    }));
  } catch {
    return [];
  }
}

const TAXONOMY = loadTaxonomy();

/** Category inference from Awin categories plus the title/description. */
function classify(input) {
  const haystack = fold(
    [input.title, input.description, input.store, input.terms, ...(input.categories ?? [])].join(' '),
  );
  const tags = [];
  const add = (name) => {
    if (!tags.includes(name)) tags.push(name);
  };

  for (const raw of input.categories ?? []) {
    const value = fold(raw);
    if (!value || /^\d+$/.test(value)) continue;
    const match = TAXONOMY.find(
      (tag) =>
        value === fold(tag.name) ||
        value.includes(fold(tag.name.split('&')[0].trim())) ||
        tag.keywords.some((keyword) => keyword.length > 4 && value.includes(keyword)),
    );
    if (match) add(match.name);
  }

  const scored = TAXONOMY.map((tag, index) => ({
    name: tag.name,
    index,
    score: tag.keywords.reduce(
      (total, keyword) => total + (keyword.length > 3 && haystack.includes(keyword) ? 1 : 0),
      0,
    ),
  }))
    .filter((tag) => tag.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);

  for (const tag of scored.slice(0, 4)) add(tag.name);
  if (tags.length === 0) add('Other Deals');
  return tags.slice(0, 4);
}

function normalizePromotion(promotion, position) {
  const advertiser = promotion.advertiser ?? {};
  const store =
    firstText(advertiser.name, 100) ||
    firstText(promotion.advertiserName, 100) ||
    firstText(promotion.store, 100) ||
    'Awin store';
  const title = firstText(promotion.title, 160);
  if (!title) return null;

  const code =
    firstText(promotion.voucher?.code, 40) ||
    firstText(promotion.voucherCode, 40) ||
    firstText(promotion.code, 40) ||
    null;
  const type = fold(promotion.type ?? '');
  const offerType = code || type === 'voucher' ? 'Voucher' : 'Promotion';
  const startDate = isoDate(promotion.startDate);
  const endDate = isoDate(promotion.endDate);
  if (isExpired(endDate)) return null;

  const affiliateUrl =
    firstText(promotion.deeplink, 2000) ||
    firstText(promotion.urlTracking, 2000) ||
    firstText(promotion.trackingUrl, 2000) ||
    firstText(promotion.url, 2000);
  const url = firstText(promotion.url, 2000) || affiliateUrl;
  if (!affiliateUrl) return null;

  const officialId = String(
    promotion.promotionId ?? promotion.id ?? `awin-${Date.now()}-${position}`,
  );
  const description =
    firstText(promotion.description, 320) ||
    `${offerType} from ${store}${endDate ? `, valid through ${endDate}` : ''}.`;
  const terms = firstText(promotion.terms, 2000);
  const categories = flatten(promotion.categories ?? promotion.category ?? []).map(String);
  const tags = classify({ title, description, store, terms, categories });
  const id = `${slugify(title).slice(0, 56) || 'offer'}-${createHash('sha1')
    .update(officialId)
    .digest('hex')
    .slice(0, 6)}`;

  return {
    id,
    title,
    description,
    store,
    storeSlug: slugify(store),
    code,
    affiliateUrl,
    url,
    startDate,
    endDate,
    date: endDate ?? startDate,
    year: yearFromDate(endDate ?? startDate),
    era: expiryBucket(endDate),
    provider: 'Awin',
    officialId,
    offerType,
    sourceUrl: url,
    terms,
    tags,
  };
}

function extractList(data) {
  if (Array.isArray(data)) return data;
  for (const key of ['promotions', 'offers', 'results', 'items', 'content', 'data']) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

/** Fetch one promotions page, retrying network blips and Awin 5xx responses. */
async function fetchAwinPage(url, token, body) {
  const MAX_ATTEMPTS = 6;
  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'CouponGo/1.0 (static coupon archive)',
        },
        body: JSON.stringify(body),
      });
    } catch (error) {
      lastError = new Error(`Awin request failed: ${error.message}`);
      if (attempt < MAX_ATTEMPTS) {
        console.warn(`  Awin request error (attempt ${attempt}/${MAX_ATTEMPTS}), retrying…`);
        await sleep(4000 * attempt);
        continue;
      }
      throw lastError;
    }

    if (response.status >= 500) {
      const detail = (await response.text()).replaceAll(token, '***').slice(0, 160);
      lastError = new Error(`Awin API returned ${response.status}: ${detail}`);
      if (attempt < MAX_ATTEMPTS) {
        console.warn(
          `  Awin server error ${response.status} (attempt ${attempt}/${MAX_ATTEMPTS}), retrying in ${4 * attempt}s…`,
        );
        await sleep(4000 * attempt);
        continue;
      }
      throw lastError;
    }

    return response;
  }

  throw lastError ?? new Error('Awin request failed');
}

async function fetchAwin({ publisherId, token }) {
  const collected = [];
  let page = 1;

  while (page <= MAX_PAGES) {
    const body = {
      filters: { membership: 'all', type: 'all', status: 'active' },
      pagination: { page, pageSize: PAGE_SIZE },
    };
    const url = `${AWIN_API}/publisher/${encodeURIComponent(publisherId)}/promotions`;
    let response;
    try {
      response = await fetchAwinPage(url, token, body);
    } catch (error) {
      if (collected.length === 0) throw error;
      console.warn(`  ${error.message}`);
      console.warn(`  Using the ${collected.length} offers collected before the error.`);
      return collected;
    }

    if (response.status === 401 || response.status === 403) {
      const detail = (await response.text()).replaceAll(token, '***').slice(0, 120);
      throw new Error(`Awin rejected the credentials (HTTP ${response.status}): ${detail}`);
    }
    if (response.status === 429) {
      console.warn('  Awin rate limit reached, waiting 65s…');
      await sleep(65_000);
      continue;
    }
    if (!response.ok) {
      const detail = (await response.text()).replaceAll(token, '***').slice(0, 160);
      throw new Error(`Awin API returned ${response.status}: ${detail}`);
    }

    const data = await response.json();
    const list = extractList(data);
    collected.push(...list);
    console.log(`  Awin page ${page}: ${list.length} offers (${collected.length} total)`);

    if (list.length < PAGE_SIZE) break;
    page += 1;
    await sleep(PAGE_DELAY_MS);
  }

  return collected;
}

/**
 * Awin programmes feed: advertises the official logo URL for each joined
 * advertiser. Logos are optional, so any failure here is non-fatal.
 */
async function fetchAwinProgrammes({ publisherId, token }) {
  const id = encodeURIComponent(publisherId);
  const authHeaders = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
    'User-Agent': 'CouponGo/1.0 (static coupon archive)',
  };
  const anonymousHeaders = {
    Accept: 'application/json',
    'User-Agent': 'CouponGo/1.0 (static coupon archive)',
  };

  // Legacy endpoint first (works with classic API tokens), then the same
  // endpoint with the token in the query string, then the public API.
  const attempts = [
    { url: `${AWIN_API}/publishers/${id}/programmes?relationship=joined`, headers: authHeaders },
    {
      url: `${AWIN_API}/publishers/${id}/programmes?relationship=joined&accessToken=${encodeURIComponent(
        token,
      )}`,
      headers: anonymousHeaders,
    },
    {
      url: `${AWIN_API}/public/v1/publishers/${id}/advertisers?limit=1000`,
      headers: authHeaders,
    },
  ];

  let lastError = 'no response';
  for (const attempt of attempts) {
    let response;
    try {
      response = await fetch(attempt.url, { headers: attempt.headers });
    } catch (error) {
      lastError = error.message;
      continue;
    }

    if (response.status === 429) {
      console.warn('  Awin rate limit reached while loading advertiser logos, skipping this sync.');
      return [];
    }
    if (!response.ok) {
      const detail = (await response.text()).replaceAll(token, '***').slice(0, 100);
      lastError = `HTTP ${response.status}${detail ? `: ${detail}` : ''}`;
      continue;
    }

    try {
      return extractList(await response.json());
    } catch (error) {
      lastError = error.message;
    }
  }

  throw new Error(`Awin programmes unavailable (${lastError})`);
}

/** Deterministic demo catalogue used when no valid Awin credentials exist. */
function buildDemoPromotions() {
  const stores = [
    ['Northwind Outfitters', 'Fashion & Apparel'],
    ['Lumen Electronics', 'Electronics & Tech'],
    ['Paper & Pine', 'Home & Garden'],
    ['Atlas Travel', 'Travel & Hotels'],
    ['Morrow Beauty', 'Health & Beauty'],
    ['Copper Kitchen', 'Food & Dining'],
    ['Field & Trail', 'Sports & Outdoors'],
    ['Nimbus Software', 'Software & Services'],
    ['Harbor Home', 'Home & Garden'],
    ['Juniper Kids', 'Kids & Toys'],
    ['Paw & Co.', 'Pets'],
    ['Vela Wellness', 'Health & Beauty'],
    ['Ledger & Lock', 'Finance & Insurance'],
    ['Petal & Post', 'Gifts & Flowers'],
  ];
  const templates = [
    { title: '20% off your first order', code: 'WELCOME20' },
    { title: 'Free shipping on orders over $50', code: 'FREESHIP' },
    { title: '15% off sitewide this week', code: 'SAVE15' },
    { title: 'Extra 10% off sale items', code: null },
    { title: '$25 off when you spend $150', code: 'SPEND25' },
    { title: 'Buy one, get one 50% off', code: null },
  ];
  const daysOptions = [3, 12, 45, 120, null];

  const promotions = [];
  let index = 0;
  for (const [store, category] of stores) {
    templates.forEach((template, templateIndex) => {
      index += 1;
      const days = daysOptions[index % daysOptions.length];
      const end = days === null ? null : new Date(Date.now() + days * 86400000);
      const endDate = end ? end.toISOString().slice(0, 10) : null;
      const startDate = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
      promotions.push({
        promotionId: `DEMO-${String(index).padStart(4, '0')}`,
        type: template.code ? 'voucher' : 'promotion',
        advertiser: { id: 1000 + stores.findIndex(([name]) => name === store), name: store },
        title: template.title,
        description: `Demo offer for ${store}. Save on ${category.toLowerCase()} with this sample ${
          template.code ? 'voucher code' : 'deal'
        }. Connect a valid Awin publisher token to replace the demo catalogue with live promotions.`,
        terms: 'Demo data only. This offer is not real and cannot be used for a purchase.',
        startDate,
        endDate,
        url: 'https://www.awin.com/',
        urlTracking: 'https://www.awin.com/',
        voucher: template.code ? { code: template.code } : null,
        categories: [category],
        _templateIndex: templateIndex,
      });
    });
  }
  return promotions;
}

function looksLikePlaceholder(value) {
  if (!value) return true;
  return (
    /your|placeholder|changeme|example|dummy|token-here/i.test(value) ||
    fold(value).includes('coupongo')
  );
}

async function main() {
  loadDotEnv(path.join(ROOT, '.env'));

  const publisherId = process.env.AWIN_PUBLISHER_ID?.trim();
  const token = process.env.AWIN_API_TOKEN?.trim();
  const requireLive = process.env.REQUIRE_LIVE_DATA === '1';
  const maxOffers = positiveInt(process.env.MAX_OFFERS, DEFAULT_MAX_OFFERS);
  const maxPerStore = positiveInt(
    process.env.MAX_OFFERS_PER_STORE,
    DEFAULT_MAX_OFFERS_PER_STORE,
  );
  const minCodedPerStore = positiveInt(
    process.env.MIN_CODED_PER_STORE,
    DEFAULT_MIN_CODED_PER_STORE,
  );

  console.log('\nFetching Awin promotions for CouponGo…\n');

  let promotions = [];
  let demo = false;
  let logoIndex = new Map();

  if (!publisherId || looksLikePlaceholder(token)) {
    if (requireLive) {
      throw new Error(
        'Valid AWIN_PUBLISHER_ID and AWIN_API_TOKEN are required (REQUIRE_LIVE_DATA=1).',
      );
    }
    console.warn('  AWIN credentials are missing or a placeholder: using the demo catalogue.');
    console.warn('  Add a real publisher ID and token to .env for live offers.\n');
    promotions = buildDemoPromotions();
    demo = true;
  } else {
    try {
      promotions = await fetchAwin({ publisherId, token });

      try {
        const programmes = await fetchAwinProgrammes({ publisherId, token });
        logoIndex = buildAdvertiserLogoIndex(programmes);
        console.log(
          `  Awin programmes: ${programmes.length} advertisers · ${new Set(logoIndex.values()).size} with a logo`,
        );
      } catch (error) {
        console.warn(`  Advertiser logos unavailable: ${error.message}`);
      }
    } catch (error) {
      if (requireLive) throw error;
      console.warn(`  ${error.message}`);
      console.warn('  Falling back to the demo catalogue.\n');
      promotions = buildDemoPromotions();
      demo = true;
    }
  }

  const seen = new Set();
  const records = [];
  const storeLogos = {};
  for (let index = 0; index < promotions.length; index += 1) {
    const record = normalizePromotion(promotions[index], index);
    if (!record) continue;

    const logo = logoForPromotion(promotions[index], record.store, logoIndex);
    if (logo && !storeLogos[record.storeSlug]) storeLogos[record.storeSlug] = logo;

    const key = `${record.storeSlug}|${fold(record.title)}|${record.code ?? ''}`;
    if (seen.has(record.officialId) || seen.has(key)) continue;
    seen.add(record.officialId);
    seen.add(key);
    records.push(record);
  }

  if (records.length === 0) {
    throw new Error('No valid, unexpired promotions were collected.');
  }

  const selected = selectOffers(records, { maxOffers, maxPerStore, minCodedPerStore });
  if (selected.length === 0) {
    throw new Error('No offers survived the MAX_OFFERS filters.');
  }
  if (selected.length < records.length) {
    console.log(
      `  Trimmed ${records.length - selected.length} offers (MAX_OFFERS=${maxOffers}, ${maxPerStore}/store, coded-first).`,
    );
  }

  selected.sort((a, b) => {
    const aEnd = a.endDate ?? '9999-12-31';
    const bEnd = b.endDate ?? '9999-12-31';
    return aEnd < bEnd ? -1 : aEnd > bEnd ? 1 : a.store.localeCompare(b.store) || (a.title < b.title ? -1 : 1);
  });

  await mkdir(path.dirname(OUTPUT_FILE), { recursive: true });
  await writeFile(OUTPUT_FILE, JSON.stringify(selected), 'utf8');
  const sortedLogos = Object.fromEntries(
    Object.entries(storeLogos).sort(([a], [b]) => a.localeCompare(b)),
  );
  await writeFile(STORE_LOGOS_FILE, `${JSON.stringify(sortedLogos, null, 2)}\n`, 'utf8');
  const generatedAt = new Date().toISOString();
  await writeFile(
    META_FILE,
    JSON.stringify(
      {
        demo,
        source: demo ? 'demo' : 'awin',
        generatedAt,
        count: selected.length,
        maxOffers,
        maxOffersPerStore: maxPerStore,
        publisherId: demo ? null : publisherId,
      },
      null,
      2,
    ) + '\n',
    'utf8',
  );

  // Persistent registry of every store that has ever appeared in the feed:
  // /store/[slug]/ pages are generated for all of them, so a store that
  // temporarily runs out of offers keeps its indexed URL at HTTP 200. The
  // demo catalogue never touches the registry.
  let knownStoresTotal = 0;
  let knownStoresNew = 0;
  if (!demo) {
    const previousStores = readKnownStores(KNOWN_STORES_FILE);
    const currentStores = buildStoreEntries(selected, generatedAt);
    const mergedStores = mergeStoreEntries(previousStores, currentStores, generatedAt);
    await writeFile(KNOWN_STORES_FILE, formatKnownStores(mergedStores, generatedAt), 'utf8');
    knownStoresTotal = mergedStores.length;
    knownStoresNew = mergedStores.length - previousStores.length;
  }

  const byStore = new Set(selected.map((item) => item.store)).size;
  const byTag = selected.reduce((counts, item) => {
    for (const tag of item.tags) counts[tag] = (counts[tag] ?? 0) + 1;
    return counts;
  }, {});
  const byEra = selected.reduce((counts, item) => {
    counts[item.era] = (counts[item.era] ?? 0) + 1;
    return counts;
  }, {});

  console.log(`\nSaved ${selected.length} offers to ${path.relative(ROOT, OUTPUT_FILE)}`);
  console.log(
    `  ${byStore} stores · ${Object.keys(byTag).length} categories · ${Object.keys(byEra).length} expiry buckets · ${(
      JSON.stringify(selected).length / 1024
    ).toFixed(0)} KB · ${Object.keys(sortedLogos).length} store logos`,
  );
  if (!demo) {
    console.log(
      `  known-stores registry: ${knownStoresTotal} stores (+${knownStoresNew} new) → ${path.relative(ROOT, KNOWN_STORES_FILE)}`,
    );
  }
  console.log(`  expiry: ${Object.entries(byEra).map(([era, count]) => `${era} (${count})`).join(', ')}`);
  console.log(
    `  categories: ${Object.entries(byTag)
      .sort((a, b) => b[1] - a[1])
      .map(([tag, count]) => `${tag} (${count})`)
      .join(', ')}`,
  );
  if (demo) console.log('  NOTE: demo catalogue written (no live Awin credentials).');
  console.log('');
}

export { buildAdvertiserLogoIndex, logoForPromotion, normalizeLogoUrl };

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((error) => {
    console.error(`\nFetch failed: ${error.message}\n`);
    process.exitCode = 1;
  });
}
