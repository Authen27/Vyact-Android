// ⌘K command palette (Aurora v10, handoff §6.4) — the guarantee that every
// route stays reachable under the new top-bar navigation. Glass modal;
// fuzzy-filters quick actions + all routes; full keyboard support.
// v10.133.0 (Track Q5; audit FE-UIS-07): Tab stays inside the palette and closing returns focus (useFocusTrap).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFocusTrap } from '../../lib/focusTrap';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Wallet, Sparkles, Receipt, ArrowRight, Repeat, PieChart, Landmark, Banknote, Home, LifeBuoy, Settings as SettingsIcon, type LucideIcon } from 'lucide-react';
import { useStore } from '../../store';
import { SECTIONS, ACCOUNT_ROUTES, visiblePages } from './navModel';
import { getCat } from '../../constants';
import { fmt, shortDate, compareTxnRecency } from '../../lib/format';
import type { Transaction } from '../../types';
import { searchAll, type SearchGroupKey } from '../../lib/globalSearch';

const GROUP_ICON: Record<SearchGroupKey, LucideIcon> = {
  entries: Receipt, bills: Repeat, budgets: PieChart, accounts: Banknote, loans: Landmark, assets: Home, help: LifeBuoy, settings: SettingsIcon,
};

/**
 * v10.148.0 (design audit H5; Pip/search review §2) — ONE search. The box at the top used to know only pages and
 * actions, so "groceries" gave "No matches" in a household full of grocery entries. It now searches, in order:
 * pages and actions, then the household's entries (top five, newest first), then "See all in Transactions", and
 * last "Ask Pip". Entries match on description, note, category and amount.
 */
export function matchEntries(transactions: readonly Transaction[], query: string, limit = 5): Transaction[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const digits = q.replace(/[^\d.]/g, '');
  return [...transactions]
    .filter(t => {
      const hay = [t.description, t.note, t.category ? getCat(t.category).label : '', t.type].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q) || (digits.length >= 2 && String(t.amount).includes(digits));
    })
    .sort(compareTxnRecency)
    .slice(0, limit);
}

interface Props { open: boolean; onClose: () => void }

interface Item {
  key: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  run: () => void;
  group: string;
  /** A second line (an entry's category and date). */
  sub?: string;
}

export default function CommandPalette({ open, onClose }: Props) {
  const navigate = useNavigate();
  const template = useStore(s => s.profile.template);
  const openAddTxn = useStore(s => s.openAddTxn);
  const openAddBudget = useStore(s => s.openAddBudget);
  const openEditTxn = useStore(s => s.openEditTxn);
  const transactions = useStore(s => s.transactions);
  const recurringSchedules = useStore(s => s.recurringSchedules);
  const budgets = useStore(s => s.budgets);
  const budgetAllocations = useStore(s => s.budgetAllocations);
  const accounts = useStore(s => s.accounts);
  const debts = useStore(s => s.debts);
  const assets = useStore(s => s.assets);
  const members = useStore(s => s.members);
  const baseCurrency = useStore(s => s.profile.baseCurrency);
  const dateFormat = useStore(s => s.profile.dateFormat);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const narrow = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 639px)').matches;
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, open);

  useEffect(() => {
    if (open) { setQ(''); setSel(0); setTimeout(() => inputRef.current?.focus(), 30); }
  }, [open]);

  // v10.148.0 (owner, 10 Dec) — one search across every tab. It used to open on a list of pages (a shortcut to each
  // tab) and searched only entries; now it opens on quick actions and recent entries, and a query searches the
  // household's own things on every tab — entries, bills, budgets, accounts, loans, assets — plus Help and Settings,
  // grouped by tab with a count and "See all". A page appears only when the query names it; Pip is always last.
  const items = useMemo<Item[]>(() => {
    const query = q.trim();
    const ql = query.toLowerCase();
    const out: Item[] = [];
    const quick: Item[] = [
      { key: 'qa-txn', label: 'Add transaction', hint: 'Create', icon: Plus, run: () => openAddTxn(), group: 'Quick actions' },
      { key: 'qa-budget', label: 'Add budget', hint: 'Create', icon: Wallet, run: () => openAddBudget(), group: 'Quick actions' },
      { key: 'qa-ask', label: 'Ask Pip', hint: 'AI', icon: Sparkles, run: () => navigate('/chat'), group: 'Quick actions' },
    ];
    const entryItem = (t: Transaction, group: string): Item => {
      const cat = t.category ? getCat(t.category).label : t.type;
      return {
        key: `txn-${t.id}`, label: t.description || cat, sub: `${cat} · ${shortDate(t.date, dateFormat)}`,
        hint: `${t.type === 'income' ? '+' : t.type === 'expense' ? '−' : ''}${fmt(t.amount, baseCurrency)}`,
        icon: Receipt, run: () => openEditTxn(t), group,
      };
    };

    if (query.length < 2) {
      out.push(...quick);
      for (const t of [...transactions].sort(compareTxnRecency).slice(0, 3)) out.push(entryItem(t, 'Recent entries'));
      return out;
    }

    for (const g of searchAll({ transactions, recurringSchedules, budgets, budgetAllocations, accounts, debts, assets, members }, query)) {
      const group = `${g.label} · ${g.total}`;
      for (const h of g.hits) {
        if (h.txn) { out.push(entryItem(h.txn, group)); continue; }
        const sub = h.date ? `${h.datePrefix ? `${h.datePrefix} ` : ''}${shortDate(h.date, dateFormat)}` : h.sub;
        out.push({
          key: h.key, label: h.label, sub, icon: GROUP_ICON[g.key], group,
          hint: h.amount != null ? `${h.sign ?? ''}${fmt(h.amount, baseCurrency)}` : 'Open',
          run: () => { if (h.to) navigate(h.to); },
        });
      }
      if (g.seeAll) {
        out.push({ key: `see-all-${g.key}`, label: `See all ${g.total} in ${g.tab ?? g.label}`, hint: 'Go', icon: ArrowRight, group,
          run: () => navigate(g.seeAll!) });
      }
    }

    // A page only when the query names it, so every page stays reachable without being the default list.
    const visible = visiblePages(template);
    const pages = [...SECTIONS.flatMap(s => s.routes.filter(r => visible.has(r.page))), ...ACCOUNT_ROUTES]
      .filter(r => r.label.toLowerCase().includes(ql));
    for (const r of pages) out.push({ key: `page-${r.to}`, label: r.label, hint: 'Go', icon: r.icon, run: () => navigate(r.to), group: 'Pages' });
    out.push(...quick.filter(a => a.label.toLowerCase().includes(ql)));
    out.push({ key: 'ask-pip', label: `Ask Pip: “${query}”`, hint: 'AI', icon: Sparkles,
      run: () => navigate(`/chat?ask=${encodeURIComponent(query)}`), group: 'Ask' });
    return out;
  }, [q, template, navigate, openAddTxn, openAddBudget, openEditTxn, transactions, recurringSchedules, budgets,
    budgetAllocations, accounts, debts, assets, members, baseCurrency, dateFormat]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(items.length - 1, s + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)); }
      else if (e.key === 'Enter') { e.preventDefault(); const it = items[sel]; if (it) { it.run(); onClose(); } }
      else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, sel, onClose]);

  if (!open) return null;

  let lastGroup = '';
  return (
    <div
      onMouseDown={onClose}
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4"
      style={{ background: 'rgba(6,10,12,0.5)', backdropFilter: 'blur(3px)' }}
      role="dialog" aria-modal="true" aria-label="Command palette"
    >
      <div
        ref={dialogRef} tabIndex={-1}
        onMouseDown={e => e.stopPropagation()}
        className="glass-panel w-full max-w-[600px] rounded-r3 overflow-hidden outline-none"
      >
        <div className="flex items-center gap-3 px-4 py-4 border-b border-line">
          <Search size={16} className="text-ink-dim flex-shrink-0" />
          <input
            ref={inputRef}
            value={q}
            onChange={e => { setQ(e.target.value); setSel(0); }}
            // v10.149.0 (owner critique #3) — the long scope line was cut off on phones ("…accour").
            placeholder={narrow ? 'Search everything…' : 'Search entries, bills, budgets, accounts…'}
            aria-label="Search everything in Vyact, or ask Pip"
            className="flex-1 bg-transparent border-none outline-none text-ink text-lead"
          />
          {/* No keyboard hints on touch screens (H5). */}
          <span className="kbd-hint text-meta text-ink-dim px-2 py-1 rounded-r2" style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>Esc</span>
          {/* v10.149.0 (owner critique #1) — a phone has no Esc key: the sheet needs a visible way out. */}
          <button type="button" onClick={onClose} className="sm:hidden flex-shrink-0 min-h-[40px] px-1 text-body font-medium"
            style={{ color: 'var(--accent-text)' }}>
            Cancel
          </button>
        </div>
        <div className="max-h-[380px] overflow-y-auto p-2">
          {items.length === 0 && (
            <div className="py-7 text-center text-ink-dim text-body">Nothing matches “{q}”.</div>
          )}
          {items.map((it, i) => {
            const showGroup = it.group !== lastGroup;
            lastGroup = it.group;
            const active = i === sel;
            return (
              <div key={it.key}>
                {showGroup && <div className="ui-label px-2.5 pt-2.5 pb-1">{it.group}</div>}
                <button
                  onMouseEnter={() => setSel(i)}
                  onClick={() => { it.run(); onClose(); }}
                  className="flex items-center gap-3 w-full text-left rounded-r2 px-3 py-2.5 transition-colors"
                  style={active ? { background: 'var(--hoverbg)', boxShadow: 'var(--neu-inset)' } : undefined}
                >
                  <span
                    className="w-[30px] h-[30px] rounded-r3 flex items-center justify-center flex-shrink-0"
                    style={active
                      ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                      : { background: 'var(--canvas)', boxShadow: 'var(--neu-sm)', color: 'var(--ff-ink-2)' }}
                  >
                    <it.icon size={16} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-lead font-medium text-ink truncate">{it.label}</span>
                    {it.sub && <span className="block text-meta text-ink-dim truncate">{it.sub}</span>}
                  </span>
                  <span className={it.sub ? 'num text-small text-ink-mid flex-shrink-0' : 'text-meta text-ink-dim flex-shrink-0'}>{it.hint}</span>
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex gap-4 px-4 py-2.5 border-t border-line text-ink-dim text-caption">
          <span className="kbd-hint">↑↓ navigate</span><span className="kbd-hint">↵ open</span>
          {/* F — the count crossfades rather than the list animating per keystroke. */}
          <span key={items.length} className="ml-auto fade-in" aria-live="polite">{items.length} results</span>
        </div>
      </div>
    </div>
  );
}
