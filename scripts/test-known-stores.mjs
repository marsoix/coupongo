import assert from 'node:assert/strict';
import {
  buildStoreEntries,
  mergeStoreEntries,
  readKnownStores,
  formatKnownStores,
} from './lib/known-stores.mjs';

// --- storeRegionCode port -------------------------------------------------
assert.equal(storeRegionCodeRef('AliExpress DE'), 'DE');
assert.equal(storeRegionCodeRef('Douglas RO'), 'RO');
assert.equal(storeRegionCodeRef('DreamLand BE'), 'BE');
assert.equal(storeRegionCodeRef('TAFER Hotels & Resorts (US)'), 'US');
assert.equal(storeRegionCodeRef('Alpinetrek UK'), 'UK');
assert.equal(storeRegionCodeRef('Zolaro.pl'), null); // dot-joined token, matches region.ts
assert.equal(storeRegionCodeRef('Brora'), null);
function storeRegionCodeRef(name) {
  // indirect: buildStoreEntries exercises storeRegionCode internally
  const [entry] = buildStoreEntries(
    [{ storeSlug: 'x', store: name, affiliateUrl: 'u', url: 'h', tags: ['T'] }],
    '',
  );
  return entry.region === 'Global' ? null : entry.region;
}

// --- merge: never delete, refresh reappearing, keep firstSeen -------------
const existing = [
  { slug: 'a', name: 'A old', region: 'Global', category: '', affiliateUrl: '', homeUrl: '', firstSeen: '2026-12-01', lastSeen: '2026-12-01' },
  { slug: 'b', name: 'B old', region: 'DE', category: 'Old Cat', affiliateUrl: 'old', homeUrl: 'old', firstSeen: '2026-12-02', lastSeen: '2026-12-03' },
];
const incoming = buildStoreEntries(
  [
    { storeSlug: 'b', store: 'B new', affiliateUrl: 'new-aff', url: 'new-home', tags: ['New Cat', 'New Cat'], endDate: '2027-01-01' },
    { storeSlug: 'c', store: 'C', affiliateUrl: 'c-aff', url: 'c-home', tags: ['Cat C'], code: 'X' },
  ],
  '2026-12-27',
);
const merged = mergeStoreEntries(existing, incoming, '2026-12-27');

assert.equal(merged.length, 3, 'old store a is never deleted');
const a = merged.find((e) => e.slug === 'a');
assert.equal(a.name, 'A old');
assert.equal(a.lastSeen, '2026-12-01', 'absent store keeps its own lastSeen');
const b = merged.find((e) => e.slug === 'b');
assert.equal(b.name, 'B new', 'reappearing store is refreshed');
assert.equal(b.firstSeen, '2026-12-02', 'firstSeen is preserved');
assert.equal(b.lastSeen, '2026-12-27', 'lastSeen is the new sync');
assert.equal(b.affiliateUrl, 'new-aff');
const c = merged.find((e) => e.slug === 'c');
assert.equal(c.firstSeen, '2026-12-27');
assert.equal(c.region, 'Global');
assert.deepEqual(merged.map((e) => e.slug), ['a', 'b', 'c'], 'sorted by slug');

// --- representative offer: coded first ------------------------------------
const entries = buildStoreEntries(
  [
    { storeSlug: 's', store: 'S', affiliateUrl: 'no-code-link', url: 'no-code-home', tags: ['T'], endDate: '2026-12-30' },
    { storeSlug: 's', store: 'S', affiliateUrl: 'coded-link', url: 'coded-home', tags: ['T'], code: 'CODE', endDate: '2027-05-05' },
  ],
  '',
);
assert.equal(entries[0].affiliateUrl, 'coded-link', 'coded offer wins over nearer no-code offer');

// --- registry file round-trip ---------------------------------------------
const file = 'src/data/known-stores.json';
const stored = readKnownStores(file);
assert.ok(stored.length >= 1300, `registry has ${stored.length} entries`);
const json = JSON.parse(formatKnownStores(stored, 'x'));
assert.ok(json.stores.every((e) => e.slug && e.name), 'every entry has slug+name');

console.log(`All merge tests passed · registry: ${stored.length} stores`);
