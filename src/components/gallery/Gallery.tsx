import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { GalleryItem, GalleryUi } from '../../types/offer';
import {
  EMPTY_FILTERS,
  filterOffers,
  getFilterOptions,
  hasActiveFilters,
  type OfferFilters,
} from '../../lib/filter-offers';
import FilterSelect from './FilterSelect';
import OfferCard from './OfferCard';
import QuickView from './QuickView';
import { CloseIcon } from './icons';

interface Props {
  /** Compact records rendered in the initial HTML payload. */
  initialItems: GalleryItem[];
  /** Total number of records in this gallery (may exceed initialItems). */
  total: number;
  /** JSON shards with the remaining compact records, loaded after hydration. */
  indexShards?: string[];
  ui: GalleryUi;
  siteUrl: string;
  itemsPerPage?: number;
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button type="button" className="chip" onClick={onRemove} title={`Remove ${label}`}>
      {label}
      <CloseIcon className="h-3 w-3" />
    </button>
  );
}

export default function Gallery({
  initialItems,
  total,
  indexShards = [],
  ui,
  siteUrl,
  itemsPerPage = 24,
}: Props) {
  const [items, setItems] = useState<GalleryItem[]>(initialItems);
  const [indexStatus, setIndexStatus] = useState<'loading' | 'ready'>(
    indexShards.length > 0 ? 'loading' : 'ready',
  );
  const [filters, setFilters] = useState<OfferFilters>(EMPTY_FILTERS);
  const [visibleCount, setVisibleCount] = useState(itemsPerPage);
  const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);
  const deferredQuery = useDeferredValue(filters.query);
  const shardKey = indexShards.join('|');

  // The first page is already in the HTML. The rest of the compact index is
  // fetched in the background, shard by shard, so the browser never has to
  // parse the full archive before the gallery becomes interactive.
  useEffect(() => {
    if (!shardKey) return;
    const urls = shardKey.split('|');
    let cancelled = false;

    (async () => {
      for (const url of urls) {
        try {
          const response = await fetch(url, { headers: { Accept: 'application/json' } });
          if (!response.ok) continue;
          const chunk = (await response.json()) as GalleryItem[];
          if (cancelled) return;
          setItems((previous) => {
            const seen = new Set(previous.map((item) => item.id));
            const fresh = chunk.filter((item) => !seen.has(item.id));
            return fresh.length > 0 ? [...previous, ...fresh] : previous;
          });
        } catch {
          // Keep the records already loaded; the gallery still works.
        }
      }
      if (!cancelled) setIndexStatus('ready');
    })();

    return () => {
      cancelled = true;
    };
  }, [shardKey]);

  const options = useMemo(() => getFilterOptions(items), [items]);

  const filtered = useMemo(
    () =>
      filterOffers(items, {
        ...filters,
        query: deferredQuery,
      }),
    [items, deferredQuery, filters.tag, filters.era, filters.store, filters.offerType],
  );

  // Deep links such as /?q=shoes or /?store=Amazon populate the controls.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next: Partial<OfferFilters> = {};
    const query = params.get('q') ?? params.get('query');
    if (query) next.query = query;
    for (const key of ['tag', 'era', 'store', 'offerType'] as const) {
      const value = params.get(key);
      if (value) next[key] = value;
    }
    // If the visitor typed before this island hydrated, pick up the header value.
    if (next.query === undefined) {
      const headerInput = document.getElementById('site-search-input') as HTMLInputElement | null;
      if (headerInput?.value) next.query = headerInput.value;
    }
    if (Object.keys(next).length > 0) {
      setFilters((previous) => ({ ...previous, ...next }));
      if (typeof next.query === 'string') {
        window.dispatchEvent(new CustomEvent<string>('cg:query', { detail: next.query }));
      }
    }
  }, []);

  // The header search streams its value to the gallery as the visitor types.
  useEffect(() => {
    const onSearch = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail ?? '';
      setFilters((previous) => ({ ...previous, query: detail }));
    };
    window.addEventListener('cg:search', onSearch);
    return () => window.removeEventListener('cg:search', onSearch);
  }, []);

  // A new filter always starts from the first page of results.
  useEffect(() => {
    setVisibleCount(itemsPerPage);
  }, [deferredQuery, filters.tag, filters.era, filters.store, filters.offerType, itemsPerPage]);

  function updateFilter(key: keyof OfferFilters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    if (key === 'query') {
      window.dispatchEvent(new CustomEvent<string>('cg:query', { detail: value }));
    }
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    window.dispatchEvent(new CustomEvent<string>('cg:query', { detail: '' }));
  }

  const indexPending = indexStatus === 'loading';
  const countLabel =
    filtered.length === items.length
      ? `${items.length}${indexPending ? ` ${ui.of} ${total}` : ''} ${ui.works}`
      : `${filtered.length} ${ui.of} ${items.length} ${ui.works}`;

  const visibleItems = filtered.slice(0, visibleCount);

  const chips: Array<{ key: keyof OfferFilters; label: string }> = [];
  if (filters.query) chips.push({ key: 'query', label: `“${filters.query}”` });
  if (filters.tag) chips.push({ key: 'tag', label: filters.tag });
  if (filters.era) chips.push({ key: 'era', label: filters.era });
  if (filters.store) chips.push({ key: 'store', label: filters.store });
  if (filters.offerType) chips.push({ key: 'offerType', label: filters.offerType });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-y border-line py-3" role="group" aria-label={ui.filtersLabel}>
        <span className="eyebrow mr-1">{ui.filtersLabel}</span>
        <FilterSelect
          label={ui.filterCategory}
          value={filters.tag}
          allLabel={ui.allCategories}
          options={options.tags}
          onChange={(value) => updateFilter('tag', value)}
        />
        <FilterSelect
          label={ui.filterStore}
          value={filters.store}
          allLabel={ui.allStores}
          options={options.stores}
          onChange={(value) => updateFilter('store', value)}
        />
        <FilterSelect
          label={ui.filterExpiry}
          value={filters.era}
          allLabel={ui.allExpiries}
          options={options.eras}
          onChange={(value) => updateFilter('era', value)}
        />
        <FilterSelect
          label={ui.filterOfferType}
          value={filters.offerType}
          allLabel={ui.allOfferTypes}
          options={options.offerTypes}
          onChange={(value) => updateFilter('offerType', value)}
        />

        <div className="ml-auto flex items-center gap-3">
          <p className="text-xs font-semibold text-muted" aria-live="polite">
            {countLabel}
          </p>
          {hasActiveFilters(filters) && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-bold text-accent-text underline underline-offset-4"
            >
              {ui.clearFilters}
            </button>
          )}
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line py-3">
          <span className="eyebrow mr-1">{ui.activeFilters}</span>
          {chips.map((chip) => (
            <FilterChip key={chip.key} label={chip.label} onRemove={() => updateFilter(chip.key, '')} />
          ))}
        </div>
      )}

      {indexPending && (
        <p className="border-b border-line py-2 text-xs font-semibold text-muted">{ui.loadingIndex}</p>
      )}

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-line px-6 py-16 text-center">
          <p className="text-xl font-extrabold text-ink">{ui.noResultsTitle}</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">{ui.noResultsBody}</p>
          {hasActiveFilters(filters) && (
            <button type="button" className="btn mt-6" onClick={clearFilters}>
              {ui.clearFilters}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {visibleItems.map((item) => (
              <OfferCard key={item.id} item={item} ui={ui} siteUrl={siteUrl} onQuickView={setActiveItem} />
            ))}
          </div>

          {visibleCount < filtered.length && (
            <div className="mt-8 flex flex-col items-center gap-3">
              <p className="text-xs font-semibold text-muted">
                {Math.min(visibleCount, filtered.length)} {ui.of} {filtered.length}
              </p>
              <button type="button" className="btn btn-primary" onClick={() => setVisibleCount((count) => count + itemsPerPage)}>
                {ui.loadMore}
              </button>
            </div>
          )}
        </>
      )}

      {activeItem && (
        <QuickView item={activeItem} ui={ui} siteUrl={siteUrl} onClose={() => setActiveItem(null)} />
      )}
    </div>
  );
}
