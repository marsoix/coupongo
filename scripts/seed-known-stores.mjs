#!/usr/bin/env node
/**
 * One-off seeder for src/data/known-stores.json.
 *
 * Walks the git history of src/data/items.json (every committed Awin sync),
 * accumulates one registry entry per store that ever appeared in the feed and
 * merges the result with any existing registry. Existing entries are never
 * removed, so the registry only ever grows. Re-running the script is safe.
 *
 * Usage: npm run seed:stores
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildStoreEntries,
  formatKnownStores,
  mergeStoreEntries,
  readKnownStores,
} from './lib/known-stores.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DATA_FILE = path.join(ROOT, 'src', 'data', 'items.json');
const META_FILE = path.join(ROOT, 'src', 'data', 'dataset-meta.json');
const KNOWN_STORES_FILE = path.join(ROOT, 'src', 'data', 'known-stores.json');
const DATA_REL = 'src/data/items.json';

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

const previous = readKnownStores(KNOWN_STORES_FILE);
let merged = previous;
let revisions = 0;

// Oldest → newest commit that touched the dataset.
const log = git(['log', '--all', '--reverse', '--format=%H %cI', '--', DATA_REL]).trim();
for (const line of log.split('\n').filter(Boolean)) {
  const space = line.indexOf(' ');
  const hash = line.slice(0, space);
  const seenAt = new Date(line.slice(space + 1).trim()).toISOString();
  let records;
  try {
    records = JSON.parse(git(['show', `${hash}:${DATA_REL}`]));
  } catch (error) {
    console.warn(`  Skipping ${hash.slice(0, 7)}: ${error.message.slice(0, 80)}`);
    continue;
  }
  revisions += 1;
  merged = mergeStoreEntries(merged, buildStoreEntries(records, seenAt), seenAt);
}

// Finally the working-tree dataset, stamped with its own generation time.
if (existsSync(DATA_FILE)) {
  let seenAt = new Date().toISOString();
  try {
    seenAt = JSON.parse(readFileSync(META_FILE, 'utf8')).generatedAt ?? seenAt;
  } catch {
    /* keep the fallback stamp */
  }
  merged = mergeStoreEntries(
    merged,
    buildStoreEntries(JSON.parse(readFileSync(DATA_FILE, 'utf8')), seenAt),
    seenAt,
  );
}

await writeFile(KNOWN_STORES_FILE, formatKnownStores(merged), 'utf8');

const fresh = merged.filter((entry) => !previous.some((old) => old.slug === entry.slug));
console.log(`\nSeeded ${path.relative(ROOT, KNOWN_STORES_FILE)}`);
console.log(`  ${revisions} dataset revisions scanned · ${merged.length} known stores`);
if (previous.length > 0) {
  console.log(`  ${previous.length} already registered · ${fresh.length} recovered from history`);
}
console.log('');
