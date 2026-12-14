import { truncate } from './format';

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function tidy(value: string): string {
  return decodeEntities(value)
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .trim();
}

/**
 * Feed titles are occasionally truncated ("XMAS Deal:") or generic ("Deal").
 * Repair them with the real offer description when one exists, and strip
 * dangling separators and repeated words.
 */
export function cleanOfferTitle(title: string, description = '', store = ''): string {
  const raw = tidy(title ?? '');
  const detail = tidy(description ?? '');
  const dangling = /[:;|–-]\s*$/.test(raw);

  let cleaned = raw.replace(/[\s:;|–-]+$/, '').trim();

  if (!cleaned) {
    cleaned = detail ? truncate(detail, 120) : store ? `${store} deal` : 'Offer';
  } else if (dangling && detail && !detail.toLowerCase().includes(cleaned.toLowerCase())) {
    cleaned = `${cleaned}: ${truncate(detail, 110)}`;
  } else if (/^(deal|deals|offer|offers|promo|promotion|sale|voucher)$/i.test(cleaned) && detail) {
    cleaned = truncate(detail, 120);
  }

  // "Deal: Deal" / "Offer - Offer" and adjacent duplicated words.
  cleaned = cleaned
    .replace(/\b(deal|deals|offer|offers)\s*[:\-–]\s*\1\b/gi, '$1')
    .replace(/\b(\w+)(\s+\1\b)+/gi, '$1')
    .replace(/[\s:;|–-]+$/, '')
    .trim();

  return cleaned || (store ? `${store} deal` : 'Offer');
}

/**
 * Short value badge for the compact list: "-20%", "20% OFF",
 * "FREE SHIPPING", "VERIFIED DEAL"…
 */
export function dealBadge(title: string, hasCode = false): string {
  const text = tidy(title ?? '');

  const bogo = text.match(/buy\s+one,?\s+get\s+one(?:\s+(\d+%\s*off))?/i);
  if (bogo) return bogo[1] ? `BOGO ${bogo[1].toUpperCase()}` : 'BOGO';

  const upTo = text.match(/(?:up to|bis zu|hasta|jusqu'à|fino a)\s*(\d{1,3})\s*%/i);
  const percent = text.match(/(\d{1,3})\s*%/);
  if (upTo) return `UP TO ${upTo[1]}% OFF`;
  if (percent) return `${percent[1]}% OFF`;

  const moneyOff = text.match(/([$€£])\s?(\d+(?:[.,]\d+)?)\s*(?:off|de descuento|rabatt|de réduction|di sconto)/i);
  if (moneyOff) return `${moneyOff[1]}${moneyOff[2]} OFF`;

  if (/free\s+(?:shipping|delivery|entrega|livraison)/i.test(text)) return 'FREE SHIP';

  const forPrice = text.match(/(\d+)\s*for\s*(\d+)/i);
  if (forPrice) return `${forPrice[1]} FOR ${forPrice[2]}`;

  const save = text.match(/save\s+([$€£]?\d+%?)/i);
  if (save) return `SAVE ${save[1].toUpperCase()}`;

  return hasCode ? 'VERIFIED DEAL' : 'HOT DEAL';
}
