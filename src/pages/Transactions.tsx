import { useState, useMemo, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, X, Search, SlidersHorizontal, RotateCcw, ChevronDown, Download, ReceiptText, SearchX, CheckSquare, Trash2 } from 'lucide-react';
import { useStore } from '../store';
import { useTranslation, useShortcuts } from '../hooks';
import { Panel } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import HalfSheet from '../components/ui/HalfSheet';
import Chip from '../components/ui/Chip';
import CategoryPicker from '../components/ui/CategoryPicker';
import TxnRow from '../components/transactions/TxnRow';
import TxnCalendar from '../components/transactions/TxnCalendar';
import DayGroup from '../components/ui/DayGroup';
import SavedViewsBar from '../components/savedViews/SavedViewsBar';
import { ALL_CATEGORIES, getCat } from '../constants';
import { getMonthKey, monthName, formatDate, nowMonthKey, today, compareTxnRecency, fmt, fmtSigned } from '../lib/format';
import { monthlyData } from '../lib/calculations';
import { daySpend, listInOut, listNet, matchesCategory, matchesType } from '../lib/txnListTotals';
import { projectRecurringTransactionsForDate } from '../lib/recurring';
import { transactionsCsv, downloadCsv } from '../lib/transactionsCsv';
import type { Transaction, TxnType } from '../types';
import SegRail from '../components/ui/SegRail';
import PageHead from '../components/ui/PageHead';
import { useHeldRemovals } from '../lib/useHeldRemovals';
import { swipeDeletable } from '../lib/txnDelete';
import { offerUndo } from '../lib/undoable';
import { moneyFlow } from '../lib/cashFlow';

type TransactionListItem = {
  txn: Transaction;
  projected?: boolean;
};

/** v10.148.0 (Part B) — a month's rows by day, in the order they come (newest first). List option B: a day carries
 *  "spent" only when it has two or more real spends, counted like every other total (`daySpend`). */
function byDay(items: TransactionListItem[], baseCurrency: string): { date: string; spent: number | null; planned: boolean; items: TransactionListItem[] }[] {
  const out: { date: string; spent: number | null; planned: boolean; items: TransactionListItem[] }[] = [];
  for (const item of items) {
    let day = out[out.length - 1];
    if (!day || day.date !== item.txn.date) { day = { date: item.txn.date, spent: null, planned: true, items: [] }; out.push(day); }
    day.items.push(item);
    if (!item.projected) day.planned = false;
  }
  for (const day of out) {
    const { spent, count } = daySpend(day.items.filter(it => !it.projected).map(it => it.txn), baseCurrency);
    day.spent = count >= 2 ? spent : null;
  }
  return out;
}

type MonthGroup = {
  key: string;                  // 'YYYY-MM'
  label: string;                // 'May 2026'
  items: TransactionListItem[];
  net: number;                  // income − expense for real (non-projected) rows
  inflow: number;               // list option B — money in, real rows
  outflow: number;              // list option B — money out, real rows (inflow − outflow = net)
};

type TxnFilter = 'all' | TxnType;

// How many month sections a single page reveals (product brief: "recent 3 months
// … paginate to see previous 3 months and so on").
const MONTHS_PER_PAGE = 3;

export default function Transactions() {
  const { t } = useTranslation();
  const txns    = useStore(s => s.transactions);
  const rates   = useStore(s => s.rates);
  const members = useStore(s => s.members);
  const toast   = useStore(s => s.toast);
  // v10.149.0 (interaction audit #5) — Select mode: tick several plain entries, then change their category or delete
  // them (with Undo). Splits, loan payments and a bill's own entries are not selectable: they have their own flows.
  const upsertTxn = useStore(s => s.upsertTransaction);
  const removeTxn = useStore(s => s.removeTransaction);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const { hidden: heldTxns, holdMany } = useHeldRemovals();
  const canPick = (t: Transaction) => swipeDeletable(t) && (t.type === 'expense' || t.type === 'income');
  const togglePick = (t: Transaction) => setPicked(prev => {
    const next = new Set(prev);
    if (next.has(t.id)) next.delete(t.id); else next.add(t.id);
    return next;
  });
  const startSelecting = (t?: Transaction) => { setSelecting(true); setPicked(t && canPick(t) ? new Set([t.id]) : new Set()); };
  const stopSelecting = () => { setSelecting(false); setPicked(new Set()); };
  const schedules = useStore(s => s.recurringSchedules);
  const profile = useStore(s => s.profile);
  // Board B D1 — right-rail month summary: the CURRENT month's true (unfiltered)
  // In/Out/Net via the same monthlyData aggregate the dashboard trusts.
  const railMonth = useMemo(
    () => monthlyData(txns, nowMonthKey(), profile.baseCurrency, rates),
    [txns, profile.baseCurrency, rates],
  );
  // v10.153.0 (owner decision 19 Dec 2026) — "Out" is spending (loan interest included); what else left the
  // spending pool is named under it, so nothing is hidden: loan principal, investments, own-account transfers.
  const accountsForFlow = useStore(s => s.accounts);
  const railFlow = useMemo(() => {
    const mk = nowMonthKey();
    return moneyFlow(txns, `${mk}-01`, `${mk}-31`, profile.baseCurrency, rates, accountsForFlow);
  }, [txns, profile.baseCurrency, rates, accountsForFlow]);
  const railMoved = useMemo(() => {
    const f = railFlow;
    return [
      f.principal > 0 ? `loan principal ${fmt(f.principal, profile.baseCurrency)}` : '',
      f.invested > 0 ? `invested ${fmt(f.invested, profile.baseCurrency)}` : '',
      f.transfers > 0 ? `transfers ${fmt(f.transfers, profile.baseCurrency)}` : '',
    ].filter(Boolean).join(' · ');
  }, [railFlow, profile.baseCurrency]);
  const openAddTxn  = useStore(s => s.openAddTxn);
  const openEditTxn = useStore(s => s.openEditTxn);
  const budgets     = useStore(s => s.budgets);
  const budgetAllocations = useStore(s => s.budgetAllocations);
  const debts       = useStore(s => s.debts);
  const accountsList = useStore(s => s.accounts);

  // v7.4.4 — deep-link from Dashboard cards (?type=income/expense, ?cat=foo).
  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = (() => {
    const t = searchParams.get('type');
    return t === 'income' || t === 'expense' || t === 'investment' || t === 'transfer' ? t : 'all';
  })();
  const initialCat = searchParams.get('cat') || 'all';

  // v10.148.0 (H5) — the universal search's "See all in Transactions" arrives as ?q=.
  const [search,   setSearch]   = useState(() => searchParams.get('q') ?? '');
  // On phones the page's search box stays folded behind an icon until it is wanted (the header stack was five
  // rows deep before the first entry).
  const [phoneSearch, setPhoneSearch] = useState(() => !!searchParams.get('q'));
  /** Phones: leave search: clear it, fold the field back to the icon, and put focus back on that icon. */
  const refocusSearchIcon = useRef(false);
  const closePhoneSearch = () => {
    setSearch('');
    setPhoneSearch(false);
    refocusSearchIcon.current = true;
  };
  // The icon only exists again after the re-render, so focus moves back to it here.
  useEffect(() => {
    if (phoneSearch || !refocusSearchIcon.current) return;
    refocusSearchIcon.current = false;
    document.querySelector<HTMLButtonElement>('[data-testid="phone-search-open"]')?.focus();
  }, [phoneSearch]);
  const [type,     setType]     = useState<TxnFilter>(initialType as TxnFilter);
  const [cat,      setCat]      = useState(initialCat);
  const [month,    setMonth]    = useState('all');
  const [memberId, setMemberId] = useState('all');
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (type === 'transfer' || type === 'investment') setCat('all');
  }, [type]);

  // `/` focuses the search box; it only moves focus. (The single-key add shortcuts were removed in
  // v10.91.0, audit FE-UIS-10.)
  useShortcuts({
    '/': () => searchRef.current?.focus(),
  });

  // Strip the legacy ?type/?cat seed params after seeding so a refresh respects
  // user changes — but ONLY when no v9.1 §8 context param is present (budgetId /
  // debtId / month / from / to drive a live context chip and must persist).
  useEffect(() => {
    const hasCtx = ['budgetId','debtId','accountId','month','from','to'].some(k => searchParams.get(k));
    if (!hasCtx && (searchParams.get('type') || searchParams.get('cat'))) {
      const next = new URLSearchParams(searchParams);
      next.delete('type'); next.delete('cat');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const months = useMemo(
    () => [...new Set(txns.map(t => getMonthKey(t.date)))].sort().reverse(),
    [txns]
  );

  // v9.1 §8 — unified deep-link context. One contract: budgetId resolves to the
  // budget's period + its allocation categories; debtId resolves to that debt's
  // payments/EMIs (incl. receivable repayments); month / from-to are date ranges.
  const ctx = useMemo(() => {
    const budgetId = searchParams.get('budgetId');
    const debtId = searchParams.get('debtId');
    const monthP = searchParams.get('month');
    let from = searchParams.get('from') || undefined;
    let to = searchParams.get('to') || undefined;
    let cats: Set<string> | null = null;
    let label = '';
    if (budgetId) {
      const b = budgets.find(x => x.id === budgetId);
      if (b) {
        from = b.periodStart; to = b.periodEnd;
        const catParam = searchParams.get('cat');
        const al = budgetAllocations.filter(a => a.budgetId === budgetId);
        cats = new Set(catParam ? [catParam] : al.map(a => a.category));
        const title = b.scope === 'annual' ? `${b.periodYear}`
          : b.periodMonth ? `${b.periodYear}-${String(b.periodMonth).padStart(2,'0')}` : 'budget';
        label = `Budget: ${title}${catParam ? ` · ${catParam}` : ''}`;
      }
    } else if (debtId) {
      label = `Debt: ${debts.find(x => x.id === debtId)?.name ?? 'payments'}`;
    } else if (monthP) {
      from = `${monthP}-01`;
      const [y, m] = monthP.split('-').map(Number);
      to = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
      label = `Month: ${monthP}`;
    } else if (from || to) {
      label = `${from ?? '…'} → ${to ?? '…'}`;
    }
    // v10.24.0 (R2) — ?accountId=… is the reconcile sheet's "let me find the
    // missing spend": that account's transactions, optionally narrowed to a card's
    // statement window by from/to. It composes with a date range.
    const accountId = searchParams.get('accountId');
    if (accountId) {
      const name = accountsList.find(a => a.id === accountId)?.name ?? 'account';
      label = `Account: ${name}${from || to ? ` · ${from ?? '…'} → ${to ?? '…'}` : ''}`;
    }
    return { budgetId, debtId, accountId, from, to, cats, label };
  }, [searchParams, budgets, budgetAllocations, debts, accountsList]);

  const filtered = useMemo<TransactionListItem[]>(() => {
    let f = txns.filter(t => !heldTxns.has(t.id));
    if (selectedDate)       f = f.filter(t => t.date === selectedDate);
    if (type !== 'all')     f = f.filter(t => matchesType(t, type));
    if (cat !== 'all')      f = f.filter(t => matchesCategory(t, cat));
    if (!selectedDate && month !== 'all') f = f.filter(t => getMonthKey(t.date) === month);
    if (memberId !== 'all') f = f.filter(t => t.memberId === memberId);
    // §8 deep-link context
    if (ctx.from) f = f.filter(t => t.date >= ctx.from!);
    if (ctx.to)   f = f.filter(t => t.date <= ctx.to!);
    if (ctx.cats) f = f.filter(t => ctx.cats!.has(t.category));
    if (ctx.debtId) f = f.filter(t =>
      t.debtId === ctx.debtId || t.emiSplit?.debt_id === ctx.debtId || t.linkedDebtId === ctx.debtId);
    if (ctx.accountId) f = f.filter(t => t.accountId === ctx.accountId || t.toAccountId === ctx.accountId);
    if (search) {
      const q = search.toLowerCase();
      f = f.filter(t =>
        t.description.toLowerCase().includes(q) ||
        (t.note || '').toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        // What the person sees: 'Travel', not the stored id ('transport' / 'travel').
        (t.category ? getCat(t.category).label.toLowerCase().includes(q) : false)
      );
    }
    const rows: TransactionListItem[] = f.map(txn => ({ txn }));

    if (selectedDate && selectedDate > today()) {
      const projected = projectRecurringTransactionsForDate(schedules, selectedDate)
        .map<TransactionListItem>(txn => ({
          txn,
          projected: true,
        }))
        .filter(({ txn }) => (type === 'all' ? true : matchesType(txn, type)))
        .filter(({ txn }) => (cat === 'all' ? true : matchesCategory(txn, cat)))
        .filter(({ txn }) => (memberId === 'all' ? true : txn.memberId === memberId))
        .filter(({ txn }) => {
          if (!search) return true;
          const q = search.toLowerCase();
          return txn.description.toLowerCase().includes(q)
            || (txn.note || '').toLowerCase().includes(q)
            || txn.category.toLowerCase().includes(q)
            || (txn.category ? getCat(txn.category).label.toLowerCase().includes(q) : false);
        })
        .filter(({ txn }) => !rows.some(existing =>
          existing.txn.date === txn.date
          && existing.txn.description === txn.description
          && existing.txn.category === txn.category
          && existing.txn.type === txn.type
          && existing.txn.amount === txn.amount
        ));

      rows.push(...projected);
    }

    return rows.sort((a, b) => compareTxnRecency(a.txn, b.txn));
  }, [txns, schedules, search, type, cat, month, memberId, selectedDate, ctx, heldTxns]);

  // v10.148.0 (design audit H5) — while a search is on: how many entries match and what they add up to (income
  // in, spending out; transfers and investments move money, so they count at zero).
  const searchSummary = useMemo(() => {
    if (!search.trim()) return null;
    const rows = filtered.filter(i => !i.projected);
    const net = rows.reduce((s, { txn }) => {
      const amt = txn.split?.isSplit ? txn.split.yourShare : txn.amount;
      return s + (txn.type === 'income' ? amt : txn.type === 'expense' ? -amt : 0);
    }, 0);
    return { count: rows.length, net };
  }, [filtered, search]);

  // v9.6 — group the (already date-sorted desc) list into month+year sections
  // and reveal them a page at a time. The product brief: a long flat list is
  // hostile; show the most recent months as collapsible accordions and let the
  // user page back through earlier months (MONTHS_PER_PAGE at a time) until the
  // earliest transaction. `filtered` is sorted desc, so first-seen month order
  // is already newest→oldest.
  const monthGroups = useMemo<MonthGroup[]>(() => {
    const map = new Map<string, TransactionListItem[]>();
    for (const item of filtered) {
      const key = getMonthKey(item.txn.date);
      const arr = map.get(key);
      if (arr) arr.push(item);
      else map.set(key, [item]);
    }
    const groups: MonthGroup[] = [];
    for (const [key, items] of map) {
      // W7a (FE-UIC-17): real rows only, counted like the dashboard (reportable, your share).
      const real = items.filter(it => !it.projected).map(it => it.txn);
      const net = listNet(real, profile.baseCurrency);
      const { inflow, outflow } = listInOut(real, profile.baseCurrency);
      groups.push({ key, label: monthName(key), items, net, inflow, outflow });
    }
    // Guard against Map insertion order surprises — pin to descending month key.
    groups.sort((a, b) => b.key.localeCompare(a.key));
    return groups;
  }, [filtered, profile.baseCurrency]);

  // Pagination — reveal MONTHS_PER_PAGE months, "Load previous" adds another page.
  const [visibleMonths, setVisibleMonths] = useState(MONTHS_PER_PAGE);
  // Any change to the active filter set resets paging to the most recent page so
  // the user isn't stranded deep in history after re-filtering. (We intentionally
  // do NOT reset on raw `txns` changes — a realtime refresh shouldn't snap paging.)
  useEffect(() => {
    setVisibleMonths(MONTHS_PER_PAGE);
  }, [search, type, cat, month, memberId, selectedDate, ctx.label, ctx.from, ctx.to]);

  const visibleGroups = monthGroups.slice(0, visibleMonths);
  const hasMoreMonths = monthGroups.length > visibleMonths;

  // Accordion state — months are expanded by default; this tracks the collapsed
  // set (a tap toggles). Keyed by month so it survives paging/refilter.
  const [collapsedMonths, setCollapsedMonths] = useState<Set<string>>(() => new Set());
  const toggleMonth = (key: string) =>
    setCollapsedMonths(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // Tapping a day filters the list to that date (and reveals the calendar if hidden).
  function handleSelectDate(date: string) {
    setSelectedDate(d => (d === date ? null : date));
  }

  // ---- Filter UX helpers (slim bar) -------------------------------------
  const activeFilters = useMemo(() => {
    const list: { key: string; label: string; clear: () => void }[] = [];
    if (type !== 'all')     list.push({ key: 'type',  label: `Type: ${type}`, clear: () => setType('all') });
    if (cat !== 'all') {
      const c = ALL_CATEGORIES.find(x => x.id === cat);
      list.push({ key: 'cat', label: `Category: ${c ? c.label : cat}`, clear: () => setCat('all') });
    }
    if (month !== 'all')    list.push({ key: 'month', label: `Month: ${monthName(month)}`, clear: () => setMonth('all') });
    if (memberId !== 'all') {
      const m = members.find(x => x.id === memberId);
      list.push({ key: 'member', label: `Member: ${m ? m.name : memberId}`, clear: () => setMemberId('all') });
    }
    // §8 — deep-link context chip (budget / debt / month / range).
    if (ctx.label) list.push({ key: 'ctx', label: ctx.label, clear: () => setSearchParams({}, { replace: true }) });
    return list;
  }, [type, cat, month, memberId, members, ctx, setSearchParams]);
  const hasFilters = activeFilters.length > 0 || search.length > 0 || selectedDate !== null;
  function exportShown() {
    const shown = filtered.filter(i => !i.projected).map(i => i.txn);
    if (!shown.length) return;
    downloadCsv(transactionsCsv(shown, { members, accounts: accountsList, baseCurrency: profile.baseCurrency }), `vyact-transactions-${today()}.csv`);
    toast(`${shown.length} transaction${shown.length === 1 ? '' : 's'} exported`, 'success');
  }
  function resetAllFilters() {
    setSearch(''); setType('all'); setCat('all'); setMonth('all'); setMemberId('all'); setSelectedDate(null);
    setSearchParams({}, { replace: true });
  }

  // Net of the *visible* (non-projected) rows so users see the impact of
  // their filter on real data. Income & investment-sell add; expense &
  // investment-buy & transfers do not contribute to net spend.
  const filteredNet = useMemo(
    () => listNet(filtered.filter(i => !i.projected).map(i => i.txn), profile.baseCurrency),
    [filtered, profile.baseCurrency],
  );

  // v10.149.0 (interaction audit #5) — what the bulk bar does.
  const pickedTxns = txns.filter(t => picked.has(t.id));
  const pickedType: 'expense' | 'income' | null = pickedTxns.length && pickedTxns.every(t => t.type === pickedTxns[0].type)
    ? (pickedTxns[0].type as 'expense' | 'income') : null;
  async function recategorise(category: string) {
    if (!category || !pickedTxns.length) return;
    const before = pickedTxns.map(t => ({ ...t }));
    for (const t of before) await upsertTxn({ ...t, category });
    stopSelecting();
    offerUndo(toast, `Category changed on ${before.length} ${before.length === 1 ? 'entry' : 'entries'}`, async () => {
      for (const t of before) await upsertTxn(t);
    });
  }
  function deletePicked() {
    const ids = pickedTxns.map(t => t.id);
    if (!ids.length) return;
    stopSelecting();
    holdMany(ids, `${ids.length} ${ids.length === 1 ? 'entry' : 'entries'} deleted`, async () => {
      for (const id of ids) await removeTxn(id);
    });
  }

  return (
    <div className="ui-pilot">
      {/* The tab bar's + adds a transaction on phones, so this page has no header + (PH1 B′). */}
      <PageHead
        title={t('transactions')}
        subtitle="All household income, expenses, investments & transfers"
        action={{ label: t('add-transaction'), icon: true, entity: 'transaction', headerPlus: false, onClick: () => openAddTxn() }}
      />

      {/* Board B M1 — search + calendar-toggle live on one row, above the
          type rail (the board's first toolbar row). On lg+ the calendar
          lives permanently in the right rail, so the toggle is mobile/tablet-only. */}
      <div className={`mb-3 flex items-center gap-2 ${phoneSearch || search ? '' : 'max-sm:hidden'}`}>
        <div className="relative flex-1 min-w-0">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-dim pointer-events-none"
            aria-hidden
          />
          <Input
            ref={searchRef}
            value={search}
            onChange={e => setSearch(e.target.value)}
            // v10.148.0 (H5) — no keyboard hint in the placeholder; "/" is a desktop shortcut, said in the title.
            placeholder="Search transactions…"
            title="Shortcut: press / to search"
            aria-label="Search transactions"
            // v10.149.0 (owner critique #1 and #3) — 40px like the chips beside it, not a 46px slab; Esc and a
            // blur with nothing typed fold it back to the icon on phones.
            onKeyDown={e => { if (e.key === 'Escape') closePhoneSearch(); }}
            onBlur={() => { if (!search.trim()) setPhoneSearch(false); }}
            className="!pl-9 !pr-9 !h-10 !py-0"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 row-action"
            >
              <X size={14} />
            </button>
          )}
        </div>
        {/* v10.149.0 (owner critique #1) — the phone search had no way back to the icon once opened: Cancel clears
            it and folds it away, as iOS and Android search bars do. */}
        {phoneSearch && (
          <button type="button" onClick={closePhoneSearch} className="sm:hidden flex-shrink-0 min-h-[40px] px-1 text-body font-medium"
            style={{ color: 'var(--accent-text)' }}>
            Cancel
          </button>
        )}
        <button
          onClick={() => setShowCalendar(v => !v)}
          aria-pressed={showCalendar}
          aria-label="Expense calendar"
          title="Toggle expense calendar"
          className={`lg:hidden flex-shrink-0 h-10 w-10 rounded-r2 border flex items-center justify-center transition-colors ${
            showCalendar
              ? 'bg-coral-tint border-coral/40 text-coral'
              : 'bg-bg border-line text-ink-mid hover:bg-bg3 hover:text-ink'
          }`}
        >
          <CalendarDays size={16} />
        </button>
      </div>

      {/* Aurora 4.0 X5 — the type filter is the shared SegRail, with Filters + ★ Views chips
          on the same row. */}
      {/* v10.149.0 (audit #13) — wraps at large text sizes; the rail (basis 0) shrinks first at normal sizes. */}
      <div className="mb-3 flex items-center gap-2 flex-wrap">
        {/* Phones: search and the calendar fold into this row as icons (H5, header stack). */}
        {!(phoneSearch || search) && (
          <button type="button" onClick={() => { setPhoneSearch(true); requestAnimationFrame(() => searchRef.current?.focus()); }}
            aria-label="Search transactions" data-testid="phone-search-open" className="sm:hidden flex-shrink-0 h-[30px] w-[30px] rounded-full flex items-center justify-center text-ink-mid"
            style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>
            <Search size={14} aria-hidden />
          </button>
        )}
        <div className="min-w-0 max-sm:flex-1 max-sm:basis-0 max-sm:overflow-x-auto [&::-webkit-scrollbar]:hidden max-sm:[mask-image:linear-gradient(to_right,#000_85%,transparent)]" style={{ scrollbarWidth: 'none' }}>
        <SegRail<TxnFilter>
          label="Transaction type"
          value={type}
          onChange={setType}
          options={[
            { value: 'all', label: 'All' },
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
            { value: 'transfer', label: 'Transfer' },
            { value: 'investment', label: 'Invest' },
          ]}
        />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters(true)}
          aria-haspopup="dialog"
          className="h-[30px] px-3.5 rounded-full border-none cursor-pointer font-display font-semibold text-meta flex items-center gap-1.5 flex-shrink-0"
          style={activeFilters.length > 0
            ? { color: 'var(--accent-text)', boxShadow: 'var(--neu-inset)', background: 'color-mix(in srgb, var(--accent) 10%, var(--canvas))' }
            : { color: 'var(--ff-ink-3)', background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}
        >
          <SlidersHorizontal size={14} /> Filters{activeFilters.length > 0 ? ` · ${activeFilters.length}` : ''}
        </button>
        {/* v10.55.0 (#69) — export exactly what the list shows (filters applied), never the
            projected future bills; Settings › Export CSV still exports everything. */}
        <button
          type="button"
          onClick={() => (selecting ? stopSelecting() : startSelecting())}
          aria-pressed={selecting}
          className="h-[30px] px-3.5 rounded-full border-none cursor-pointer font-display font-semibold text-meta flex items-center gap-1.5 flex-shrink-0"
          style={selecting ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : { color: 'var(--ff-ink-3)', background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}
        >
          <CheckSquare size={14} aria-hidden /> {selecting ? 'Done' : 'Select'}
        </button>
        <button
          type="button"
          onClick={exportShown}
          disabled={!filtered.some(i => !i.projected)}
          aria-label="Export these transactions as CSV"
          title="Export these transactions as CSV"
          // v10.148.0 (H5) — a rare desktop task: not in the phone's filter row (Settings › Export CSV remains).
          className="max-sm:hidden h-[30px] px-3.5 rounded-full border-none cursor-pointer font-display font-semibold text-meta flex items-center gap-1.5 flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ color: 'var(--ff-ink-3)', background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}
        >
          <Download size={14} /> Export
        </button>
        <SavedViewsBar
          page="transactions"
          filters={{ type, cat, month, selectedDate }}
          onApply={f => {
            if (typeof f.type === 'string') setType(f.type as TxnFilter);
            else setType('all');
            if (typeof f.cat === 'string') setCat(f.cat); else setCat('all');
            if (typeof f.month === 'string') setMonth(f.month); else setMonth('all');
            if (typeof f.selectedDate === 'string') setSelectedDate(f.selectedDate);
            else setSelectedDate(null);
          }}
        />
      </div>

      {/* Expense calendar — shown on demand via the Calendar button (below lg;
          on lg+ it lives permanently in the right rail). */}
      {showCalendar && (
        <div className="lg:hidden">
          <TxnCalendar
            transactions={txns}
            schedules={schedules}
            initialMonth={month !== 'all' ? month : nowMonthKey()}
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
            currency={profile.baseCurrency}
          />
        </div>
      )}

      {/* Board B D1 — two-column desktop layout: list left, rail right
          (month summary + heat calendar). Single column below lg. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6 lg:items-start">
      <div className="min-w-0">
      {/* Active day filter chip */}
      {selectedDate && (
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex items-center gap-2 bg-coral-tint border border-coral/40 text-coral rounded-full px-3 py-1 text-small">
            Showing {formatDate(selectedDate, profile.dateFormat)}
            <button onClick={() => setSelectedDate(null)} aria-label="Clear date filter" className="hover:opacity-70">
              <X size={14} />
            </button>
          </span>
        </div>
      )}

      {/* v10.148.0 (H5) — results explain themselves: "5 entries for “groceries” · −₹X". */}
      {searchSummary && (
        <p className="mb-2.5 text-small text-ink-mid" role="status" data-testid="search-summary">
          {searchSummary.count} {searchSummary.count === 1 ? 'entry' : 'entries'} for “{search.trim()}”
          {searchSummary.count > 0 && <> · <span className="num text-ink">{fmtSigned(searchSummary.net, profile.baseCurrency)}</span></>}
        </p>
      )}
      <Panel>
        {/* Active-filter summary — search + Filters trigger now live in the
            toolbar above (board M1 row order); this strip just surfaces the
            live result count/net and lets users clear one filter at a time. */}
        {/* v10.148.0 (Pip/search review §3) — only drawn when a filter is on: empty, it was a blank strip above the
            first entry. */}
        {activeFilters.length > 0 && (
        <div className="px-3 sm:px-4 py-2.5 border-b border-line">
          {/* Active filter chip row — lets users remove individual filters
              one tap at a time without re-opening the popover. */}
          {activeFilters.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {activeFilters.map(f => (
                <span
                  key={f.key}
                  className="inline-flex items-center gap-1.5 bg-bg3 border border-line rounded-full pl-2.5 pr-1.5 py-0.5 text-meta text-ink-mid"
                >
                  {f.label}
                  <button onClick={f.clear} aria-label={`Clear ${f.key} filter`} className="text-ink-dim hover:text-coral">
                    <X size={14} />
                  </button>
                </span>
              ))}
              <button
                onClick={resetAllFilters}
                className="text-meta min-h-[44px] text-ink-dim hover:text-coral underline-offset-2 hover:underline ml-1"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Aurora 4.0 T1 — no separate count/net strip: each month pill carries its count and net. */}
        </div>
        )}

        {filtered.length === 0 ? (
          hasFilters ? (
            <div className="py-12 px-4 text-center">
              <span aria-hidden className="well w-[52px] h-[52px] !rounded-r3 inline-flex items-center justify-center text-ink-mid mb-3"><SearchX size={22} /></span>
              <div className="text-ink-mid mb-3">No transactions match your filters.</div>
              <button onClick={resetAllFilters} className="btn-secondary text-meta py-1.5 px-3 inline-flex items-center gap-1.5">
                <RotateCcw size={14} /> Clear filters
              </button>
            </div>
          ) : (
            <EmptyState icon={<ReceiptText size={22} />} title="No entries yet"
              message="Add what you spend and earn, and this becomes your household's history."
              action={{ label: '+ Add your first expense', onClick: () => openAddTxn({ type: 'expense' }) }}
              hint={<>or tell Pip: &ldquo;spent 450 on auto&rdquo;</>} />
          )
        ) : (
          <div className="p-2.5 space-y-2.5">
            {visibleGroups.map(group => {
              const isCollapsed = collapsedMonths.has(group.key);
              const regionId = `txn-month-${group.key}`;
              return (
                <div key={group.key}>
                  {/* Board B §.mon-h — a floating glass PILL card (rounded,
                      hairline border), not a full-bleed straight bar. Sticky
                      so it stays visible while its rows scroll past; the
                      collapse toggle is a small circular button on the right. */}
                  <div
                    // v10.149.0 (audit #13, WCAG 1.4.4/1.4.10) — wraps at large text sizes instead of pushing the toggle off-screen.
                    className="sticky top-0 z-10 flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3.5 py-2.5 rounded-r2"
                    style={{ background: 'var(--glass)', backdropFilter: 'var(--blur)', WebkitBackdropFilter: 'var(--blur)', border: '1px solid var(--glass-line)' }}
                  >
                    <span className="font-display font-medium text-ink text-lead">{group.label}</span>
                    <span className="text-meta text-ink-dim max-sm:hidden">
                      {group.items.length} {group.items.length === 1 ? 'entry' : 'entries'}
                    </span>
                    {/* List option B (owner, 10 Dec) — the month says what came in and what went out; a single net hid both. */}
                    <span className="ml-auto text-meta text-ink-dim whitespace-nowrap min-w-0" data-testid="month-in-out">
                      In <span className="num font-semibold text-sage">{fmt(group.inflow, profile.baseCurrency)}</span>
                      <span aria-hidden> · </span>Out <span className="num font-semibold text-ink">{fmt(group.outflow, profile.baseCurrency)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleMonth(group.key)}
                      aria-expanded={!isCollapsed}
                      aria-controls={regionId}
                      aria-label={isCollapsed ? `Expand ${group.label}` : `Collapse ${group.label}`}
                      className="w-[26px] h-[26px] rounded-full border-none cursor-pointer flex items-center justify-center flex-shrink-0"
                      style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}
                    >
                      <ChevronDown
                        size={14}
                        className={`icon-strong text-ink-mid transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                      />
                    </button>
                  </div>
                  {!isCollapsed && (
                    <div id={regionId} className="mt-1.5 rounded-r2 overflow-hidden" style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>
                      {/* v10.148.0 (Part B) — days inside the month: the date once; "spent" only for a day with two or more spends. */}
                      {byDay(group.items, profile.baseCurrency).map(day => (
                        <DayGroup key={day.date} date={day.date} spent={day.spent} planned={day.planned}
                          currency={profile.baseCurrency} dateFormat={profile.dateFormat}>
                          {day.items.map(item => (
                            <TxnRow
                              key={item.txn.id}
                              txn={item.txn}
                              showActions={!item.projected}
                              onEdit={openEditTxn}
                              dateShown={false}
                              selecting={selecting}
                              selected={picked.has(item.txn.id)}
                              onToggleSelect={!item.projected && canPick(item.txn) ? togglePick : undefined}
                              onLongPress={startSelecting}
                            />
                          ))}
                        </DayGroup>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {hasMoreMonths && (
              <div className="py-2.5 flex flex-col items-center gap-1.5">
                <button
                  onClick={() => setVisibleMonths(c => c + MONTHS_PER_PAGE)}
                  className="min-h-[44px] px-4 rounded-full border-none cursor-pointer font-display font-semibold text-small"
                  style={{ color: 'var(--ff-ink-3)', background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}
                >
                  Load previous {MONTHS_PER_PAGE} months
                </button>
                <span className="text-meta text-ink-dim">
                  Showing {visibleGroups.length} of {monthGroups.length} months
                </span>
              </div>
            )}
          </div>
        )}
      </Panel>
      </div>

      {/* Board B D1 — desktop right rail: month summary + heat calendar. v10.148.0 (H5): while a search is on,
          the summary is the RESULTS' (count and total), and the calendar dims — it does not filter by the search. */}
      <aside className="hidden lg:flex flex-col gap-3.5 lg:sticky lg:top-[124px]">
        {searchSummary ? (
          <div className="rounded-r3 p-4" style={{ background: 'var(--canvas)', boxShadow: 'var(--neu)' }} data-testid="search-summary-rail">
            <div className="mono-label mb-2">Search results</div>
            <div className="flex justify-between items-center py-1 text-small">
              <span className="text-ink-dim">Entries</span><b className="num text-ink">{searchSummary.count}</b>
            </div>
            <div className="flex justify-between items-center py-1 text-small">
              <span className="text-ink-dim">Total</span>
              <b className={`num ${searchSummary.net >= 0 ? 'text-sage' : 'text-ink'}`}>{fmtSigned(searchSummary.net, profile.baseCurrency)}</b>
            </div>
          </div>
        ) : (
        <div className="rounded-r3 p-4" style={{ background: 'var(--canvas)', boxShadow: 'var(--neu)' }}>
          <div className="mono-label mb-2">{monthName(nowMonthKey())} summary</div>
          <div className="flex justify-between items-center py-1 text-small">
            <span className="text-ink-dim">In</span>
            <b className="num text-sage">{fmt(railMonth.income, profile.baseCurrency)}</b>
          </div>
          <div className="flex justify-between items-center py-1 text-small">
            <span className="text-ink-dim">Out</span>
            <b className="num text-ink">{fmt(railMonth.expense, profile.baseCurrency)}</b>
          </div>
          <div className="flex justify-between items-center py-1 text-small">
            <span className="text-ink-dim">Net</span>
            <b className={`num ${railMonth.income - railMonth.expense >= 0 ? 'text-sage' : 'text-terra'}`}>
              {fmtSigned(railMonth.income - railMonth.expense, profile.baseCurrency)}
            </b>
          </div>
          {railMoved && <div className="text-caption text-ink-dim pt-1" data-testid="txn-also-moved">Also moved: {railMoved}</div>}
          {railFlow.fromSetAside > 0 && <div className="text-caption text-ink-dim pt-1" data-testid="txn-from-set-aside">Taken from money set aside: {fmt(railFlow.fromSetAside, profile.baseCurrency)}</div>}
        </div>
        )}
        <div className={searchSummary ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
        <TxnCalendar
          transactions={txns}
          schedules={schedules}
          initialMonth={month !== 'all' ? month : nowMonthKey()}
          selectedDate={selectedDate}
          onSelectDate={handleSelectDate}
          currency={profile.baseCurrency}
          mini
        />
        </div>
      </aside>
      </div>

      {/* Batch B — filter half-sheet (board M2): chips instead of dropdowns,
          Apply previews the live result count + net. */}
      <HalfSheet open={showFilters} onClose={() => setShowFilters(false)} title="Filters"
        footer={
          <div className="flex items-center gap-2">
            <button onClick={resetAllFilters} disabled={!hasFilters} className="btn-secondary flex-shrink-0 disabled:opacity-40">Reset</button>
            <button onClick={() => setShowFilters(false)} className="btn-primary flex-1">
              Show {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
              {(type === 'all' || type === 'income' || type === 'expense') ? ` · ${filteredNet >= 0 ? '+' : ''}${fmt(filteredNet, profile.baseCurrency)}` : ''}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <div className="mono-label mb-1.5">Type</div>
            <div className="flex gap-1.5 flex-wrap">
              {([['all','All'],['expense','Expense'],['income','Income'],['transfer','Transfer'],['investment','Investment']] as [TxnFilter,string][]).map(([v,l]) => (
                <Chip key={v} on={type === v} onClick={() => setType(v)}>{l}</Chip>
              ))}
            </div>
          </div>
          <CategoryPicker type={type} value={cat} includeAll onChange={setCat} />
          {months.length > 0 && (
            <div>
              <div className="mono-label mb-1.5">Month</div>
              <div className="flex gap-1.5 flex-wrap">
                <Chip on={month === 'all'} onClick={() => setMonth('all')}>All</Chip>
                {months.map(mk => <Chip key={mk} on={month === mk} onClick={() => setMonth(mk)}>{monthName(mk)}</Chip>)}
              </div>
            </div>
          )}
          {members.length > 0 && (
            <div>
              <div className="mono-label mb-1.5">Member</div>
              <div className="flex gap-1.5 flex-wrap">
                <Chip on={memberId === 'all'} onClick={() => setMemberId('all')}>All</Chip>
                {members.map(m => <Chip key={m.id} on={memberId === m.id} onClick={() => setMemberId(m.id)}>{m.name}</Chip>)}
              </div>
            </div>
          )}
        </div>
      </HalfSheet>

      {selecting && (
        <div role="toolbar" aria-label="Selected entries" data-testid="bulk-bar"
          className="fixed left-0 right-0 z-[70] flex justify-center px-3 bottom-[calc(76px+env(safe-area-inset-bottom))] sm:bottom-6">
          {/* v10.149.0 (owner critique, open item 2) — two rows on a phone (it was three, ~190px): what is ticked and a
              way out, then what to do with it. The category label stays for screen readers only. */}
          <div className="w-full max-w-[640px] grid grid-cols-[1fr_auto] sm:flex sm:items-center gap-x-2 gap-y-1.5 rounded-r3 px-3.5 py-2.5"
            style={{ background: 'var(--canvas)', boxShadow: 'var(--neu)' }}>
            <span className="self-center text-body font-semibold text-ink sm:mr-auto sm:order-1" aria-live="polite">
              {picked.size ? `${picked.size} selected` : 'Tap entries to select'}
            </span>
            <button type="button" onClick={stopSelecting} className="btn-ghost min-h-[40px] sm:order-4">Cancel</button>
            <div className="min-w-0 sm:min-w-[200px] sm:order-2 [&_label]:sr-only [&_.ui-field]:mb-0">
              <CategoryPicker type={pickedType ?? 'expense'} value="" label="Change category to"
                disabled={!pickedType} testId="bulk-category"
                hint={picked.size && !pickedType ? 'Pick only expenses, or only income' : undefined}
                onChange={v => { void recategorise(v); }} />
            </div>
            <button type="button" onClick={deletePicked} disabled={!picked.size}
              className="btn-ghost min-h-[40px] inline-flex items-center gap-1.5 disabled:opacity-40 sm:order-3" style={{ color: 'var(--crit-text)' }}>
              <Trash2 size={16} aria-hidden /> Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
