// Vyact — evergreen card library loader (Insights Hub §4, v9.5.3).
//
// The "Learn" stream: 100+ one-time-authored educational cards bundled as a
// static asset (react/src/data/evergreenCards.json). Visuals render from CODE
// (icon / stat / diagram / arc / arrow / compare2 — see CardVisual.tsx), so there
// are no hosted images. For v1 these ship client-side; the spec's DB/admin
// authoring path (content_items format='card') is a later additive step.

import library from '../data/evergreenCards.json';
import { lessonCurrency, setLessonCurrency as setCurrency } from './lessonCurrency';

export type CardTone = 'neutral' | 'positive' | 'constructive';
export type VisualKind = 'stat' | 'icon' | 'diagram' | 'arc' | 'arrow' | 'compare2';

export interface StatRef { big: string; sub?: string }
export interface StackRef { primitive: 'stack'; parts: [string, number][] }
export interface Bar2Ref { primitive: 'bar2'; a: [string, number]; b: [string, number] }
export interface ArcRef { primitive: 'arc'; pct: number; label?: string }
export interface ArrowRef { primitive: 'arrow'; dir: 'up' | 'down'; label?: string }
export interface Compare2Ref { primitive: 'compare2'; a: string; b: string }
export type VisualRef = string | StatRef | StackRef | Bar2Ref | ArcRef | ArrowRef | Compare2Ref;

export interface EvergreenCard {
  id: string;
  format: 'card';
  category: string;
  title: string;
  visual_kind: VisualKind;
  visual_ref: VisualRef;
  body_md: string;
  tags: string[];
  reading_seconds: number;
  tone: CardTone;
  india_relevant: boolean;
  published: boolean;
  /** YouTube short URL, merged in at runtime from content_items.video_url (v9.9.0) — see lib/insightVideos.ts. Absent in the bundled JSON itself. */
  video_url?: string | null;
  /** Portrait infographic image URL, merged in at runtime from content_items.infographic_url (v9.9.1). Absent in the bundled JSON itself. */
  infographic_url?: string | null;
}

const ALL: EvergreenCard[] = (library.cards as EvergreenCard[]).filter(c => c.published);

// v10.149.0 (plan Batch 2 #5; owner: implement option a) — the lessons were written with rupee examples. A household
// in another currency now reads its own symbol and grouping ("₹1.8 lakh" → "$180,000"), and the lessons tagged
// `india` (80C, PPF, HRA, UPI, the tax regimes…) are not offered to it. A rupee household sees them all, unchanged.
// The amounts are illustrations, not conversions: an example keeps its number in the household's currency.
const RUPEE = /₹\s?(\d[\d,]*(?:\.\d+)?)(\s?(?:lakh|lakhs|crore|crores|L|Cr)\b)?/g;

/** Rewrites every rupee amount in `text` in `currency` (whole amounts stay whole). INR is left as written. */
export function localiseMoney(text: string, currency: string): string {
  if (!text || currency === 'INR' || !text.includes('₹')) return text;
  return text.replace(RUPEE, (_m, num: string, unit?: string) => {
    const base = Number(num.replace(/,/g, ''));
    if (!Number.isFinite(base)) return _m;
    const u = (unit ?? '').trim().toLowerCase();
    const value = base * (u.startsWith('l') ? 1e5 : u.startsWith('c') ? 1e7 : 1);
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: Number.isInteger(value) ? 0 : 2 }).format(value);
    } catch { return _m; }
  });
}

function localiseRef(ref: VisualRef, currency: string): VisualRef {
  if (typeof ref === 'string') return localiseMoney(ref, currency);
  const out: Record<string, unknown> = { ...ref };
  for (const [k, v] of Object.entries(out)) {
    if (typeof v === 'string') out[k] = localiseMoney(v, currency);
    else if (Array.isArray(v)) out[k] = v.map(x => (typeof x === 'string' ? localiseMoney(x, currency)
      : Array.isArray(x) ? x.map(y => (typeof y === 'string' ? localiseMoney(y, currency) : y)) : x));
  }
  return out as unknown as VisualRef;
}

export function localiseCard(card: EvergreenCard, currency: string): EvergreenCard {
  if (currency === 'INR') return card;
  return { ...card, title: localiseMoney(card.title, currency), body_md: localiseMoney(card.body_md, currency),
    visual_ref: localiseRef(card.visual_ref, currency) };
}

// The currency is set by the app shell in lib/lessonCurrency (a tiny module); the lessons follow it lazily here.
let builtFor = 'INR';
let LOCAL_CACHE: EvergreenCard[] = ALL;
function local(): EvergreenCard[] {
  const currency = lessonCurrency();
  if (currency !== builtFor) {
    builtFor = currency;
    LOCAL_CACHE = currency === 'INR' ? ALL : ALL.filter(c => !c.tags.includes('india')).map(c => localiseCard(c, currency));
  }
  return LOCAL_CACHE;
}
/** Kept for callers and tests: sets the household currency for lessons. */
export function setLessonCurrency(currency: string): void { setCurrency(currency); }

/** Every published evergreen card for this household, in authored order. */
export function allEvergreenCards(): EvergreenCard[] { return local(); }

/** Distinct categories in authored order (Saving, Debt, …). */
export const EVERGREEN_CATEGORIES: string[] = [...new Set(ALL.map(c => c.category))];
/** The categories this household has lessons in (no empty "India" chip outside rupee households). */
export function evergreenCategories(): string[] { return [...new Set(local().map(c => c.category))]; }

/** Reading-time chip label, e.g. "30s read". */
export function readingChip(seconds: number): string {
  return seconds >= 60 ? `${Math.round(seconds / 60)} min read` : `${seconds}s read`;
}

/** Search + category filter over the library. Empty query/`all` returns the set. */
export function filterEvergreen(query: string, category: string | 'all'): EvergreenCard[] {
  const q = query.trim().toLowerCase();
  return local().filter(c => {
    if (category !== 'all' && c.category !== category) return false;
    if (!q) return true;
    return c.title.toLowerCase().includes(q)
      || c.body_md.toLowerCase().includes(q)
      || c.category.toLowerCase().includes(q)
      || c.tags.some(t => t.toLowerCase().includes(q));
  });
}

/** Contextual surfacing (spec §4): first published card matching any of the tags.
 *  Used by the For You feed's nudge_to_learn cards to deep-link a relevant lesson. */
export function evergreenByTag(tags: string[]): EvergreenCard | undefined {
  return local().find(c => c.tags.some(t => tags.includes(t)));
}

// ── Local favorites ─────────────────────────────────────────────────────────
// Evergreen cards are bundled, not DB rows, so favorites live in localStorage
// (the DB content_favorites table keys on content_item ids — wiring these in is
// part of the deferred admin/DB step). Best-effort; never throws.
const FAV_KEY = 'vyact_evergreen_favs';

export function loadFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    return new Set<string>(raw ? JSON.parse(raw) : []);
  } catch { return new Set(); }
}

export function saveFavorites(ids: Set<string>): void {
  try { localStorage.setItem(FAV_KEY, JSON.stringify([...ids])); } catch { /* fault-ok: device storage is optional (private mode, quota) */ }
}
