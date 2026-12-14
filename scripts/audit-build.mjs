#!/usr/bin/env node
/**
 * Static build audit for Cloudflare Pages:
 * - dist/ size and file count against the 25 MiB / 20,000 file ceilings
 * - every HTML page has one HTTPS canonical, a unique title and description
 * - JSON-LD blocks parse
 * - internal links resolve to a generated file
 * - sitemap.xml only lists canonical 200 pages
 *
 * Usage: node scripts/audit-build.mjs
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve('dist');
const SITE = 'https://coupongo.online';
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_FILES = 20000;

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

function decodeEntities(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function routeToFile(urlPath) {
  const clean = urlPath.split('#')[0].split('?')[0];
  if (!clean || clean === '/') return path.join(ROOT, 'index.html');
  const relative = clean.replace(/^\//, '');
  if (/\.[a-z0-9]+$/i.test(relative)) return path.join(ROOT, relative);
  return path.join(ROOT, relative, 'index.html');
}

const problems = [];
const files = await walk(ROOT);
const sizes = await Promise.all(files.map(async (file) => (await stat(file)).size));
const totalBytes = sizes.reduce((sum, size) => sum + size, 0);
const maxFile = Math.max(...sizes);
const maxFileIndex = sizes.indexOf(maxFile);

const htmlFiles = files.filter((file) => file.endsWith('.html'));
const canonicals = new Map();
const titles = new Map();
const descriptions = new Map();
const canonicalSet = new Set();
const internalLinks = new Set();

for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const relative = path.relative(ROOT, file).replaceAll('\\', '/');

  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '';
  if (!canonical) problems.push(`${relative}: missing canonical`);
  else if (!canonical.startsWith('https://')) problems.push(`${relative}: canonical is not HTTPS (${canonical})`);
  else if (/[?#]/.test(canonical)) problems.push(`${relative}: canonical has query/fragment (${canonical})`);
  else {
    const previous = canonicals.get(canonical);
    if (previous) problems.push(`${relative}: duplicate canonical ${canonical} (also ${previous})`);
    canonicals.set(canonical, relative);
    canonicalSet.add(canonical);
  }

  const title = decodeEntities(html.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? '');
  if (!title) problems.push(`${relative}: missing title`);
  else {
    const previous = titles.get(title);
    if (previous) problems.push(`${relative}: duplicate title "${title}" (also ${previous})`);
    titles.set(title, relative);
  }

  const description = decodeEntities(
    html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '',
  );
  if (!description) problems.push(`${relative}: missing meta description`);
  else {
    const previous = descriptions.get(description);
    if (previous) problems.push(`${relative}: duplicate description (also ${previous})`);
    descriptions.set(description, relative);
  }

  for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(match[1]);
    } catch (error) {
      problems.push(`${relative}: invalid JSON-LD (${error.message})`);
    }
  }

  for (const match of html.matchAll(/href="([^"]+)"/g)) {
    const href = decodeEntities(match[1]);
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    internalLinks.add(href);
  }
}

for (const href of internalLinks) {
  const target = routeToFile(href);
  if (!files.includes(target)) problems.push(`broken internal link: ${href}`);
}

const sitemapIndex = await readFile(path.join(ROOT, 'sitemap-index.xml'), 'utf8');
const sitemapFiles = [...sitemapIndex.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
  new URL(match[1]).pathname.replace(/^\//, ''),
);
const sitemapUrls = [];
for (const sitemapFile of sitemapFiles) {
  const xml = await readFile(path.join(ROOT, sitemapFile), 'utf8');
  sitemapUrls.push(...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]));
}

for (const url of sitemapUrls) {
  if (!url.startsWith(`${SITE}/`)) problems.push(`sitemap: non-canonical host ${url}`);
  const pathname = new URL(url).pathname;
  const target = routeToFile(pathname);
  if (!files.includes(target)) problems.push(`sitemap: URL has no page ${url}`);
  if (!canonicalSet.has(url)) problems.push(`sitemap: URL is not a canonical ${url}`);
}

for (const canonical of canonicalSet) {
  if (canonical.includes('/404') || !canonical.startsWith(SITE)) continue;
  if (!sitemapUrls.includes(canonical)) problems.push(`canonical missing from sitemap: ${canonical}`);
}

const mib = totalBytes / (1024 * 1024);
console.log('CouponGo static build audit');
console.log('---------------------------');
console.log(`files:        ${files.length.toLocaleString('en-US')} / ${MAX_FILES.toLocaleString('en-US')}`);
console.log(`total size:   ${mib.toFixed(2)} MiB`);
console.log(`largest file: ${(maxFile / 1024).toFixed(0)} KiB (${path.relative(ROOT, files[maxFileIndex])}) / 25 MiB`);
console.log(`html pages:   ${htmlFiles.length}`);
console.log(`sitemap URLs: ${sitemapUrls.length}`);
console.log('');

if (maxFile > MAX_FILE_BYTES) problems.push('a file exceeds the 25 MiB Cloudflare Pages limit');
if (files.length > MAX_FILES) problems.push('more than 20,000 files');

if (problems.length > 0) {
  console.error(`Found ${problems.length} problem(s):`);
  for (const problem of problems.slice(0, 80)) console.error(` - ${problem}`);
  if (problems.length > 80) console.error(` … and ${problems.length - 80} more`);
  process.exitCode = 1;
} else {
  console.log('All checks passed: canonical HTTPS URLs, unique metadata, valid JSON-LD,');
  console.log('resolving internal links and a sitemap limited to canonical pages.');
}
