/**
 * Persistent registry of every store that has ever appeared in the Awin feed.
 *
 * The registry (src/data/known-stores.json) keeps /store/[slug]/ pages alive
 * when a store temporarily has no active offers: the page is generated for
 * every known store and served with HTTP 200 instead of falling back to
 * 404.astro, so indexed URLs never break.
 *
 * Merge rules (used by fetch-data.mjs on every sync and by the one-off
 * seed-known-stores.mjs):
 *   - entries are keyed by slug and are NEVER removed;
 *   - a store that reappears gets its name, region, category and URLs
 *     refreshed, but keeps its original `firstSeen`;
 *   - `lastSeen` is the timestamp of the sync in which the store was last
 *     present in the feed.
 *
 * The country/region detection is a standalone port of `storeRegion()` from
 * src/lib/region.ts (scripts run in plain Node, so the TypeScript module
 * cannot be imported directly). Keep both in sync when the alias list changes.
 */
import { existsSync, readFileSync } from 'node:fs';

/** Alias → canonical region code (mirrors CODE_ALIASES in src/lib/region.ts). */
const CODE_ALIASES = {
  // United States
  US: 'US',
  USA: 'US',
  'U.S.': 'US',
  'UNITED STATES': 'US',
  AMERICA: 'US',
  'US AND CANADA': 'US',
  'US & CANADA': 'US',
  'USA AND CANADA': 'US',
  // United Kingdom
  UK: 'UK',
  GB: 'UK',
  GBR: 'UK',
  'UNITED KINGDOM': 'UK',
  'GREAT BRITAIN': 'UK',
  'UK AND IE': 'UK',
  'UK & IE': 'UK',
  'UK AND IRELAND': 'UK',
  ENGLAND: 'UK',
  // Canada / Australia / Brazil / Mexico
  CA: 'CA',
  CAN: 'CA',
  CANADA: 'CA',
  AU: 'AU',
  AUS: 'AU',
  AUSTRALIA: 'AU',
  BR: 'BR',
  BRAZIL: 'BR',
  BRASIL: 'BR',
  MX: 'MX',
  MEXICO: 'MX',
  MÉXICO: 'MX',
  AR: 'AR',
  ARGENTINA: 'AR',
  AE: 'AE',
  UAE: 'AE',
  DUBAI: 'AE',
  // Europe
  EU: 'EU',
  EUROPE: 'EU',
  EMEA: 'EU',
  BENELUX: 'EU',
  DACH: 'EU',
  // Spain
  ES: 'ES',
  ESP: 'ES',
  SPAIN: 'ES',
  ESPAÑA: 'ES',
  // Germany
  DE: 'DE',
  DEU: 'DE',
  GERMANY: 'DE',
  DEUTSCHLAND: 'DE',
  // France
  FR: 'FR',
  FRA: 'FR',
  FRANCE: 'FR',
  // Italy
  IT: 'IT',
  ITA: 'IT',
  ITALY: 'IT',
  ITALIA: 'IT',
  // Netherlands
  NL: 'NL',
  NLD: 'NL',
  NETHERLANDS: 'NL',
  NEDERLAND: 'NL',
  // Belgium
  BE: 'BE',
  BEL: 'BE',
  BELGIUM: 'BE',
  BELGIË: 'BE',
  // Austria
  AT: 'AT',
  AUT: 'AT',
  AUSTRIA: 'AT',
  ÖSTERREICH: 'AT',
  // Portugal
  PT: 'PT',
  PRT: 'PT',
  PORTUGAL: 'PT',
  // Ireland
  IE: 'IE',
  IRL: 'IE',
  IRELAND: 'IE',
  // Finland
  FI: 'FI',
  FIN: 'FI',
  FINLAND: 'FI',
  // Switzerland
  CH: 'CH',
  CHE: 'CH',
  SWITZERLAND: 'CH',
  SCHWEIZ: 'CH',
  // Sweden
  SE: 'SE',
  SWE: 'SE',
  SWEDEN: 'SE',
  // Denmark
  DK: 'DK',
  DNK: 'DK',
  DENMARK: 'DK',
  // Norway
  NO: 'NO',
  NOR: 'NO',
  NORWAY: 'NO',
  // Poland
  PL: 'PL',
  POL: 'PL',
  POLAND: 'PL',
  POLSKA: 'PL',
  // Czechia
  CZ: 'CZ',
  CZE: 'CZ',
  CZECHIA: 'CZ',
  'CZECH REPUBLIC': 'CZ',
  // Hungary
  HU: 'HU',
  HUN: 'HU',
  HUNGARY: 'HU',
  // Romania
  RO: 'RO',
  ROU: 'RO',
  ROMANIA: 'RO',
  // Slovakia
  SK: 'SK',
  SVK: 'SK',
  SLOVAKIA: 'SK',
  // Bulgaria
  BG: 'BG',
  BGR: 'BG',
  BULGARIA: 'BG',
  // Baltics / Balkans
  LT: 'LT',
  LITHUANIA: 'LT',
  LV: 'LV',
  LATVIA: 'LV',
  EE: 'EE',
  ESTONIA: 'EE',
  SI: 'SI',
  SLOVENIA: 'SI',
  HR: 'HR',
  CROATIA: 'HR',
  GR: 'GR',
  GRC: 'GR',
  GREECE: 'GR',
  // Rest of world
  GLOBAL: 'Global',
  ROW: 'Global',
  WORLDWIDE: 'Global',
  INTERNATIONAL: 'Global',
};

function regionFromCodeAlias(value) {
  const code = CODE_ALIASES[value.trim().toUpperCase()];
  return code ?? null;
}

/**
 * Region encoded in an advertiser name ("AliExpress DE", "Douglas RO",
 * "TAFER Hotels & Resorts (US)"), or null when the name carries no market.
 * Port of storeRegion() in src/lib/region.ts.
 */
export function storeRegionCode(name) {
  if (!name) return null;

  const parenthesised = [...String(name).matchAll(/\(([A-Za-z]{2,4})\)/g)]
    .map((match) => match[1].toUpperCase())
    .reverse();
  for (const code of parenthesised) {
    const region = regionFromCodeAlias(code);
    if (region) return region;
  }

  const head = String(name).split(/\s+[-–]\s+/)[0] ?? name;
  const tokens = head
    .toUpperCase()
    .replace(/[()[\]{},]/g, ' ')
    .split(/[^A-Z0-9&.]+/)
    .filter(Boolean);

  for (let size = Math.min(3, tokens.length); size >= 1; size -= 1) {
    const phrase = tokens.slice(-size).join(' ');
    const region = regionFromCodeAlias(phrase);
    if (region) return region;
  }

  return null;
}

function endDateValue(endDate) {
  if (!endDate) return Number.POSITIVE_INFINITY;
  const time = new Date(`${endDate}T23:59:59Z`).getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

/** Tracked deeplink / landing page of the store's most current coded offer. */
function representativeOffer(items) {
  return [...items].sort(
    (a, b) =>
      (a.code ? 0 : 1) - (b.code ? 0 : 1) || endDateValue(a.endDate) - endDateValue(b.endDate),
  )[0];
}

/** Most frequent taxonomy tag across a store's offers. */
function mostCommonTag(items) {
  const counts = new Map();
  for (const item of items) {
    for (const tag of item.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return (
    [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? ''
  );
}

/**
 * One registry entry per store slug present in a normalised dataset
 * (src/data/items.json shape), with the country derived from the store name.
 */
export function buildStoreEntries(records, seenAt) {
  const groups = new Map();
  for (const record of records ?? []) {
    if (!record?.storeSlug || !record?.store) continue;
    const group = groups.get(record.storeSlug);
    if (group) group.push(record);
    else groups.set(record.storeSlug, [record]);
  }

  const entries = [];
  for (const [slug, items] of groups) {
    const representative = representativeOffer(items) ?? items[0];
    entries.push({
      slug,
      name: items[0].store,
      region: storeRegionCode(items[0].store) ?? 'Global',
      category: mostCommonTag(items),
      affiliateUrl: representative?.affiliateUrl || '',
      homeUrl: representative?.url || representative?.affiliateUrl || '',
      firstSeen: seenAt ?? '',
      lastSeen: seenAt ?? '',
    });
  }
  return entries.sort((a, b) => a.slug.localeCompare(b.slug));
}

/** Read the registry; a missing or malformed file counts as empty. */
export function readKnownStores(file) {
  if (!existsSync(file)) return [];
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    return (Array.isArray(data?.stores) ? data.stores : []).filter(
      (entry) => entry?.slug && entry?.name,
    );
  } catch {
    return [];
  }
}

/**
 * Merge feed entries into the registry without ever dropping a store:
 * reappearing stores are refreshed in place, absent stores keep their last
 * known data and firstSeen is always preserved.
 */
export function mergeStoreEntries(existing, incoming, seenAt) {
  const bySlug = new Map((existing ?? []).map((entry) => [entry.slug, entry]));
  for (const entry of incoming ?? []) {
    const previous = bySlug.get(entry.slug);
    if (previous) {
      bySlug.set(entry.slug, {
        ...previous,
        name: entry.name || previous.name,
        region: entry.region || previous.region || 'Global',
        category: entry.category || previous.category || '',
        affiliateUrl: entry.affiliateUrl || previous.affiliateUrl || '',
        homeUrl: entry.homeUrl || previous.homeUrl || '',
        firstSeen: previous.firstSeen || entry.firstSeen || seenAt || '',
        lastSeen: seenAt || entry.lastSeen || previous.lastSeen || '',
      });
    } else {
      bySlug.set(entry.slug, {
        ...entry,
        firstSeen: entry.firstSeen || seenAt || '',
        lastSeen: entry.lastSeen || seenAt || '',
      });
    }
  }
  return [...bySlug.values()].sort((a, b) => a.slug.localeCompare(b.slug));
}

/** Serialise the registry deterministically (slug order) for stable diffs. */
export function formatKnownStores(stores, generatedAt) {
  return `${JSON.stringify(
    { generatedAt: generatedAt ?? new Date().toISOString(), stores: stores ?? [] },
    null,
    2,
  )}\n`;
}
