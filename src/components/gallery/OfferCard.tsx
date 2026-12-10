import type { GalleryItem, GalleryUi } from '../../types/offer';
import CopyCodeButton from './CopyCode';
import { ArrowRightIcon, ClockIcon } from './icons';
import { brandTone, discountLabel, expiryLabel, storeInitials } from '../../lib/format';
import { storeLogo } from '../../lib/logos';

interface Props {
  item: GalleryItem;
  ui: GalleryUi;
  siteUrl: string;
  onQuickView: (item: GalleryItem) => void;
}

export default function OfferCard({ item, ui, onQuickView }: Props) {
  const tone = brandTone(item.storeSlug);
  const initials = storeInitials(item.store);
  const logo = storeLogo(item.storeSlug);

  return (
    <article className="offer-card group flex flex-col">
      <button
        type="button"
        className={`brand-block brand-tone-${tone}`}
        onClick={() => onQuickView(item)}
      >
        <span className="sr-only">{ui.quickView}: </span>
        <span className={`pill absolute left-3 top-3 ${item.code ? 'pill-verified' : 'pill-hot'}`}>
          {item.code ? ui.verifiedCode : ui.hotDeal}
        </span>
        <span className="brand-ghost" aria-hidden="true">
          {initials}
        </span>
        <span className="relative flex items-center gap-2">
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
          <span className="min-w-0">
            <span className="brand-name block truncate">{item.store}</span>
            <span className="brand-cat block truncate">{item.tags[0] ?? 'Offer'}</span>
          </span>
        </span>
      </button>

      <div className="flex flex-1 flex-col p-3.5">
        <button
          type="button"
          onClick={() => onQuickView(item)}
          className="line-clamp-2 text-left text-[0.95rem] font-bold leading-snug text-ink transition-colors hover:text-accent-text"
        >
          {item.title}
        </button>

        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted">
          <ClockIcon className="h-3.5 w-3.5" />
          {expiryLabel(item.endDate)}
        </p>

        <p className="mt-2 text-xl font-extrabold tracking-tight text-accent-text">
          {discountLabel(item.title)}
        </p>

        <div className="mt-auto pt-3">
          {item.code ? (
            <div className="flex items-stretch gap-2">
              <span className="code-chip min-w-0 flex-1 justify-start truncate" title={item.code}>
                {item.code}
              </span>
              <CopyCodeButton
                code={item.code}
                ui={ui}
                className="deal-btn w-auto shrink-0 px-3"
                showIcon={false}
              />
            </div>
          ) : (
            <a
              href={item.affiliateUrl}
              target="_blank"
              rel="nofollow sponsored noopener noreferrer"
              className="deal-btn"
            >
              {ui.getDeal}
              <ArrowRightIcon className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
