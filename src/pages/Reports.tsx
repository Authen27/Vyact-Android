import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { useTranslation } from '../hooks';
import { Panel } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import EstimatedTag from '../components/ui/EstimatedTag';
import { Input, Select } from '../components/ui/Input';
import { CategoryDonut } from '../components/charts/DonutCharts';
import {
  IncomeExpenseArea, NetBarChart, CategoryBars, BudgetActualBars,
} from '../components/charts/ReportCharts';
import { reportableTxns, effectiveAmount } from '../lib/calculations';
import { fmt, fmtSigned, formatDate, getMonthKey, nowMonthKey, today } from '../lib/format';
import { useCategoryClassifications } from '../lib/categorization';
import { computeNetWorth } from '../lib/netWorth';
import { reportAccountId, type ReportPeriod } from '../lib/reportsModel';
import {
  GROUPINGS, MAX_BUCKETS, RANGE_PRESETS, effectiveGrouping, firstReportableDate, fittingFrom, groupingFromParam, inRange, rangeBuckets,
  customRangeName, rangeFromParams, rangeLabel, resolveRange, writeRangeParams, type RangePreset,
} from '../lib/reportRange';
import { budgetTrends, type BudgetTrendRow } from '../lib/budgetTrends';
import { baselineLabel, essentialRunway, RUNWAY_BASELINE_MONTHS } from '../lib/essentialRunway';
import Money from '../components/ui/Money';
import SavedViewsBar from '../components/savedViews/SavedViewsBar';
import InfoNote from '../components/ui/InfoNote';
import SegRail from '../components/ui/SegRail';
import PageHead from '../components/ui/PageHead';
import { METRIC } from '../lib/glossary';
import { savingsRatePct, SAVINGS_RATE_BASIS } from '../lib/ratios';
import { moneyFlow } from '../lib/cashFlow';

type Period = ReportPeriod;
const PERIOD_LABELS: Record<Period, string> = { day: 'Day', week: 'Week', month: 'Month', quarter: 'Quarter', year: 'Year' };
const PERIOD_TITLE: Record<Period, string>  = { day: 'Daily', week: 'Weekly', month: 'Monthly', quarter: 'Quarterly', year: 'Annual' };
const TREND_STATUS: Record<BudgetTrendRow['status'], string> = { under: 'Under', on: 'On budget', over: 'Over', 'in-progress': 'In progress' };

export default function Reports() {
  const { t } = useTranslation();
  const txns = useStore(s => s.transactions);
  const profile = useStore(s => s.profile);
  const personal = profile.household === 'personal';
  const rates = useStore(s => s.rates);
  const members = useStore(s => s.members);
  const accounts = useStore(s => s.accounts);
  const assets = useStore(s => s.assets);
  const debts = useStore(s => s.debts);
  const budgets = useStore(s => s.budgets);
  const budgetAllocations = useStore(s => s.budgetAllocations);
  const baseCur = profile.baseCurrency;
  const classifications = useCategoryClassifications();
  const [searchParams, setSearchParams] = useSearchParams();
  const fromSavings = searchParams.get('from') === 'savings';

  // v10.31.0 — ONE date range drives every flow view below (lib/reportRange.ts).
  // It lives in the URL, so a reload or a shared link shows the same window.
  const firstDate = useMemo(() => firstReportableDate(txns), [txns]);
  const range = useMemo(() => rangeFromParams(searchParams, firstDate), [searchParams, firstDate]);
  const requestedGrouping = groupingFromParam(searchParams.get('group'));
  const { grouping: period, coarsened } = useMemo(() => effectiveGrouping(range, requestedGrouping), [range, requestedGrouping]);

  // v10.146.0 — every change is built on the LATEST parameters, not this render's. React Router 7 applies a
  // search-param change in a transition, so a second change made before the re-render (pick "This month", then
  // "Day" at once) used to write the old range back over the first, and Day stayed coarsened (RPT-FC-001).
  const latestParams = useRef(searchParams);
  useEffect(() => { latestParams.current = searchParams; }, [searchParams]);
  function writeParams(build: (current: URLSearchParams) => URLSearchParams) {
    const next = build(latestParams.current);
    latestParams.current = next;
    setSearchParams(next, { replace: true });
  }

  // v10.149.0 (owner critique #2) — a grouping the range is too long for narrows the RANGE (to the latest window
  // that fits), instead of quietly drawing a different grouping than the one pressed.
  const [periodNote, setPeriodNote] = useState<string | null>(null);
  // The note belongs to the range it describes: any other range clears it.
  const noteRange = useRef<string | null>(null);
  useEffect(() => {
    if (noteRange.current !== `${range.from}|${range.to}`) { noteRange.current = null; setPeriodNote(null); }
  }, [range.from, range.to]);
  function choosePeriod(p: Period) {
    const current = rangeFromParams(latestParams.current, firstDate);
    if (!effectiveGrouping(current, p).coarsened) {
      setPeriodNote(null);
      writeParams(params => writeRangeParams(params, rangeFromParams(params, firstDate), p));
      return;
    }
    const from = fittingFrom(p, current.to);
    noteRange.current = `${from}|${current.to}`;
    applyRange('custom', from, current.to, p);
    setPeriodNote(`${PERIOD_LABELS[p]} shows up to ${MAX_BUCKETS} bars, so the range now starts ${formatDate(from, profile.dateFormat)}.`);
  }

  function applyRange(preset: RangePreset, from: string, to: string, grouping?: Period) {
    const next = resolveRange({ preset, from, to }, firstDate);
    // An in-progress custom edit (e.g. a start after the end) keeps the current window.
    if (preset === 'custom' && next.preset !== 'custom') return;
    writeParams(current => writeRangeParams(current, next, grouping ?? groupingFromParam(current.get('group'))));
  }

  // Savings banner: compute current-month income/expense for the formula display.
  const currentMk = nowMonthKey();
  const savingsIncome = useMemo(() =>
    reportableTxns(txns).filter(t => t.type === 'income' && getMonthKey(t.date) === currentMk)
      .reduce((s, t) => s + effectiveAmount(t, baseCur, rates), 0),
    [txns, baseCur, rates, currentMk]);
  const savingsExpense = useMemo(() =>
    reportableTxns(txns).filter(t => t.type === 'expense' && getMonthKey(t.date) === currentMk)
      .reduce((s, t) => s + effectiveAmount(t, baseCur, rates), 0),
    [txns, baseCur, rates, currentMk]);
  // v10.153.0 — the one savings rate (lib/ratios): so far this month; investments and loan principal count as saved.
  const savingsRate = savingsRatePct(savingsIncome, savingsExpense);
  const position = useMemo(() => computeNetWorth({ assets, accounts, debts, transactions: txns }, baseCur, rates), [assets, accounts, debts, txns, baseCur, rates]);
  const runway = useMemo(() => essentialRunway({
    transactions: txns, classifications, liquidAssets: position.liquidAssets, baseCurrency: baseCur, rates,
  }), [txns, classifications, position.liquidAssets, baseCur, rates]);

  // Flow views: every one of these reads the same range.
  // v10.153.0 (owner decision 19 Dec 2026): buckets that end before the household's first entry are not months it
  // had — they are left out of the averages and the charts ("Average over 1 month", not "over 12 months").
  const firstEntry = useMemo(() => txns.reduce<string | null>((a, t) => (t.excluded ? a : !a || t.date < a ? t.date : a), null), [txns]);
  const data = useMemo(() => rangeBuckets(txns, range, period, baseCur, rates)
    .filter(b => firstEntry != null && b.end >= firstEntry), [txns, range, period, baseCur, rates, firstEntry]);
  const rangeRows = useMemo(() => inRange(txns, range), [txns, range]);
  const flow = useMemo(() => moneyFlow(txns, range.from, range.to, baseCur, rates), [txns, range.from, range.to, baseCur, rates]);

  const allInc = rangeRows.filter(t => t.type === 'income').reduce((s, t) => s + effectiveAmount(t, baseCur, rates), 0);
  const allExp = rangeRows.filter(t => t.type === 'expense').reduce((s, t) => s + effectiveAmount(t, baseCur, rates), 0);
  const avgNet = data.length ? data.reduce((s, d) => s + d.net, 0) / data.length : 0;

  const donutData = useMemo(() => {
    const by: Record<string, number> = {};
    rangeRows.filter(t => t.type === 'expense')
      .forEach(t => { by[t.category] = (by[t.category] || 0) + effectiveAmount(t, baseCur, rates); });
    return Object.entries(by).sort(([, a], [, b]) => b - a).map(([catId, amount]) => ({ catId, amount }));
  }, [rangeRows, baseCur, rates]);

  // Needs vs Wants breakdown for the range
  const needsWants = useMemo(() => {
    let needs = 0, wants = 0, unclassified = 0;
    donutData.forEach(({ catId, amount }) => {
      const tag = classifications[catId];
      if (tag === 'need') needs += amount;
      else if (tag === 'want') wants += amount;
      else unclassified += amount;
    });
    return { needs, wants, unclassified };
  }, [donutData, classifications]);

  const topCats = useMemo(() => donutData.slice(0, 8), [donutData]);

  const byMember = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();
    rangeRows.forEach(tx => {
      const key = tx.initiatedBy || tx.memberId || '';
      const cur = map.get(key) || { income: 0, expense: 0 };
      const amt = effectiveAmount(tx, baseCur, rates);
      if (tx.type === 'income') cur.income += amt;
      else if (tx.type === 'expense') cur.expense += amt;
      map.set(key, cur);
    });
    const rows = [...map.entries()].map(([id, v]) => ({
      id,
      name: members.find(m => m.id === id)?.name || (id ? '—' : 'Unassigned'),
      income: v.income,
      expense: v.expense,
      net: v.income - v.expense,
    }));
    rows.sort((a, b) => b.expense - a.expense);
    return rows;
  }, [rangeRows, baseCur, rates, members]);

  const byAccount = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();
    rangeRows.forEach(tx => {
      const key = reportAccountId(tx, accounts);
      const cur = map.get(key) || { income: 0, expense: 0 };
      const amt = effectiveAmount(tx, baseCur, rates);
      if (tx.type === 'income') cur.income += amt;
      else if (tx.type === 'expense') cur.expense += amt;
      map.set(key, cur);
    });
    const rows = [...map.entries()].map(([id, v]) => {
      const acc = accounts.find(a => a.id === id || a.assetId === id);
      return {
        id,
        name: acc?.name || (id ? '—' : 'No account'),
        income: v.income,
        expense: v.expense,
        net: v.income - v.expense,
      };
    });
    rows.sort((a, b) => b.expense - a.expense);
    return rows;
  }, [rangeRows, baseCur, rates, accounts]);

  const trends = useMemo(() => budgetTrends({
    budgets, allocations: budgetAllocations, transactions: txns, baseCurrency: baseCur, rates, range,
  }), [budgets, budgetAllocations, txns, baseCur, rates, range]);
  const trendRows = [...trends.monthly, ...trends.annual];

  // Saved views drop any value of 'all' when sanitising, so "All time" is stored as 'all-time'.
  const savedFilters: Record<string, unknown> = { period: requestedGrouping, range: range.preset === 'all' ? 'all-time' : range.preset,
    ...(range.preset === 'custom' ? { start: range.from, end: range.to } : {}) };

  return (
    <div className="ui-pilot min-w-0" data-testid="reports-page">
      {/* The date range and grouping stay on phones (aside); the title moves to the mobile header. */}
      <PageHead
        title={t('reports')}
        subtitle="Financial performance over time"
        aside={(
        <div className="flex flex-col gap-2 w-full sm:w-auto sm:items-end min-w-0">
          <div className="flex flex-wrap items-end gap-2 min-w-0">
            <label className="min-w-[10rem] text-meta text-ink-dim">
              <span className="block mb-1">Date range</span>
              <Select value={range.preset} className="min-h-[44px]"
                onChange={event => applyRange(event.target.value as RangePreset, range.from, range.to)}>
                {/* v10.150.0 — a custom range ending today reads as what it is: "Last 60 days". */}
                {RANGE_PRESETS.map(option => <option key={option.id} value={option.id}>{option.id === 'custom' && range.preset === 'custom' ? (customRangeName(range) ?? option.label) : option.label}</option>)}
              </Select>
            </label>
            {range.preset === 'custom' && (
              <>
                <label className="text-meta text-ink-dim">
                  <span className="block mb-1">From</span>
                  <Input type="date" value={range.from} max={range.to} className="min-h-[44px]"
                    onChange={event => applyRange('custom', event.target.value, range.to)} />
                </label>
                <label className="text-meta text-ink-dim">
                  <span className="block mb-1">To</span>
                  <Input type="date" value={range.to} min={range.from} max={today()} className="min-h-[44px]"
                    onChange={event => applyRange('custom', range.from, event.target.value)} />
                </label>
              </>
            )}
          </div>
          {/* Aurora 4.0 X5 — the grouping selector is the shared SegRail. */}
          <SegRail<Period>
            label="Report period"
            value={period}
            onChange={choosePeriod}
            options={GROUPINGS.map(p => ({ value: p, label: PERIOD_LABELS[p] }))}
          />
          {/* v10.149.0 (owner critique #2) — say what the grouping did to the range, where the person is looking. */}
          <div role="status" aria-live="polite" data-testid="period-note" className="basis-full text-meta text-ink-mid">
            {periodNote ?? (coarsened ? (
              <>
                {PERIOD_LABELS[requestedGrouping]} would need more than {MAX_BUCKETS} bars for this range, so it shows {PERIOD_LABELS[period].toLowerCase()}s.{' '}
                <button type="button" className="underline font-medium" style={{ color: 'var(--accent-text)' }}
                  onClick={() => choosePeriod(requestedGrouping)}>
                  Show {PERIOD_LABELS[requestedGrouping].toLowerCase()}s for a shorter range
                </button>
              </>
            ) : null)}
          </div>
        </div>
        )}
      />

      {/* Aurora 4.0 RP2 — one row: net worth, liquid assets, the runway and a link to Net Worth. The section
          is the card: no div may wrap the dl (FIN-FC-004 reads the one div that holds "Net worth"). */}
      <section aria-label="Household position"
        className="card-raised mb-section p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_auto] gap-x-5 gap-y-4 sm:items-start">
          <h2 className="ui-label col-span-2 sm:col-span-3 -mb-2">Household position</h2>
          <dl className="col-span-2 sm:col-span-1 grid grid-cols-2 gap-5 min-w-0">
            {[
              { label: 'Net worth', value: position.netWorth },
              // v10.155.0 (F1) — the everyday figure: money set aside is left out (the runway above keeps the gross liquid money).
              { label: METRIC.cashAvailable.label, value: position.liquidAssets - position.setAsideHeld },
            ].map(item => <div key={item.label} className="min-w-0"><dt className="text-meta text-ink-dim">{item.label}</dt><dd className="num text-title font-semibold text-ink mt-0.5 [overflow-wrap:anywhere]">{item.value < 0 ? fmtSigned(item.value, baseCur) : fmt(item.value, baseCur)}</dd></div>)}
          </dl>

          {/* v10.31.0 — essential-spend runway with a STATED completed-month baseline (lib/essentialRunway.ts). */}
          <section aria-label="Essential-spend runway" className="col-span-2 sm:col-span-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-meta font-normal text-ink-dim">{METRIC.monthsCoveredEssentials.label}</h3>
              <EstimatedTag confidence="estimated" title="An estimate from recorded spending. Review the calculation basis." />
            </div>
            <div className="num text-title font-semibold text-ink mt-0.5">
              {runway.status === 'ready' ? `${(runway.months ?? 0).toFixed(1)} months` : 'Not available'}
            </div>
            <p className="text-meta text-ink-dim leading-snug [overflow-wrap:anywhere]">
              {runway.status === 'ready'
                ? <>liquid assets ({runway.liquidAssets < 0 ? fmtSigned(runway.liquidAssets, baseCur) : fmt(runway.liquidAssets, baseCur)}) against {fmt(runway.averageEssential ?? 0, baseCur)} a month of essential spending</>
                : runway.status === 'no-baseline'
                  ? 'Needs at least one completed month of recorded spending.'
                  : `No essential spending was recorded in ${baselineLabel(runway.baselineMonths)}.`}
            </p>
            <details className="mt-1 text-meta text-ink-dim">
              {/* v10.148.0 (Android UX audit #11) — the disclosure says it opens. */}
              <summary className="cursor-pointer min-h-[44px] flex items-center gap-1 marker:content-none [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="inline-block transition-transform [details[open]_&]:rotate-90">▸</span> How this is worked out
              </summary>
              <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
              <li>If income stopped and only essential spending continued. An estimate, not advice or a financial-health score.</li>
              <li>{runway.baselineMonths.length
                ? `Based on ${runway.baselineMonths.length} completed month${runway.baselineMonths.length === 1 ? '' : 's'} with recorded spending: ${baselineLabel(runway.baselineMonths)}.`
                : `Uses up to ${RUNWAY_BASELINE_MONTHS} completed months with recorded spending.`} The current month is never included.</li>
              <li>Essential spending is reportable spending in categories classified as needs. Wants, categories with no classification, transfers, investments and private entries are excluded, and so are bills or minimum payments that are not recorded. A loan payment counts in full as Loan payment spending.</li>
              <li>Net Worth shows the other figure, at your usual spending (all spending), from the same months. Pip uses both and says which.</li>
              <li>Cash available is cash, bank accounts and other liquid assets from the household position; credit limits and investments are not counted.</li>
              </ul>
            </details>
          </section>

          <Link to="/networth" className="empty-link col-span-2 sm:col-span-1 sm:self-center whitespace-nowrap">Net Worth →</Link>
          <InfoNote className="col-span-2 sm:col-span-3 -mt-2" line="Today's balances, not past values." label="About the household position">
            <p>Cash available is not automatically spare cash.</p>
          </InfoNote>
      </section>

      <div className="mb-3 flex justify-end">
        <SavedViewsBar
          page="reports"
          filters={savedFilters}
          onApply={f => {
            const saved = typeof f.range === 'string' ? (f.range === 'all-time' ? 'all' : f.range) : range.preset;
            const preset = saved as RangePreset;
            const next = resolveRange({ preset, from: typeof f.start === 'string' ? f.start : null, to: typeof f.end === 'string' ? f.end : null }, firstDate);
            const grouping = groupingFromParam(typeof f.period === 'string' ? f.period : null, requestedGrouping);
            writeParams(current => writeRangeParams(current, next, grouping));
          }}
        />
      </div>

      {/* v9.4.2 — Savings rate contextual banner (navigated from Dashboard savings card). */}
      {fromSavings && (
        <div className="mb-4 bg-honey/10 border border-honey/30 rounded-r2 px-5 py-4 flex items-start gap-3">
          <span className="text-title flex-shrink-0">💡</span>
          <div className="flex-1 text-body text-ink-mid">
            <span className="font-semibold text-ink">Savings rate {savingsRate}%</span>
            <span className="text-ink-dim"> ({SAVINGS_RATE_BASIS})</span>
            {' — '}
            {savingsIncome > 0
              ? `Income minus spending: ${fmtSigned(savingsIncome - savingsExpense, baseCur)} from ${fmt(savingsIncome, baseCur)} income this month.`
              : 'No income recorded this month.'}
            <div className="text-meta text-ink-dim mt-1">
              Formula: (Income − Expenses) ÷ Income × 100
            </div>
          </div>
          <button
            onClick={() => writeParams(current => { const next = new URLSearchParams(current); next.delete('from'); return next; })}
            className="text-ink-dim hover:text-ink text-small flex-shrink-0"
            aria-label="Dismiss"
          >✕</button>
        </div>
      )}

      {/* Chart window first: every panel below reads this one range. v10.148.0 (Android UX audit #4): one short line;
          the method sits behind the ⓘ. */}
      <div className="flex items-center gap-1.5 mb-3">
        <p className="text-body text-ink-dim" data-testid="chart-window">
          {range.preset === 'custom' && customRangeName(range) ? `${customRangeName(range)} · ` : ''}{rangeLabel(range)} · grouped by {PERIOD_LABELS[period].toLowerCase()}
        </p>
        <InfoNote line="" label="About the chart range">
          <p>Every panel below uses this range; the household position above stays current. The first and last
            intervals may be partial.{coarsened ? ` A ${PERIOD_LABELS[requestedGrouping].toLowerCase()} view would draw more than 60 bars, so it is grouped by ${PERIOD_LABELS[period].toLowerCase()}.` : ''}</p>
        </InfoNote>
      </div>

      {/* Board D M1 §.stat — neu stat tiles with a delta subline, scrolling as a
          carousel on phones and settling into a row on wider screens.
          "Accidental Wealth" rule: expenses are INFORMATION, so the total spent
          renders in neutral ink — crit is reserved for genuine failures. */}
      {(() => {
        const kept = allInc > 0 ? Math.round(((allInc - allExp) / allInc) * 100) : 0;
        const avgIncome  = data.length ? data.reduce((s, d) => s + d.income, 0) / data.length : 0;
        const avgExpense = data.length ? data.reduce((s, d) => s + d.expense, 0) / data.length : 0;
        const per = PERIOD_LABELS[period].toLowerCase();
        const tiles: { lbl: string; value: React.ReactNode; delta: string }[] = [
          { lbl: 'Income · in range',   value: <Money amount={allInc} currency={baseCur} className="num font-bold text-title leading-none text-sage" maxChars={9} />, delta: `avg ${fmt(Math.round(avgIncome), baseCur)}/${per}` },
          { lbl: 'Expenses · in range', value: <Money amount={allExp} currency={baseCur} className="num font-bold text-title leading-none text-ink"  maxChars={9} />, delta: `avg ${fmt(Math.round(avgExpense), baseCur)}/${per}` },
          { lbl: 'Net flow',            value: <Money amount={allInc - allExp} currency={baseCur} className={`num font-bold text-title leading-none ${allInc - allExp >= 0 ? 'text-sage' : 'text-terra'}`} maxChars={9} />, delta: allInc > 0 ? `kept ${kept}%` : 'no income in range' },
          { lbl: `Avg ${PERIOD_TITLE[period]} net`, value: <Money amount={avgNet} currency={baseCur} className={`num font-bold text-title leading-none ${avgNet >= 0 ? 'text-sage' : 'text-terra'}`} maxChars={9} />, delta: `Average over ${data.length} ${per}${data.length === 1 ? '' : 's'}` },
        ];
        return (
          <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-1 px-1 mb-3.5 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: 'none' }}>
            {tiles.map(t => (
              <div key={t.lbl} className="min-w-[132px] flex-shrink-0 sm:min-w-0 rounded-r2 px-[15px] py-[13px]"
                style={{ background: 'var(--canvas)', boxShadow: 'var(--neu)' }}>
                <div className="mono-label mb-[7px]">{t.lbl}</div>
                {t.value}
                <div className="text-meta text-ink-dim mt-[5px]">{t.delta}</div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* v10.153.0 (owner decision 19 Dec 2026) — Where the money went: income reconciled to the change in cash.
          Loan principal and investments are kept money (they count as saved); own-account transfers move cash only. */}
      {flow.income + flow.spending + flow.principal + flow.invested > 0 && (
        <Panel title="Where the money went" sub="In this range" className="mb-3.5 min-w-0">
          <div className="space-y-1.5 text-small" data-testid="where-money-went">
            {([
              ['Income', flow.income, 'in'],
              ['Spending', -flow.spending, 'out'],
              ...(flow.interest > 0 ? [['  of which loan interest', flow.interest, 'note']] : []),
              ...(flow.principal > 0 ? [['Loan principal paid (saved)', -flow.principal, 'kept']] : []),
              ...(flow.invested > 0 ? [['Invested (saved)', -flow.invested, 'kept']] : []),
            ] as [string, number, string][]).map(([label, amount, kind]) => (
              <div key={label} className={`flex justify-between gap-3 ${kind === 'note' ? 'text-ink-dim pl-4' : 'text-ink-mid'}`}>
                <span>{label.trim()}</span>
                <span className="num">{kind === 'note' ? fmt(amount, baseCur) : fmtSigned(amount, baseCur)}</span>
              </div>
            ))}
            {flow.transfers > 0 && (
              <div className="flex justify-between gap-3 text-ink-dim"><span>Moved between your accounts</span><span className="num">{fmt(flow.transfers, baseCur)}</span></div>
            )}
            <div className="flex justify-between gap-3 border-t border-line pt-1.5 font-semibold text-ink">
              <span>Change in cash</span><span className="num">{fmtSigned(flow.cashChange, baseCur)}</span>
            </div>
          </div>
        </Panel>
      )}

      <Panel title="Income vs Expenses Trend" sub={PERIOD_TITLE[period]} className="mb-3.5 min-w-0">
        {data.length === 0 || data.every(d => d.income === 0 && d.expense === 0)
          ? <EmptyState icon={<BarChart3 size={22} />} title="No data for this period" message="Pick a longer range, or add entries for these dates." />
          // v10.153.0: the trend starts at the household's first month; one month is a point, not a trend.
          : data.length < 2
            ? <EmptyState icon={<BarChart3 size={22} />} title="Your trend starts next month" message="It appears once a second month of entries exists." />
            : <IncomeExpenseArea data={data} currency={baseCur} />
        }
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 mb-3.5 min-w-0">
        <Panel title="Cash Flow Surplus / Shortfall" sub={`Income minus spending per ${period}; not a bank balance`} className="min-w-0">
          {data.length === 0
            ? <EmptyState icon={<BarChart3 size={22} />} message="No data" />
            : <NetBarChart data={data} currency={baseCur} />
          }
        </Panel>
        <Panel title="Category breakdown" sub="Chart date range" className="min-w-0">
          <CategoryDonut data={donutData} currency={baseCur} animate={false} />
          {/* Board D — needs-vs-wants verdict split bar. Both segments round
              their OWN outer corner (rather than relying solely on the
              container's overflow-hidden to clip square corners into shape)
              and the wants segment fills via flex-1 instead of an explicit
              percent width, so independent per-child pixel rounding can never
              leave a 1px gap/seam or bleed past the pill's rounded-sm ends. */}
          {(needsWants.needs > 0 || needsWants.wants > 0 || needsWants.unclassified > 0) && (() => {
            const total = needsWants.needs + needsWants.wants || 1;
            const nPct = (needsWants.needs / total) * 100;
            const wPct = (needsWants.wants / total) * 100;
            const bothVisible = needsWants.needs > 0 && needsWants.wants > 0;
            return (
              <section aria-label="Needs vs Wants" className="mt-4 px-4 pb-4 min-w-0 max-w-full">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-1.5">
                  <span className="mono-label">Needs vs Wants</span>
                  <span className="text-body text-ink-mid">
                    {needsWants.needs + needsWants.wants > 0 ? `${Math.round(nPct)}% needs` : 'No classified spending'}
                  </span>
                </div>
                <div className="flex h-8 rounded-full overflow-hidden" style={{ boxShadow: 'var(--neu-inset)' }} aria-hidden>
                  {needsWants.needs > 0 && (
                    <div className={`flex items-center justify-center text-[color:var(--accent-ink)] font-display font-bold text-caption whitespace-nowrap overflow-hidden ${bothVisible ? 'rounded-l-full' : 'rounded-full'}`}
                      style={{ width: needsWants.wants > 0 ? `${nPct}%` : '100%', background: 'hsl(var(--sage))' }}>{nPct >= 16 ? `Needs ${Math.round(nPct)}%` : ''}</div>
                  )}
                  {needsWants.wants > 0 && (
                    <div className={`flex items-center justify-center font-display font-bold text-caption whitespace-nowrap overflow-hidden flex-1 ${bothVisible ? 'rounded-r-full' : 'rounded-full'}`}
                      style={{ background: 'hsl(var(--honey))', color: 'var(--accent-ink)' }}>{wPct >= 16 ? `Wants ${Math.round(wPct)}%` : ''}</div>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-3 mt-3 text-body">
                  <div className="min-w-0"><dt className="text-ink-dim">Needs</dt><dd className="num text-sage whitespace-normal [overflow-wrap:anywhere]">{fmt(needsWants.needs, baseCur)}</dd></div>
                  <div className="min-w-0 text-right"><dt className="text-ink-dim">Wants</dt><dd className="num text-honey whitespace-normal [overflow-wrap:anywhere]">{fmt(needsWants.wants, baseCur)}</dd></div>
                </dl>
                {needsWants.unclassified > 0 && <p className="text-body text-ink-mid mt-2 [overflow-wrap:anywhere]">Unclassified: {fmt(needsWants.unclassified, baseCur)}</p>}
                <p className="text-meta text-ink-dim mt-2 leading-relaxed">Share of classified spending, not a financial-health score.</p>
              </section>
            );
          })()}
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 min-w-0">
        <Panel title="Period summary">
          {data.length === 0
            ? <EmptyState icon={<BarChart3 size={22} />} message="No data" />
            : (
              <div>
                <div className="grid grid-cols-4 gap-2 px-4 py-2.5 bg-bg3 border-b border-line2 text-meta font-medium text-ink-dim">
                  <div>Period</div><div className="text-right">Income</div><div className="text-right">Expense</div><div className="text-right">Net</div>
                </div>
                {[...data].reverse().map((d, i) => (
                  <div key={i} className="grid grid-cols-4 gap-2 px-4 py-2 border-b border-line last:border-b-0 text-small">
                    <div className="truncate min-w-0" title={`${d.start} to ${d.end}`}>{d.label}{d.partial ? ' (partial)' : ''}</div>
                    <div className="text-right min-w-0"><Money amount={d.income} currency={baseCur} maxChars={8} className="text-sage" /></div>
                    <div className="text-right min-w-0"><Money amount={d.expense} currency={baseCur} maxChars={8} className="text-ink" /></div>
                    <div className="text-right min-w-0"><Money amount={d.net} currency={baseCur} maxChars={8} signed className={d.net >= 0 ? 'text-sage' : 'text-terra'} /></div>
                  </div>
                ))}
              </div>
            )
          }
        </Panel>
        <Panel title="Top expense categories" sub="In range, reportable" className="min-w-0">
          <section aria-label="Top expense categories" className="min-w-0">
            <CategoryBars data={topCats} currency={baseCur} />
          </section>
        </Panel>
      </div>

      {/* v10.31.0 — budget vs actual by MATCHING SCOPE (lib/budgetTrends.ts). */}
      <Panel title="Budget vs actual" sub="Each budget over its own full period" className="mt-3.5 min-w-0">
        <section aria-label="Budget vs actual" className="min-w-0">
          {trendRows.length === 0 ? (
            <p className="px-4 py-6 text-body text-ink-mid">
              No budgets with category allocations overlap this range. <Link to="/budgets" className="text-coral">Open Budgets</Link>
            </p>
          ) : (
            <>
              {trends.monthly.length > 0 && <BudgetActualBars data={trends.monthly} currency={baseCur} />}
              <div className="overflow-x-auto">
                {/* Phones: Status folds under Difference so all figures stay in view. */}
                <table className="w-full text-small">
                  <thead>
                    <tr className="bg-bg3 border-b border-line2 text-meta font-medium text-ink-dim">
                      <th scope="col" className="text-left font-normal px-3 sm:px-4 py-2.5">Period</th>
                      <th scope="col" className="text-right font-normal px-3 sm:px-4 py-2.5">Budgeted</th>
                      <th scope="col" className="text-right font-normal px-3 sm:px-4 py-2.5">Actual</th>
                      <th scope="col" className="text-right font-normal px-3 sm:px-4 py-2.5">Difference</th>
                      <th scope="col" className="hidden sm:table-cell text-right font-normal px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trendRows.map(row => (
                      <tr key={row.budgetId} className="border-b border-line last:border-b-0">
                        <th scope="row" className="text-left font-normal px-3 sm:px-4 py-2">{row.label}{row.scope === 'annual' ? ' · annual' : ''}</th>
                        <td className="num text-right px-3 sm:px-4 py-2">{fmt(row.budgeted, baseCur)}</td>
                        <td className="num text-right px-3 sm:px-4 py-2">{fmt(row.actual, baseCur)}</td>
                        <td className={`num text-right px-3 sm:px-4 py-2 ${row.difference < 0 && row.status !== 'in-progress' ? 'text-terra' : ''}`}>
                          {row.difference < 0 ? `${fmt(-row.difference, baseCur)} over` : `${fmt(row.difference, baseCur)} left`}
                          <span className="block sm:hidden font-ui text-caption text-ink-dim">{TREND_STATUS[row.status]}</span>
                        </td>
                        <td className="hidden sm:table-cell text-right px-4 py-2">{TREND_STATUS[row.status]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-4 py-3 text-meta text-ink-dim leading-relaxed">
                Each budget&apos;s total is compared with all spending in its own period: a month for a monthly budget, the year for an annual one. These are the figures the Budgets page shows.
                {` Completed: ${trends.completedOver} over, ${trends.completedUnder} under.`}
                {' '}The current period is in progress, so it is not counted as over or under.
              </p>
            </>
          )}
        </section>
      </Panel>

      {/* v7.2 Money Map — By member / By account breakouts. */}
      {/* v10.153.0: a Personal household has no members to break out. */}
      {((byMember.length > 0 && !personal) || byAccount.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 mt-3.5 min-w-0">
          {!personal && (
            <Panel title="By member" sub="In range, reportable">
              <BreakoutTable rows={byMember} currency={baseCur} />
            </Panel>
          )}
          <Panel title="By account" sub="In range, reportable">
            <BreakoutTable rows={byAccount} currency={baseCur} />
          </Panel>
        </div>
      )}
    </div>
  );
}

function BreakoutTable(props: {
  rows: { id: string; name: string; income: number; expense: number; net: number }[];
  currency: string;
}) {
  const { rows, currency } = props;
  if (rows.length === 0) {
    return <div className="px-4 py-6 text-center text-body text-ink-dim">No data.</div>;
  }
  return (
    <div>
      <div className="grid grid-cols-4 gap-2 px-4 py-2.5 bg-bg3 border-b border-line2 text-meta font-medium text-ink-dim">
        <div>Name</div><div className="text-right">Income</div><div className="text-right">Expense</div><div className="text-right">Net</div>
      </div>
      {rows.map(r => (
        <div key={r.id || 'unassigned'} className="grid grid-cols-4 gap-2 px-4 py-2 border-b border-line last:border-b-0 text-small">
          <div className="truncate min-w-0">{r.name}</div>
          <div className="text-right min-w-0"><Money amount={r.income} currency={currency} maxChars={8} className="text-sage" /></div>
          <div className="text-right min-w-0"><Money amount={r.expense} currency={currency} maxChars={8} className="text-ink" /></div>
          <div className="text-right min-w-0"><Money amount={r.net} currency={currency} maxChars={8} signed className={r.net >= 0 ? 'text-sage' : 'text-terra'} /></div>
        </div>
      ))}
    </div>
  );
}
