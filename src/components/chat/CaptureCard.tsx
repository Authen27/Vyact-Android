// Aurora 4.0 PIP2 — confirm in the chat. Pip shows the entry it understood as a card: the amount, what
// and when, the account it moves (picked here), Save, and Edit in form. The full form opens only when
// asked. Save builds and checks exactly as the transaction form does (lib/txnBuild.ts) and writes the
// same way: a plain upsert, or payLoan for a Loan / EMI entry. v10.141.0 (owner, 21 Nov 2026): a transfer is
// saved here too, with From and To picked on the card; an investment needs its asset, so it goes to the form.
// v10.150.0 (interaction audit #10) — amount, category and date are chips edited in place: tap one, change it on
// the card, Save. No trip to the form to fix one detail; the receipt and "Edit in form" carry the edits.
import { markJustSaved } from '../../lib/txnDelete';
import { useMemo, useRef, useState } from 'react';
import { Check, PencilLine } from 'lucide-react';
import { useStore } from '../../store';
import { Field, Input, Select } from '../ui/Input';
import Chip from '../ui/Chip';
import CategoryPicker from '../ui/CategoryPicker';
import DateField from '../ui/DateField';
import { buildAccountsFromStore, notInvestment } from '../../lib/accounts';
import { accountValueOf } from '../../lib/accountBalance';
import { buildTxn, defaultMemberIdFor, undoableNewTxn, type TxnFormInput } from '../../lib/txnBuild';
import { fmt, nowTime, today, uid, shortDate } from '../../lib/format';
import { runExclusive } from '../../lib/exclusive';
import { LoanPaymentRefused, loanErrorMessage } from '../../lib/loanSchedule';
import { getCat } from '../../constants';
import type { Transaction } from '../../types';

export default function CaptureCard({ seed, saved, onSaved, onEdit }: {
  seed: Partial<Transaction>;
  saved: boolean;
  /** Called with the entry as saved, edits included, so the receipt shows what was written. */
  onSaved: (edited: Partial<Transaction>) => void;
  /** Called with the edited entry, so the form opens with the card's changes. */
  onEdit: (edited: Partial<Transaction>) => void;
}) {
  const accountsState     = useStore(s => s.accounts);
  const members           = useStore(s => s.members);
  const session           = useStore(s => s.session);
  const profile           = useStore(s => s.profile);
  const upsertTransaction = useStore(s => s.upsertTransaction);
  const payLoan           = useStore(s => s.payLoan);
  const removeTransaction = useStore(s => s.removeTransaction);
  const toast             = useStore(s => s.toast);

  const type = seed.type ?? 'expense';
  const inline = type === 'expense' || type === 'income' || type === 'transfer';
  const options = useMemo(() => buildAccountsFromStore(accountsState, { filter: notInvestment }), [accountsState]);
  // The account the message named, else the household's default account; always shown and changeable.
  const [account, setAccount] = useState(() => {
    const named = seed.accountId ? accountsState.find(a => a.id === seed.accountId) : undefined;
    const preferred = named ?? accountsState.find(a => a.isDefault && !a.isArchived && a.kind !== 'loan');
    const value = preferred ? accountValueOf(preferred) : '';
    return options.some(o => o.value === value) ? value : '';
  });
  // A transfer's destination: never the paying account (buildTxn refuses the same account twice).
  const [toAccount, setToAccount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const slot = useRef(false);
  const loanOperation = useRef<string | null>(null);

  const currency = profile.baseCurrency;
  const [amount, setAmount] = useState(() => (seed.amount != null ? String(seed.amount) : ''));
  const [category, setCategory] = useState(seed.category ?? '');
  const [date, setDate] = useState(seed.date ?? today());
  const [editing, setEditing] = useState<null | 'amount' | 'category' | 'date'>(null);
  const what = seed.description?.trim() || (category ? getCat(category).label : type === 'income' ? 'Income' : type === 'transfer' ? 'Transfer' : 'Expense');
  const amountNum = Number(amount);
  const amountShown = amount.trim() !== '' && Number.isFinite(amountNum) ? fmt(amountNum, currency) : null;
  const edited = (): Partial<Transaction> => ({ ...seed, amount: amountShown ? amountNum : seed.amount, category: category || seed.category, date });
  const toggle = (k: 'amount' | 'category' | 'date') => { setEditing(e => (e === k ? null : k)); setError(null); };
  const hasCategory = type === 'expense' || type === 'income';

  async function save() {
    const paying = accountsState.find(a => a.id === account || accountValueOf(a) === account);
    const modes = paying?.paymentModes ?? [];
    const form: TxnFormInput = {
      type, amount, currency, date, time: nowTime(),
      description: seed.description ?? '', category, note: '',
      memberId: defaultMemberIdFor(members, session?.user?.id, profile.name),
      paymentMethod: account, paymentMethodTo: type === 'transfer' ? toAccount : '',
      // As on the form: a new entry takes the paying account's first mode.
      paymentMode: modes[0] ?? '', direction: 'added',
      linkedDebtId: seed.linkedDebtId ?? '', recurring: '', excluded: false,
    };
    const built = buildTxn(form, { initial: null, payingModes: modes, newId: uid });
    if (!built.ok) { setError(built.error); return; }
    setError(null);
    await runExclusive(slot, async () => {
      setSaving(true);
      try {
        if (built.loan) {
          loanOperation.current ??= uid();
          const res = await payLoan({ operationId: loanOperation.current, kind: 'emi', ...built.loan });
          loanOperation.current = null;
          toast(res.closesInstalment
            ? `EMI #${res.instalmentNo} recorded — ${fmt(res.interest, currency)} interest, ${fmt(res.principal, currency)} off the loan`
            : `Part of EMI #${res.instalmentNo} recorded. The rest is still due.`, 'success');
        } else {
          markJustSaved(built.txn.id);   // v10.148.0 (motion spec D5) — washes in on Transactions
          await upsertTransaction(built.txn);
          const id = built.txn.id;
          toast('Transaction added', 'success', undoableNewTxn(null, type, category)
            ? { label: 'Undo', run: () => { void removeTransaction(id); } } : undefined);
        }
        onSaved(edited());
      } catch (e) {
        setError(e instanceof LoanPaymentRefused
          ? loanErrorMessage(e.code, e.figure, n => fmt(n, currency))
          : `Not saved: ${(e as Error).message}`);
      } finally {
        setSaving(false);
      }
    });
  }

  // v10.148.0 (motion spec D5) — once saved, the card collapses to a one-line receipt (the wrapper's `layout`
  // animates the height change): "✓ Saved · Groceries ₹640".
  if (saved) {
    return (
      <div className="card-raised px-3.5 py-2.5 mt-2 max-w-[85%] min-w-0 flex items-center gap-1.5 text-small" data-testid="pip-capture" role="status">
        <Check size={16} aria-hidden style={{ color: 'var(--good-text)' }} />
        <span className="font-medium" style={{ color: 'var(--good-text)' }}>Saved</span>
        <span className="text-ink-mid truncate">· {what}</span>
        <span className="num text-ink ml-auto flex-shrink-0">{seed.amount != null ? fmt(seed.amount, currency) : ''}</span>
      </div>
    );
  }

  return (
    <div className="card-raised p-3.5 mt-2 max-w-[85%] min-w-0" data-testid="pip-capture">
      <div className="text-body font-semibold text-ink truncate">{what}</div>
      <div className="text-meta text-ink-dim">
        {type === 'income' ? 'Income' : type === 'expense' ? 'Expense' : type === 'transfer' ? 'Transfer' : 'Investment'}
        {inline && ' · tap a detail to change it'}
      </div>
      {inline ? (
        <div className="flex flex-wrap gap-2 mt-2" data-testid="pip-capture-chips">
          <Chip on={editing === 'amount'} onClick={() => toggle('amount')} testId="pip-chip-amount"
            ariaLabel={`Amount, ${amountShown ?? 'not set'}. Change`}>
            <span className="num">{amountShown ?? 'Amount'}</span>
          </Chip>
          {hasCategory && (
            <Chip on={editing === 'category'} onClick={() => toggle('category')} testId="pip-chip-category"
              ariaLabel={`Category, ${category ? getCat(category).label : 'not set'}. Change`}>
              {category ? <>{getCat(category).icon} {getCat(category).label}</> : 'Category'}
            </Chip>
          )}
          <Chip on={editing === 'date'} onClick={() => toggle('date')} testId="pip-chip-date"
            ariaLabel={`Date, ${shortDate(date, profile.dateFormat)}. Change`}>
            {shortDate(date, profile.dateFormat)}
          </Chip>
        </div>
      ) : (
        <div className="num font-semibold text-lead text-ink mt-1">{amountShown ?? '—'}</div>
      )}
      {editing === 'amount' && (
        <div className="mt-2">
          <Field label="Amount"><Input aria-label="Amount" type="number" inputMode="decimal" min="0" step="0.01" autoFocus value={amount}
            onChange={e => { setAmount(e.target.value); setError(null); }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); setEditing(null); } }} /></Field>
        </div>
      )}
      {editing === 'category' && hasCategory && (
        <div className="mt-2">
          <CategoryPicker type={type} value={category} testId="pip-edit-category"
            onChange={v => { setCategory(v); setEditing(null); setError(null); }} />
        </div>
      )}
      {editing === 'date' && (
        <div className="mt-2">
          <DateField label="Date" value={date} onChange={v => { if (v) { setDate(v); setEditing(null); setError(null); } }} />
        </div>
      )}

      {saved ? (
        <div className="mt-2.5 text-small font-medium flex items-center gap-1.5" style={{ color: 'var(--good-text)' }}>
          <Check size={16} aria-hidden /> Saved
        </div>
      ) : (
        <>
          {inline && (
            <label className="block mt-2.5">
              <span className="ui-label block mb-1">{type === 'income' ? 'Paid into' : type === 'transfer' ? 'From' : 'Paid from'}</span>
              <Select value={account} onChange={e => { setAccount(e.target.value); setError(null); }} aria-label={type === 'income' ? 'Paid into' : type === 'transfer' ? 'From' : 'Paid from'}>
                <option value="">Choose account</option>
                {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </label>
          )}
          {type === 'transfer' && (
            <label className="block mt-2">
              <span className="ui-label block mb-1">To</span>
              <Select value={toAccount} onChange={e => { setToAccount(e.target.value); setError(null); }} aria-label="To">
                <option value="">Choose account</option>
                {options.filter(o => o.value !== account).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </label>
          )}
          {!inline && <p className="mt-2 text-meta text-ink-mid">Pick where it went in the form.</p>}
          {error && <p role="alert" className="mt-2 text-meta" style={{ color: 'var(--crit-text)' }}>{error}</p>}
          <div className="flex gap-2 mt-2.5">
            {inline && (
              <button type="button" className="btn-primary flex-1 disabled:opacity-60" onClick={() => void save()} disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            )}
            <button type="button" className="btn-ghost flex-1" onClick={() => onEdit(edited())}>
              <PencilLine size={14} aria-hidden /> Edit in form
            </button>
          </div>
        </>
      )}
    </div>
  );
}
