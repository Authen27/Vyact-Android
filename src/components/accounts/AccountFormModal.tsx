// Vyact v10.24.0 (Accounts R2) — the type-first account form (design M2 / M3 / D2).
//
// v10.28.0 — rendered as the /accounts/new and /accounts/:id/edit pages; its
// Reconcile buttons open the /accounts/:id/reconcile page.
//
// CREATE — two tabs, Bank | Credit Card.
//   Bank:        name · current balance · payment modes
//   Credit card: name · total credit limit · available limit now · billing-cycle
//                day · payment-due day · payment modes. Outstanding and
//                utilisation are CALCULATED live and never asked for.
//   The balance (or, for a card, limit − available) is only the STARTING POINT:
//   it seeds opening_balance, and from then on the ledger keeps it current.
//
// EDIT — the type is fixed (an account does not change what it is). The balance
//   is never typed over: it is shown as the ledger computes it, with Reconcile
//   beside it. Archive and Delete permanently route through the delete guard.
//
// Currency is a household setting (v10.23.0) — there is no currency field.
// Cash in Hand is system-managed: it can be renamed, nothing more. Loan and
// investment accounts do not live on the Accounts screen; if one is opened here
// from elsewhere, only its name is editable.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FormPage from '../ui/FormPage';
import FormFooter from '../ui/FormFooter';
import Button from '../ui/Button';
import { focusFirstInvalid, type FieldErrors } from '../../lib/formErrors';
import { Input, Select } from '../ui/Input';
import SegmentedControl from '../ui/SegmentedControl';
import DeleteAccountSheet from './DeleteAccountSheet';
import { useStore } from '../../store';
import { formPath } from '../../lib/formRoutes';
import { uid, fmt, fmtNet, today } from '../../lib/format';
import { CURRENCIES } from '../../constants';
import { computeAccountBalance } from '../../lib/accountBalance';
import {
  cardFigures, openingBalanceForCard, parseAmountInput,
  paymentModesFor, paymentModeLabel, accountNameExample, accountPurposeFields, isCardMode,
} from '../../lib/accountsView';
import type { Account, AccountKind, PaymentMode } from '../../types';
import { cardCycle, type CardCycle } from '../../lib/cardCycle';

interface Props {
  open?: boolean;
  initial?: Account | null;
  onClose: () => void;
}

interface FormState {
  kind: AccountKind;
  name: string;
  balance: string;
  modes: PaymentMode[];
  creditLimit: string;
  availableLimit: string;
  cycleDay: string;
  dueDay: string;
  isDefault: boolean;
  /** F1 — true = money set aside, false = everyday spending, null = an existing account never asked. */
  setAside: boolean | null;
}

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};
// v10.148.0 (design audit H4) — the modes this household's region uses (no UPI or Cheque for a US household).
const modesFor = (kind: AccountKind, currency: string, setAside?: boolean | null): readonly PaymentMode[] =>
  paymentModesFor(kind === 'credit_card' ? 'credit_card' : kind === 'cash' ? 'cash' : 'bank', currency, { setAside: !!setAside });

const blank = (currency: string): FormState => ({
  kind: 'bank', name: '', balance: '', modes: [modesFor('bank', currency)[0]],
  creditLimit: '', availableLimit: '', cycleDay: '', dueDay: '', isDefault: false,
  // F1 — a new bank account is saved as everyday spending unless the person says otherwise.
  setAside: false,
});

type AccountField = 'name' | 'balance' | 'modes' | 'limit' | 'available' | 'cycle' | 'due';

export default function AccountFormModal(props: Props) {
  const baseCurrency  = useStore(s => s.profile.baseCurrency);
  const transactions  = useStore(s => s.transactions);
  const rates         = useStore(s => s.rates);
  const accounts      = useStore(s => s.accounts);
  const upsertAccount = useStore(s => s.upsertAccount);
  const toast         = useStore(s => s.toast);

  const open         = props.open ?? true;
  const initialProp  = props.initial ?? null;
  const onClose      = props.onClose;
  const navigate     = useNavigate();
  // Read the LIVE row, so a reconcile done from here shows on return.
  const initial = initialProp ? (accounts.find(a => a.id === initialProp.id) ?? initialProp) : null;
  const openReconcile = () => { if (initial) navigate(formPath.accountReconcile(initial.id)); };

  const [form, setForm]         = useState<FormState>(() => blank(baseCurrency));
  const [saving, setSaving]     = useState(false);
  // v10.153.0 — the day the typed balance is true on (default today); earlier entries won't change it.
  const [asOf, setAsOf]         = useState(() => today());
  // v10.148.0 (design audit H3) — shown under the fields after Save (was: Save disabled, no reason given).
  const [errors, setErrors]     = useState<FieldErrors<AccountField>>({});
  const [deleting, setDeleting] = useState(false);
  // F1 — set when choosing money set aside dropped a saved card method, so the form can say so.
  const [droppedCards, setDroppedCards] = useState(false);

  const isEdit   = !!initial;
  const isCash   = initial?.kind === 'cash';
  const isSystem = initial?.kind === 'loan' || initial?.kind === 'investment';
  const isCard   = form.kind === 'credit_card';
  const symbol   = CURRENCIES[baseCurrency]?.symbol ?? '';

  useEffect(() => {
    if (!open) return;
    setDroppedCards(false);
    if (initialProp) {
      setForm({
        kind: initialProp.kind,
        name: initialProp.name,
        balance: '',
        modes: initialProp.paymentModes?.length ? [...initialProp.paymentModes] : [modesFor(initialProp.kind, baseCurrency)[0]],
        creditLimit: initialProp.creditLimit != null ? String(initialProp.creditLimit) : '',
        availableLimit: '',
        cycleDay: initialProp.billingCycleDay != null ? String(initialProp.billingCycleDay) : '',
        dueDay: initialProp.paymentDueDay != null ? String(initialProp.paymentDueDay) : '',
        isDefault: !!initialProp.isDefault,
        setAside: initialProp.kind === 'bank' ? (initialProp.setAside ?? null) : null,
      });
    } else {
      setForm(blank(baseCurrency));
    }
  }, [open, initialProp, baseCurrency]);

  const liveBalance = initial ? computeAccountBalance(initial, transactions, baseCurrency, rates) : 0;
  const limit     = parseAmountInput(form.creditLimit);
  const available = parseAmountInput(form.availableLimit);
  const balance   = parseAmountInput(form.balance);
  const cycleDay  = form.cycleDay ? Number(form.cycleDay) : null;
  const dueDay    = form.dueDay ? Number(form.dueDay) : null;

  // Card figures: on create from the two typed limits, on edit from the limit and the ledger.
  const figures = isCard && limit
    ? cardFigures(limit, isEdit ? liveBalance : (available !== null ? openingBalanceForCard(limit, available) : 0))
    : null;
  // Aurora 4.0 AF1 — the cycle as dates: spend window, statement date, due date.
  const cycle = isCard && cycleDay && dueDay ? cardCycle(cycleDay, dueDay, new Date()) : null;

  function switchKind(kind: 'bank' | 'credit_card') {
    if (isEdit) return;
    setErrors({});
    setForm(f => {
      const allowed = modesFor(kind, baseCurrency, f.setAside);
      const kept = f.modes.filter(m => allowed.includes(m));
      return { ...f, kind, modes: kept.length ? kept : [allowed[0]] };
    });
  }
  function choosePurpose(purpose: 'everyday' | 'set_aside') {
    const setAside = purpose === 'set_aside';
    setForm(f => {
      if (!setAside) return { ...f, setAside: false };
      const kept = f.modes.filter(m => !isCardMode(m));
      setDroppedCards(kept.length !== f.modes.length);
      return { ...f, setAside: true, modes: kept.length ? kept : [modesFor('bank', baseCurrency, true)[0]] };
    });
    if (!setAside) setDroppedCards(false);
  }
  function toggleMode(mode: PaymentMode) {
    setErrors(e => ({ ...e, modes: undefined }));
    setForm(f => ({ ...f, modes: f.modes.includes(mode) ? f.modes.filter(m => m !== mode) : [...f.modes, mode] }));
  }
  /** Set one field and drop its error. */
  function setField<K extends keyof FormState>(key: K, value: FormState[K], err?: AccountField) {
    if (err) setErrors(e => ({ ...e, [err]: undefined }));
    setForm(f => ({ ...f, [key]: value }));
  }

  // v10.148.0 (design audit H3) — Save is always enabled; what is missing is said under its field.
  function validate(): FieldErrors<AccountField> {
    const e: FieldErrors<AccountField> = {};
    if (!form.name.trim()) e.name = isCard ? 'Give the card a name' : 'Give the account a name';
    if (!isCash && !isSystem && form.modes.length === 0) e.modes = 'Choose at least one way you pay from it';
    if (!isSystem && !isCash) {
      if (isCard) {
        if (!limit || limit <= 0) e.limit = 'Enter the card\'s total credit limit';
        if (!isEdit && (available === null || available < 0)) e.available = 'Enter how much of the limit is free now';
        if (!cycleDay) e.cycle = 'Choose the day the billing cycle starts';
        if (!dueDay) e.due = 'Choose the payment due day';
      } else if (!isEdit && balance === null) {
        e.balance = 'Enter the balance on that day (0 is fine)';
      }
    }
    return e;
  }

  async function save() {
    if (saving) return;
    const e = validate();
    setErrors(e);
    if (Object.values(e).some(Boolean)) { focusFirstInvalid(); return; }
    setSaving(true);
    try {
      const payload: Partial<Account> = {
        id: initial?.id ?? uid(),
        assetId: initial?.assetId,
        kind: form.kind,
        name: form.name.trim(),
        isDefault: form.isDefault,
        updated_at: initial?.updated_at,
      };
      if (!isSystem) payload.paymentModes = isCash ? ['cash'] : form.modes;
      // F1 — the purpose choice; a kind that is not bank writes null, so the database check never refuses.
      if (!isSystem && !isCash) {
        const purpose = accountPurposeFields(form.kind, form.setAside, form.modes, baseCurrency);
        payload.setAside = purpose.setAside;
        payload.paymentModes = purpose.paymentModes;
      }
      if (!isEdit) {
        payload.openingBalance = isCard ? openingBalanceForCard(limit!, available!) : balance!;
        payload.openingAsOf = asOf || today();
      }
      if (isCard) {
        payload.creditLimit = limit;
        payload.billingCycleDay = cycleDay;
        payload.paymentDueDay = dueDay;
      }
      await upsertAccount(payload);
      toast(isEdit ? 'Account updated' : isCard ? 'Card added' : 'Account added', 'success');
      onClose();
    } catch (e) {
      toast(`Save failed: ${(e as Error).message}`, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function archive() {
    if (!initial) return;
    try {
      await upsertAccount({ id: initial.id, isArchived: true });
      toast(`${initial.name} archived — its history stays intact`, 'success');
      onClose();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  // v10.148.0 (design audit M8/M5) — the title says what the page does; the type is chosen below it.
  const title = isEdit ? initial!.name : 'Add account';

  // v10.148.0 (design audit H2) — the shared footer; an edit keeps its account actions above it.
  const footer = (
    <div className="flex flex-col gap-2">
      {isEdit && !isCash && !isSystem && (
        <div className="flex items-center gap-4 flex-wrap">
          <button type="button" onClick={() => setForm(f => ({ ...f, isDefault: !f.isDefault }))}
            aria-pressed={form.isDefault}
            className="ui-action text-ink-mid hover:text-ink min-h-[44px]">
            {form.isDefault ? '★ Default account' : '☆ Make default account'}
          </button>
          <button type="button" onClick={archive}
            className="ui-action text-ink-mid hover:text-ink min-h-[44px]">Archive</button>
        </div>
      )}
      <FormFooter
        onCancel={onClose}
        saving={saving}
        primary={{ label: isEdit ? 'Save changes' : isCard ? 'Add card' : 'Add account', onClick: () => void save() }}
        destructive={isEdit && !isCash && !isSystem ? { label: 'Delete permanently', onClick: () => setDeleting(true) } : undefined}
      />
    </div>
  );

  const nameField = (
    <Labelled label={isCard ? 'Card name' : 'Account name'} htmlFor="acct-name" error={errors.name}>
      <Input id="acct-name" autoFocus={!isEdit} value={form.name}
        aria-invalid={errors.name ? true : undefined}
        onChange={e => setField('name', e.target.value, 'name')}
        placeholder={isCash ? 'Cash in Hand' : accountNameExample(isCard ? 'credit_card' : 'bank', baseCurrency)}
        required />
    </Labelled>
  );

  // F1 (v10.155.0) — what the account is for. Bank accounts only; money set aside is kept out of Spendable now.
  const purposeField = form.kind === 'bank' && !isCash && !isSystem && (
    <div>
      <SegmentedControl label="What is this account for?" value={form.setAside === null ? '' : form.setAside ? 'set_aside' : 'everyday'}
        onChange={v => { if (v) choosePurpose(v); }}
        options={[{ value: 'everyday', label: 'Everyday spending', testId: 'acct-purpose-everyday' },
          { value: 'set_aside', label: 'Money set aside', testId: 'acct-purpose-set-aside' }]} />
      <p className="text-meta text-ink-dim mt-2 leading-snug">Set aside is kept out of Spendable now. It still counts in your net worth.</p>
    </div>
  );

  const modesField = !isCash && !isSystem && (
    <Labelled label={isCard ? 'How you pay with this card' : 'How you pay from this account'} error={errors.modes}>
      <div className="flex flex-wrap gap-[7px]" role="group" aria-label="Payment modes">
        {/* A legacy mode this region no longer offers stays visible while it is selected. */}
        {[...modesFor(form.kind, baseCurrency, form.setAside), ...form.modes.filter(m => !modesFor(form.kind, baseCurrency, form.setAside).includes(m))].map(mode => {
          const on = form.modes.includes(mode);
          return (
            <button key={mode} type="button" aria-pressed={on} onClick={() => toggleMode(mode)}
              className="min-h-[44px] px-3 rounded-r2 text-body border border-line cursor-pointer transition-colors"
              style={on
                ? { color: 'var(--accent-text)', background: 'color-mix(in srgb, var(--accent) 10%, var(--canvas))', fontWeight: 500 }
                : { color: 'var(--ff-ink-2, inherit)', background: 'var(--canvas)' }}>
              {paymentModeLabel(mode, baseCurrency)}
            </button>
          );
        })}
      </div>
      {!errors.modes && (
        <p className="text-meta text-ink-dim mt-2 leading-snug">These are the choices you get when you log a spend from it.</p>
      )}
      {droppedCards && form.setAside === true && (
        <p className="text-meta text-ink-dim mt-2 leading-snug" data-testid="set-aside-card-note">Card methods aren&apos;t used on money set aside.</p>
      )}
    </Labelled>
  );

  const bankBalanceField = !isCard && !isSystem && (isEdit ? (
    <Labelled label="Balance">
      <div className="flex items-center gap-3 min-h-[54px] px-4 rounded-r2"
        style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>
        <span className="num font-bold text-title text-ink flex-1">{fmtNet(liveBalance, baseCurrency)}</span>
        <Button variant="ghost" onClick={openReconcile}>Reconcile</Button>
      </div>
      <p className="text-meta text-ink-dim mt-2 leading-snug">Worked out from your entries. If it doesn&apos;t match your statement, reconcile it.</p>
    </Labelled>
  ) : (
    <Labelled label="Balance on" htmlFor="acct-balance" error={errors.balance}>
      <input type="date" aria-label="The day this balance is true on" value={asOf} max={today()}
        onChange={e => setAsOf(e.target.value)} data-testid="acct-balance-asof"
        className="mb-2 text-small text-ink bg-transparent border-none outline-none" />
      <div className="flex items-center gap-2 min-h-[54px] px-4 rounded-r2"
        style={{ background: 'var(--well-bg)', boxShadow: 'var(--well-shadow)', border: `1px solid ${errors.balance ? 'hsl(var(--terra))' : 'var(--well-border)'}` }}>
        <span className="font-mono text-lead text-ink-dim" aria-hidden>{symbol}</span>
        <input id="acct-balance" inputMode="decimal" value={form.balance}
          aria-invalid={errors.balance ? true : undefined}
          onChange={e => setField('balance', e.target.value, 'balance')}
          className="num font-bold text-headline bg-transparent border-none outline-none text-ink w-full min-w-0" />
      </div>
      {/* v10.148.0 (design audit M7) — plain words for what the app does with it (was "the ledger keeps it
          current — you'll reconcile it, never type over it"). */}
      {!errors.balance && <p className="text-meta text-ink-dim mt-2 leading-snug">We&apos;ll keep this balance up to date from your entries. Entries dated before this day are history: they don&apos;t change it.</p>}
    </Labelled>
  ));

  const cardFields = isCard && (
    <>
      <Labelled label="Limits">
        <div className="grid grid-cols-2 gap-[9px]">
          <MoneyField id="card-limit" label="Total credit limit" symbol={symbol} value={form.creditLimit} error={errors.limit}
            onChange={v => setField('creditLimit', v, 'limit')} />
          {isEdit ? (
            <Calc label="Available now · calculated" value={figures ? fmt(figures.available, baseCurrency) : '—'} />
          ) : (
            <MoneyField id="card-available" label="Available limit now" symbol={symbol} value={form.availableLimit} error={errors.available}
              onChange={v => setField('availableLimit', v, 'available')} />
          )}
          <div className="col-span-2">
            <Calc label="Outstanding · calculated"
              value={figures ? `−${fmt(figures.outstanding, baseCurrency)}` : '—'}
              valueColor="hsl(var(--honey))"
              aside={figures ? `${Math.round(figures.utilisation * 100)}% utilised` : undefined} />
          </div>
        </div>
      </Labelled>
      <Labelled label="Cycle">
        <div className="grid grid-cols-2 gap-[9px]">
          <DayField id="card-cycle" label="Billing cycle starts" value={form.cycleDay} error={errors.cycle}
            onChange={v => setField('cycleDay', v, 'cycle')} />
          <DayField id="card-due" label="Payment due" value={form.dueDay} warn error={errors.due}
            onChange={v => setField('dueDay', v, 'due')} />
          {cycle && (
            <div className="col-span-2">
              <CycleTimeline cycle={cycle} />
            </div>
          )}
        </div>
      </Labelled>
      {isEdit ? (
        <Labelled label="Balance">
          <div className="flex items-center gap-3 min-h-[54px] px-4 rounded-r2"
            style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>
            <span className="num font-bold text-title flex-1" style={{ color: liveBalance < 0 ? 'var(--warn-text)' : undefined }}>
              {liveBalance < 0 ? `−${fmt(-liveBalance, baseCurrency)}` : fmt(liveBalance, baseCurrency)}
            </span>
            <Button variant="ghost" onClick={openReconcile}>Reconcile</Button>
          </div>
          <p className="text-meta text-ink-dim mt-2 leading-snug">Reconcile against your statement outstanding. A disagreement posts a marked adjustment — never a spend.</p>
        </Labelled>
      ) : (
        <Advice>
          Enter the two limits and I work out what you owe — that&apos;s the number a statement actually shows you.
          The cycle dates decide which spends fall in each statement, and drive the reminder before the due date.
        </Advice>
      )}
    </>
  );

  return (
    <>
      <FormPage open={open} title={title} onClose={onClose} footer={footer} className="ui-pilot" size={isEdit && !isCash && !isSystem ? 'lg' : 'md'} helpTopicId="accounts-cards">
        <div className="ui-form-stack">
        {!isCash && !isSystem && (
          <SegmentedControl label="Account type" value={form.kind === 'credit_card' ? 'credit_card' : 'bank'} onChange={switchKind}
            options={[{ value: 'bank', label: 'Bank or wallet', disabled: isEdit && isCard },
              { value: 'credit_card', label: 'Credit card', disabled: isEdit && !isCard }]} />
        )}
        {/* v10.148.0 (design audit M8) — cash is already set up; say where, rather than offer a second one. */}
        {!isEdit && (
          <p className="text-meta text-ink-mid -mt-1 leading-snug">
            Cash in hand is already set up for your household — you&apos;ll find it on Accounts.
          </p>
        )}
        {(isCash || isSystem) && (
          <p className="text-small text-ink-dim mb-4">
            {isCash
              ? 'Cash in Hand is your household’s one cash account. You can rename it; it can’t be archived or deleted.'
              : `This ${initial?.kind} account is managed from ${initial?.kind === 'loan' ? 'Debts' : 'Net Worth'} — only its name can be changed here.`}
          </p>
        )}

        {isEdit && !isCash && !isSystem ? (
          <div className="grid gap-group sm:grid-cols-2">
            <div className="flex flex-col gap-group">
              {nameField}
              {purposeField}
              {cardFields}
              {!isCard && bankBalanceField}
            </div>
            <div className="flex flex-col gap-group">
              {modesField}
              <CurrencyAdvice symbol={symbol} code={baseCurrency} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-group">
            {nameField}
            {purposeField}
            {!isCash && !isSystem && (isCard ? cardFields : bankBalanceField)}
            {modesField}
            {!isCash && !isSystem && <CurrencyAdvice symbol={symbol} code={baseCurrency} />}
          </div>
        )}
        </div>
      </FormPage>

      <DeleteAccountSheet account={initial} open={deleting} onClose={() => setDeleting(false)} onDone={onClose} />
    </>
  );
}

const fmtDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function FieldError({ error }: { error?: string }) {
  return error ? <p role="alert" className="text-meta mt-2 leading-relaxed text-terra">{error}</p> : null;
}

function Labelled({ label, htmlFor, children, error }: { label: string; htmlFor?: string; children: React.ReactNode; error?: string }) {
  return (
    <div>
      {htmlFor ? <label htmlFor={htmlFor} className="block ui-label mb-related">{label}</label>
        : <div className="ui-label mb-related">{label}</div>}
      {children}
      <FieldError error={error} />
    </div>
  );
}

function MoneyField({ id, label, symbol, value, onChange, error }: {
  id: string; label: string; symbol: string; value: string; onChange: (v: string) => void; error?: string;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block ui-label mb-related">{label} ({symbol})</label>
      <Input id={id} inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} className="num"
        aria-invalid={error ? true : undefined} />
      <FieldError error={error} />
    </div>
  );
}

function DayField({ id, label, value, onChange, warn, error }: {
  id: string; label: string; value: string; onChange: (v: string) => void; warn?: boolean; error?: string;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block ui-label mb-related">{label}</label>
      <Select id={id} value={value} onChange={e => onChange(e.target.value)} aria-invalid={error ? true : undefined}
        style={{ color: warn && value ? 'var(--warn-text)' : undefined }}>
        <option value="">Choose day…</option>
        {DAYS.map(d => <option key={d} value={d}>{ordinal(d)} monthly</option>)}
      </Select>
      <FieldError error={error} />
    </div>
  );
}

function Calc({ label, value, valueColor, aside }: { label: string; value: string; valueColor?: string; aside?: string }) {
  return (
    <div className="py-3 border-b border-line" aria-live="polite">
      <div className="ui-label mb-related">{label}</div>
      <div className="flex items-baseline gap-3">
        <span className="num font-semibold text-lead text-ink" style={valueColor ? { color: valueColor } : undefined}>{value}</span>
        {aside && <span className="text-meta text-ink-dim">{aside}</span>}
      </div>
    </div>
  );
}

/** Aurora 4.0 AF1 — three points on a line (spend window → statement → due) and one sentence. */
function CycleTimeline({ cycle }: { cycle: CardCycle }) {
  const points = [
    { label: 'Spend', value: `${fmtDay(cycle.spendFrom)} – ${fmtDay(cycle.spendTo)}`, dot: 'hsl(var(--denim))' },
    { label: 'Statement', value: fmtDay(cycle.statement), dot: 'var(--ff-ink-3)' },
    { label: 'Due', value: fmtDay(cycle.due), dot: 'hsl(var(--honey))' },
  ];
  return (
    <div className="well px-3.5 py-3 mt-1" data-testid="card-cycle-timeline" aria-live="polite">
      <ol className="grid grid-cols-3 gap-2 relative" aria-label="This statement">
        <span aria-hidden className="absolute left-[6px] right-[6px] top-[5px] h-px" style={{ background: 'hsl(var(--line2))' }} />
        {points.map(p => (
          <li key={p.label} className="relative min-w-0 last:text-right [&:nth-child(3)]:text-center">
            <span aria-hidden className="relative inline-block w-[11px] h-[11px] rounded-full" style={{ background: p.dot }} />
            <span className="block text-meta text-ink-dim mt-1">{p.label}</span>
            <span className="block num text-small text-ink">{p.value}</span>
          </li>
        ))}
      </ol>
      <p className="text-meta text-ink-mid leading-snug mt-2.5">
        Spends from {fmtDay(cycle.spendFrom)} to {fmtDay(cycle.spendTo)} go on the statement dated {fmtDay(cycle.statement)};
        pay it by {fmtDay(cycle.due)}.
      </p>
    </div>
  );
}

function Advice({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-r2 px-[13px] py-[11px] text-meta leading-relaxed text-ink-mid"
      style={{ background: 'color-mix(in srgb, hsl(var(--denim)) 10%, transparent)' }}>
      {children}
    </p>
  );
}

function CurrencyAdvice({ symbol, code }: { symbol: string; code: string }) {
  return (
    <Advice>
      Currency comes from your household — <strong className="text-ink">{symbol} {code}</strong>. Change it in
      Settings ▸ Language &amp; currency and every account follows.
    </Advice>
  );
}
