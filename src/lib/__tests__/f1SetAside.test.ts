import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { mapCloudRow, accountToRow, assetToRow } from '../supabaseAdapter';
import { computeNetWorth, cardDues, freeToSpend, cashAvailableView } from '../netWorth';
import { nextMonthReply } from '../pipNextMonth';
import { accountsSummary, isCardMode } from '../accountsView';
import { computeAccountBalance } from '../accountBalance';
import { convert } from '../format';
import { essentialRunway } from '../essentialRunway';
import { buildSafeSummary } from '../aiSummary';
import { resolve, withRequiredStatements, type AssistantContext } from '../askVyactBackend';
import type { IntentResult } from '../askVyactIntents';
import { METRIC } from '../glossary';
import { isAutoPickable, preferredAccount } from '../accounts';
import { matchAccountId } from '../askVyactParser';
import { usualAccount } from '../usualAccount';
import { moneyFlow } from '../cashFlow';
import { accountValueOf } from '../accountBalance';
import type { Account, Asset, Profile, Transaction } from '../../types';

// F1 (v10.155.0) — "money set aside". set_aside is nullable: true = set aside, false = everyday, null = never asked.
// The mapper omits the key when the database row lacks the column (Lane B lags prod: PGRST204).

const accountRow = (extra: Record<string, unknown> = {}) => ({
  id: 'a1', household_id: 'h1', asset_id: null, kind: 'bank', name: 'Rainy day', currency: 'GBP',
  is_default: false, is_archived: false, opening_balance: 100, ...extra,
});
const assetRow = (extra: Record<string, unknown> = {}) => ({
  id: 's1', household_id: 'h1', type: 'cash', name: 'Emergency fund', value: 500, currency: 'GBP',
  liquidity: 'liquid', note: null, last_updated: null, updated_at: '2026-12-21T00:00:00Z', deleted_at: null, ...extra,
});

describe('F1 set_aside mappers', () => {
  it('F1-MAP-001: account row set_aside maps true / false / null', () => {
    expect((mapCloudRow('accounts', accountRow({ set_aside: true })) as Account).setAside).toBe(true);
    expect((mapCloudRow('accounts', accountRow({ set_aside: false })) as Account).setAside).toBe(false);
    expect((mapCloudRow('accounts', accountRow({ set_aside: null })) as Account).setAside).toBeNull();
  });

  it('F1-MAP-002: an account row without the column has no setAside property', () => {
    const acc = mapCloudRow('accounts', accountRow()) as Account;
    expect('setAside' in acc).toBe(false);
  });

  it('F1-MAP-003: account toRow writes set_aside only when mentioned', () => {
    const base: Partial<Account> = { id: 'a1', kind: 'bank', name: 'Rainy day', currency: 'GBP' };
    expect(accountToRow({ ...base, setAside: true }, 'h1').set_aside).toBe(true);
    expect(accountToRow({ ...base, setAside: false }, 'h1').set_aside).toBe(false);
    expect(accountToRow({ ...base, setAside: null }, 'h1').set_aside).toBeNull();
    expect('set_aside' in accountToRow(base, 'h1')).toBe(false);
  });

  it('F1-MAP-004: the same three cases for assets', () => {
    expect((mapCloudRow('assets', assetRow({ set_aside: true })) as Asset).setAside).toBe(true);
    expect((mapCloudRow('assets', assetRow({ set_aside: false })) as Asset).setAside).toBe(false);
    expect((mapCloudRow('assets', assetRow({ set_aside: null })) as Asset).setAside).toBeNull();
    expect('setAside' in (mapCloudRow('assets', assetRow()) as Asset)).toBe(false);

    const base: Partial<Asset> = { id: 's1', type: 'cash', name: 'Emergency fund', value: 500, currency: 'GBP', liquidity: 'liquid' };
    expect(assetToRow({ ...base, setAside: true }, 'h1').set_aside).toBe(true);
    expect(assetToRow({ ...base, setAside: null }, 'h1').set_aside).toBeNull();
    expect('set_aside' in assetToRow(base, 'h1')).toBe(false);
  });
});

// ── Task 2: one free-cash rule ──────────────────────────────────────────────────────────────────────────────
// A made-up GBP household: Cash £200, Joint £3,850, Saver (set aside) held in EUR, an "Emergency fund" liquid asset
// (set aside) £500 and a card owing £300. W3b (D14): one currency per household, so a row labelled in another
// currency is read at face value through the same `convert` path liquidAssets uses; the Saver therefore holds 850.

describe('F1 one free-cash rule', () => {
  const acct = (p: Partial<Account>): Account => ({ id: crypto.randomUUID(), name: 'a', kind: 'bank', currency: 'GBP', openingBalance: 0, ...p }) as Account;
  const cash = acct({ id: 'cash', name: 'Cash in Hand', kind: 'cash', openingBalance: 200 });
  const joint = acct({ id: 'joint', name: 'Joint', openingBalance: 3850 });
  const saver = acct({ id: 'saver', name: 'Saver', currency: 'EUR', openingBalance: 850, setAside: true });
  const card = acct({ id: 'card', name: 'Visa', kind: 'credit_card', openingBalance: -300 });
  const fund: Asset = { id: 'fund', name: 'Emergency fund', type: 'savings', value: 500, currency: 'GBP', liquidity: 'liquid', setAside: true } as Asset;
  const accounts = [cash, joint, saver, card];
  const rates = { GBP: 1, EUR: 1 / 0.85 };
  const project = (accs: Account[], assets: Asset[] = [fund]) =>
    computeNetWorth({ assets, accounts: accs, debts: [], transactions: [] }, 'GBP', rates);
  const balance = (a: Account) => convert(computeAccountBalance(a, [], a.currency, rates), a.currency, 'GBP', rates);
  const profile = { baseCurrency: 'GBP', household: 'couple', language: 'en' } as unknown as Profile;

  it('F1-NW-001: liquidAssets keeps set-aside money; setAsideHeld counts it; net worth is unchanged by the marks', () => {
    const p = project(accounts);
    expect(p.liquidAssets).toBe(5400);
    expect(p.setAsideHeld).toBe(1350);
    // The Saver is counted through the same conversion as its liquidAssets row.
    expect(p.assetRows.find(r => r.id === 'saver')?.value).toBe(850);
    const unmarked = project(accounts.map(a => ({ ...a, setAside: null })), [{ ...fund, setAside: false }]);
    expect(unmarked.setAsideHeld).toBe(0);
    expect(p.netWorth).toBe(unmarked.netWorth);
    expect(p.netWorth).toBe(5100);
    expect(p.liquidAssets).toBe(unmarked.liquidAssets);
  });

  it('F1-NW-001b: only liquid bank accounts and liquid assets marked true count; cash, investments and non-liquid assets never do', () => {
    const odd = [
      acct({ name: 'Wallet', kind: 'cash', openingBalance: 40, setAside: true }),
      acct({ name: 'Brokerage', kind: 'investment', openingBalance: 900, setAside: true }),
      acct({ name: 'Everyday', openingBalance: 70, setAside: false }),
    ];
    const house: Asset = { id: 'house', name: 'House', type: 'real_estate', value: 1000, currency: 'GBP', liquidity: 'long', setAside: true } as Asset;
    expect(project(odd, [house]).setAsideHeld).toBe(0);
  });

  it('F1-NW-002: accountsSummary routes set-aside bank money to setAside, out of cash available and spendable now', () => {
    expect(accountsSummary(accounts, balance)).toEqual({
      cashAvailable: 4050, setAside: 850, cardOutstanding: 300, spendableNow: 3750, archivedHeld: 0, archivedOwed: 0,
    });
  });

  it('F1-NW-003: an archived set-aside account holding £100 counts in setAsideHeld and liquidAssets, and leaves spendable now alone', () => {
    const old = acct({ id: 'old', name: 'Old saver', openingBalance: 100, setAside: true, isArchived: true });
    const before = project(accounts);
    const after = project([...accounts, old]);
    expect(after.liquidAssets - before.liquidAssets).toBe(100);
    expect(after.setAsideHeld - before.setAsideHeld).toBe(100);
    expect(freeToSpend(after, cardDues(after))).toBe(freeToSpend(before, cardDues(before)));
    const s = accountsSummary([...accounts, old], balance);
    expect(s.spendableNow).toBe(accountsSummary(accounts, balance).spendableNow);
    expect(s.setAside).toBe(950);
    expect(s.cashAvailable).toBe(4050);
    // archivedHeld is the archived part of cash available; set-aside money is not in that figure.
    expect(s.archivedHeld).toBe(0);
  });

  it('F1-NW-004: freeToSpend = liquidAssets − setAsideHeld − card dues, rounded to 2 decimals', () => {
    const p = project(accounts);
    expect(cardDues(p)).toBe(300);
    expect(freeToSpend(p, 300)).toBe(3750);
    expect(freeToSpend({ liquidAssets: 10.005, setAsideHeld: 0.001 }, 0.002)).toBe(10);
  });

  it('F1-RUN-001: Months covered still reads liquidAssets with set-aside money (5400)', () => {
    const p = project(accounts);
    const runway = essentialRunway({ transactions: [], classifications: {}, liquidAssets: p.liquidAssets, baseCurrency: 'GBP', rates });
    expect(runway.liquidAssets).toBe(5400);
    const summary = buildSafeSummary([], [], [], [], [fund], profile, rates, accounts);
    expect(summary.netWorth.liquidAssets).toBe(5400);
    expect(summary.netWorth.setAsideHeld).toBe(1350);
    // Marking money set aside never changes the runway: same months covered, marked or not.
    const day = (monthsBack: number) => {
      const d = new Date(); d.setDate(10); d.setMonth(d.getMonth() - monthsBack);
      return d.toISOString().slice(0, 10);
    };
    const spend = [1, 2, 3].flatMap(m => [
      { id: `r${m}`, type: 'expense', amount: 600, currency: 'GBP', category: 'rent', date: day(m) },
      { id: `g${m}`, type: 'expense', amount: 300, currency: 'GBP', category: 'groceries', date: day(m) },
    ]) as unknown as Transaction[];
    const marked = buildSafeSummary(spend, [], [], [], [fund], profile, rates, accounts);
    const unmarked = buildSafeSummary(spend, [], [], [], [{ ...fund, setAside: false }], profile, rates,
      accounts.map(a => ({ ...a, setAside: null })));
    expect(unmarked.netWorth.setAsideHeld).toBe(0);
    expect(marked.netWorth.essentialMonths).not.toBeNull();
    expect(marked.netWorth.essentialMonths).toBe(unmarked.netWorth.essentialMonths);
    expect(marked.netWorth.liquidityMonths).toBe(unmarked.netWorth.liquidityMonths);
  });

  it('F1-PIP-001: Pip reads free cash without set-aside money, and says how much is set aside', () => {
    const summary = buildSafeSummary([], [], [], [], [fund], profile, rates, accounts);
    const ctx = { summary, transactions: [], budgets: [], goals: [], debts: [], assets: [fund], accounts, recurring: [], profile,
      rates, baseCurrency: 'GBP' } as unknown as AssistantContext;
    const intent = (id: string, entities: Record<string, unknown> = {}) =>
      ({ id, bucket: 'interpret', confidence: 0.9, entities: { text: 'test question', ...entities } }) as unknown as IntentResult;
    const status = resolve(intent('interpret.status'), ctx).facts as Record<string, string>;
    expect(status.liquid_savings).toBe('£5,400');
    expect(status.set_aside).toBe('£1,350');
    expect(status.free_to_spend_after_card_dues).toBe('£3,750 free');
    // Next month starts from today's free cash: 5400 − 1350 set aside − 300 card dues.
    const next = resolve(intent('forecast.affordability', { amount: 100, text: 'can I afford 100 next month?' }), ctx);
    expect(String((next.vars as Record<string, string>).message)).toContain('the £3,750 free today stays put');
    // Affordability this month starts from the same free cash.
    const now = resolve(intent('forecast.affordability', { amount: 100, text: 'can I afford 100' }), ctx).facts as Record<string, string>;
    expect(now.free_to_spend_after_card_dues).toBe('£3,750 free');
    expect(now.set_aside).toBe('£1,350');
  });

  it('F1-PIP-002: a household with no set-aside money gets no set_aside fact', () => {
    const plain = accounts.map(a => ({ ...a, setAside: null }));
    const summary = buildSafeSummary([], [], [], [], [], profile, rates, plain);
    const ctx = { summary, transactions: [], budgets: [], goals: [], debts: [], assets: [], accounts: plain, recurring: [], profile,
      rates, baseCurrency: 'GBP' } as unknown as AssistantContext;
    const status = resolve({ id: 'interpret.status', bucket: 'interpret', confidence: 0.9, entities: { text: 'q' } } as unknown as IntentResult, ctx)
      .facts as Record<string, string>;
    expect(status.set_aside).toBeUndefined();
    expect(status.free_to_spend_after_card_dues).toBe('£4,600 free');
  });

  it('F1-GLO-001: glossary copy, verbatim', () => {
    expect(METRIC.spendableNow.definition).toBe('Cash available after card dues. Money set aside is not included.');
    expect(METRIC.cashAvailable.definition).toBe('Cash and everyday bank balances you can use today');
    expect(METRIC.setAside).toEqual({ label: 'Money set aside',
      definition: 'Money set aside: savings you keep apart from everyday spending. Counted in net worth and months covered, not in what you can spend.' });
  });
});

describe('F1 mapper round trip (deferred from Task 1 review)', () => {
  it('F1-MAP-005: an account read from a row without set_aside writes no set_aside back', () => {
    const row = accountToRow(mapCloudRow('accounts', accountRow()) as Account, 'h1');
    expect('set_aside' in row).toBe(false);
  });
});

// ── Task 3: automatic picks skip money set aside (D7) ─────────────────────────────────────────────────────────
// A made-up household. An account the person names is always honoured; an automatic pick never lands on money set aside.

describe('F1 automatic picks skip money set aside', () => {
  const acct = (p: Partial<Account>): Account => ({ id: crypto.randomUUID(), name: 'a', kind: 'bank', currency: 'GBP', openingBalance: 0, ...p }) as Account;

  it('F1-PICK-001: isAutoPickable skips set-aside bank accounts and archived accounts only', () => {
    expect(isAutoPickable({ kind: 'bank', setAside: null })).toBe(true);
    expect(isAutoPickable({ kind: 'bank', setAside: false })).toBe(true);
    expect(isAutoPickable({ kind: 'bank' })).toBe(true);
    expect(isAutoPickable({ kind: 'bank', setAside: true })).toBe(false);
    expect(isAutoPickable({ kind: 'cash' })).toBe(true);
    expect(isAutoPickable({ kind: 'bank', setAside: false, isArchived: true })).toBe(false);
    expect(isAutoPickable({ kind: 'cash', isArchived: true })).toBe(false);
  });

  it('F1-PICK-002: preferredAccount — named, else the everyday default, else the oldest everyday bank, else Cash', () => {
    const cash = acct({ id: 'cash', name: 'Cash in Hand', kind: 'cash' });
    const saver = acct({ id: 'saver', name: 'Rainy day', isDefault: true, setAside: true, createdAt: '2026-01-01T00:00:00Z' });
    const newer = acct({ id: 'newer', name: 'Bills', setAside: false, createdAt: '2026-03-01T00:00:00Z' });
    const older = acct({ id: 'older', name: 'Joint', setAside: null, createdAt: '2026-02-01T00:00:00Z' });
    // The default is set aside: the next everyday account, the oldest everyday bank account.
    expect(preferredAccount([cash, saver, newer, older])?.id).toBe('older');
    // The only bank account is set aside: Cash.
    expect(preferredAccount([saver, cash])?.id).toBe('cash');
    // A named set-aside account is used as named.
    expect(preferredAccount([cash, saver, older], saver)?.id).toBe('saver');
    // An everyday default still wins (India-style: "HDFC Savings" is everyday when null/false), and so does the only
    // everyday bank account when there is no default.
    const hdfc = acct({ id: 'hdfc', name: 'HDFC Savings', isDefault: true, setAside: null });
    expect(preferredAccount([cash, hdfc])?.id).toBe('hdfc');
    expect(preferredAccount([cash, { ...hdfc, isDefault: false }])?.id).toBe('hdfc');
    // Archived accounts and loans are never picked automatically; with nothing left there is no pick.
    expect(preferredAccount([acct({ id: 'gone', isDefault: true, isArchived: true }), cash])?.id).toBe('cash');
    expect(preferredAccount([acct({ id: 'loan', kind: 'loan', isDefault: true }), cash])?.id).toBe('cash');
    expect(preferredAccount([saver])).toBeUndefined();
    // A bank account with no creation time (local-only) sorts after the dated ones, in any store order.
    const undated = acct({ id: 'undated', name: 'Local', setAside: false });
    expect(preferredAccount([cash, undated, newer, older])?.id).toBe('older');
    expect(preferredAccount([cash, newer, undated, older])?.id).toBe('older');
    expect(preferredAccount([cash, undated])?.id).toBe('undated');
  });
});

// ── Task 3 fix: Pip's kind word and the form's usual account are automatic picks too (controller ruling) ───────
// Made-up households. "bank" names a kind, not an account: it skips money set aside. An exact name still wins.

describe('F1 automatic picks: Pip kind word and the usual account', () => {
  const acct = (p: Partial<Account>): Account => ({ id: crypto.randomUUID(), name: 'a', kind: 'bank', currency: 'GBP', openingBalance: 0, ...p }) as Account;
  const cash = acct({ id: 'cash', name: 'Cash in Hand', kind: 'cash' });
  const saver = acct({ id: 'saver', name: 'Rainy day', isDefault: true, setAside: true });
  const joint = acct({ id: 'joint', name: 'Joint', setAside: false });
  const profile = { baseCurrency: 'GBP', household: 'couple', language: 'en' } as unknown as Profile;
  const pipCtx = (accounts: Account[]) => {
    const summary = buildSafeSummary([], [], [], [], [], profile, { GBP: 1 }, accounts);
    return { summary, transactions: [], budgets: [], goals: [], debts: [], assets: [], recurring: [], profile,
      rates: { GBP: 1 }, baseCurrency: 'GBP',
      accounts: accounts.map(a => ({ id: a.id, name: a.name, kind: a.kind, isArchived: a.isArchived, isDefault: a.isDefault, setAside: a.setAside })),
    } as unknown as AssistantContext;
  };
  const spent = (account: string) => ({ id: 'capture.expense', bucket: 'capture', confidence: 0.9,
    entities: { amount: 20, merchant: 'SWIGGY', account, text: `spent 20 from ${account} at swiggy` } }) as unknown as IntentResult;

  it('F1-PICK-003: matchAccountId — "bank" skips the set-aside account; an exact name still wins', () => {
    expect(matchAccountId('bank', [cash, saver])).toBe('cash');
    expect(matchAccountId('my bank', [cash, saver, joint])).toBe('joint');
    expect(matchAccountId('Rainy day', [cash, saver, joint])).toBe('saver');
    // India-style: "HDFC Savings" never asked (null) is everyday, so "bank" still lands there.
    expect(matchAccountId('bank', [cash, acct({ id: 'hdfc', name: 'HDFC Savings', setAside: null })])).toBe('hdfc');
    // Two everyday bank accounts stay ambiguous (W8a): no pick.
    expect(matchAccountId('bank', [cash, saver, joint, acct({ id: 'bills', name: 'Bills' })])).toBeNull();
  });

  it('F1-PICK-004: Pip capture "spent 20 from bank" — only bank set aside → Cash; with an everyday bank → that one', () => {
    expect(resolve(spent('bank'), pipCtx([saver, cash])).seed?.accountId).toBe('cash');
    expect(resolve(spent('bank'), pipCtx([saver, cash, joint])).seed?.accountId).toBe('joint');
    expect(resolve(spent('Rainy day'), pipCtx([saver, cash, joint])).seed?.accountId).toBe('saver');
  });

  it('F1-PICK-004b (R18): income said with a kind word orders set aside last — never falls to Cash', () => {
    // "got 500 in bank": the only bank account is set aside → it lands there, not in Cash in Hand.
    expect(matchAccountId('bank', [cash, saver], 'income')).toBe('saver');
    // An everyday bank account exists → that one first.
    expect(matchAccountId('bank', [cash, saver, joint], 'income')).toBe('joint');
    // Payments keep skipping set aside.
    expect(matchAccountId('bank', [cash, saver], 'expense')).toBe('cash');
    // Through Pip capture.
    const got = (account: string) => ({ id: 'capture.income', bucket: 'capture', confidence: 0.9,
      entities: { amount: 500, account, category: 'salary', text: `got 500 salary in ${account}` } }) as unknown as IntentResult;
    expect(resolve(got('bank'), pipCtx([saver, cash])).seed?.accountId).toBe('saver');
    expect(resolve(got('bank'), pipCtx([saver, cash, joint])).seed?.accountId).toBe('joint');
  });

  it('F1-PICK-005: usualAccount never offers money set aside; nothing else matching → no preselection', () => {
    const offered = [cash, saver, joint].map(accountValueOf);
    const txn = (accountId: string, date: string) => ({ type: 'expense', category: 'car', date, accountId }) as unknown as Transaction;
    // The last car expense was paid from money set aside: the earlier everyday one is offered instead.
    expect(usualAccount([txn('joint', '2026-11-01'), txn('saver', '2026-12-01')], 'expense', 'car', [cash, saver, joint], offered))
      .toBe(accountValueOf(joint));
    // Only set-aside history: the field stays "Choose account".
    expect(usualAccount([txn('saver', '2026-12-01')], 'expense', 'car', [cash, saver, joint], offered)).toBe('');
    // An everyday account is still offered as before.
    expect(usualAccount([txn('joint', '2026-12-01')], 'expense', 'car', [cash, saver, joint], offered)).toBe(accountValueOf(joint));
  });
});

// ── Task 4: account and asset forms ─────────────────────────────────────────────────────────────────────────

describe('F1 forms', () => {
  it('F1-MODE-001: money set aside offers no card mode but keeps bank transfer (and UPI for INR)', async () => {
    const { paymentModesFor, isCardMode } = await import('../accountsView');
    const eur = paymentModesFor('bank', 'EUR', { setAside: true });
    expect(eur.some(isCardMode)).toBe(false);
    expect(eur).toContain('net_banking');
    expect(paymentModesFor('bank', 'INR', { setAside: true })).toContain('upi');
    // Unchanged without the option, and for other kinds.
    expect(paymentModesFor('bank', 'EUR')).toContain('debit_card');
    expect(paymentModesFor('credit_card', 'EUR', { setAside: true })).toContain('swipe');
  });

  it('F1-FORM-001: the account payload follows the purpose choice', async () => {
    const { accountPurposeFields } = await import('../accountsView');
    // Money set aside drops saved card modes.
    expect(accountPurposeFields('bank', true, ['debit_card', 'net_banking'], 'GBP'))
      .toEqual({ setAside: true, paymentModes: ['net_banking'] });
    // Only card modes saved: falls back to a non-card mode rather than saving none.
    const only = accountPurposeFields('bank', true, ['debit_card'], 'GBP');
    expect(only.setAside).toBe(true);
    expect(only.paymentModes).toEqual(['net_banking']);
    // A new bank account left untouched is everyday (false); modes untouched.
    expect(accountPurposeFields('bank', false, ['debit_card'], 'GBP'))
      .toEqual({ setAside: false, paymentModes: ['debit_card'] });
    // An existing never-asked account saved untouched stays null.
    expect(accountPurposeFields('bank', null, ['debit_card'], 'GBP').setAside).toBeNull();
    // Away from bank: null (the database refuses true on other kinds), modes untouched.
    expect(accountPurposeFields('credit_card', true, ['swipe'], 'GBP'))
      .toEqual({ setAside: null, paymentModes: ['swipe'] });
  });

  it('F1-ASSET-001: the asset writes setAside only when liquid', async () => {
    const { assetSetAsideFor } = await import('../accountsView');
    expect(assetSetAsideFor('liquid', true)).toBe(true);
    expect(assetSetAsideFor('liquid', false)).toBe(false);
    expect(assetSetAsideFor('liquid', null)).toBeNull();
    expect(assetSetAsideFor('short', true)).toBeNull();
    expect(assetSetAsideFor('long', false)).toBeNull();
  });
});

describe('F1 one-time nudge (nudgeCandidate)', () => {
  const bank = (id: string, name: string, extra: Partial<Account> = {}): Account =>
    ({ id, kind: 'bank', name, currency: 'GBP', openingBalance: 0, ...extra }) as Account;

  it('F1-NUDGE-001: Joint + Savings nudges Savings', async () => {
    const { nudgeCandidate } = await import('../setAsideNudge');
    expect(nudgeCandidate([bank('a', 'Joint'), bank('b', 'Savings')])?.id).toBe('b');
  });

  it('F1-NUDGE-002: two "Savings" accounts get no nudge (India-style household)', async () => {
    const { nudgeCandidate } = await import('../setAsideNudge');
    expect(nudgeCandidate([bank('a', 'HDFC Savings'), bank('b', 'SBI Savings')])).toBeNull();
  });

  it('F1-NUDGE-003: a lone "HDFC Savings" gets no nudge', async () => {
    const { nudgeCandidate } = await import('../setAsideNudge');
    expect(nudgeCandidate([bank('a', 'HDFC Savings')])).toBeNull();
  });

  it('F1-NUDGE-004: "ING Spaarrekening" alone nudges, and set-aside words need no other account', async () => {
    const { nudgeCandidate } = await import('../setAsideNudge');
    expect(nudgeCandidate([bank('a', 'ING Spaarrekening')])?.id).toBe('a');
    expect(nudgeCandidate([bank('a', 'Emergency fund')])?.id).toBe('a');
    expect(nudgeCandidate([bank('a', 'Post Office ISA')])?.id).toBe('a');
    expect(nudgeCandidate([bank('a', 'SBI RD')])?.id).toBe('a');
  });

  it('F1-NUDGE-005: an account already answered (true or false), archived, or not a bank never nudges', async () => {
    const { nudgeCandidate } = await import('../setAsideNudge');
    expect(nudgeCandidate([bank('a', 'Joint'), bank('b', 'Savings', { setAside: false })])).toBeNull();
    expect(nudgeCandidate([bank('a', 'Joint'), bank('b', 'Savings', { setAside: true })])).toBeNull();
    expect(nudgeCandidate([bank('a', 'Joint'), bank('b', 'Savings', { isArchived: true })])).toBeNull();
    expect(nudgeCandidate([bank('a', 'Joint'), { ...bank('b', 'Emergency card'), kind: 'credit_card' } as Account])).toBeNull();
    // An archived "Joint" does not count as the "other" everyday account.
    expect(nudgeCandidate([bank('a', 'Joint', { isArchived: true }), bank('b', 'Savings')])).toBeNull();
  });

  it('F1-NUDGE-006: "Fundraising" and lowercase fd/isa/rd inside words never match', async () => {
    const { nudgeCandidate } = await import('../setAsideNudge');
    expect(nudgeCandidate([bank('a', 'Fundraising')])).toBeNull();
    expect(nudgeCandidate([bank('a', 'Visa fd')])).toBeNull();
    expect(nudgeCandidate([bank('a', 'Bufferin')])).toBeNull();
  });

  it('F1-NUDGE-007: oldest account first, by createdAt', async () => {
    const { nudgeCandidate } = await import('../setAsideNudge');
    const list = [
      bank('new', 'Rainy day', { createdAt: '2026-03-01T00:00:00Z' }),
      bank('old', 'Buffer', { createdAt: '2026-01-01T00:00:00Z' }),
    ];
    expect(nudgeCandidate(list)?.id).toBe('old');
  });
});

describe('F1 nudge answer + regexp portability', () => {
  const acct = (extra: Partial<Account> = {}): Account =>
    ({ id: 'a', kind: 'bank', name: 'Savings', currency: 'GBP', openingBalance: 0, ...extra }) as Account;

  it('F1-NUDGE-008: "Yes" drops card modes and falls back to a non-card mode', async () => {
    const { nudgeAnswerPatch } = await import('../setAsideNudge');
    const patch = nudgeAnswerPatch(acct({ paymentModes: ['debit_card', 'net_banking'] }), true, 'GBP');
    expect(patch).toEqual({ id: 'a', setAside: true, paymentModes: ['net_banking'] });
    const only = nudgeAnswerPatch(acct({ paymentModes: ['debit_card'] }), true, 'GBP');
    expect(only.setAside).toBe(true);
    expect(only.paymentModes?.some(m => isCardMode(m))).toBe(false);
    expect(only.paymentModes?.length).toBe(1);
  });

  it('F1-NUDGE-009: "No" writes false and leaves the modes alone', async () => {
    const { nudgeAnswerPatch } = await import('../setAsideNudge');
    expect(nudgeAnswerPatch(acct({ paymentModes: ['debit_card'] }), false, 'GBP'))
      .toEqual({ id: 'a', setAside: false });
  });

  it('F1-NUDGE-010: the module source has no regexp lookbehind (older Safari throws at import)', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../setAsideNudge.ts', import.meta.url), 'utf8');
    expect(src.includes('(?<')).toBe(false);
  });
});

describe('F1 spending from money set aside', () => {
  const saver = { id: 'sv', kind: 'bank', name: 'Saver', currency: 'EUR', setAside: true } as Account;
  const joint = { id: 'jt', kind: 'bank', name: 'Joint', currency: 'EUR', setAside: false } as Account;
  const txn = (extra: Partial<Transaction>) => ({
    id: 't' + Math.random(), type: 'expense', amount: 0, currency: 'EUR', date: '2026-12-10', category: 'other',
    description: 'x', ...extra,
  }) as Transaction;

  it('F1-FLOW-001: an expense from a set-aside account is counted, and stays inside spending', () => {
    const ledger = [txn({ amount: 900, accountId: 'sv' }), txn({ amount: 100, accountId: 'jt' })];
    const f = moneyFlow(ledger, '2026-12-01', '2026-12-31', 'EUR', {}, [saver, joint]);
    expect(f.fromSetAside).toBe(900);
    expect(f.spending).toBe(1000);
  });

  it('F1-FLOW-002: a transfer into a set-aside account is neutral (D2)', () => {
    const ledger = [txn({ type: 'transfer', amount: 400, accountId: 'jt', toAccountId: 'sv' })];
    const f = moneyFlow(ledger, '2026-12-01', '2026-12-31', 'EUR', {}, [saver, joint]);
    expect(f.fromSetAside).toBe(0);
    expect(f.transfers).toBe(400);
  });

  it('F1-FLOW-003: without accounts, or for an archived set-aside account matched by legacy key, behaviour is safe', () => {
    const ledger = [txn({ amount: 50, paymentMethod: 'asset:sv' })];
    expect(moneyFlow(ledger, '2026-12-01', '2026-12-31', 'EUR', {}).fromSetAside).toBe(0);
    const archived = { ...saver, isArchived: true } as Account;
    expect(moneyFlow(ledger, '2026-12-01', '2026-12-31', 'EUR', {}, [archived]).fromSetAside).toBe(50);
  });
});

describe('F1 Pip reply clause and Net Worth tile (Task 7)', () => {
  const profile = { baseCurrency: 'GBP', household: 'couple', language: 'en' } as unknown as Profile;
  const rates = { GBP: 1 };
  const everyday = { id: 'jt', kind: 'bank', name: 'Joint', currency: 'GBP', openingBalance: 4000, setAside: false } as Account;
  const saver = { id: 'sv', kind: 'bank', name: 'Saver', currency: 'GBP', openingBalance: 1350, setAside: true } as Account;
  const intent = (id: string, entities: Record<string, unknown> = {}) =>
    ({ id, bucket: 'interpret', confidence: 0.9, entities: { text: 'test question', ...entities } }) as unknown as IntentResult;
  const ctxOf = (accounts: Account[]) => {
    const summary = buildSafeSummary([], [], [], [], [], profile, rates, accounts);
    return { summary, transactions: [], budgets: [], goals: [], debts: [], assets: [], accounts, recurring: [], profile,
      rates, baseCurrency: 'GBP' } as unknown as AssistantContext;
  };
  const plainCtx = () => ctxOf([everyday, { ...saver, setAside: null } as Account]);
  const plainResolved = () => resolve(intent('interpret.status'), plainCtx());
  const CLAUSE = 'not counting £1,350 you keep set aside';

  it('F1-PIP-002b: the spend / afford / next-month replies say what is set aside; with none they are untouched', () => {
    const ctx = ctxOf([everyday, saver]);
    const status = resolve(intent('interpret.status', { text: 'what can we spend' }), ctx);
    expect(withRequiredStatements('You have £4,000 free.', intent('interpret.status'), status, ctx)).toContain(CLAUSE);
    const afford = resolve(intent('forecast.affordability', { amount: 100, text: 'can I afford 100' }), ctx);
    expect(withRequiredStatements('Yes.', intent('forecast.affordability'), afford, ctx)).toContain(CLAUSE);
    const next = resolve(intent('forecast.affordability', { amount: 100, text: 'can I afford 100 next month?' }), ctx);
    expect(String((next.vars as Record<string, string>).message)).toContain(CLAUSE);
    // Not repeated when the reply already says it, and not added to other answers.
    const said = `You have £4,000 free, ${CLAUSE}.`;
    expect(withRequiredStatements(said, intent('interpret.status'), status, ctx)).toBe(said);
    const runway = resolve(intent('forecast.runway'), ctx);
    expect(withRequiredStatements('About 3 months.', intent('forecast.runway'), runway, ctx)).not.toContain('set aside');
    // A reply that already says it in its own words gets no duplicate clause.
    const para = 'You have £4,000 free. £1,350 of your savings is set aside.';
    expect(withRequiredStatements(para, intent('interpret.status'), status, ctx)).toBe(para);
    // "Say it more simply" keeps three sentences at most, and the clause is one of them.
    const long = 'First one. Second one. Third one. Fourth one.';
    const simple = withRequiredStatements(long, intent('interpret.status', { simpler: true, text: 'what can we spend' }), status, ctx);
    expect(simple).toContain(CLAUSE);
    expect(simple.split(/(?<=\.)\s+/)).toHaveLength(3);
    expect(withRequiredStatements(long, intent('interpret.status', { simpler: true }), plainResolved(), plainCtx())).toBe('First one. Second one. Third one.');
    // Nothing set aside: byte-identical.
    const plain = plainCtx();
    const plainStatus = plainResolved();
    expect(withRequiredStatements('You have £5,350 free.', intent('interpret.status'), plainStatus, plain)).toBe('You have £5,350 free.');
    const plainNext = resolve(intent('forecast.affordability', { amount: 100, text: 'can I afford 100 next month?' }), plain);
    expect(String((plainNext.vars as Record<string, string>).message)).not.toContain('set aside');
    expect(nextMonthReply(100, { freeToday: 10, income: 0, incomeBasis: 'none', bills: 0, loans: 0, available: 10 } as never, n => `£${n}`))
      .toBe(nextMonthReply(100, { freeToday: 10, income: 0, incomeBasis: 'none', bills: 0, loans: 0, available: 10 } as never, n => `£${n}`, 0));
  });

  it('F1-PIP-002c: the clause is anchored to the free figure, and a net-worth answer gets none', () => {
    const ctx = ctxOf([everyday, saver]);
    // Net worth includes set-aside money, so an unanchored "That is not counting…" after it would be wrong.
    const nw = resolve(intent('interpret.status', { text: "what's my net worth" }), ctx);
    const nwReply = withRequiredStatements('Your net worth is £5,350.', intent('interpret.status', { text: "what's my net worth" }), nw, ctx);
    expect(nwReply).toBe('Your net worth is £5,350.');
    expect(nwReply).not.toContain('set aside');
    // What can we spend: the clause qualifies the free figure, in one sentence.
    const spend = resolve(intent('interpret.status', { text: 'what can we spend' }), ctx);
    const spendReply = withRequiredStatements('You are doing fine.', intent('interpret.status', { text: 'what can we spend' }), spend, ctx);
    expect(spendReply).toContain(`Free to spend is £4,000, ${CLAUSE}.`);
    expect(spendReply).not.toContain('That is not counting');
    // Affordability: anchored too.
    const afford = resolve(intent('forecast.affordability', { amount: 100, text: 'can I afford 100' }), ctx);
    const affordReply = withRequiredStatements('Yes.', intent('forecast.affordability'), afford, ctx);
    expect(affordReply).toMatch(new RegExp(`Free to spend is £[\\d,]+, ${CLAUSE}\\.`));
  });

  it('F1-NWP-001: Net Worth "Cash available" is the everyday figure, but its cushion tone still reads the total', () => {
    const p = computeNetWorth({ assets: [], accounts: [everyday, saver], debts: [], transactions: [] }, 'GBP', rates);
    const v = cashAvailableView(p, cardDues(p));
    expect(v.everyday).toBe(4000);
    expect(v.setAside).toBe(1350);
    expect(v.toneBase).toBe(5350);
    expect(v.free).toBe(freeToSpend(p, cardDues(p)));
    // With a typical month of 800: everyday 4000 < 6 × 800 (not "good"), the total 5350 ≥ 6 × 800 only counts if the tone reads it.
    expect(v.toneBase >= 800 * 6).toBe(true);
    expect(v.everyday >= 800 * 6).toBe(false);
    // Nothing set aside: the same figure both ways.
    const q = computeNetWorth({ assets: [], accounts: [everyday], debts: [], transactions: [] }, 'GBP', rates);
    expect(cashAvailableView(q, 0)).toMatchObject({ everyday: 4000, setAside: 0, toneBase: 4000 });
  });
});

describe('F1 card-mode list stays in step with PAYMENT_METHODS', () => {
  it('F1-MODE-002: every PAYMENT_METHODS card brand is a card mode, and nothing else in the brand list is', async () => {
    const { isCardMode, CARD_BRAND_KEYS } = await import('../accountsView');
    const { PAYMENT_METHODS } = await import('../../constants');
    const cards = Object.keys(PAYMENT_METHODS).filter(k => PAYMENT_METHODS[k].kind === 'card').sort();
    expect([...CARD_BRAND_KEYS].sort()).toEqual(cards);
    for (const k of cards) expect(isCardMode(k)).toBe(true);
    expect(isCardMode('net_banking')).toBe(false);
    expect(isCardMode('chase')).toBe(false);
  });
});

// ── Final fix wave: form defaults and the "Paid from money set aside" note (source pins, as a6AuroraForms does) ──
describe('F1 form defaults and notes (final fix wave)', () => {
  const src = async (rel: string) => {
    const { readFileSync } = await import('node:fs');
    return readFileSync(new URL(rel, import.meta.url), 'utf8');
  };
  const blankOf = (s: string) => /const blank = \(currency: string\): FormState => \(\{[\s\S]*?\}\);/.exec(s)?.[0] ?? '';

  it('F1-FORM-003 (R12): a new bank account and a new liquid asset both start as everyday (setAside false)', async () => {
    expect(blankOf(await src('../../components/accounts/AccountFormModal.tsx'))).toMatch(/setAside: false,/);
    expect(blankOf(await src('../../components/assets/AssetFormModal.tsx'))).toMatch(/setAside: false,/);
  });

  it('F1-FORM-002: "Paid from money set aside" shows for non-income entries only', async () => {
    const s = await src('../../components/transactions/TransactionFormModal.tsx');
    expect(s).toMatch(/\{!isWithdraw && !isIncome && payingAccount\?\.kind === 'bank' && payingAccount\.setAside === true &&\s*\n\s*<p[^>]*data-testid="txn-paid-from-set-aside">Paid from money set aside<\/p>\}/);
  });

  it('F1-NWP-002: the Cash available sub-line names everyday cash', async () => {
    const s = await src('../../pages/NetWorth.tsx');
    expect(s).toContain("'Everyday cash you could use today'");
    expect(s).not.toContain('Cash and savings you could use today');
  });
});
