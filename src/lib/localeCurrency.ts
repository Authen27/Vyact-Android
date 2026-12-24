// v10.153.0 (owner decision 19 Dec 2026) — a new household's currency is guessed from the device, never fixed at
// USD: the region in the browser's languages ("nl-NL" → EUR), else the time zone ("Europe/Amsterdam" → EUR). Only a
// currency the app supports is returned; anything else falls back to USD. The person can always change it.
import { CURRENCIES } from '../constants';

const EURO_REGIONS = ['AT', 'BE', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES'];
const REGION_CURRENCY: Record<string, string> = {
  ...Object.fromEntries(EURO_REGIONS.map(r => [r, 'EUR'])),
  IN: 'INR', GB: 'GBP', US: 'USD', AU: 'AUD', CA: 'CAD', SG: 'SGD', AE: 'AED', NZ: 'NZD', CH: 'CHF', JP: 'JPY',
  SE: 'SEK', NO: 'NOK', DK: 'DKK', ZA: 'ZAR', HK: 'HKD', MY: 'MYR', PH: 'PHP', ID: 'IDR', SA: 'SAR', QA: 'QAR',
};
const EURO_ZONES = ['Amsterdam', 'Berlin', 'Paris', 'Madrid', 'Rome', 'Brussels', 'Vienna', 'Dublin', 'Lisbon', 'Helsinki',
  'Athens', 'Luxembourg', 'Bratislava', 'Ljubljana', 'Tallinn', 'Riga', 'Vilnius', 'Valletta', 'Zagreb', 'Nicosia'];
const ZONE_CURRENCY: [RegExp, string][] = [
  [new RegExp(`^Europe/(${EURO_ZONES.join('|')})$`), 'EUR'],
  [/^Asia\/(Kolkata|Calcutta)$/, 'INR'], [/^Europe\/London$/, 'GBP'], [/^Australia\//, 'AUD'],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina)$/, 'CAD'], [/^Asia\/Singapore$/, 'SGD'],
  [/^Asia\/Dubai$/, 'AED'], [/^Pacific\/Auckland$/, 'NZD'], [/^Europe\/Zurich$/, 'CHF'], [/^Asia\/Tokyo$/, 'JPY'],
];

const supported = (code: string | undefined): code is string => !!code && code in CURRENCIES;

/** The device's likely currency; USD when nothing points elsewhere. */
export function guessCurrency(languages: readonly string[] = typeof navigator !== 'undefined' ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : [],
  timeZone: string | undefined = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* fault-ok: no Intl time zone; the languages decide */ return undefined; } })()): string {
  for (const lang of languages) {
    const region = lang?.split(/[-_]/)[1]?.toUpperCase();
    const code = region ? REGION_CURRENCY[region] : undefined;
    // "en-US" is the default of many devices everywhere; let the time zone speak first when the only hint is US.
    if (supported(code) && code !== 'USD') return code;
  }
  for (const [zone, code] of ZONE_CURRENCY) if (timeZone && zone.test(timeZone) && supported(code)) return code;
  return 'USD';
}
