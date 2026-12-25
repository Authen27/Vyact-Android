// Vyact v10.144.0 (owner, 23 Nov 2026) — Pip corrects or deletes an entry already recorded.
//
// "That 4,500 at DMart yesterday was groceries, not shopping", "I typed 1200 for chai, it was 120", "delete the
// duplicate Swiggy order". The entry is found HERE, in the app, from the person's words: an entry's description is
// the household's own text and never goes to the model. The chat shows a card (components/chat/ActionCard,
// EntryProposal) with the entry, the change from what to what, and — when more than one entry fits — a choice.
// Nothing is written until the person confirms, and a delete asks a second time, as the form does.
//
// Only a plain expense or income changes on the card. A split, a loan payment, a transfer, an investment or an
// entry paid from several accounts has its own form (other rows move with it), and the card opens that form.
import type { Transaction } from '../types';
import type { ProposedAction, ResolveResult } from './askVyactResponses';
import type { IntentResult } from './askVyactIntents';
import type { AssistantContext } from './askVyactBackend';
import { amountIsStated, matchAccountId, matchCategory, normalise, parseDateEntity, resolveCategoryId, resolveDayWindow, resolvePeriod } from './askVyactParser';
import { fmt, nowMonthKey, wallClock } from './format';
import { getCat, INCOME_CATEGORIES } from '../constants';
import { matchesCategory } from './txnListTotals';

export type EntryAction = Extract<ProposedAction, { kind: 'entry' }>;
export type EntryChanges = NonNullable<EntryAction['changes']>;

/** At most this many entries are offered to choose from. */
export const MAX_ENTRY_CANDIDATES = 4;
/** With no day named, entries from the last this-many days are searched. */
const SEARCH_DAYS = 90;

const DELETE_WORDS = /\b(delete|remove|erase|get rid of|undo|cancel (?:that|it|the) entry|take (?:it|that) (?:off|out))\b/;
const DUPLICATE_WORDS = /\b(duplicate|duplicated|twice|double|two of)\b/;
const LAST_ONE = /\b(last|latest|recent|just)\b.*\b(entry|one|transaction|expense|thing|added|recorded|logged|entered)\b|\b(undo|delete|remove) (that|it|this)\b|\byou (just )?(recorded|added|saved|logged)\b|\bnot today\b/;
/** Entries added this recently count as "the one just recorded" when a correction names nothing else. */
const JUST_NOW_MS = 24 * 60 * 60 * 1000;

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_WORDS = new Set(['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october',
  'november', 'december', 'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec']);
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayMonth = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTH_ABBR[Number(iso.slice(5, 7)) - 1] ?? ''}`.trim();
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * A day the person named for an entry, as `YYYY-MM-DD`: what parseDateEntity reads ("yesterday", "15-Sep-26"),
 * plus "the 3rd", "20 Nov" / "Nov 20" and a weekday ("Friday", "last Friday": the latest one, today included).
 * Never in the future: an entry already happened. A named day that is still ahead this month is last month's.
 */
export function entryDay(raw: unknown, now: Date): string | null {
  if (typeof raw !== 'string') return null;
  // v10.144.0 (owner, 23 Nov): "Saturday - 21st Nov" names one day twice; read each part, the most exact first.
  const parts = raw.split(/\s*(?:[-–,]|\bon\b)\s*/).map(p => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    for (const part of [...parts].sort((a, b) => b.length - a.length)) {
      const found = oneDay(part, now);
      if (found) return found;
    }
  }
  return oneDay(raw, now);
}

function oneDay(raw: string, now: Date): string | null {
  const text = raw.trim().toLowerCase().replace(/^(on|dated|from)\s+/, '').replace(/^(last|this)\s+(?=[a-z]+day$)/, '');
  if (!text) return null;
  const exact = parseDateEntity(text, now);
  if (exact) return exact;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekday = WEEKDAYS.findIndex(w => text === w || text === w.slice(0, 3));
  if (weekday >= 0) {
    return isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() - weekday + 7) % 7)));
  }
  const inMonth = (y: number, m: number, d: number): Date | null => {
    const at = new Date(y, m, d);
    return at.getMonth() === ((m % 12) + 12) % 12 && at.getDate() === d ? at : null;
  };
  const ordinal = /^(?:the\s+)?([1-9]|[12]\d|3[01])(?:st|nd|rd|th)?$/.exec(text);
  if (ordinal) {
    const d = Number(ordinal[1]);
    const thisMonth = inMonth(today.getFullYear(), today.getMonth(), d);
    if (thisMonth && thisMonth <= today) return isoDay(thisMonth);
    const lastMonth = inMonth(today.getFullYear(), today.getMonth() - 1, d);
    return lastMonth ? isoDay(lastMonth) : null;
  }
  const dm = /^(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]{3,})$/.exec(text) ?? /^([a-z]{3,})\s+(\d{1,2})(?:st|nd|rd|th)?$/.exec(text);
  if (dm) {
    const [dayText, monthText] = /^\d/.test(dm[1]) ? [dm[1], dm[2]] : [dm[2], dm[1]];
    const month = MONTH_ABBR.findIndex(m => m.toLowerCase() === monthText.slice(0, 3));
    if (month < 0) return null;
    const thisYear = inMonth(today.getFullYear(), month, Number(dayText));
    if (thisYear && thisYear <= today) return isoDay(thisYear);
    const lastYear = inMonth(today.getFullYear() - 1, month, Number(dayText));
    return lastYear ? isoDay(lastYear) : null;
  }
  return null;
}

/** Why an entry is changed in its own form rather than on Pip's card; null when the card can change it. */
export function entryLock(t: Transaction): { reason: string; opens: 'split' | 'loan' | 'form' } | null {
  if (t.emiSplit || t.category === 'loan_emi') return { reason: 'a loan payment', opens: 'loan' };
  if (t.split) return { reason: 'a split', opens: 'split' };
  if (t.type === 'transfer' || /__tg:/.test(t.note ?? '')) return { reason: 'a transfer between your accounts', opens: 'form' };
  if (t.type === 'investment') return { reason: 'an investment', opens: 'form' };
  if (t.accountSplits && t.accountSplits.length > 1) return { reason: 'paid from more than one account', opens: 'form' };
  if (t.type !== 'expense' && t.type !== 'income') return { reason: 'a special entry', opens: 'form' };
  return null;
}

/** The entry's name as the person knows it: its description, else its category. */
export function entryName(t: Transaction): string {
  return t.description?.trim() || getCat(t.category).label;
}

// Words that say what to do, never which entry: dropped before matching a description.
const NAME_STOP = new Set([
  'the', 'and', 'for', 'from', 'that', 'this', 'with', 'was', 'were', 'not', 'but', 'its', 'it', 'one', 'entry', 'entries',
  'transaction', 'transactions', 'expense', 'expenses', 'income', 'payment', 'order', 'bill', 'last', 'latest', 'recent',
  'duplicate', 'duplicated', 'twice', 'double', 'paid', 'spent', 'delete', 'remove', 'erase', 'undo', 'change', 'edit',
  'fix', 'correct', 'wrong', 'typo', 'mistake', 'should', 'have', 'been', 'actually', 'instead', 'typed', 'entered',
  'added', 'recorded', 'logged', 'put', 'amount', 'category', 'date', 'account', 'card', 'today', 'yesterday', 'my',
  'please', 'can', 'you', 'just', 'there', 'are', 'two', 'same', 'into', 'onto', 'move', 'make',
]);

function nameWords(text: string): string[] {
  return [...new Set(normalise(text).split(/[^a-z0-9]+/)
    .filter(w => w.length >= 3 && !/^\d+$/.test(w) && !NAME_STOP.has(w) && !WEEKDAYS.includes(w)
      && !MONTH_WORDS.has(w))
    .map(w => (w.length > 4 ? w.replace(/s$/, '') : w)))];
}

function nameMatches(t: Transaction, words: readonly string[]): boolean {
  const hay = normalise(`${t.description ?? ''} ${(t.note ?? '').replace(/__tg:\S+/g, '')}`);
  return words.some(w => hay.includes(w));
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.005;
const dayGap = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;
const newestFirst = (a: Transaction, b: Transaction) =>
  b.date.localeCompare(a.date) || String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''));

/** Two entries that look like one recorded twice: same amount and name, within three days. Later one first. */
function duplicatePair(found: readonly Transaction[]): [Transaction, Transaction] | null {
  for (let i = 0; i < found.length; i++) {
    for (let j = i + 1; j < found.length; j++) {
      const a = found[i], b = found[j];
      if (!near(a.amount, b.amount) || dayGap(a.date, b.date) > 3) continue;
      if (normalise(entryName(a)) !== normalise(entryName(b))) continue;
      const aLater = String(a.created_at ?? a.date) >= String(b.created_at ?? b.date);
      return aLater ? [a, b] : [b, a];
    }
  }
  return null;
}

/** What the entry should become. Each value is checked: an amount must be in the person's own words. */
function changesOf(e: IntentResult['entities'], ctx: AssistantContext, now: Date, stated: (n: unknown) => number | undefined): EntryChanges {
  const c: EntryChanges = {};
  const amount = stated(e.newAmount);
  if (amount) c.amount = round2(amount);
  const category = typeof e.newCategory === 'string' ? resolveCategoryId(e.newCategory) : undefined;
  if (category && category !== 'loan_emi') c.category = category;
  const date = entryDay(e.newDate, now);
  if (date) c.date = date;
  const live = (ctx.accounts ?? []).filter(a => !a.isArchived && a.kind !== 'loan');
  const accountId = typeof e.newAccount === 'string' ? matchAccountId(e.newAccount, live) : null;
  if (accountId) c.accountId = accountId;
  const name = typeof e.newName === 'string' ? e.newName.trim().slice(0, 80) : '';
  if (name) c.description = name;
  return c;
}

/** act.entry: find the entry the person means and propose the change (or the delete) on a card. */
export function resolveEntryChange(intent: IntentResult, ctx: AssistantContext): ResolveResult {
  const e = intent.entities;
  const text = normalise(String(e.text ?? ''));
  const earlier = normalise(String(e.earlier ?? ''));
  // The model may send an amount as text ("1,200"); either way it must be in the person's own words.
  const stated = (raw: unknown): number | undefined => {
    const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.replace(/,/g, '')) : NaN;
    return Number.isFinite(n) && n > 0 && (amountIsStated(text, n) || amountIsStated(earlier, n)) ? n : undefined;
  };
  const now = wallClock(ctx.tz);
  const mode: 'edit' | 'delete' = e.entryAction === 'delete' || (e.entryAction !== 'edit' && DELETE_WORDS.test(text)) ? 'delete' : 'edit';
  const changes = mode === 'edit' ? changesOf(e, ctx, now, stated) : {};

  // The entry as it stands now.
  const amount = stated(e.amount);
  const dateText = typeof e.date === 'string' ? e.date : typeof e.period === 'string' ? e.period : undefined;
  const day = entryDay(dateText, now);
  const span = day ? null : resolveDayWindow(dateText, now);
  const category = typeof e.category === 'string' ? resolveCategoryId(e.category) : undefined;
  const accountId = typeof e.account === 'string' ? matchAccountId(e.account, ctx.accounts ?? []) : null;
  const merchant = typeof e.merchant === 'string' ? e.merchant.trim() : '';
  const words = nameWords(merchant);
  const since = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - SEARCH_DAYS));
  const pool = ctx.transactions;

  let found: Transaction[];
  if (!words.length && amount == null && !category && !day && !span && !accountId) {
    // "Delete the last entry", "undo that": the one added most recently. v10.144.0 (owner, 23 Nov): a correction
    // that names nothing ("the payment was on 21st Nov, not today") is about what was just recorded — the entry the
    // person named a turn earlier, else the one added last — but only one added in the last day. Otherwise, ask which.
    const byNewest = [...pool].sort((a, b) => String(b.created_at ?? b.date).localeCompare(String(a.created_at ?? a.date)));
    const recent = byNewest.filter(t => t.created_at && Date.now() - Date.parse(t.created_at) < JUST_NOW_MS);
    const named = nameWords(earlier);
    const fromEarlier = named.length ? recent.find(t => nameMatches(t, named)) : undefined;
    const pick = fromEarlier ?? (LAST_ONE.test(text) ? byNewest[0] : Object.keys(changes).length ? recent[0] : undefined);
    if (!pick) {
      return { kind: 'capture', outcome: 'needs_detail', vars: { question:
        `Which entry should I ${mode === 'delete' ? 'delete' : 'change'}? Tell me the shop or the amount, like "the 450 Swiggy order on Friday".` } };
    }
    found = [pick];
  } else {
    const fits = (t: Transaction, strict: { amount: boolean; category: boolean; account: boolean }) =>
      (day ? dayGap(t.date, day) <= 1 : span ? t.date >= span.start && t.date <= span.end : t.date >= since)
      && (!words.length || nameMatches(t, words))
      && (!strict.amount || amount == null || near(t.amount, amount))
      && (!strict.category || !category || t.category === category)
      && (!strict.account || !accountId || t.accountId === accountId || t.toAccountId === accountId);
    // A wrong detail in how the entry was described (the category it should have, the amount it should be) must
    // not hide it: loosen what can be mistaken, never the name or the day.
    found = pool.filter(t => fits(t, { amount: true, category: true, account: true }));
    if (!found.length) found = pool.filter(t => fits(t, { amount: true, category: false, account: false }));
    if (!found.length && (words.length || day || span)) found = pool.filter(t => fits(t, { amount: false, category: false, account: false }));
    found.sort(newestFirst);
  }

  if (!found.length) {
    const what = merchant ? `a ${merchant} entry` : amount != null ? `an entry of ${fmt(amount, ctx.baseCurrency)}` : 'that entry';
    const when = day ? ` on ${dayMonth(day)}` : span ? ` ${span.label}` : ` in the last ${SEARCH_DAYS} days`;
    return { kind: 'capture', outcome: 'needs_detail', vars: { question:
      `I couldn't find ${what}${when}. Tell me the shop, the amount or the day it was recorded.` } };
  }

  let duplicate = false;
  if (mode === 'delete' && DUPLICATE_WORDS.test(text)) {
    const pair = duplicatePair(found);
    if (pair) { found = pair; duplicate = true; }
  }
  const candidates = found.slice(0, MAX_ENTRY_CANDIDATES).map(t => t.id);
  const action: ProposedAction = {
    kind: 'entry', mode, candidates,
    ...(Object.keys(changes).length ? { changes } : {}),
    ...(duplicate ? { duplicate: true } : {}),
    ...(found.length > candidates.length ? { more: found.length - candidates.length } : {}),
  };
  const first = found[0];
  return { kind: 'capture', outcome: 'proposed', action, vars: { amount: fmt(first.amount, first.currency || ctx.baseCurrency) } };
}

/** The deterministic sentence above an entry card. Names the entry; never written by the model. */
export function entryAcknowledgement(action: EntryAction, ctx: AssistantContext): string {
  const rows = action.candidates.map(id => ctx.transactions.find(t => t.id === id)).filter((t): t is Transaction => !!t);
  const first = rows[0];
  const deleteTail = 'Check it below. Nothing is deleted until you confirm.';
  const editTail = 'Check it below and tap Save. Nothing changes until you do.';
  if (!first) return 'That entry is no longer in your records, so there is nothing to change.';
  const what = `${entryName(first)} (${fmt(first.amount, first.currency || ctx.baseCurrency)}, ${dayMonth(first.date)})`;
  if (action.duplicate) return `These two look like the same entry: ${what}. I've picked the one added later to delete. ${deleteTail}`;
  if (rows.length > 1) {
    const more = action.more ? ` The latest ${rows.length} are below; tell me the day or amount to narrow it down.` : '';
    return `I found ${rows.length + (action.more ?? 0)} entries that could be it. Pick the right one below.${more} ${action.mode === 'delete' ? deleteTail : editTail}`;
  }
  const lock = entryLock(first);
  if (lock) return `${what} is ${lock.reason}, so it's changed in its own form. Open it below.`;
  if (action.mode === 'delete') return `Here's ${what} to delete. ${deleteTail}`;
  return action.changes
    ? `Here's ${what} with your change. ${editTail}`
    : `Here's ${what}. Change what's wrong below and tap Save. Nothing changes until you do.`;
}

// ── v10.144.0 (owner, 23 Nov 2026) — "show the most recent transaction", "current month transactions", "where did I
// spend on utilities and when?", "where is the Jio bill recorded?": the ENTRIES, each with its day, name, amount and
// account, written here. A category total cannot answer "when" or "which account", and the model, given only totals,
// invented a date. Entry names are the household's own text and never go to the model.
// v10.150.1 (owner's 11 Dec chat): "show me all loan payments this month" and "what were the loan payments" got a total.
// "List", "show me all/each/every" and "what were the … payments" ask to see the entries too.
const LIST_WORDS = /\b(transactions?|entries|entry|recorded|logged)\b|\bwhen\b|\b(which|what) (account|card)\b|\b(most recent|latest|last \d+)\b|\blist\b|\bshow (me )?(all|each|every)\b|\bwhat were (the|my) ([a-z]+ ){0,2}payments\b/;
const NOT_A_LIST = /\b(breakdown|by category|categories|compare|compared|why|usual|budget|how much|total)\b/;
const RECENT_WORDS = /\b(most recent|latest|recently|last (one|entry|transaction|\d+))\b/;
/** Lines in a list before "…and N more". */
const LIST_MAX = 10;
const LIST_DAYS = 60;

/** True when the question asks to SEE entries (their days, names, accounts), not a total. */
export function wantsEntryList(text: string): boolean {
  const t = normalise(text);
  if (!LIST_WORDS.test(t)) return false;
  // "How much … and when?" still wants the entries; "how much in total this month" does not.
  return !NOT_A_LIST.test(t) || /\b(when|which account|what account|recorded|transactions|entries)\b/.test(t);
}

/** The entries a question asks to see, newest first, as a reply. Null when the household has no entries at all. */
export function entryListReply(e: IntentResult['entities'], ctx: AssistantContext, utterance: string): string | null {
  if (!ctx.transactions.length) return null;
  const text = normalise(utterance);
  const now = wallClock(ctx.tz);
  const base = ctx.baseCurrency;
  // v10.145.0: the category the words name when the model gave none ("utilities entries with dates"); never an income one.
  const inWords = matchCategory(text);
  const category = (typeof e.category === 'string' ? resolveCategoryId(e.category) : undefined)
    ?? (inWords && !INCOME_CATEGORIES.some(c => c.id === inWords) ? inWords : undefined);
  const merchant = typeof e.merchant === 'string' ? e.merchant.trim() : '';
  const words = nameWords(merchant);
  const stated = typeof e.period === 'string' ? e.period : typeof e.date === 'string' ? e.date : undefined;
  const day = entryDay(stated, now);
  const span = day ? null : resolveDayWindow(stated, now);
  const month = day || span || !stated ? null : resolvePeriod(stated, now);
  const filtered = !!(category || words.length);
  const recent = RECENT_WORDS.test(text) && !day && !span && !month && !filtered && !/\b(this|current) month\b/.test(text);
  const accountOf = (t: Transaction) => {
    const name = (id?: string) => (id ? (ctx.accounts ?? []).find(a => a.id === id)?.name : undefined);
    if (t.type === 'transfer') { const from = name(t.accountId), to = name(t.toAccountId); return from && to ? `${from} → ${to}` : from ?? to; }
    return name(t.type === 'income' ? t.toAccountId : t.accountId) ?? name(t.accountId) ?? name(t.toAccountId);
  };

  let rows: Transaction[];
  let when: string;
  if (recent) {
    rows = [...ctx.transactions].sort((a, b) => String(b.created_at ?? b.date).localeCompare(String(a.created_at ?? a.date)));
    when = 'recorded most recently';
  } else {
    let start: string, end: string;
    if (day) { start = end = day; when = `on ${dayMonth(day)}`; }
    else if (span) { start = span.start; end = span.end; when = span.label; }
    else if (month) { start = `${month.monthKey}-01`; end = `${month.monthKey}-31`; when = month.isCurrent ? 'this month' : `in ${month.label}`; }
    else if (filtered && !/\b(this|current) month\b/.test(text)) {
      start = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - LIST_DAYS)); end = isoDay(now); when = `in the last ${LIST_DAYS} days`;
    } else { const key = nowMonthKey(ctx.tz); start = `${key}-01`; end = `${key}-31`; when = 'this month'; }
    rows = ctx.transactions
      // v10.150.1 — the category as the Transactions page reads it: "Loan payment" lists each payment's principal
      // too, so the list adds up to the same figure as the spending total (they disagreed by the principal).
      .filter(t => t.date >= start && t.date <= end && (!category || matchesCategory(t, category)) && (!words.length || nameMatches(t, words)))
      .sort(newestFirst);
  }
  const what = category ? `${getCat(category).label} ` : merchant ? `${merchant} ` : '';
  if (!rows.length) return `There are no ${what}entries ${when}.`;
  // v10.150.1 — a loan payment is ONE line: its interest and principal legs (same operation) together, as paid.
  type Item = { date: string; name: string; amount: number; currency: string; income: boolean; note?: string; t: Transaction };
  const items: Item[] = [];
  const byOp = new Map<string, Item>();
  for (const t of rows) {
    const op = t.emiSplit?.operation_id;
    const amount = t.amount;
    if (op && category === 'loan_emi') {
      const seen = byOp.get(op);
      if (seen) { seen.amount = Math.round((seen.amount + amount) * 100) / 100; if (t.type === 'expense') { seen.name = entryName(t); seen.t = t; } continue; }
      const split = t.emiSplit!;
      const item: Item = { date: t.date, name: entryName(t).replace(/\s*-\s*principal$/i, ''), amount, currency: t.currency || base, income: false, t,
        note: split.interest > 0 && split.principal > 0 ? `${fmt(split.interest, t.currency || base)} interest + ${fmt(split.principal, t.currency || base)} principal` : undefined };
      byOp.set(op, item); items.push(item);
    } else {
      items.push({ date: t.date, name: entryName(t), amount, currency: t.currency || base, income: t.type === 'income', t });
    }
  }
  const loanList = category === 'loan_emi';
  const noun = loanList ? (items.length === 1 ? 'payment' : 'payments') : (items.length === 1 ? 'entry' : 'entries');
  const shown = items.slice(0, recent ? 5 : LIST_MAX);
  const head = recent ? `Here are the ${shown.length} entries ${when}, newest first:`
    : items.length === 1 ? `Here's your one ${loanList ? 'loan payment' : `${what}entry`} ${when}:`
    : items.length > shown.length ? `Here are the latest ${shown.length} of your ${items.length} ${loanList ? 'loan ' : what}${noun} ${when}:`
    : `Here are your ${items.length} ${loanList ? 'loan ' : what}${noun} ${when}, newest first:`;
  const lines = shown.map(i => {
    const where = loanList && i.t.type === 'transfer' ? undefined : accountOf(i.t);
    return `• ${dayMonth(i.date)} · ${i.name} · ${i.income ? '+' : ''}${fmt(i.amount, i.currency)}${i.note ? ` (${i.note})` : ''}${where ? ` · ${where}` : ''}`;
  });
  const out = [head, ...lines];
  if (!recent && items.length > shown.length) out.push(`…and ${items.length - shown.length} more on the Transactions page.`);
  if (filtered && items.length > 1 && (loanList || rows.every(t => t.type === 'expense'))) {
    out.push(`Together: ${fmt(Math.round(items.reduce((s, i) => s + i.amount, 0) * 100) / 100, base)}.`);
  }
  return out.join('\n');
}
