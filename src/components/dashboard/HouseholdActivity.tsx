// v10.149.0 (interaction audit #8) — what the other people in the household added lately, on the Dashboard.
import { useMemo } from 'react';
import { useStore } from '../../store';
import { Panel } from '../ui/Card';
import Money from '../ui/Money';
import InitialAvatar from '../ui/InitialAvatar';
import { getCat } from '../../constants';
import { relativeTime } from '../../lib/activityFormat';
import { myMemberId, othersActivity } from '../../lib/householdActivity';

export default function HouseholdActivity() {
  const transactions = useStore(s => s.transactions);
  const members = useStore(s => s.members);
  const profileName = useStore(s => s.profile.name);
  const userId = useStore(s => s.session?.user?.id);
  const currency = useStore(s => s.profile.baseCurrency);
  const openEditTxn = useStore(s => s.openEditTxn);
  const items = useMemo(
    () => othersActivity(transactions, members, myMemberId(members, profileName, userId)),
    [transactions, members, profileName, userId],
  );
  if (!items.length) return null;
  return (
    <Panel title="In your household" sub="What others added this week">
      <ul data-testid="household-activity">
        {items.map(({ txn, who, at }) => {
          const label = txn.description || getCat(txn.category ?? '').label;
          const sign = txn.type === 'expense' ? '−' : txn.type === 'income' ? '+' : '';
          return (
            <li key={txn.id}>
              <button type="button" onClick={() => openEditTxn(txn)}
                className="w-full flex items-center gap-[11px] px-4 py-[11px] border-b border-line last:border-b-0 text-left hover:bg-bg3 transition-colors">
                <InitialAvatar name={who.name} />
                <span className="flex-1 min-w-0">
                  <span className="block text-body text-ink truncate"><strong className="font-semibold">{who.name}</strong> added {label}</span>
                  <span className="block text-meta text-ink-dim">{relativeTime(at)}</span>
                </span>
                <span className={`num font-semibold text-body flex-shrink-0 ${txn.type === 'income' ? 'text-sage' : 'text-ink'}`}>
                  {sign}<Money amount={txn.split?.isSplit ? txn.split.yourShare : txn.amount} currency={currency} maxChars={9} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
