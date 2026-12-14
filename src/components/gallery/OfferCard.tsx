import type { GalleryItem, GalleryUi } from '../../types/offer';
import CopyCodeButton from './CopyCode';
import SaveDeal from './SaveDeal';
import { ArrowRightIcon, ClockIcon } from './icons';
import { expiryLabel } from '../../lib/format';
import { regionInfo } from '../../lib/region';
import { dealBadge } from '../../lib/titles';

interface Props {
  item: GalleryItem;
  ui: GalleryUi;
  onQuickView: (item: GalleryItem) => void;
}

export default function OfferCard({ item, ui, onQuickView }: Props) {
  const title = item.title;
  const badge = dealBadge(item.title, Boolean(item.code));
  const region = regionInfo(item.region);
  const category = item.tags[0] ?? 'Offer';

  return (
    <article className="deal-row group">
      <div className="deal-badge" aria-hidden="true">
        <span className="deal-badge-value">{badge}</span>
        <span className="deal-badge-region" title={region.name}>
          {region.code === 'Global' ? 'GLOBAL' : region.code}
        </span>
      </div>

      <div className="deal-body">
        <p className="deal-eyebrow">
          <button type="button" className="deal-store" onClick={() => onQuickView(item)}>
            {item.store}
          </button>
          <span aria-hidden="true">·</span>
          <span className="truncate">{category}</span>
        </p>

        <h3 className="deal-title">
          <button type="button" onClick={() => onQuickView(item)} title={title}>
            {title}
          </button>
        </h3>

        <p className="deal-meta">
          <ClockIcon className="h-3 w-3" />
          <span>{expiryLabel(item.endDate)}</span>
          <span aria-hidden="true">·</span>
          <span className={item.code ? 'deal-verified' : 'deal-hot'}>
            {item.code ? ui.verifiedCode : ui.hotDeal}
          </span>
          {item.code && (
            <>
              <span aria-hidden="true">·</span>
              <span className="deal-code" title={item.code}>
                {item.code}
              </span>
            </>
          )}
        </p>
      </div>

      <div className="deal-actions">
        {item.code ? (
          <CopyCodeButton
            code={item.code}
            ui={ui}
            openUrl={item.affiliateUrl}
            className="deal-btn deal-btn-copy"
          />
        ) : (
          <a
            href={item.affiliateUrl}
            target="_blank"
            rel="nofollow sponsored noopener noreferrer"
            className="deal-btn deal-btn-copy"
          >
            {ui.getDeal}
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </a>
        )}
        <SaveDeal item={item} ui={ui} />
      </div>
    </article>
  );
}
