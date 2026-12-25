// Vyact v10.32.0 — the approval-aware bill calendar on Recurring
// (lib/billCalendar.ts holds the contract). An agenda grouped by date for the next
// 7, 30 or 60 days. Each occurrence says what the engine will do with it; the one
// occurrence awaiting approval can be approved or skipped here, through the same
// store actions the notification uses. Nothing is posted by viewing it.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store';
import { billCalendar, type BillOccurrence, type BillStatus } from '../../lib/billCalendar';
import { fmt, formatDate, today, dayHeaderLabel } from '../../lib/format';
import { getCat } from '../../constants';
import InfoNote from '../ui/InfoNote';
import SegRail from '../ui/SegRail';
import { offerUndo } from '../../lib/undoable';
import { entryIcon } from '../../lib/entryIcon';

const HORIZONS = [7, 30, 60] as const;
type Horizon = typeof HORIZONS[number];

/** The readable text shade of each status fill (light theme: >= 4.5:1). */
const STATUS_TEXT: Record<string, string> = { honey: 'var(--warn-text)', sage: 'var(--good-text)', denim: 'var(--info-text)' };

const STATUS: Record<BillStatus, { label: string; tone: string }> = {
  'awaiting-approval': { label: 'Awaiting your approval', tone: 'honey' },
  auto: { label: 'Posts automatically', tone: 'sage' },
  'approval-when-due': { label: 'You approve when due', tone: 'denim' },
  posted: { label: 'Posted', tone: 'ink-dim' },
  'card-due': { label: 'Card bill · pay from your bank', tone: 'denim' },
};

function dayHeading(date: string, dateFormat: Parameters<typeof formatDate>[1]): string {
  const now = today();
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${now}T00:00:00Z`)) / 86_400_000);
  const relative = days < 0 ? `${-days} day${days === -1 ? '' : 's'} overdue` : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
  // v10.148.0 (Part B) — the same day header as the lists ("Thu, May 28"; the year only when it isn't this one).
  const label = dayHeaderLabel(date, dateFormat).replace(/^(Today|Yesterday|Tomorrow) · /, '');
  return `${label} · ${relative}`;
}

export default function BillCalendar() {
  const schedules = useStore(s => s.recurringSchedules);
  const transactions = useStore(s => s.transactions);
  const debts = useStore(s => s.debts);
  const accounts = useStore(s => s.accounts);
  const navigate = useNavigate();
  const baseCurrency = useStore(s => s.profile.baseCurrency);
  const dateFormat = useStore(s => s.profile.dateFormat);
  const rates = useStore(s => s.rates);
  const approveRecurring = useStore(s => s.approveRecurring);
  const skipRecurring = useStore(s => s.skipRecurring);
  const unskipRecurring = useStore(s => s.unskipRecurring);
  const toast = useStore(s => s.toast);
  const [horizon, setHorizon] = useState<Horizon>(30);
  const [busy, setBusy] = useState<string | null>(null);

  const calendar = useMemo(
    () => billCalendar({ schedules, transactions, baseCurrency, rates, horizonDays: horizon, debts, accounts }),
    [schedules, transactions, baseCurrency, rates, horizon, debts, accounts],
  );

  const keyOf = (item: BillOccurrence) => `${item.scheduleId}|${item.date}`;

  async function approve(item: BillOccurrence) {
    setBusy(keyOf(item));
    try {
      const posted = await approveRecurring(item.scheduleId, item.date);
      toast(posted ? 'Approved — transaction posted' : 'Already handled', posted ? 'success' : 'info');
    } catch {
      toast('Could not approve this bill. Please retry.', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function skip(item: BillOccurrence) {
    const schedule = schedules.find(row => row.id === item.scheduleId);
    if (!schedule || schedule.nextDueDate !== item.date) return;
    // Aurora 4.0 CF8 — skipping is reversible, so it happens at once with an 8-second Undo.
    setBusy(keyOf(item));
    try {
      const skipped = await skipRecurring(schedule.id, item.date);
      if (!skipped) toast('Already handled', 'info');
      else offerUndo(toast, `${item.description || 'Bill'} skipped for ${formatDate(item.date, dateFormat)}`, () => unskipRecurring(schedule));
    } catch (error) {
      toast(`Could not skip: ${(error as Error).message}`, 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-label="Bill calendar" className="mb-5 min-w-0">
      <div className="flex items-end justify-between gap-3 flex-wrap mb-2">
        <div className="min-w-0">
          <h2 className="font-display text-title font-medium text-ink">Bill calendar</h2>
          <InfoNote className="mt-1" line="Bills and pay coming up." label="About the bill calendar">
            <p>Nothing posts until it is due and approved, or auto-approved. Not a balance forecast.</p>
          </InfoNote>
        </div>
        <SegRail
          label="Calendar horizon"
          value={String(horizon)}
          onChange={v => setHorizon(Number(v) as Horizon)}
          options={HORIZONS.map(days => ({ value: String(days), label: `Next ${days} days` }))}
        />
      </div>

      <dl className="flex flex-wrap gap-x-5 gap-y-1 text-body mb-3">
        <div className="flex gap-1.5"><dt className="text-ink-dim">Going out</dt><dd className="num text-ink">{fmt(calendar.outgoing, baseCurrency)}</dd></div>
        <div className="flex gap-1.5"><dt className="text-ink-dim">Coming in</dt><dd className="num text-sage">{fmt(calendar.incoming, baseCurrency)}</dd></div>
        {calendar.investing > 0 && <div className="flex gap-1.5"><dt className="text-ink-dim">To investments</dt><dd className="num text-ink">{fmt(calendar.investing, baseCurrency)}</dd></div>}
        {calendar.awaitingApproval > 0 && <div className="flex gap-1.5"><dt className="text-ink-dim">Awaiting approval</dt><dd className="num" style={{ color: 'var(--warn-text)' }}>{calendar.awaitingApproval}</dd></div>}
      </dl>

      {calendar.days.length === 0 ? (
        <p className="text-body text-ink-mid py-4 border-y border-line">No recurring bills or income in the next {horizon} days.</p>
      ) : (
        <ol className="border-y border-line divide-y divide-line">
          {calendar.days.map(day => (
            <li key={day.date} className="py-3 min-w-0">
              <h3 className="text-meta text-ink-dim mb-2">{dayHeading(day.date, dateFormat)}</h3>
              <ul className="space-y-2">
                {day.items.map(item => {
                  const status = STATUS[item.status];
                  const isIncome = item.type === 'income';
                  const cat = getCat(item.category);
                  return (
                    <li key={keyOf(item)} data-testid="bill-occurrence" className="flex items-center gap-3 flex-wrap min-w-0">
                      <span className="text-lead leading-none w-6 text-center" aria-hidden>{item.cardAccountId ? '💳' : entryIcon(item.type, item.category)}</span>
                      <div className="flex-1 min-w-[10rem]">
                        <div className="text-body text-ink [overflow-wrap:anywhere]">{item.description || cat.label}</div>
                        <div className={`text-meta ${status.tone === 'ink-dim' ? 'text-ink-dim' : ''}`} style={status.tone === 'ink-dim' ? undefined : { color: STATUS_TEXT[status.tone] }}>{status.label}</div>
                      </div>
                      <span className={`num text-body ${isIncome ? 'text-sage' : 'text-ink'}`}>
                        {isIncome ? '+' : item.type === 'expense' ? '−' : ''}{fmt(item.amount, baseCurrency)}
                      </span>
                      {item.actionable && item.debtId && (
                        // W4g (D19): a loan's EMI is paid from the loan (its Pay sheet), never approved here.
                        <div className="flex gap-2 w-full sm:w-auto sm:ml-2">
                          <button type="button" className="btn-primary min-h-[44px] px-4" onClick={() => navigate(`/debts?pay=${item.debtId}`)}>Pay</button>
                        </div>
                      )}
                      {item.actionable && !item.debtId && (
                        <div className="flex gap-2 w-full sm:w-auto sm:ml-2">
                          <button type="button" className="btn-primary min-h-[44px] px-4" disabled={busy === keyOf(item)} onClick={() => approve(item)}>Approve</button>
                          <button type="button" className="btn-ghost min-h-[44px] px-3" disabled={busy === keyOf(item)} onClick={() => skip(item)}>Skip once</button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
