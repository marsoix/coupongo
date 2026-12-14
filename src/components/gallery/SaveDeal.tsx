import { useEffect, useState } from 'react';
import type { GalleryItem, GalleryUi } from '../../types/offer';
import {
  SAVED_DEALS_EVENT,
  isDealSaved,
  toggleSavedDeal,
  type SavedDeal,
} from '../../lib/saved-deals';
import { BookmarkIcon } from './icons';

interface Props {
  item: GalleryItem;
  ui: GalleryUi;
  className?: string;
}

/** Compact bookmark toggle backed by localStorage (Saved Deals). */
export default function SaveDeal({ item, ui, className = '' }: Props) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(isDealSaved(item.id));
    sync();
    window.addEventListener(SAVED_DEALS_EVENT, sync);
    return () => window.removeEventListener(SAVED_DEALS_EVENT, sync);
  }, [item.id]);

  function toggle() {
    const nowSaved = toggleSavedDeal({
      id: item.id,
      title: item.title,
      store: item.store,
      storeSlug: item.storeSlug,
      code: item.code,
      affiliateUrl: item.affiliateUrl,
      region: item.region,
      endDate: item.endDate,
      storeHref: item.storePage
        ? `/store/${item.storeSlug}/`
        : `/?store=${encodeURIComponent(item.store)}`,
    } satisfies Omit<SavedDeal, 'savedAt'>);
    setSaved(nowSaved);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={`save-btn${saved ? ' is-saved' : ''}${className ? ` ${className}` : ''}`}
      aria-pressed={saved}
      aria-label={saved ? `${ui.savedDeal}: ${item.title}` : `${ui.saveDeal}: ${item.title}`}
      title={saved ? ui.savedDeal : ui.saveDeal}
    >
      <BookmarkIcon className="h-4 w-4" filled={saved} />
    </button>
  );
}
