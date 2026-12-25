// v10.150.0 (interaction audit #7) — the debt milestone: one calm card on Debts, shown once, dismissable.
// The rules (paid off · halfway · sooner) live in lib/debtMilestone.ts.
import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useStore } from '../../store';
import { fmt, today } from '../../lib/format';
import VyactMark from '../layout/VyactMark';
import type { LoanView } from '../../lib/loanSchedule';
import {
  clearsSnapshot, debtMilestone, markMilestoneSeen, milestoneSeen, readClearsSnapshot, writeClearsSnapshot,
  type DebtMilestone,
} from '../../lib/debtMilestone';

const months = (n: number) => `${n} month${n === 1 ? '' : 's'}`;
const longMonth = (iso: string) => {
  const [y, m] = iso.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' });
};

export function milestoneCopy(m: DebtMilestone, currency: string): { title: string; body: string } {
  switch (m.kind) {
    case 'paid_off':
      return { title: `${m.name} is paid off`, body: `All ${fmt(m.borrowed ?? 0, currency)} cleared. One payment fewer every month.` };
    case 'halfway':
      return { title: `${m.name} is half paid off`, body: `${fmt(m.cleared ?? 0, currency)} of ${fmt(m.borrowed ?? 0, currency)} cleared.` };
    case 'sooner':
      return m.debtFree
        ? { title: `Your debt-free date moved ${months(m.monthsSooner ?? 1)} closer`, body: `Everything clears in ${longMonth(m.clearsOn!)}.` }
        : { title: `${m.name} clears ${months(m.monthsSooner ?? 1)} sooner`, body: `Now ${longMonth(m.clearsOn!)}.` };
  }
}

export default function DebtMilestoneCard({ views }: { views: readonly LoanView[] }) {
  const transactions = useStore(s => s.transactions);
  const householdId = useStore(s => s.currentHouseholdId) || 'local';
  const currency = useStore(s => s.profile.baseCurrency);
  // The clear dates as last seen: read once per visit, so a payment made on this page is compared with them.
  const [previous] = useState(() => readClearsSnapshot(householdId));
  // One moment per visit: dismissing one does not reveal the next until the next visit.
  const [done, setDone] = useState(false);
  const milestone = useMemo(
    () => debtMilestone(views, transactions, previous, k => milestoneSeen(householdId, k), today()),
    [views, transactions, previous, householdId],
  );
  // Keep the snapshot current, so a moved date is celebrated in the visit it moved and not again.
  useEffect(() => { writeClearsSnapshot(householdId, clearsSnapshot(views)); }, [views, householdId]);
  if (!milestone || done) return null;

  const { title, body } = milestoneCopy(milestone, currency);
  const dismiss = () => { markMilestoneSeen(householdId, milestone.key); setDone(true); };
  return (
    <section aria-labelledby="debt-milestone-title" data-testid="debt-milestone" data-kind={milestone.kind}
      className="card-raised p-4 mb-4 relative">
      <button type="button" onClick={dismiss} aria-label={`Dismiss: ${title}`}
        className="absolute top-2 right-2 w-10 h-10 flex items-center justify-center text-ink-dim rounded-full hover:bg-bg3">
        <X size={16} aria-hidden />
      </button>
      <VyactMark size={36} motion="grow" className="text-ink mb-2" />
      <h2 id="debt-milestone-title" className="font-display text-lead font-semibold pr-10" style={{ color: 'var(--good-text)' }}>{title}</h2>
      <p className="text-small text-ink-mid mt-0.5">{body}</p>
    </section>
  );
}

