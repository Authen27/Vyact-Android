// v10.146.0 — bank messages from the Android app, finished on WhatsApp: the pure rules (sms-review.ts).
// Only what is missing is asked, in a fixed order; an answer is a real category of the entry's own type and never
// Loan / EMI; an unknown word is asked again, never guessed; what the phone may upload is the parsed fields only.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POLICY_CHANGES, POLICY_VERSION } from '../policyVersion';
import {
  accountForHint, modeForAccount, fillFromHints, nextStep, categoryOptions, optionsFor, parseCategoryAnswer,
  parseAccountAnswer, parseModeAnswer, parseNoteAnswer, looksLikeNewEntry, isReviewTrigger, isDone, isSkipItem,
  isIgnore, isEdit, questionFor, summaryLine, itemLine, endReply, readUploadItem, REVIEW_CATEGORY_IDS,
  type ReviewAccount, type ReviewItem, type UploadItem,
} from '../../../../supabase/functions/_shared/sms-review';
import { CATEGORIES_BY_TYPE } from '../../constants';

const accounts: ReviewAccount[] = [
  { id: 'bank', name: 'HDFC ··1234', kind: 'bank', payment_modes: ['upi', 'debit_card', 'net_banking'] },
  { id: 'card', name: 'Amex Gold ··42', kind: 'credit_card', payment_modes: ['swipe', 'upi_on_card', 'online'] },
  { id: 'cash', name: 'Cash in Hand', kind: 'cash', payment_modes: ['cash'] },
];
const base: ReviewItem = {
  id: 'i1', direction: 'debit', amount: 450, currency: 'INR', merchant: 'SWIGGY', detected_at: '2026-11-02T20:00:00Z',
  account_hint: null, mode_hint: null, category: null, account_id: null, payment_mode: null, note: null,
};

describe('only what is missing is asked, in order (SMS-REV)', () => {
  it('SMS-REV-001 · category → account → payment mode (only when the account has several) → purpose → confirm', () => {
    let it = { ...base };
    expect(nextStep(it, accounts)).toBe('category');
    it = { ...it, category: 'food_dining' };
    expect(nextStep(it, accounts)).toBe('account');
    it = { ...it, account_id: 'bank' };
    expect(nextStep(it, accounts)).toBe('mode');
    it = { ...it, payment_mode: 'upi' };
    expect(nextStep(it, accounts)).toBe('note');
    it = { ...it, note: 'dinner' };
    expect(nextStep(it, accounts)).toBe('confirm');
    expect(nextStep({ ...it, account_id: 'cash', payment_mode: null }, accounts)).toBe('confirm');   // one mode: no question
  });

  it('SMS-REV-002 · a category of the wrong type, or Loan / EMI, is asked again', () => {
    const done = { ...base, account_id: 'cash', note: 'x' };
    expect(nextStep({ ...done, category: 'salary' }, accounts)).toBe('category');
    expect(nextStep({ ...done, category: 'loan_emi' }, accounts)).toBe('category');
    expect(nextStep({ ...done, direction: 'credit', category: 'groceries' }, accounts)).toBe('category');
  });

  it('SMS-REV-003 · an account that is gone, or a mode the account no longer uses, is asked again', () => {
    const it = { ...base, category: 'shopping', note: 'shoes' };
    expect(nextStep({ ...it, account_id: 'deleted' }, accounts)).toBe('account');
    expect(nextStep({ ...it, account_id: 'bank', payment_mode: 'swipe' }, accounts)).toBe('mode');
  });
});

describe('what the message said is used, never guessed', () => {
  it('SMS-REV-010 · the last digits pick the ONE account whose name ends with them', () => {
    expect(accountForHint('1234', accounts)?.id).toBe('bank');
    expect(accountForHint('4242', accounts)?.id).toBe('card');   // the name keeps only "··42"
    expect(accountForHint('9999', accounts)).toBeNull();
    const twins = [...accounts, { id: 'bank2', name: 'SBI ··1234', kind: 'bank', payment_modes: ['upi'] }];
    expect(accountForHint('1234', twins)).toBeNull();               // two match: no guess
  });

  it('SMS-REV-011 · the way it was paid is read in the account\'s own terms', () => {
    expect(modeForAccount('upi', accounts[1])).toBe('upi_on_card');   // UPI from a card
    expect(modeForAccount('debit_card', accounts[1])).toBe('swipe');
    expect(modeForAccount('swipe', accounts[0])).toBe('debit_card');  // a POS swipe on a bank account
    expect(modeForAccount('cheque', accounts[0])).toBeNull();          // the account does not use it
    expect(modeForAccount(null, accounts[2])).toBe('cash');            // its only mode
  });

  it('SMS-REV-012 · hints fill only what the person has not answered', () => {
    const filled = fillFromHints({ ...base, account_hint: '1234', mode_hint: 'upi' }, accounts);
    expect(filled).toMatchObject({ account_id: 'bank', payment_mode: 'upi' });
    const answered = fillFromHints({ ...base, account_hint: '1234', account_id: 'card', payment_mode: 'online' }, accounts);
    expect(answered).toMatchObject({ account_id: 'card', payment_mode: 'online' });
  });
});

describe('answers', () => {
  const opts = categoryOptions('expense', ['groceries', 'loan_emi', 'salary', 'groceries']);

  it('SMS-REV-020 · the options lead with the household\'s own categories, never Loan / EMI or another type', () => {
    expect(opts[0]).toBe('groceries');
    expect(opts).toHaveLength(6);
    expect(opts).not.toContain('loan_emi');
    expect(opts).not.toContain('salary');
    expect(new Set(opts).size).toBe(opts.length);
    expect(categoryOptions('income', [])).toEqual(['salary', 'freelance', 'gift_bonus', 'rental_income', 'business_revenue', 'other_income']);
  });

  it('SMS-REV-021 · a category is a number, its name, or a word that names it; anything else is not an answer', () => {
    expect(parseCategoryAnswer('1', 'expense', opts)).toEqual({ category: 'groceries' });
    expect(parseCategoryAnswer('Food & Dining', 'expense', opts)).toEqual({ category: 'food_dining' });
    expect(parseCategoryAnswer('dinner', 'expense', opts)).toEqual({ category: 'food_dining' });
    expect(parseCategoryAnswer('other', 'expense', opts)).toEqual({ category: 'other_expense' });
    expect(parseCategoryAnswer('salary', 'expense', opts)).toBeNull();   // income, for a spend
    expect(parseCategoryAnswer('qwerty', 'expense', opts)).toBeNull();
    expect(parseCategoryAnswer('9', 'expense', opts)).toBeNull();        // not on the list
    expect(parseCategoryAnswer('emi', 'expense', opts)).toEqual({ refused: 'loan_emi' });
  });

  it('SMS-REV-022 · an account is a number, its name, "cash", or its last digits', () => {
    const ids = optionsFor('account', base, accounts, []);
    expect(parseAccountAnswer('2', accounts, ids)).toBe('card');
    expect(parseAccountAnswer('hdfc', accounts, ids)).toBe('bank');
    expect(parseAccountAnswer('cash', accounts, ids)).toBe('cash');
    expect(parseAccountAnswer('1234', accounts, ids)).toBe('bank');
    expect(parseAccountAnswer('icici', accounts, ids)).toBeNull();
  });

  it('SMS-REV-023 · a mode is a number, its label, or a word for it, in the account\'s terms', () => {
    const card = accounts[1];
    expect(parseModeAnswer('3', card, card.payment_modes)).toBe('online');
    expect(parseModeAnswer('Swipe / tap', card, card.payment_modes)).toBe('swipe');
    expect(parseModeAnswer('upi', card, card.payment_modes)).toBe('upi_on_card');
    expect(parseModeAnswer('cheque', accounts[0], accounts[0].payment_modes)).toBeNull();
  });

  it('SMS-REV-024 · the purpose is the person\'s words, one line, at most 140 characters; control words are not a note', () => {
    expect(parseNoteAnswer('  dinner   with Priya ')).toBe('dinner with Priya');
    expect(parseNoteAnswer('x'.repeat(200))).toHaveLength(140);
    for (const w of ['skip', 'done', 'ignore', 'edit', 'review', '']) expect(parseNoteAnswer(w), w).toBeNull();
  });

  it('SMS-REV-025 · "450 lunch" is a new entry, not a list answer; a bare number is a pick', () => {
    expect(looksLikeNewEntry('450 lunch')).toBe(true);
    expect(looksLikeNewEntry('2')).toBe(false);
    expect(looksLikeNewEntry('groceries')).toBe(false);
  });

  it('SMS-REV-026 · REVIEW starts it; DONE, SKIP, IGNORE and EDIT steer it; STOP is never one of them', () => {
    expect(isReviewTrigger('REVIEW')).toBe(true);
    expect(isReviewTrigger('review bank messages')).toBe(true);
    expect(isReviewTrigger('stop')).toBe(false);
    expect(isDone('done')).toBe(true);
    expect(isSkipItem('next')).toBe(true);
    expect(isIgnore('not mine')).toBe(true);
    expect(isEdit('change it')).toBe(true);
    expect(isDone('stop')).toBe(false);   // STOP is the preference command: it would mute every topic
  });
});

describe('what the person reads', () => {
  it('SMS-REV-030 · each question names the entry, its place in the list and numbered choices', () => {
    const q = questionFor('category', base, ['food_dining', 'groceries'], accounts, { n: 2, of: 3 }, 'Asia/Kolkata');
    expect(q).toContain('(2 of 3) ₹450 spent at SWIGGY on 3 Nov.');   // the household's day, not UTC's
    expect(q).toContain('1. Food & Dining\n2. Groceries');
    const a = questionFor('account', { ...base, direction: 'credit' }, ['bank'], accounts, { n: 1, of: 1 }, 'Asia/Kolkata');
    expect(a).toContain('Which account did it come into?\n1. HDFC ··1234');
    const c = questionFor('confirm', { ...base, category: 'food_dining', account_id: 'bank', payment_mode: 'upi', note: 'dinner' },
      [], accounts, { n: 1, of: 1 }, 'Asia/Kolkata');
    expect(c).toContain('Food & Dining · HDFC ··1234 (UPI) · "dinner"');
    expect(c).toContain('Reply YES');
    expect(c).not.toMatch(/\bSTOP\b/);
  });

  it('SMS-REV-031 · a summary never shows the message text; a received amount reads "from"', () => {
    expect(itemLine({ ...base, direction: 'credit', merchant: 'RAMESH' }, 'Asia/Kolkata')).toBe('₹450 received from RAMESH on 3 Nov');
    expect(summaryLine({ ...base, category: 'groceries', account_id: 'cash' }, accounts)).toBe('Groceries · Cash in Hand');
    expect(endReply(2, 1)).toBe('All done: 2 saved, 1 left for later (they stay in the app for 7 days).');
  });
});

describe('what the phone may upload (sms-fallback)', () => {
  const now = Date.parse('2026-11-03T15:30:00Z');
  const ok = { client_id: 'abc_1', detected_at: '2026-11-03T10:00:00Z', direction: 'debit', amount: 450.5, currency: 'INR' };

  it('SMS-REV-040 · only the parsed fields are kept: any other field (the message text) is dropped', () => {
    const r = readUploadItem({ ...ok, body: 'Rs 450.50 debited from a/c XX1234 … OTP 123456', sender: 'HDFCBK',
      merchant: '  SWIGGY\n', account_hint: '1234', mode_hint: 'upi', category: 'food_dining' }, now);
    expect('item' in r).toBe(true);
    const item = (r as { item: UploadItem }).item;
    expect(Object.keys(item).sort()).toEqual(['account_hint', 'account_id', 'amount', 'category', 'client_id', 'currency',
      'detected_at', 'direction', 'merchant', 'mode_hint', 'note', 'payment_mode'].sort());
    expect(item).toMatchObject({ merchant: 'SWIGGY', account_hint: '1234', mode_hint: 'upi', category: 'food_dining' });
    expect(JSON.stringify(item)).not.toContain('OTP');
  });

  it('SMS-REV-041 · a bad id, date, direction, amount or currency is refused; a wrong category is dropped', () => {
    const reason = (o: Record<string, unknown>) => { const r = readUploadItem({ ...ok, ...o }, now); return 'refused' in r ? r.refused : 'ok'; };
    expect(reason({ client_id: 'has space' })).toBe('bad_client_id');
    expect(reason({ detected_at: '2026-10-01T00:00:00Z' })).toBe('bad_date');   // older than 8 days
    expect(reason({ detected_at: '2026-11-04T00:00:00Z' })).toBe('bad_date');   // in the future
    expect(reason({ direction: 'transfer' })).toBe('bad_direction');
    expect(reason({ amount: -5 })).toBe('bad_amount');
    expect(reason({ amount: 1.005 })).toBe('bad_amount');
    expect(reason({ amount: '450' })).toBe('bad_amount');
    expect(reason({ currency: 'inr' })).toBe('bad_currency');
    const r = readUploadItem({ ...ok, category: 'loan_emi', account_id: 'not-a-uuid', payment_mode: 'bitcoin' }, now);
    expect((r as { item: UploadItem }).item).toMatchObject({ category: null, account_id: null, payment_mode: null });
  });

  it('SMS-REV-042 · the categories the review offers are the app\'s own (no drift)', () => {
    expect([...REVIEW_CATEGORY_IDS.expense].sort()).toEqual(CATEGORIES_BY_TYPE.expense.map((c) => c.id).sort());
    expect([...REVIEW_CATEGORY_IDS.income].sort()).toEqual(CATEGORIES_BY_TYPE.income.map((c) => c.id).sort());
  });
});

describe('the Privacy Policy says what is read, sent and kept (v10.146.0)', () => {
  it('SMS-REV-050 · new messages only, the text never leaves the phone, the WhatsApp upload and its 8 days, a new policy version', () => {
    const privacy = readFileSync(new URL('../../pages/Privacy.tsx', import.meta.url), 'utf8');
    expect(privacy).toContain('reads each <em>new</em> text message');
    expect(privacy).toContain('It never reads your inbox, and the text of a message never leaves your phone');
    expect(privacy).toContain('never the message itself');
    expect(privacy).toMatch(/after 8 days in any case/);
    // Bank messages came in with 2026-12-08; later versions keep the text (v10.154.3 moved the version on).
    expect(POLICY_VERSION >= '2026-12-08').toBe(true);
    expect(POLICY_CHANGES.length).toBeGreaterThan(0);
  });
});
