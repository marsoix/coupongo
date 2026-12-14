import { useEffect, useMemo, useState } from 'react';
import type { GalleryUi } from '../../types/offer';
import { detectBrowserRegion, regionInfo } from '../../lib/region';
import { readStoredRegion, REGION_EVENT } from '../../lib/saved-deals';
import { cleanOfferTitle } from '../../lib/titles';
import CopyCodeButton from './CopyCode';

export interface FeaturedCandidate {
  id: string;
  title: string;
  store: string;
  storeSlug: string;
  /** Store page when one exists, otherwise the filtered deals URL. */
  storeHref: string;
  region: string;
  badge: string;
  expiry: string;
  affiliateUrl: string;
  code: string | null;
}

interface Props {
  candidates: FeaturedCandidate[];
  defaultCandidate: FeaturedCandidate;
  ui: GalleryUi;
  eyebrow: string;
  cta: string;
  secondary: string;
}

const EURO_MARKETS = ['ES', 'DE', 'FR', 'IT', 'NL', 'BE', 'AT', 'PT', 'IE', 'FI'];

/** Featured banner that follows the selected country/region. */
export default function FeaturedDeal({ candidates, defaultCandidate, ui, eyebrow, cta, secondary }: Props) {
  const [region, setRegion] = useState('');

  useEffect(() => {
    const stored = readStoredRegion();
    setRegion(stored !== null ? stored : detectBrowserRegion());
    const onChange = (event: Event) => setRegion((event as CustomEvent<string>).detail ?? '');
    window.addEventListener(REGION_EVENT, onChange);
    return () => window.removeEventListener(REGION_EVENT, onChange);
  }, []);

  const candidate = useMemo(() => {
    if (!region) return defaultCandidate;
    const exact = candidates.find((item) => item.region === region);
    if (exact) return exact;
    if (EURO_MARKETS.includes(region)) {
      const europe = candidates.find((item) => item.region === 'EU');
      if (europe) return europe;
    }
    return defaultCandidate;
  }, [candidates, defaultCandidate, region]);

  const market = regionInfo(candidate.region);
  const title = cleanOfferTitle(candidate.title, '', candidate.store);

  return (
    <section className="deal-banner" aria-label="Featured deal">
      <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.5fr_0.5fr] lg:items-center">
        <div>
          <span className="banner-pill">
            {eyebrow}
            {market.code !== 'Global' ? ` · ${market.name}` : ''}
          </span>
          <h2 className="banner-title mt-3 max-w-3xl">{title}</h2>
          <p className="banner-sub mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{candidate.store}</span>
            <span aria-hidden="true">·</span>
            <span>{candidate.badge}</span>
            <span aria-hidden="true">·</span>
            <span>{candidate.expiry}</span>
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {candidate.code ? (
              <CopyCodeButton
                code={candidate.code}
                ui={ui}
                openUrl={candidate.affiliateUrl}
                className="btn btn-white"
              />
            ) : (
              <a
                href={candidate.affiliateUrl}
                target="_blank"
                rel="nofollow sponsored noopener noreferrer"
                className="btn btn-white"
              >
                {cta}
                <span aria-hidden="true">→</span>
              </a>
            )}
            <a
              href={candidate.storeHref}
              className="btn border-white/40 bg-white/10 text-white hover:border-white hover:bg-white/20 hover:text-white"
            >
              {secondary}
            </a>
          </div>
        </div>

        <div className="hidden justify-end lg:flex" aria-hidden="true">
          <div className="flex h-36 w-36 rotate-[-6deg] flex-col items-center justify-center rounded-2xl border border-white/25 bg-white/10 p-3 text-center backdrop-blur-sm">
            <span className="text-xl font-extrabold leading-tight">{candidate.badge}</span>
            <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-white/80">
              {market.code === 'Global' ? 'Global' : market.code} · {market.currency || 'Offers'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
