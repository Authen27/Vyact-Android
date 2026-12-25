// v10.149.0 (interaction audit #7) — the month-end review card: a calm ending for the month just closed, once.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useStore } from '../../store';
import Money from '../ui/Money';
import VyactMark from '../layout/VyactMark';
import { getCat } from '../../constants';
import { monthName } from '../../lib/format';
import { markMonthClosedSeen, monthClosed, monthClosedSeen } from '../../lib/monthClosed';

export default function MonthClosedCard() {
  const transactions = useStore(s => s.transactions);
  const budgets = useStore(s => s.budgets);
  const householdId = useStore(s => s.currentHouseholdId) || 'local';
  const currency = useStore(s => s.profile.baseCurrency);
  const rates = useStore(s => s.rates);
  const openAddBudget = useStore(s => s.openAddBudget);
  const now = useMemo(() => new Date(), []);
  const recap = useMemo(() => monthClosed(transactions, now, currency, rates), [transactions, now, currency, rates]);
  const [hidden, setHidden] = useState(() => !!recap && monthClosedSeen(householdId, recap.monthKey));
  if (!recap || hidden) return null;

  const closed = monthName(recap.monthKey).split(' ')[0];
  const nowName = now.toLocaleString(undefined, { month: 'long' });
  const hasBudget = budgets.some(b => b.scope === 'month' && b.periodYear === now.getFullYear() && b.periodMonth === now.getMonth() + 1);
  const dismiss = () => { markMonthClosedSeen(householdId, recap.monthKey); setHidden(true); };
  const top = recap.topCategory ? getCat(recap.topCategory.id) : null;

  return (
    <section aria-labelledby="month-closed-title" data-testid="month-closed" className="card-raised p-5 mb-4 relative">
      <button type="button" onClick={dismiss} aria-label={`Dismiss the ${closed} summary`}
        className="absolute top-2 right-2 w-10 h-10 flex items-center justify-center text-ink-dim rounded-full hover:bg-bg3">
        <X size={16} aria-hidden />
      </button>
      {/* Rising strokes would say the wrong thing over a month that ended in the red. */}
      {recap.kept >= 0 && <VyactMark size={36} motion="grow" className="text-ink mb-2" />}
      <h2 id="month-closed-title" className="font-display text-title font-semibold text-ink pr-10">{closed} is closed</h2>
      <p className="text-small text-ink-mid mt-0.5">{recap.entries} entries. Here is how it ended.</p>
      <dl className="grid grid-cols-3 gap-3 mt-4">
        {[
          { label: 'In', value: recap.income, cls: 'text-sage' },
          { label: 'Out', value: recap.spent, cls: 'text-ink' },
          { label: recap.kept >= 0 ? 'Kept' : 'Over', value: Math.abs(recap.kept), cls: recap.kept >= 0 ? 'text-sage' : 'text-terra' },
        ].map(s => (
          <div key={s.label} className="min-w-0">
            <dt className="text-meta text-ink-dim">{s.label}</dt>
            <dd className={`num text-lead font-semibold ${s.cls}`}><Money amount={s.value} currency={currency} maxChars={9} /></dd>
          </div>
        ))}
      </dl>
      <p className="text-small text-ink-mid mt-3">
        {recap.keptPct !== null && recap.kept >= 0 ? `You kept ${recap.keptPct}% of what came in.` : recap.kept < 0 ? 'Spending went past what came in.' : ''}
        {top ? ` The most went on ${top.label}.` : ''}
      </p>
      <div className="flex flex-wrap gap-2 mt-4">
        {hasBudget
          ? <Link to="/budgets" onClick={dismiss} className="btn-primary min-h-[44px] inline-flex items-center">See {nowName}&apos;s budget</Link>
          : <button type="button" onClick={() => { dismiss(); openAddBudget(); }} className="btn-primary min-h-[44px]">Set {nowName}&apos;s budget</button>}
        <Link to={`/reports?range=custom&start=${recap.monthKey}-01&end=${recap.monthKey}-${new Date(Number(recap.monthKey.slice(0, 4)), Number(recap.monthKey.slice(5, 7)), 0).getDate()}&group=week`}
          className="btn-ghost min-h-[44px] inline-flex items-center">See {closed} in Reports</Link>
      </div>
    </section>
  );
}
