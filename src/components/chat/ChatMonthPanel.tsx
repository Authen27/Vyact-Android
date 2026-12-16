// v10.148.0 (desktop templates, shape 4A) — beside Pip on wide screens (≥1200px): the month's own figures, counted
// exactly like the dashboard (reportable rows, your share of a split), so what Pip says can be checked at a glance.
// Below 1200px it is not drawn: the chat keeps the width, and phones are unchanged.
import { useMemo } from 'react';
import { useStore } from '../../store';
import { monthlyData } from '../../lib/calculations';
import { fmt, fmtSigned, monthName, nowMonthKey } from '../../lib/format';

export default function ChatMonthPanel() {
  const txns = useStore(s => s.transactions);
  const currency = useStore(s => s.profile.baseCurrency);
  const key = nowMonthKey();
  const m = useMemo(() => monthlyData(txns, key, currency, {}), [txns, key, currency]);
  return (
    <aside aria-label="This month" data-testid="chat-month-panel"
      className="hidden min-[1200px]:block w-[300px] flex-shrink-0 self-start rounded-r3 p-4" style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>
      <h2 className="text-body font-semibold text-ink">{monthName(key)} so far</h2>
      <p className="text-meta text-ink-dim mt-0.5 mb-3">The figures Pip answers from.</p>
      <dl className="space-y-2 text-body">
        <div className="flex justify-between gap-3"><dt className="text-ink-mid">In</dt><dd className="num text-sage">{fmt(m.income, currency)}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-ink-mid">Out</dt><dd className="num text-ink">{fmt(m.expense, currency)}</dd></div>
        <div className="flex justify-between gap-3 border-t border-line pt-2"><dt className="text-ink-mid">Net</dt>
          <dd className={`num font-semibold ${m.net >= 0 ? 'text-sage' : 'text-terra'}`}>{fmtSigned(m.net, currency)}</dd></div>
      </dl>
    </aside>
  );
}
