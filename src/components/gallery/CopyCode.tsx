import { useEffect, useRef, useState } from 'react';
import type { GalleryUi } from '../../types/offer';
import { CheckIcon, CopyIcon } from './icons';

interface Props {
  code: string;
  ui: GalleryUi;
  className?: string;
  showIcon?: boolean;
}

/** One-click promo-code copy with an accessible "Copied" confirmation. */
export default function CopyCodeButton({ code, ui, className = 'btn', showIcon = true }: Props) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard API can be denied in some browsers or insecure contexts; fall back
      // to a hidden textarea so the code can still be copied in one click.
      try {
        const area = document.createElement('textarea');
        area.value = code;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.top = '-9999px';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      } catch {
        return;
      }
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2200);
  }

  return (
    <button type="button" onClick={copy} className={className} aria-live="polite">
      {showIcon && (copied ? <CheckIcon className="h-3.5 w-3.5" /> : <CopyIcon className="h-3.5 w-3.5" />)}
      {copied ? ui.copied : ui.copyCode}
    </button>
  );
}
