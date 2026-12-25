// v10.150.0 — the open v10.149 items: Pip's proposal edited in place (interaction audit #10), the debt milestone
// moment (#7), Reports' custom-range label, and global wording for the loan-payment category.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import CaptureCard from '../../components/chat/CaptureCard';

const src = (p: string) => readFileSync(resolve(__dirname, '..', '..', p), 'utf8').replace(/\r\n/g, '\n');

describe('Finding 10 · Pip\'s proposal is edited on the card', () => {
  it('UXA150-PIP-001 · an expense card shows amount, category and date as chips with names that say "change"', () => {
    const html = renderToStaticMarkup(
      <CaptureCard seed={{ type: 'expense', amount: 640, category: 'food', date: '2026-12-09', description: 'Groceries' }}
        saved={false} onSaved={() => {}} onEdit={() => {}} />,
    );
    expect(html).toContain('data-testid="pip-capture-chips"');
    expect(html).toContain('data-testid="pip-chip-amount"');
    expect(html).toContain('data-testid="pip-chip-category"');
    expect(html).toContain('data-testid="pip-chip-date"');
    expect(html).toMatch(/aria-label="Amount, [^"]*640[^"]*\. Change"/);
    expect(html).toMatch(/aria-label="Date, [^"]+\. Change"/);
    expect(html).toContain('tap a detail to change it');
  });
  it('UXA150-PIP-002 · a transfer has no category chip; an investment keeps the form', () => {
    const xfer = renderToStaticMarkup(<CaptureCard seed={{ type: 'transfer', amount: 50 }} saved={false} onSaved={() => {}} onEdit={() => {}} />);
    expect(xfer).toContain('pip-chip-amount');
    expect(xfer).not.toContain('pip-chip-category');
    const inv = renderToStaticMarkup(<CaptureCard seed={{ type: 'investment', amount: 50 }} saved={false} onSaved={() => {}} onEdit={() => {}} />);
    expect(inv).not.toContain('pip-capture-chips');
    expect(inv).toContain('Pick where it went in the form.');
  });
  it('UXA150-PIP-003 · Save writes the edited values; the receipt and "Edit in form" carry them', () => {
    const card = src('components/chat/CaptureCard.tsx');
    expect(card).toMatch(/type, amount, currency, date, time: nowTime\(\),/);
    expect(card).toMatch(/onSaved\(edited\(\)\)/);
    expect(card).toMatch(/onClick=\{\(\) => onEdit\(edited\(\)\)\}/);
    const chat = src('pages/Chat.tsx');
    expect(chat).toMatch(/capture: \{ \.\.\.row\.capture, seed: edited, saved: true \}/);
    // v10.152.0: the card's edits are reported as signal codes first (Pip learning P1); the edited values still go to the form.
    expect(chat).toMatch(/onEdit=\{edited => \{ .*if \(embedded\) closeAsk\(\); openAddTxn\(edited\); \}\}/);
  });
});

import { debtMilestone, clearsSnapshot, monthsBetween } from '../debtMilestone';
import { milestoneCopy } from '../../components/debts/DebtMilestoneCard';
import type { LoanView } from '../loanSchedule';
import type { Transaction } from '../../types';

const view = (id: string, o: Partial<LoanView> & { principal?: number }): LoanView => ({
  debt: { id, name: id === 'car' ? 'Car loan' : 'Student loan', principal: o.principal ?? 32000 } as LoanView['debt'],
  outstanding: 0, state: {} as LoanView['state'], schedule: [], clears: true, clearsOn: '2029-05-05', monthsLeft: 20,
  interestLeft: 0, payoff: 0, paidOff: false, cleared: 1000, estimated: false, ...o,
});
const pay = (debtId: string, date: string) => ({ id: `p-${date}`, debtId, date, amount: 300, type: 'transfer' }) as unknown as Transaction;
const never = () => false;
const TODAY = '2026-12-11';

describe('Finding 7 · the debt milestone, once', () => {
  it('UXA150-DM-001 · a loan paid off with a recent payment is the moment; one paid off long ago is not', () => {
    const v = [view('car', { paidOff: true, clears: false, clearsOn: null, cleared: 32000 })];
    expect(debtMilestone(v, [pay('car', '2026-12-05')], null, never, TODAY)?.kind).toBe('paid_off');
    expect(debtMilestone(v, [pay('car', '2024-03-05')], null, never, TODAY)).toBeNull();
    expect(debtMilestone(v, [pay('car', '2026-12-05')], null, k => k === 'paid_off:car', TODAY)).toBeNull();
  });
  it('UXA150-DM-002 · crossing half of what was borrowed, with a recent payment', () => {
    expect(debtMilestone([view('stu', { cleared: 17200 })], [pay('stu', '2026-12-01')], null, never, TODAY)?.kind).toBe('halfway');
    expect(debtMilestone([view('stu', { cleared: 15000 })], [pay('stu', '2026-12-01')], null, never, TODAY)).toBeNull();
  });
  it('UXA150-DM-003 · a clear date that moved earlier is "sooner"; the last-clearing loan speaks of the debt-free date', () => {
    const now = [view('car', { clearsOn: '2028-01-05' }), view('stu', { clearsOn: '2029-03-05' })];
    const before = { car: { clearsOn: '2028-01-05', estimated: false }, stu: { clearsOn: '2029-05-05', estimated: false } };
    const m = debtMilestone(now, [], before, never, TODAY)!;
    expect(m).toMatchObject({ kind: 'sooner', debtId: 'stu', monthsSooner: 2, debtFree: true });
    expect(milestoneCopy(m, 'USD').title).toBe('Your debt-free date moved 2 months closer');
    const carOnly = debtMilestone(now, [], { car: { clearsOn: '2028-02-05', estimated: false } }, never, TODAY)!;
    expect(milestoneCopy(carOnly, 'USD').title).toBe('Car loan clears 1 month sooner');
  });
  it('UXA150-DM-004 · no moment from a first visit, a later date, or estimated terms', () => {
    const now = [view('car', { clearsOn: '2028-03-05' })];
    expect(debtMilestone(now, [], null, never, TODAY)).toBeNull();
    expect(debtMilestone(now, [], { car: { clearsOn: '2028-01-05', estimated: false } }, never, TODAY)).toBeNull();
    expect(debtMilestone([view('car', { clearsOn: '2028-01-05', estimated: true })], [], { car: { clearsOn: '2028-05-05', estimated: false } }, never, TODAY)).toBeNull();
    expect(clearsSnapshot(now)).toEqual({ car: { clearsOn: '2028-03-05', estimated: false } });
    expect(monthsBetween('2029-05-08', '2029-03-08')).toBe(2);
  });
  it('UXA150-DM-005 · the card sits on Debts and every ignored storage error says why', () => {
    expect(src('pages/Debts.tsx')).toContain('<DebtMilestoneCard views={viewList} />');
    expect(src('lib/debtMilestone.ts')).toMatch(/fault-ok: storage unavailable; the card shows again/);
  });
});

import { customRangeName } from '../reportRange';

describe('Reports · a custom range ending today has a name', () => {
  it('UXA150-RPT-001 · "Last 60 days", "Since …", "Today", or nothing when it ends on another day', () => {
    expect(customRangeName({ from: '2026-10-13', to: '2026-12-11' }, '2026-12-11')).toBe('Last 60 days');
    expect(customRangeName({ from: '2025-02-03', to: '2026-12-11' }, '2026-12-11')).toBe('Since 3 Feb 2025');
    expect(customRangeName({ from: '2026-12-11', to: '2026-12-11' }, '2026-12-11')).toBe('Today');
    expect(customRangeName({ from: '2026-02-01', to: '2026-02-28' }, '2026-12-11')).toBeNull();
    expect(src('pages/Reports.tsx')).toMatch(/customRangeName\(range\) \?\? option\.label/);
  });
});

import { getCat } from '../../constants';

describe('Global wording · the loan-payment category', () => {
  it('UXA150-WORD-001 · the category reads "Loan payment" in the app and in the server copies (id unchanged)', () => {
    expect(getCat('loan_emi').label).toBe('Loan payment');
    const rules = readFileSync(resolve(__dirname, '../../../../supabase/functions/_shared/whatsapp-dispatch-rules.ts'), 'utf8');
    expect(rules).toContain("loan_emi: 'Loan payment'");
    const webhook = readFileSync(resolve(__dirname, '../../../../supabase/functions/whatsapp-webhook/index.ts'), 'utf8');
    expect(webhook).toContain("loan_emi: 'Loan payment'");
  });
});
