// Vyact v10.141.0 (owner, 21 Nov 2026) — a split confirmed in the chat.
//
// Pip knows the total, the category and how many ways; this card asks who, and which account paid. Shares
// start even (the Split form's evenShares). Save builds and writes exactly as the Split form does
// (lib/splitBuild.ts: buildSplitTxn, then commitSplit), so the rules cannot drift: shares add up, a cloud
// split is shared by email and never with yourself, a split you paid debits the whole bill. Before anything
// is saved, a cloud split names every person and the email it goes to, and asks once (owner, v10.59.0:
// each new person is confirmed). Uneven shares, or someone who has already paid: Edit in form.
import { useMemo, useState } from 'react';
import { Check, PencilLine, X } from 'lucide-react';
import { useStore } from '../../store';
import { Input, Select } from '../ui/Input';
import { buildAccountsFromStore, notInvestment, ACCOUNT_REQUIRED_TYPES, preferredAccount } from '../../lib/accounts';
import { accountValueOf } from '../../lib/accountBalance';
import { buildSplitTxn, commitSplit, evenShares } from '../../lib/splitBuild';
import { splitSavedNotice } from '../../lib/splitParticipants';
import { confirmSheet } from '../../lib/confirmSheet';
import { fmt, nowTime, today, uid } from '../../lib/format';
import { can } from '../../lib/permissions';
import { getCat } from '../../constants';
import type { Transaction } from '../../types';

export default function SplitCaptureCard({ seed, saved, cancelled, onSaved, onCancel, onEdit }: {
  seed: Partial<Transaction>;
  saved: boolean;
  cancelled?: boolean;
  onSaved: () => void;
  onCancel: () => void;
  onEdit: () => void;
}) {
  const accountsState = useStore(s => s.accounts);
  const members = useStore(s => s.members);
  const session = useStore(s => s.session);
  const profile = useStore(s => s.profile);
  const transactions = useStore(s => s.transactions);
  const sharedSplitsOwned = useStore(s => s.sharedSplitsOwned);
  const cloudEnabled = useStore(s => s.cloudEnabled);
  const currentHouseholdId = useStore(s => s.currentHouseholdId);
  const myRole = useStore(s => s.myRole);
  const upsertTransaction = useStore(s => s.upsertTransaction);
  const createSharedSplitForTxn = useStore(s => s.createSharedSplitForTxn);
  const updateSharedSplitForTxn = useStore(s => s.updateSharedSplitForTxn);
  const toast = useStore(s => s.toast);
  const cloudActive = cloudEnabled && currentHouseholdId !== 'local';
  const ownEmail = session?.user?.email ?? null;
  const currency = profile.baseCurrency;

  const total = seed.split?.totalAmount ?? seed.amount ?? 0;
  const ways = Math.max(2, Math.min(20, seed.split?.participants?.length ?? 2));
  const options = useMemo(() => buildAccountsFromStore(accountsState, { filter: notInvestment }), [accountsState]);
  const [account, setAccount] = useState(() => {
    // F1 (D7): an automatic pick skips money set aside.
    const preferred = preferredAccount(accountsState);
    const value = preferred ? accountValueOf(preferred) : '';
    return options.some(o => o.value === value) ? value : '';
  });
  const [people, setPeople] = useState<string[]>(() => Array.from({ length: ways - 1 }, () => ''));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // People this household has split with before: emails in the cloud, names on this device.
  const known = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const tx of transactions) {
      for (const p of tx.split?.participants ?? []) {
        if (p.isYou) continue;
        if (cloudActive && p.email) byKey.set(p.email.toLowerCase(), p.name || p.email);
        if (!cloudActive && p.name) byKey.set(p.name, p.name);
      }
    }
    if (cloudActive) for (const sp of sharedSplitsOwned) for (const sh of sp.shares) if (sh.email) byKey.set(sh.email.toLowerCase(), byKey.get(sh.email.toLowerCase()) ?? sh.email);
    if (!cloudActive) for (const m of members) if (m.userId !== session?.user?.id && m.name) byKey.set(m.name, m.name);
    return byKey;
  }, [transactions, sharedSplitsOwned, members, cloudActive, session?.user?.id]);

  const shares = evenShares(total, ways);
  const memberId = members.find(m => m.userId === session?.user?.id)?.id ?? members[0]?.id ?? '';
  const category = seed.category ?? '';
  const what = seed.description?.trim() || (category ? getCat(category).label : 'Split');
  const listId = `pip-split-people-${seed.amount ?? 0}-${ways}`;

  if (saved || cancelled) {
    return (
      <div className="card-raised p-3.5 mt-2 max-w-[85%] min-w-0" data-testid="pip-split">
        {saved
          ? <div className="text-small font-medium flex items-center gap-1.5" style={{ color: 'var(--good-text)' }}><Check size={16} aria-hidden /> Split saved</div>
          : <div className="text-small text-ink-dim flex items-center gap-1.5"><X size={14} aria-hidden /> Not saved</div>}
      </div>
    );
  }

  async function save() {
    const draft = {
      type: 'expense' as const, amount: String(total), currency, date: seed.date ?? today(),
      description: seed.description ?? '', category, paymentMethod: account,
      participants: [
        { name: 'You', share: shares[0] ?? '', isYou: true, paid: true },
        ...people.map((p, i) => cloudActive
          ? { name: known.get(p.trim().toLowerCase()) ?? '', email: p.trim().toLowerCase(), share: shares[i + 1] ?? '', isYou: false, paid: false }
          : { name: p.trim(), share: shares[i + 1] ?? '', isYou: false, paid: false }),
      ],
    };
    const built = buildSplitTxn(draft, {
      initial: null, cloudActive, ownEmail, resolvedNames: {},
      accountRequired: ACCOUNT_REQUIRED_TYPES.includes('expense'),
      memberId, time: nowTime(), today: today(), newId: uid,
    });
    if (!built.ok) { setError(built.error); return; }
    if (cloudActive) {
      const lines = (built.txn.split?.participants ?? []).filter(p => !p.isYou)
        .map(p => `${p.name && p.name !== p.email ? `${p.name} · ` : ''}${p.email}: ${fmt(p.share, currency)}`);
      const ok = await confirmSheet({
        title: `Share this ${fmt(total, currency)} split?`,
        lines,
        note: "If they aren't on Vyact yet, the email invites them.",
        action: 'Share split', tone: 'primary',
      });
      if (!ok) return;
    }
    setBusy(true);
    setError(null);
    try {
      const { sharedOnceOnline, shareError } = await commitSplit(built.txn, {
        editing: false, cloudActive, upsertTransaction, createSharedSplitForTxn, updateSharedSplitForTxn,
      });
      if (shareError) toast(`Split saved, but its sharing couldn't be queued on this device: ${shareError}`, 'error');
      toast(splitSavedNotice(false, sharedOnceOnline), 'success');
      onSaved();
    } catch (e) {
      setError(`Not saved: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const allowed = can(myRole, 'add_transaction');
  return (
    <div className="card-raised p-3.5 mt-2 max-w-[85%] min-w-0" data-testid="pip-split">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-body font-semibold text-ink truncate">{what}</div>
          <div className="text-meta text-ink-dim">Split {ways} ways{category ? ` · ${getCat(category).label}` : ''} · {fmt(Number(shares[0] || 0), currency)} each</div>
        </div>
        <div className="num font-semibold text-lead text-ink flex-shrink-0">{fmt(total, currency)}</div>
      </div>
      <label className="block mt-2.5">
        <span className="ui-label block mb-1">Paid from</span>
        <Select value={account} onChange={e => { setAccount(e.target.value); setError(null); }} aria-label="Paid from">
          <option value="">Choose account</option>
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      </label>
      <div className="mt-2.5 space-y-1.5">
        <span className="ui-label block">{cloudActive ? 'Split with (email)' : 'Split with'}</span>
        {people.map((p, i) => (
          <Input key={i} value={p} list={listId} type={cloudActive ? 'email' : 'text'} inputMode={cloudActive ? 'email' : 'text'}
            placeholder={cloudActive ? 'their email' : 'their name'} aria-label={`Person ${i + 2}`}
            onChange={e => { const v = e.target.value; setPeople(list => list.map((x, j) => (j === i ? v : x))); setError(null); }} />
        ))}
        <datalist id={listId}>
          {[...known.entries()].map(([key, name]) => <option key={key} value={key}>{name !== key ? name : undefined}</option>)}
        </datalist>
      </div>
      {!allowed && <p className="mt-2 text-meta text-ink-mid">Your role in this household can't add entries.</p>}
      {error && <p role="alert" className="mt-2 text-meta" style={{ color: 'var(--crit-text)' }}>{error}</p>}
      <div className="flex flex-wrap gap-2 mt-3">
        <button type="button" className="btn-primary flex-1 disabled:opacity-60" data-testid="pip-split-save"
          onClick={() => void save()} disabled={busy || !allowed}>
          {busy ? 'Saving…' : 'Save split'}
        </button>
        <button type="button" className="btn-ghost flex-1" onClick={onEdit}>
          <PencilLine size={14} aria-hidden /> Edit in form
        </button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
