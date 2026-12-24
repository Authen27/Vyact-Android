// Vyact v9.1 §4 — Budgets page (rebuilt for the container + allocations model).
// A budget renders its EXPLICIT identity (month+year / year / custom name), its
// per-category allocation bars, and an overall bar. Clicking a budget (or a
// category within it) deep-links to the pre-filtered Transactions view (§8).

import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Sparkles, Target } from 'lucide-react';
import OverflowMenu from '../components/ui/OverflowMenu';
import { useStore } from '../store';
import { can } from '../lib/permissions';
import { useTranslation } from '../hooks';
import { Panel } from '../components/ui/Card';
import { fmt, today } from '../lib/format';
import { cumulativeSpendSeries } from '../lib/calculations';
import { budgetBarColor, budgetProgress, dayToDayBudgetOf, dayToDayLeftOf, monthOutlook } from '../lib/budgetProgress';
import { outlookBasisLabel, outlookSentence } from '../lib/outlookCopy';

import { getCat } from '../constants';
import Money from '../components/ui/Money';
import BudgetPaceChart from '../components/budgets/BudgetPaceChart';
import { sortBudgetsForDisplay } from '../lib/budgetOrdering';
import PageHead from '../components/ui/PageHead';
import EmptyState from '../components/ui/EmptyState';
import { useHeldRemovals } from '../lib/useHeldRemovals';
import { budgetTitle } from '../lib/budgetForm';
import { ListDetail } from '../components/layout/PageShapes';
import { moneyFlow } from '../lib/cashFlow';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// v10.22.1 — the displayed percentage and the bar width are NOT the same number.
//
// `pct` used to clamp at 100 and feed both, so ₹350 spent against a ₹300 budget
// read "100%" — identical to spending exactly ₹300. The magnitude of an overrun,
// which is the one thing a budget card exists to tell you, was invisible; only
// the terra tint distinguished the two.
//
// The clamp was there for the bar (a width over 100% overflows its trough), so
// it stays — on the bar alone. The number now tells the truth.
function pct(spent: number, limit: number) { return limit > 0 ? (spent / limit) * 100 : 0; }
function barPct(p: number) { return Math.min(p, 100); }
// v10.147.0 (UX audit C): spending exactly the budget is not over it — amber from 80% to 100%, red only above.
// v10.153.0 — the one bar colour rule (lib/budgetProgress budgetBarColor): green ≤70%, amber, blue at 100%, red over.

export default function Budgets() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const budgets       = useStore(s => s.budgets);
  const allocations   = useStore(s => s.budgetAllocations);
  const transactions  = useStore(s => s.transactions);
  const recurringSchedules = useStore(s => s.recurringSchedules);
  const debts         = useStore(s => s.debts);
  const profile       = useStore(s => s.profile);
  const rates         = useStore(s => s.rates);
  const openAddBudget  = useStore(s => s.openAddBudget);
  const openEditBudget = useStore(s => s.openEditBudget);
  const removeBudget   = useStore(s => s.removeBudget);
  const toast          = useStore(s => s.toast);
  const myRole         = useStore(s => s.myRole);
  // v9.5.0 — budgets are managed only by the household owner/admin; members view.
  const canManage      = can(myRole, 'manage_budgets');

  const cur = profile.baseCurrency;

  // §4.2 — nudge: no budget for the CURRENT month.
  const now = new Date();
  const nowKey = `${now.getFullYear()}-${now.getMonth() + 1}`;

  // per-budget resolved view: total, allocations with spend, overall spend.
  // v10.27.2 — budgets run current month → oldest (lib/budgetOrdering), and the
  // categories inside each run most-utilised first. Display order only.
  // Track E, E5 (owner, E-6): the ONE budget-progress basis (lib/budgetProgress.ts). The total counts ALL
  // spending in the budget's period (it used to subtract only allocated spending from the full total), each
  // line is measured over the budget's own period, and spending nothing was allocated to is listed as
  // "not planned".
  const rows = useMemo(() => sortBudgetsForDisplay(budgets, new Date()).map(b => ({
    b,
    p: budgetProgress(b, allocations, transactions, { baseCurrency: cur, rates }),
    allocationCount: allocations.filter(a => a.budgetId === b.id).length,
    // nowKey re-sorts when the month rolls over while the page is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [budgets, allocations, transactions, cur, rates, nowKey]);
  const hasCurrentMonth = budgets.some(b => b.scope === 'month'
    && b.periodYear === now.getFullYear() && b.periodMonth === now.getMonth() + 1);
  // Board C — the current-month budget drives the pace hero.
  const currentMonthRow = rows.find(r => r.b.scope === 'month'
    && r.b.periodYear === now.getFullYear() && r.b.periodMonth === now.getMonth() + 1);

  // Aurora 4.0 CF6 — names the budget, its allocations, and that the spending stays.
  // v10.149.0 (interaction audit #1) — no question first: the card goes at once with Undo, and the budget is
  // deleted when Undo's time is up (lib/useHeldRemovals). Spending is never touched, as before.
  const { hidden, hold } = useHeldRemovals();
  function del(id: string) {
    const row = rows.find(r => r.b.id === id);
    if (!row) return;
    hold(id, `${budgetTitle(row.b)} budget deleted · its spending stays`, () => removeBudget(id));
  }

  return (
    <div className="ui-pilot">
      <PageHead
        title={t('budgets')}
        subtitle="Monthly and yearly budgets, split by category"
        action={canManage ? { label: 'Add budget', icon: true, entity: 'budget', onClick: openAddBudget } : undefined}
        aside={!canManage && (
          <span className="ui-label well px-2.5 py-1.5" title="Budgets are managed by the household owner or admin">View only</span>
        )}
      />

      {/* v10.148.0 (desktop templates) — list and panel: the summary sits beside the list from 1024px up, and
          above it on phones and tablets, exactly where it was. */}
      <ListDetail asideLabel="This month’s budget" aside={<>
      {/* §4.2 — create nudge for the current month (owner/admin only) */}
      {!hasCurrentMonth && canManage && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-r3 border border-coral/30 bg-coral/[0.06] px-4 py-3">
          <span className="text-body text-ink">
            <Sparkles size={14} className="inline mr-1.5 -mt-0.5 text-coral" />
            No budget for {MONTHS[now.getMonth()]} {now.getFullYear()} yet.
          </span>
          <button className="btn-secondary text-body" onClick={openAddBudget}>Create {MONTHS[now.getMonth()]} {now.getFullYear()}</button>
        </div>
      )}

      {/* Board C M1/D1 — current-month pace hero: a cumulative-spend-vs-limit
          chart (dashed limit line · today dot · dotted run-rate projection)
          over a left accent spine, with a plain-language daily allowance and
          the overall-usage trough beneath. */}
      {currentMonthRow && (() => {
        const { b, p } = currentMonthRow;
        const totalBase = p.limit;
        const overall = p.pct;
        const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        const daysLeft = Math.max(1, daysInMonth - now.getDate() + 1);
        const remaining = p.left;
        // v10.153.0 (owner decision 19 Dec 2026): the daily allowance is the day-to-day budget left ÷ days left, so rent
        // and other fixed bills (paid or not) never shrink or inflate it.
        const dayLeft = dayToDayLeftOf(p) ?? remaining;
        const perDay = Math.max(0, dayLeft) / daysLeft;
        // Cumulative series of ALL spending (the total's basis, E5), day 1 → today.
        const todayStr = today();
        const upto = todayStr > p.end ? p.end : todayStr;
        const series = cumulativeSpendSeries(transactions, null, p.start, upto, cur, rates);
        // v10.147.0 — the badge and the line under it come from ONE projection (monthOutlook), the one the
        // Dashboard, Insights and Pip use: bills count once, bills still due are added. They can no longer
        // say "on pace" above "lands over".
        const outlook = monthOutlook({ transactions, schedules: recurringSchedules, debts, limit: totalBase, baseCurrency: cur, rates,
          dayToDayBudget: dayToDayBudgetOf(p) });
        const projectedEnd = outlook.projected;
        const projUnder = totalBase - projectedEnd;
        const sentence = outlookSentence(outlook, cur);
        const early = outlookBasisLabel(outlook);
        const status = outlook.verdict === 'over' ? { label: 'heading over', tone: 'terra' }
          : outlook.verdict === 'close' ? { label: 'close to limit', tone: 'honey' }
          : outlook.verdict === 'under' ? { label: 'on track', tone: 'sage' } : null;
        return (
          <div className="card-raised p-5 mb-4 overflow-hidden" data-testid="budget-hero">
            <span className="absolute left-0 top-3.5 bottom-3.5 w-[3px] rounded-full" style={{ background: 'var(--accent)' }} />
            <div className="flex justify-between items-start gap-3">
              <div className="min-w-0">
                <div className="mono-label mb-1.5">{budgetTitle(b)} · month budget</div>
                <div className="num font-bold text-display leading-tight tracking-tight text-ink">{fmt(Math.max(remaining, 0), cur)}</div>
              </div>
              <div className="text-right flex-shrink-0">
                {status && <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-meta font-display font-semibold text-${status.tone}`}
                  style={{ background: `color-mix(in srgb, hsl(var(--${status.tone})) 16%, transparent)` }}>
                  {status.label}
                </span>}
                {/* v10.148.0 (Android UX audit #12) — no Edit / Delete beside the headline figure: this month's budget
                    has its actions once, on its card below (Delete in its ⋯ menu). */}
              </div>
            </div>
            <div className="text-small text-ink-dim mt-1 mb-2">
              left of <b className="num text-ink-mid">{fmt(totalBase, cur)}</b> ·{' '}
              {remaining <= 0
                ? <b className="text-terra">{fmt(Math.abs(remaining), cur)} over</b>
                : <b className="text-sage" data-testid="budget-daily">spend up to {fmt(perDay, cur)} a day to stay on budget</b>}
              {' '}· {daysLeft} day{daysLeft === 1 ? '' : 's'} to go
            </div>
            {/* v10.153.0 — the "Set aside this month" target, beside the budget and never inside its total. */}
            {(b.setAside ?? 0) > 0 && (() => {
              const put = moneyFlow(transactions, p.start, p.end, cur, rates).invested;
              return (
                <div className="text-small text-ink-mid mb-2" data-testid="budget-set-aside-progress">
                  Set aside this month: <b className="num text-ink">{fmt(put, cur)}</b> of {fmt(b.setAside!, cur)}
                  {put >= b.setAside! ? <span className="text-sage"> · done</span> : null}
                </div>
              );
            })()}
            <BudgetPaceChart series={series} limit={totalBase} daysInMonth={daysInMonth} currency={cur} projectedEnd={projectedEnd} />
            <div className="flex justify-between gap-2 text-caption text-ink-dim mt-1 mb-1">
              <span>{MONTHS[now.getMonth()]} 1</span>
              <span>{MONTHS[now.getMonth()]} {daysInMonth}</span>
            </div>
            {sentence && (
              <p className={`text-small mb-2 ${projUnder >= 0 ? 'text-ink-mid' : 'text-terra'}`} data-testid="budget-outlook">
                {sentence}{early && <span className="text-ink-dim"> {early}.</span>}
              </p>
            )}
            <div className="trough h-1.5">
              <div className="h-full rounded-full chart-grow" style={{ width: `${barPct(overall)}%`, background: budgetBarColor(overall) }} />
            </div>
          </div>
        );
      })()}
      </>}>

      {rows.length === 0 ? (
        <Panel>
          <EmptyState icon={<Target size={22} />} title="No budgets yet"
            message={canManage ? 'Set one for this month and each category shows what is left as you spend.' : 'The household owner or an admin can set one; it shows here when they do.'}
            action={canManage ? { label: 'Set a budget', onClick: openAddBudget } : undefined}
            hint={canManage ? 'or ask Pip: "suggest a budget from last month"' : undefined} />
        </Panel>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3 mt-3">
          {rows.filter(r => !hidden.has(r.b.id)).map(({ b, p }) => {
            const { limit: totalBase, spent, lines: allocs, notPlanned } = p;
            const overall = p.pct;
            return (
              <div key={b.id} data-testid="budget-card" className="tile !rounded-r3 p-4 min-w-0">
                <div className="flex items-start justify-between mb-2 gap-2">
                  <button onClick={() => navigate(`/transactions?budgetId=${b.id}`)}
                    className="font-semibold text-ink text-lead truncate hover:text-coral text-left" title="View transactions">
                    {budgetTitle(b)}
                  </button>
                  {canManage && (
                    <div className="flex gap-1 flex-shrink-0 items-center">
                      <button onClick={() => openEditBudget(b)} className="row-action" aria-label="Edit budget" title="Edit"><Pencil size={14} /></button>
                      {/* v10.148.0 (Android UX audit #12) — the destructive action behind ⋯ ("hide the ejector seat"). */}
                      <OverflowMenu ariaLabel={`More actions for the ${budgetTitle(b)} budget`} label=""
                        items={[{ label: 'Delete budget', onSelect: () => { void del(b.id); } }]} />
                    </div>
                  )}
                </div>
                {/* overall */}
                <div className="flex justify-between items-center text-small mb-1">
                  <span className="text-ink-mid">
                    <Money amount={spent} currency={cur} className="font-semibold text-ink" maxChars={9} />
                    <span className="text-ink-dim"> / </span>
                    <Money amount={totalBase} currency={cur} maxChars={9} />
                  </span>
                  <span className={overall > 100 ? 'text-terra font-medium' : 'text-ink-dim'}>{Math.round(overall)}%</span>
                </div>
                <div className="trough h-2 mb-3">
                  <div className="h-full rounded-full chart-grow transition-all" style={{ width: `${barPct(overall)}%`, background: budgetBarColor(overall) }} />
                </div>
                {/* allocations */}
                {allocs.length === 0 && (
                  <p className="text-meta text-ink-dim mb-1.5">No category allocations — edit to add some.</p>
                )}
                {(allocs.length > 0 || notPlanned.length > 0) && (
                  <div className="space-y-1.5">
                    {allocs.map((a, ai) => {
                      const ap = pct(a.spent, a.limit);
                      const c = getCat(a.category);
                      return (
                        <button key={a.category} onClick={() => navigate(`/transactions?budgetId=${b.id}&cat=${a.category}`)}
                          className="w-full text-left group">
                          <div className="flex justify-between items-center text-meta mb-0.5">
                            <span className="text-ink-mid group-hover:text-coral truncate">{c.icon} {c.label}</span>
                            <span className="text-ink-dim flex-shrink-0">
                              <Money amount={a.spent} currency={cur} maxChars={7} /> / <Money amount={a.limit} currency={cur} maxChars={7} />
                            </span>
                          </div>
                          <div className="trough h-1.5">
                            <div className="h-full rounded-full chart-grow" style={{ width: `${barPct(ap)}%`, animationDelay: `${ai * 60}ms`, background: budgetBarColor(ap) }} />
                          </div>
                        </button>
                      );
                    })}
                    {/* E5 (owner): spending in a category with nothing allocated. v10.149.0 (owner critique, copy sweep):
                        said ONCE, calmly — it is not "over" anything, nothing was planned for it. One group with its total,
                        plain rows (no red, no bars), and the next step. Red stays for lines past their limit. */}
                    {notPlanned.length > 0 && (
                      <div data-testid="budget-outside" className="mt-3 pt-2.5 border-t border-line">
                        <div className="flex justify-between items-center text-meta text-ink-mid mb-1">
                          <span>Outside this budget · {notPlanned.length} {notPlanned.length === 1 ? 'category' : 'categories'}</span>
                          <Money amount={notPlanned.reduce((t, a) => t + a.spent, 0)} currency={cur} maxChars={8} className="text-ink" />
                        </div>
                        {notPlanned.map(a => {
                          const c = getCat(a.category);
                          return (
                            <button key={`np-${a.category}`} data-testid="budget-not-planned"
                              onClick={() => navigate(`/transactions?budgetId=${b.id}&cat=${a.category}`)}
                              className="w-full text-left flex justify-between items-center text-meta py-0.5 gap-2 group">
                              <span className="text-ink-dim group-hover:text-coral truncate">{c.icon} {c.label}</span>
                              <span className="text-ink-dim flex-shrink-0"><Money amount={a.spent} currency={cur} maxChars={7} /></span>
                            </button>
                          );
                        })}
                        {canManage && (
                          <button type="button" onClick={() => openEditBudget(b)} className="text-meta font-medium mt-1 min-h-[32px]"
                            style={{ color: 'var(--accent-text)' }}>
                            Add {notPlanned.length === 1 ? 'it' : 'them'} to the budget
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      </ListDetail>
    </div>
  );
}
