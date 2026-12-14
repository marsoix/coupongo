import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type { GalleryItem, GalleryUi } from '../../types/offer';
import CopyCodeButton from './CopyCode';
import SaveDeal from './SaveDeal';
import { ArrowUpRightIcon, CloseIcon } from './icons';
import { brandTone, discountLabel, expiryLabel, storeInitials } from '../../lib/format';
import { regionInfo } from '../../lib/region';
import { storeLogo } from '../../lib/logos';

interface Props {
  item: GalleryItem;
  ui: GalleryUi;
  onClose: () => void;
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-6 py-2.5">
      <dt className="text-xs font-bold text-muted">{label}</dt>
      <dd className="text-right text-sm font-medium leading-snug text-ink">{value}</dd>
    </div>
  );
}

export default function QuickView({ item, ui, onClose }: Props) {
  const [mounted, setMounted] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const storeHref = item.storePage
    ? `/store/${item.storeSlug}/`
    : `/?store=${encodeURIComponent(item.store)}`;
  const tone = brandTone(item.storeSlug);
  const initials = storeInitials(item.store);
  const logo = storeLogo(item.storeSlug);
  const region = regionInfo(item.region);
  const title = item.title;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => previous?.focus();
  }, [mounted]);

  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = original;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function trapFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return;
    const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), select, input, textarea, [tabindex]:not([tabindex="-1"])',
    );
    if (!nodes || nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 backdrop-blur-sm sm:items-center sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={trapFocus}
        className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-2xl border border-line bg-surface-strong shadow-2xl sm:rounded-2xl"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-strong text-ink transition-colors hover:border-accent hover:text-accent-text"
          aria-label={ui.close}
        >
          <CloseIcon className="h-4 w-4" />
        </button>

        <div className="grid md:grid-cols-[0.9fr_1.1fr]">
          <div className={`brand-block brand-tone-${tone} min-h-[15rem] justify-end md:min-h-full`}>
            <span className={`pill absolute left-4 top-4 ${item.code ? 'pill-verified' : 'pill-hot'}`}>
              {item.code ? ui.verifiedCode : ui.hotDeal}
            </span>
            <span className="brand-ghost !text-[10rem]" aria-hidden="true">
              {initials}
            </span>
            <div className="relative">
              <span className="flex items-center gap-2">
                <span className={`brand-logo${logo ? ' has-logo' : ''}`} aria-hidden="true">
                  {logo ? (
                    <>
                      <span className="brand-logo-mono">{initials}</span>
                      <img
                        src={logo}
                        alt=""
                        width="34"
                        height="34"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="brand-logo-img"
                        onError={(event) => event.currentTarget.remove()}
                      />
                    </>
                  ) : (
                    initials
                  )}
                </span>
                <span>
                  <span className="brand-name block">{item.store}</span>
                  <span className="brand-cat block">{item.tags[0] ?? 'Offer'}</span>
                </span>
              </span>
              <p className="mt-5 text-4xl font-extrabold tracking-tight">{discountLabel(item.title)}</p>
              <p className="mt-1 text-sm font-semibold">{expiryLabel(item.endDate)}</p>
            </div>
          </div>

          <div className="p-5 sm:p-7">
            <a href={storeHref} className="text-xs font-extrabold uppercase tracking-wider text-accent-text hover:underline">
              {item.store}
            </a>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="region-pill">{region.code === 'Global' ? 'Global' : region.code}</span>
              <span className="text-xs font-semibold text-muted">
                {region.name}
                {region.currency ? ` · ${region.currency} ${region.currencySymbol}` : ''}
              </span>
            </div>
            <div className="mt-2 flex items-start justify-between gap-3">
              <h2 id={titleId} className="text-2xl font-extrabold leading-tight tracking-tight text-ink">
                {title}
              </h2>
              <SaveDeal item={item} ui={ui} />
            </div>
            <p className="mt-2 text-xs font-semibold text-muted">
              {item.officialId} · {item.offerType}
            </p>

            {item.code ? (
              <div className="code-box mt-5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-accent-soft-ink">Promo code</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <span className="code-box-code flex-1">{item.code}</span>
                  <CopyCodeButton code={item.code} ui={ui} className="btn btn-primary btn-small" />
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-line bg-surface p-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Automatic deal</p>
                <p className="mt-1 text-sm text-ink">No code needed — the discount is applied through the offer link.</p>
              </div>
            )}

            <dl className="mt-5 divide-y divide-line border-y border-line">
              <MetaRow label="Expires" value={expiryLabel(item.endDate).replace('Expires ', '')} />
              <MetaRow label="Store" value={item.store} />
              <MetaRow label="Offer type" value={item.offerType} />
              <MetaRow label="Promotion ID" value={item.officialId} />
            </dl>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <span key={tag} className="chip">
                  {tag}
                </span>
              ))}
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <a
                href={item.affiliateUrl}
                target="_blank"
                rel="nofollow sponsored noopener noreferrer"
                className="deal-btn"
              >
                {ui.getDeal}
                <ArrowUpRightIcon className="h-4 w-4" />
              </a>
              <a href={storeHref} className="btn w-full">
                {item.storePage ? ui.openSource : `More from ${item.store}`}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
