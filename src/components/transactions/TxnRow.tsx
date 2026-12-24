import { useRef } from 'react';
import { ArrowRightLeft, TrendingUp, Users, ChevronRight, Check } from 'lucide-react';
import { motion, type PanInfo } from 'framer-motion';
import { confirmAndDeleteTxn, swipeDeletable, wasJustSaved } from '../../lib/txnDelete';
import { haptic, tapHaptic } from '../../lib/haptics';
import type { Transaction } from '../../types';
import { useStore } from '../../store';
import { getCat } from '../../constants';
import { formatDate, formatTime } from '../../lib/format';
import { txnAccountLabel } from '../../lib/accounts';
import { isLoanPrincipalRow } from '../../lib/calculations';
import Badge from '../ui/Badge';
import Money from '../ui/Money';
import EstimatedTag from '../ui/EstimatedTag';
import InitialAvatar from '../ui/InitialAvatar';

interface Props {
  txn: Transaction;
  showActions?: boolean;
  onEdit?: (t: Transaction) => void;
  /** v10.148.0 (Part B) — false when the row sits under a day header that already says the date. */
  dateShown?: boolean;
  /** v10.149.0 (interaction audit #5) — the list is in Select mode: a tap ticks the row instead of opening it. */
  selecting?: boolean;
  selected?: boolean;
  /** Undefined: this row cannot be selected (a split, a loan payment, a bill's entry, a planned row). */
  onToggleSelect?: (t: Transaction) => void;
  /** Phones: holding a row for half a second starts Select mode with it ticked. */
  onLongPress?: (t: Transaction) => void;
}

export default function TxnRow({ txn: t, showActions = false, onEdit, dateShown = true, selecting = false, selected = false, onToggleSelect, onLongPress }: Props) {
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false);
  const endPress = () => { if (pressTimer.current) clearTimeout(pressTimer.current); pressTimer.current = null; pressStart.current = null; };
  const members = useStore(s => s.members);
  const dateFormat = useStore(s => s.profile.dateFormat || 'us');
  const baseCurrency = useStore(s => s.profile.baseCurrency);
  const assets = useStore(s => s.assets);
  const debts2 = useStore(s => s.debts);
  const accounts = useStore(s => s.accounts);

  const cat = getCat(t.category);
  // Board B — the account rides in the SUB-LINE ("Groceries · Today · Visa"),
  // not as a leading chip.
  // W7a (FE-UIC-16): the accounts FK names the account (it used to read "Linked account").
  const acctLabel = txnAccountLabel(t, accounts, assets, debts2);
  const member = members.find(m => m.id === t.memberId);
  // W3b (D14): every row counts at face value in the household's currency, so it is SHOWN in it
  // too — an old row's own label would contradict the totals it is part of.
  const cur = baseCurrency;
  const isInv   = t.type === 'investment';
  const isXfer  = t.type === 'transfer';
  const isSplit = t.split?.isSplit;
  // Track E (v10.97.0) — a loan payment's principal stays a transfer, but counts as Loan / EMI spending.
  const loanSpend = isLoanPrincipalRow(t);

  const sign  = t.type === 'income' ? '+' : isInv ? '↗' : isXfer ? '⇄' : '−';
  const amtCls= t.type === 'income'  ? 'text-olive'
              : isInv               ? 'text-honey'
              : isXfer              ? 'text-denim'
              :                       'text-ink';   // v10.149.0: expenses in ink; the "−" carries it, red means "off"

  const amount = isSplit ? t.split!.yourShare : t.amount;

  const wrapperBg = t.excluded ? 'opacity-65' : isInv ? 'bg-honey/[0.04]' : isXfer ? 'bg-denim/[0.03]' : '';

  // Honest data (CLAUDE.md, binding): any value whose confidence !== 'confirmed'
  // renders <EstimatedTag/>. Legacy/user rows carry no `confidence` at all, so
  // this is false for every row that exists today and the markup is unchanged
  // for them. It sits beside the amount rather than in the `hidden sm:flex`
  // badge column — the badge column disappears on mobile, and an honesty marker
  // that vanishes on the primary surface is not an honesty marker.
  const unconfirmed = t.confidence !== undefined && t.confidence !== 'confirmed';
  const clickable = showActions && onEdit;
  // v10.148.0 (motion spec E) — a row just saved washes in for 1.2 s; on a phone a row swipes: right to edit, left
  // to delete (a split or a loan payment opens its editor instead). Past 30% of the width it acts, with a light
  // haptic; otherwise it springs back. The press darkens the row (80 ms), release over 180 ms.
  const fresh = wasJustSaved(t.id);
  const phone = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 639px)').matches;
  const swipe = clickable && phone && !selecting;
  const onSwipeEnd = (_: unknown, info: PanInfo) => {
    const width = (typeof window !== 'undefined' ? window.innerWidth : 390);
    if (Math.abs(info.offset.x) < width * 0.3) return;
    tapHaptic();
    if (info.offset.x > 0 || !swipeDeletable(t)) onEdit!(t);
    else void confirmAndDeleteTxn(t);
  };

  const selectable = selecting && !!onToggleSelect;
  const act = () => {
    if (longPressed.current) { longPressed.current = false; return; }   // the click that ends a long press
    if (selecting) { if (onToggleSelect) onToggleSelect(t); return; }
    onEdit?.(t);
  };
  const longPress = phone && clickable && !selecting && onLongPress && onToggleSelect ? {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      pressStart.current = { x: e.clientX, y: e.clientY };
      pressTimer.current = setTimeout(() => { longPressed.current = true; haptic('tap'); onLongPress(t); endPress(); }, 500);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const s0 = pressStart.current;
      if (s0 && Math.hypot(e.clientX - s0.x, e.clientY - s0.y) > 8) endPress();
    },
    onPointerUp: endPress, onPointerCancel: endPress,
  } : {};
  const row = (
    <div
      data-testid="txn-row"
      data-selected={selecting ? String(selected) : undefined}
      role={selecting ? (selectable ? 'checkbox' : undefined) : clickable ? 'button' : undefined}
      aria-checked={selectable ? selected : undefined}
      aria-disabled={selecting && !selectable ? true : undefined}
      tabIndex={(selecting ? selectable : clickable) ? 0 : undefined}
      onClick={selecting ? (selectable ? act : undefined) : clickable ? act : undefined}
      onKeyDown={(selecting ? selectable : clickable) ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } } : undefined}
      {...longPress}
      className={`group relative flex items-center gap-2.5 px-4 py-2.5 border-b border-line last:border-b-0 hover:bg-coral-tint/40 transition-colors ${(selecting ? selectable : clickable) ? 'cursor-pointer row-press' : ''} ${selecting && !selectable ? 'opacity-50' : ''} ${selected ? 'bg-coral-tint/50' : ''} ${fresh ? 'row-wash' : ''} ${wrapperBg}`}
    >
      {selecting && (
        <span aria-hidden className="w-[22px] h-[22px] rounded-full flex items-center justify-center flex-shrink-0"
          style={selected ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : { boxShadow: 'inset 0 0 0 1.5px var(--ff-ink-3)', opacity: selectable ? 1 : 0.35 }}>
          {selected && <Check size={14} className="icon-strong" />}
        </span>
      )}
      {/* Board B M1 — the row leads with the tinted category tile (34px,
          neu-sm). The payment-method chip no longer occupies the gutter; the
          account remains visible in the edit sheet and via filters. Transfer/
          investment rows get their type glyph on a denim tint. */}
      <div
        className="w-[34px] h-[34px] rounded-r2 flex items-center justify-center text-lead flex-shrink-0"
        style={{
          background: (isXfer || isInv)
            ? 'color-mix(in srgb, hsl(var(--denim)) 16%, transparent)'
            : `color-mix(in srgb, ${cat.color || 'hsl(var(--denim))'} 16%, transparent)`,
          boxShadow: 'var(--neu-sm)',
        }}
      >
        {isXfer ? '🔄' : isInv ? '📈' : cat.icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-body font-semibold text-ink line-clamp-2 [overflow-wrap:anywhere]">
          {t.description || (isXfer ? 'Transfer' : isInv ? 'Investment' : cat.label)}
          {/* Board B — transactions born from a recurring schedule carry a
              compact ↻ glyph instead of a text badge. */}
          {t.recurring && <span aria-label={`Recurring ${t.recurring}`} title={`Recurring · ${t.recurring}`} className="ml-1.5 text-ink-dim text-meta">↻</span>}
        </div>
        {/* v10.148.0 (design audit L5; Part B) — the body face, and only this row's own facts: the category and the
            time. The date is said once by the day header (dateShown=false); the account, mode and note show on wider
            screens and in the entry itself, and who added it is an initial that never truncates. */}
        <div className="text-meta text-ink-dim mt-px flex items-center gap-1.5 min-w-0">
          <span className="truncate min-w-0">
            {loanSpend ? <span title="Pays down the loan · counted as saved">Loan principal</span> : (isXfer || isInv) ? (isXfer ? 'Transfer' : 'Investment') : cat.label}
            {dateShown ? ` · ${formatDate(t.date, dateFormat)}` : ''}
            {t.time ? ` · ${formatTime(t.time)}` : ''}
            {/* v10.148.0 (owner) — how it was paid (card, online, autopay) lives in the entry, not the list. */}
            <span className="max-sm:hidden">{acctLabel ? ` · ${acctLabel}` : ''}{t.note ? ' · ' + t.note : ''}</span>
          </span>
        </div>
      </div>
      {unconfirmed && (
        <EstimatedTag confidence={t.confidence!} source={t.source} className="flex-shrink-0" />
      )}

      {/* List option B (owner, 10 Dec) — what kind of entry it is, then who added it, then the amount LAST, so every
          amount in a list ends on the same edge (the name badge used to sit after it, and "ALEX" is wider than "SAM"). */}
      <div className="hidden sm:flex flex-col gap-0.5 items-end flex-shrink-0">
        {/* W0 (FE-PUB-01) — "excluded" leaves totals; it never hides the row from the
            household, so it must not wear a lock or say "Private". */}
        {t.excluded && <Badge tone="neutral">Not in totals</Badge>}
        {isInv      && <Badge tone="warn"><TrendingUp size={14}/> Invest</Badge>}
        {isXfer     && <Badge tone="denim"><ArrowRightLeft size={14}/> Transfer</Badge>}
        {isSplit    && <Badge tone="plum"><Users size={14}/> Split {t.split!.participants.length}</Badge>}
      </div>
      {/* Who added it: the same initial on every screen size (it carries "Added by …" for screen readers). */}
      {member && members.length > 1 && <span className="flex-shrink-0"><InitialAvatar name={member.name} testId="txn-added-by" /></span>}
      <div className={`num text-body font-medium whitespace-nowrap flex items-center justify-end ${amtCls}`}>
        <span aria-hidden>{sign}</span>
        <Money amount={amount} currency={cur} maxChars={14} />
      </div>

      {/* List option B — the row itself opens the entry (click, Enter or Space), so it needs no pencil: a quiet ›
          shows on hover and keyboard focus in a slot of its own, and covers nothing. Phones swipe instead. */}
      <ChevronRight aria-hidden size={16}
        className={`hidden sm:block flex-shrink-0 text-ink-dim transition-opacity ${clickable ? 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100' : 'opacity-0'}`} />
    </div>
  );

  if (!swipe) return row;
  // Phones: the row rides on a horizontal drag; the colour behind says what letting go will do.
  return (
    <div className="relative overflow-hidden" data-testid="txn-swipe">
      <div aria-hidden className="absolute inset-0 flex items-center justify-between px-5 text-meta font-semibold">
        <span style={{ color: 'var(--info-text)' }}>Edit</span>
        <span style={{ color: 'var(--crit-text)' }}>{swipeDeletable(t) ? 'Delete' : 'Edit'}</span>
      </div>
      <motion.div drag="x" dragDirectionLock dragConstraints={{ left: 0, right: 0 }} dragElastic={0.5} dragSnapToOrigin
        onDragEnd={onSwipeEnd} style={{ background: 'var(--canvas)', position: 'relative' }}>
        {row}
      </motion.div>
    </div>
  );
}
