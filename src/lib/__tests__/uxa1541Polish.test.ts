// v10.154.1 — polish from the persona reviews (owner decisions 19 Dec 2026). Made-up household.
import { describe, expect, it } from 'vitest';
import type { Account, Transaction } from '../../types';
import { initialsOf, memberDisplayName } from '../initials';
import { holdInvestDraft, peekInvestDraft, releaseInvestDraft, addedInvestment } from '../investReturn';
import { billCalendar } from '../billCalendar';
import { entryIcon } from '../entryIcon';
import { getCat } from '../../constants';

describe('names and initials (UXA1541-NAME)', () => {
  it('UXA1541-NAME-001 · initials are letters and digits only, never "?"', () => {
    expect(initialsOf('Emma & Daan')).toBe('ED');
    expect(initialsOf('ravi')).toBe('RA');
    expect(initialsOf('  ')).toBe('•');
    expect(initialsOf('', 'H')).toBe('H');
    expect(initialsOf('Ananya Rao-Iyer')).toBe('AR');
  });
  it('UXA1541-NAME-002 · a member is their name, else their email\'s name part, else "A new member"', () => {
    expect(memberDisplayName('Daan')).toBe('Daan');
    expect(memberDisplayName('emma.devries@example.com')).toBe('Emma Devries');
    expect(memberDisplayName('', 'ravi_k91@example.com')).toBe('Ravi K');
    expect(memberDisplayName(null)).toBe('A new member');
  });
});

describe('Invest round trip (UXA1541-INV)', () => {
  it('UXA1541-INV-001 · the entry comes back as typed, with the investment added in between selected, once', () => {
    holdInvestDraft({ amount: '3000', paymentMethodTo: '' }, ['a1']);
    const held = peekInvestDraft<{ amount: string; paymentMethodTo: string }>();
    expect(held?.draft.amount).toBe('3000');
    expect(addedInvestment([{ id: 'a1' }, { id: 'a2' }], held!.assetIds)?.id).toBe('a2');
    releaseInvestDraft(held!.at);
    expect(peekInvestDraft()).toBeNull();
  });
  it('UXA1541-INV-002 · an old held entry is never restored', () => {
    holdInvestDraft({ amount: '1' }, []);
    expect(peekInvestDraft(Date.now() + 31 * 60_000)).toBeNull();
    expect(peekInvestDraft()).toBeNull();
  });
});

describe('bill calendar and icons (UXA1541-CAL)', () => {
  const card = { id: 'card', kind: 'credit_card', name: 'Visa', currency: 'EUR', openingBalance: 0,
    billingCycleDay: 1, paymentDueDay: 15 } as unknown as Account;
  const spend = (id: string, date: string, amount: number) =>
    ({ id, type: 'expense', amount, currency: 'EUR', date, category: 'groceries', description: '', accountId: 'card' }) as unknown as Transaction;
  it('UXA1541-CAL-001 · a card\'s bill is on its due date: the last statement, as a transfer outside "going out"', () => {
    const cal = billCalendar({ schedules: [], transactions: [spend('s1', '2026-12-10', 400), spend('s2', '2027-01-03', 90)],
      baseCurrency: 'EUR', rates: {}, horizonDays: 30, now: '2027-01-05', accounts: [card] });
    const bill = cal.days.flatMap(d => d.items).find(i => i.cardAccountId === 'card');
    expect(bill).toMatchObject({ date: '2027-01-15', amount: 400, type: 'transfer', status: 'card-due', description: 'Visa bill' });
    expect(cal.outgoing).toBe(0);
  });
  it('UXA1541-CAL-002 · a paid card has no bill', () => {
    const paid = { id: 'p', type: 'transfer', amount: 400, currency: 'EUR', date: '2027-01-04', category: '', description: '',
      accountId: 'bank', toAccountId: 'card' } as unknown as Transaction;
    const cal = billCalendar({ schedules: [], transactions: [spend('s1', '2026-12-10', 400), paid],
      baseCurrency: 'EUR', rates: {}, horizonDays: 30, now: '2027-01-05', accounts: [card] });
    expect(cal.days.flatMap(d => d.items).some(i => i.cardAccountId)).toBe(false);
  });
  it('UXA1541-CAL-003 · one icon per schedule on every screen', () => {
    expect(entryIcon('investment', '')).toBe('📈');
    expect(entryIcon('transfer', 'loan_emi')).toBe('🔄');
    expect(entryIcon('expense', 'groceries')).toBe(getCat('groceries').icon);
  });
});
