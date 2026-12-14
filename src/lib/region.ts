/**
 * Country / region detection for stores and offers.
 *
 * The Awin feed does not ship a structured country field, so the region is
 * derived from the advertiser name (`Acer ES`, `2GO Software DE`,
 * `TAFER Hotels & Resorts (US)`), then from the language of the offer copy and
 * finally from the currency symbol used in the title or description.
 */

export interface RegionInfo {
  code: string;
  name: string;
  /** ISO currency code, empty for Global. */
  currency: string;
  currencySymbol: string;
}

const REGION_LIST: RegionInfo[] = [
  { code: 'Global', name: 'Global', currency: '', currencySymbol: '' },
  { code: 'US', name: 'United States', currency: 'USD', currencySymbol: '$' },
  { code: 'UK', name: 'United Kingdom', currency: 'GBP', currencySymbol: '£' },
  { code: 'CA', name: 'Canada', currency: 'CAD', currencySymbol: 'C$' },
  { code: 'AU', name: 'Australia', currency: 'AUD', currencySymbol: 'A$' },
  { code: 'BR', name: 'Brazil', currency: 'BRL', currencySymbol: 'R$' },
  { code: 'MX', name: 'Mexico', currency: 'MXN', currencySymbol: 'MX$' },
  { code: 'AR', name: 'Argentina', currency: 'ARS', currencySymbol: 'AR$' },
  { code: 'AE', name: 'United Arab Emirates', currency: 'AED', currencySymbol: 'AED' },
  { code: 'EU', name: 'Europe', currency: 'EUR', currencySymbol: '€' },
  { code: 'ES', name: 'Spain', currency: 'EUR', currencySymbol: '€' },
  { code: 'DE', name: 'Germany', currency: 'EUR', currencySymbol: '€' },
  { code: 'FR', name: 'France', currency: 'EUR', currencySymbol: '€' },
  { code: 'IT', name: 'Italy', currency: 'EUR', currencySymbol: '€' },
  { code: 'NL', name: 'Netherlands', currency: 'EUR', currencySymbol: '€' },
  { code: 'BE', name: 'Belgium', currency: 'EUR', currencySymbol: '€' },
  { code: 'AT', name: 'Austria', currency: 'EUR', currencySymbol: '€' },
  { code: 'PT', name: 'Portugal', currency: 'EUR', currencySymbol: '€' },
  { code: 'IE', name: 'Ireland', currency: 'EUR', currencySymbol: '€' },
  { code: 'FI', name: 'Finland', currency: 'EUR', currencySymbol: '€' },
  { code: 'SK', name: 'Slovakia', currency: 'EUR', currencySymbol: '€' },
  { code: 'SI', name: 'Slovenia', currency: 'EUR', currencySymbol: '€' },
  { code: 'LT', name: 'Lithuania', currency: 'EUR', currencySymbol: '€' },
  { code: 'LV', name: 'Latvia', currency: 'EUR', currencySymbol: '€' },
  { code: 'EE', name: 'Estonia', currency: 'EUR', currencySymbol: '€' },
  { code: 'GR', name: 'Greece', currency: 'EUR', currencySymbol: '€' },
  { code: 'HR', name: 'Croatia', currency: 'EUR', currencySymbol: '€' },
  { code: 'CH', name: 'Switzerland', currency: 'CHF', currencySymbol: 'CHF' },
  { code: 'SE', name: 'Sweden', currency: 'SEK', currencySymbol: 'kr' },
  { code: 'DK', name: 'Denmark', currency: 'DKK', currencySymbol: 'kr' },
  { code: 'NO', name: 'Norway', currency: 'NOK', currencySymbol: 'kr' },
  { code: 'PL', name: 'Poland', currency: 'PLN', currencySymbol: 'zł' },
  { code: 'CZ', name: 'Czechia', currency: 'CZK', currencySymbol: 'Kč' },
  { code: 'HU', name: 'Hungary', currency: 'HUF', currencySymbol: 'Ft' },
  { code: 'RO', name: 'Romania', currency: 'RON', currencySymbol: 'lei' },
  { code: 'BG', name: 'Bulgaria', currency: 'BGN', currencySymbol: 'лв' },
];

export const GLOBAL_REGION = REGION_LIST[0];

const REGION_BY_CODE = new Map(REGION_LIST.map((region) => [region.code, region]));

/** Preferred display order: big English-speaking markets first, Global last. */
const REGION_ORDER = [
  'US',
  'UK',
  'ES',
  'DE',
  'FR',
  'IT',
  'NL',
  'CA',
  'AU',
  'BR',
  'MX',
  'AR',
  'AE',
  'EU',
  'BE',
  'AT',
  'CH',
  'PT',
  'IE',
  'PL',
  'SE',
  'DK',
  'FI',
  'NO',
  'CZ',
  'HU',
  'RO',
  'SK',
  'BG',
  'LT',
  'LV',
  'EE',
  'SI',
  'HR',
  'GR',
  'Global',
];

export function regionInfo(code: string | null | undefined): RegionInfo {
  if (!code) return GLOBAL_REGION;
  return REGION_BY_CODE.get(code) ?? GLOBAL_REGION;
}

export function regionSortValue(code: string): number {
  const index = REGION_ORDER.indexOf(code);
  return index === -1 ? REGION_ORDER.length - 1 : index;
}

/** "Spain · EUR €" for titles and descriptions. */
export function regionLabel(code: string, includeCurrency = false): string {
  const region = regionInfo(code);
  if (region.code === 'Global') return 'Global';
  if (!includeCurrency || !region.currency) return region.name;
  return `${region.name} · ${region.currency} ${region.currencySymbol}`.trim();
}

const CODE_ALIASES: Record<string, string> = {
  // United States
  US: 'US',
  USA: 'US',
  'U.S.': 'US',
  'UNITED STATES': 'US',
  AMERICA: 'US',
  'US AND CANADA': 'US',
  'US & CANADA': 'US',
  'USA AND CANADA': 'US',
  // United Kingdom
  UK: 'UK',
  GB: 'UK',
  GBR: 'UK',
  'UNITED KINGDOM': 'UK',
  'GREAT BRITAIN': 'UK',
  'UK AND IE': 'UK',
  'UK & IE': 'UK',
  'UK AND IRELAND': 'UK',
  ENGLAND: 'UK',
  // Canada / Australia / Brazil / Mexico
  CA: 'CA',
  CAN: 'CA',
  CANADA: 'CA',
  AU: 'AU',
  AUS: 'AU',
  AUSTRALIA: 'AU',
  BR: 'BR',
  BRAZIL: 'BR',
  BRASIL: 'BR',
  MX: 'MX',
  MEXICO: 'MX',
  MÉXICO: 'MX',
  AR: 'AR',
  ARGENTINA: 'AR',
  AE: 'AE',
  UAE: 'AE',
  DUBAI: 'AE',
  // Europe
  EU: 'EU',
  EUROPE: 'EU',
  EMEA: 'EU',
  BENELUX: 'EU',
  DACH: 'EU',
  // Spain
  ES: 'ES',
  ESP: 'ES',
  SPAIN: 'ES',
  ESPAÑA: 'ES',
  // Germany
  DE: 'DE',
  DEU: 'DE',
  GERMANY: 'DE',
  DEUTSCHLAND: 'DE',
  // France
  FR: 'FR',
  FRA: 'FR',
  FRANCE: 'FR',
  // Italy
  IT: 'IT',
  ITA: 'IT',
  ITALY: 'IT',
  ITALIA: 'IT',
  // Netherlands
  NL: 'NL',
  NLD: 'NL',
  NETHERLANDS: 'NL',
  NEDERLAND: 'NL',
  // Belgium
  BE: 'BE',
  BEL: 'BE',
  BELGIUM: 'BE',
  BELGIË: 'BE',
  // Austria
  AT: 'AT',
  AUT: 'AT',
  AUSTRIA: 'AT',
  ÖSTERREICH: 'AT',
  // Portugal
  PT: 'PT',
  PRT: 'PT',
  PORTUGAL: 'PT',
  // Ireland
  IE: 'IE',
  IRL: 'IE',
  IRELAND: 'IE',
  // Finland
  FI: 'FI',
  FIN: 'FI',
  FINLAND: 'FI',
  // Switzerland
  CH: 'CH',
  CHE: 'CH',
  SWITZERLAND: 'CH',
  SCHWEIZ: 'CH',
  // Sweden
  SE: 'SE',
  SWE: 'SE',
  SWEDEN: 'SE',
  // Denmark
  DK: 'DK',
  DNK: 'DK',
  DENMARK: 'DK',
  // Norway
  NO: 'NO',
  NOR: 'NO',
  NORWAY: 'NO',
  // Poland
  PL: 'PL',
  POL: 'PL',
  POLAND: 'PL',
  POLSKA: 'PL',
  // Czechia
  CZ: 'CZ',
  CZE: 'CZ',
  CZECHIA: 'CZ',
  'CZECH REPUBLIC': 'CZ',
  // Hungary
  HU: 'HU',
  HUN: 'HU',
  HUNGARY: 'HU',
  // Romania
  RO: 'RO',
  ROU: 'RO',
  ROMANIA: 'RO',
  // Slovakia
  SK: 'SK',
  SVK: 'SK',
  SLOVAKIA: 'SK',
  // Bulgaria
  BG: 'BG',
  BGR: 'BG',
  BULGARIA: 'BG',
  // Baltics / Balkans
  LT: 'LT',
  LITHUANIA: 'LT',
  LV: 'LV',
  LATVIA: 'LV',
  EE: 'EE',
  ESTONIA: 'EE',
  SI: 'SI',
  SLOVENIA: 'SI',
  HR: 'HR',
  CROATIA: 'HR',
  GR: 'GR',
  GRC: 'GR',
  GREECE: 'GR',
  // Rest of world
  GLOBAL: 'Global',
  ROW: 'Global',
  WORLDWIDE: 'Global',
  INTERNATIONAL: 'Global',
};

function regionFromCode(value: string): RegionInfo | null {
  const code = CODE_ALIASES[value.trim().toUpperCase()];
  return code ? regionInfo(code) : null;
}

/**
 * Region encoded in an advertiser name. Only trailing tokens (or a
 * parenthesised code) count, so brands such as "EE Mobile" are not mistaken
 * for the Estonian market.
 */
export function storeRegion(name: string): RegionInfo {
  if (!name) return GLOBAL_REGION;

  const parenthesised = [...name.matchAll(/\(([A-Za-z]{2,4})\)/g)]
    .map((match) => match[1].toUpperCase())
    .reverse();
  for (const code of parenthesised) {
    const region = regionFromCode(code);
    if (region) return region;
  }

  // The market code usually sits before a " - descriptor" suffix.
  const head = name.split(/\s+[-–]\s+/)[0] ?? name;
  const tokens = head
    .toUpperCase()
    .replace(/[()[\]{},]/g, ' ')
    .split(/[^A-Z0-9&.]+/)
    .filter(Boolean);

  for (let size = Math.min(3, tokens.length); size >= 1; size -= 1) {
    const phrase = tokens.slice(-size).join(' ');
    const region = regionFromCode(phrase);
    if (region) return region;
  }

  return GLOBAL_REGION;
}

const LANGUAGE_HINTS: Array<{ code: string; words: string[] }> = [
  {
    code: 'DE',
    words: [
      'rabatt',
      'gutschein',
      'jetzt',
      'entdecken',
      'versandkosten',
      'statt',
      'exklusiv',
      'weihnachts',
      'nur',
      'prozent',
      'für',
      'auf',
      'im shop',
    ],
  },
  {
    code: 'FR',
    words: [
      'réduction',
      'reduction',
      'livraison',
      'gratuit',
      'dès',
      'achetez',
      'code promo',
      'économisez',
      'obtenez',
      'pour',
      'avec',
      'sur toute',
    ],
  },
  {
    code: 'ES',
    words: [
      'descuento',
      'envío',
      'envio',
      'compra',
      'código',
      'codigo',
      'hasta',
      'gratis',
      'rebaja',
      'cupón',
      'cupon',
      'por compras',
    ],
  },
  {
    code: 'PT',
    words: ['desconto', 'frete', 'cupom', 'compras', 'portes grátis', 'aproveite', 'em todo'],
  },
  {
    code: 'IT',
    words: ['sconto', 'spedizione', 'codice', 'acquista', 'gratuito', 'offerta', 'risparmia'],
  },
  {
    code: 'NL',
    words: ['korting', 'verzending', 'gratis', 'bestel', 'aanbieding', 'bespaar', 'nu met'],
  },
  {
    code: 'PL',
    words: ['zniżka', 'znizka', 'dostawa', 'rabat', 'promocja', 'oszczędź', 'oszczedz'],
  },
];

/** Best-effort language hint from the offer copy (used only for global stores). */
export function regionFromLanguage(text: string): string | null {
  if (!text) return null;
  const haystack = ` ${text.toLowerCase()} `;
  let best: { code: string; score: number } | null = null;

  for (const hint of LANGUAGE_HINTS) {
    let score = 0;
    for (const word of hint.words) {
      if (haystack.includes(` ${word}`) || haystack.includes(`${word} `)) score += 1;
    }
    if (score >= 2 && (!best || score > best.score)) best = { code: hint.code, score };
  }

  return best?.code ?? null;
}

/** Currency hint from the offer copy, used as the last fallback. */
export function regionFromCurrency(text: string): string | null {
  if (!text) return null;
  if (/R\$\s?\d/.test(text)) return 'BR';
  if (/£\s?\d/.test(text)) return 'UK';
  if (/CHF\s?\d/i.test(text)) return 'CH';
  if (/zł/.test(text)) return 'PL';
  if (/\d\s?kr\b/.test(text)) return 'SE';
  if (/€\s?\d|\d\s?€/.test(text)) return 'EU';
  if (/\$\s?\d|\d\s?\$/.test(text)) return 'US';
  return null;
}

/**
 * Region for a single offer: the store market when known, otherwise the
 * language/currency of the offer copy.
 */
export function itemRegion(store: string, title = '', description = ''): string {
  const storeMarket = storeRegion(store);
  if (storeMarket.code !== 'Global') return storeMarket.code;

  const text = `${title} ${description}`;
  return regionFromLanguage(text) ?? regionFromCurrency(text) ?? 'Global';
}

const LANGUAGE_DEFAULT_REGION: Record<string, string> = {
  es: 'ES',
  de: 'DE',
  fr: 'FR',
  it: 'IT',
  nl: 'NL',
  pt: 'PT',
  pl: 'PL',
  da: 'DK',
  sv: 'SE',
  fi: 'FI',
  no: 'NO',
  cs: 'CZ',
  hu: 'HU',
  ro: 'RO',
  el: 'GR',
  bg: 'BG',
  hr: 'HR',
  sk: 'SK',
  sl: 'SI',
  lt: 'LT',
  lv: 'LV',
  et: 'EE',
};

export function regionFromLocale(locale: string): string {
  if (!locale) return '';
  const [language, country] = locale.replace('_', '-').split('-');
  if (country) {
    const region = regionFromCode(country);
    if (region && region.code !== 'Global') return region.code;
  }
  return LANGUAGE_DEFAULT_REGION[language?.toLowerCase()] ?? '';
}

const TIMEZONE_HINTS: Array<[string, string]> = [
  ['Europe/Madrid', 'ES'],
  ['Europe/Berlin', 'DE'],
  ['Europe/Vienna', 'AT'],
  ['Europe/Paris', 'FR'],
  ['Europe/Rome', 'IT'],
  ['Europe/Amsterdam', 'NL'],
  ['Europe/Brussels', 'BE'],
  ['Europe/Lisbon', 'PT'],
  ['Europe/Dublin', 'IE'],
  ['Europe/London', 'UK'],
  ['Europe/Zurich', 'CH'],
  ['Europe/Warsaw', 'PL'],
  ['Europe/Stockholm', 'SE'],
  ['Europe/Copenhagen', 'DK'],
  ['Europe/Helsinki', 'FI'],
  ['Europe/Oslo', 'NO'],
  ['Europe/Prague', 'CZ'],
  ['Europe/Budapest', 'HU'],
  ['Europe/Bucharest', 'RO'],
  ['Europe/Sofia', 'BG'],
  ['Europe/Athens', 'GR'],
  ['America/New_York', 'US'],
  ['America/Chicago', 'US'],
  ['America/Denver', 'US'],
  ['America/Los_Angeles', 'US'],
  ['America/Toronto', 'CA'],
  ['America/Vancouver', 'CA'],
  ['America/Sao_Paulo', 'BR'],
  ['America/Mexico_City', 'MX'],
  ['America/Argentina', 'AR'],
  ['Asia/Dubai', 'AE'],
  ['Australia/', 'AU'],
];

export function regionFromTimezone(timezone: string): string {
  if (!timezone) return '';
  const hint = TIMEZONE_HINTS.find(([prefix]) => timezone.startsWith(prefix));
  return hint?.[1] ?? '';
}

/** Initial region for a first visit: browser language first, then timezone. */
export function detectBrowserRegion(): string {
  if (typeof navigator === 'undefined') return '';
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const locale of languages) {
    const region = regionFromLocale(locale);
    if (region) return region;
  }
  try {
    return regionFromTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return '';
  }
}

/** All region codes defined by the site, in display order. */
export function regionCodes(): string[] {
  return REGION_LIST.map((region) => region.code);
}
