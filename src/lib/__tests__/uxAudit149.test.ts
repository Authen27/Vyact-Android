// v10.149.0 — the 10 Dec 2026 interaction-design audit (vyact-plan-and-interaction-audit-2026-12-10.md, Part 2).
// Each block names the finding it pins.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UNDO_MS, deferCommit, deferredCount, flushDeferred } from '../undoable';

const src = (p: string) => readFileSync(resolve(__dirname, '..', '..', p), 'utf8').replace(/\r\n/g, '\n');

describe('Finding 1 · Undo instead of asking, for list deletes', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('UXA149-UNDO-001 · a held delete writes nothing until Undo\'s time is up, and Undo cancels it', async () => {
    vi.useFakeTimers();
    const commit = vi.fn();
    const undone = vi.fn();
    let undo: (() => void) | undefined;
    const toast = (_t: string, _k?: string, action?: { label: string; run: () => void }) => { undo = action?.run; };
    deferCommit(toast, 'Rent schedule deleted', commit, undone);
    expect(commit).not.toHaveBeenCalled();
    undo!();
    await vi.advanceTimersByTimeAsync(UNDO_MS + 10);
    expect(commit).not.toHaveBeenCalled();
    expect(undone).toHaveBeenCalledTimes(1);
    expect(deferredCount()).toBe(0);

    deferCommit(toast, 'Groceries budget deleted', commit);
    await vi.advanceTimersByTimeAsync(UNDO_MS + 10);
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('UXA149-UNDO-002 · leaving the page commits a held delete at once', async () => {
    const commit = vi.fn();
    deferCommit(() => {}, 'View deleted', commit);
    await flushDeferred();
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('UXA149-UNDO-003 · Budgets, Recurring and saved views hold the delete; forms and households still ask', () => {
    const hook = src('lib/useHeldRemovals.ts');
    expect(hook).toMatch(/deferCommit\(toast, text, async \(\) => \{/);
    expect(hook).toMatch(/show\(id\);\s*toast\(`Could not delete: /);   // a failed commit brings the item back
    expect(src('pages/Budgets.tsx')).toMatch(/hold\(id, `\$\{budgetTitle\(row\.b\)\} budget deleted · its spending stays`, \(\) => removeBudget\(id\)\)/);
    expect(src('pages/Budgets.tsx')).toMatch(/rows\.filter\(r => !hidden\.has\(r\.b\.id\)\)\.map/);
    expect(src('pages/Recurring.tsx')).toMatch(/hold\(s\.id, `\$\{name\} schedule deleted · past entries stay`, \(\) => remove\(s\.id\)\)/);
    expect(src('components/savedViews/SavedViewsBar.tsx')).toMatch(/hold\(v\.id, `View “\$\{v\.name\}” deleted`, \(\) => removeView\(v\.id\)\)/);
    for (const page of ['pages/Budgets.tsx', 'pages/Recurring.tsx', 'components/savedViews/SavedViewsBar.tsx']) {
      expect(src(page), page).not.toMatch(/confirmSheet\(/);
    }
    // Not undoable, or a form that closes by navigating: still asks.
    expect(src('components/budgets/BudgetFormModal.tsx')).toMatch(/confirmSheet\(deleteBudgetRequest\(/);
    expect(src('pages/Households.tsx')).toMatch(/confirmSheet\(deleteHouseholdRequest\(/);
    expect(src('pages/NetWorth.tsx')).toMatch(/confirmSheet\(deleteAssetRequest\(/);
  });
});

describe('Finding 2 · touch feedback that matches importance', () => {
  // Node has no browser: stand in for the three globals the helper reads.
  function device(withPlugin: boolean) {
    const store = new Map<string, string>();
    const vibrate = vi.fn(() => true);
    const impact = vi.fn(() => Promise.resolve());
    const notification = vi.fn(() => Promise.resolve());
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } });
    vi.stubGlobal('navigator', { vibrate });
    vi.stubGlobal('window', withPlugin ? { Capacitor: { Plugins: { Haptics: { impact, notification } } } } : {});
    return { vibrate, impact, notification };
  }
  afterEach(() => { vi.unstubAllGlobals(); });

  it('UXA149-HAP-001 · the Vibration API gets one pattern per kind; the Android plugin takes over when present', async () => {
    const { haptic } = await import('../haptics');
    const web = device(false);
    haptic('tap'); haptic('success'); haptic('warning');
    expect(web.vibrate.mock.calls).toEqual([[10], [14], [[18, 50, 18]]]);

    const app = device(true);
    haptic('tap'); haptic('success'); haptic('warning');
    expect(app.impact).toHaveBeenCalledWith({ style: 'LIGHT' });
    expect(app.notification.mock.calls).toEqual([[{ type: 'SUCCESS' }], [{ type: 'WARNING' }]]);
    expect(app.vibrate).not.toHaveBeenCalled();
  });

  it('UXA149-HAP-002 · Settings turns it off on this device', async () => {
    const { haptic, hapticsOn, setHapticsOn } = await import('../haptics');
    const web = device(false);
    expect(hapticsOn()).toBe(true);
    setHapticsOn(false);
    expect(hapticsOn()).toBe(false);
    haptic('success');
    expect(web.vibrate).not.toHaveBeenCalled();
    setHapticsOn(true);
    expect(hapticsOn()).toBe(true);
    expect(src('pages/Settings.tsx')).toMatch(/aria-label="Vibration"/);
  });

  it('UXA149-HAP-003 · saving buzzes "success", a refused save buzzes "warning"', () => {
    const form = src('components/transactions/TransactionFormModal.tsx');
    expect(form).toMatch(/haptic\('warning'\);[^\n]*\n\s*setFieldErr\(missing\);/);
    expect(form).toMatch(/haptic\('success'\);[^\n]*\n\s*toast\(\n\s*initial \? 'Transaction updated' : 'Transaction added'/);
  });
});

describe('Finding 3 · a slow first load says so', () => {
  it('UXA149-LOAD-001 · the app skeleton adds one line and Try again after 10 s, announced politely', async () => {
    const { SLOW_LOAD_MS } = await import('../../components/ui/Skeleton');
    expect(SLOW_LOAD_MS).toBe(10_000);
    const sk = src('components/ui/Skeleton.tsx');
    expect(sk).toMatch(/role="status" aria-live="polite"/);
    expect(sk).toMatch(/Still fetching your household\. A slow connection can take a little longer\./);
    expect(sk).toMatch(/<PageSkeleton shape=\{shapeForPath\(pathname\)\} \/>\n\s*<SlowLoadNote \/>/);
    // The skeleton itself (not an empty state) is what shows while the household loads.
    expect(src('App.tsx')).toMatch(/if \(loading\) return <AppSkeleton pathname=\{location\.pathname\} \/>;/);
  });
});

describe('Finding 5 · Select mode for several entries', () => {
  it('UXA149-SEL-001 · only plain entries can be ticked; a long press on a phone starts selecting', () => {
    const page = src('pages/Transactions.tsx');
    expect(page).toMatch(/const canPick = \(t: Transaction\) => swipeDeletable\(t\) && \(t\.type === 'expense' \|\| t\.type === 'income'\);/);
    expect(page).toMatch(/onToggleSelect=\{!item\.projected && canPick\(item\.txn\) \? togglePick : undefined\}/);
    expect(page).toMatch(/holdMany\(ids, `\$\{ids\.length\} \$\{ids\.length === 1 \? 'entry' : 'entries'\} deleted`/);
    expect(page).toMatch(/offerUndo\(toast, `Category changed on/);
    const row = src('components/transactions/TxnRow.tsx');
    expect(row).toMatch(/role=\{selecting \? \(selectable \? 'checkbox' : undefined\)/);
    expect(row).toMatch(/aria-checked=\{selectable \? selected : undefined\}/);
    expect(row).toMatch(/setTimeout\(\(\) => \{ longPressed\.current = true; haptic\('tap'\); onLongPress\(t\); endPress\(\); \}, 500\)/);
    expect(row).toMatch(/const swipe = clickable && phone && !selecting;/);
  });
});

describe('Finding 11 · a new entry starts from the household\'s habit', () => {
  it('UXA149-HAB-001 · the account last used for the category, else for the type; nothing when nothing fits', async () => {
    const { usualAccount } = await import('../usualAccount');
    const accounts = [
      { id: 'bank', kind: 'bank', name: 'Bank', currency: 'USD' },
      { id: 'card', kind: 'credit_card', name: 'Card', currency: 'USD' },
      { id: 'old', kind: 'bank', name: 'Old', currency: 'USD', isArchived: true },
    ] as never[];
    const offered = ['asset:bank', 'card', 'cash'];
    const t = (o: Record<string, unknown>) => ({ type: 'expense', category: 'food', date: '2026-05-01', ...o }) as never;
    const txns = [
      t({ category: 'food', date: '2026-05-02', accountId: 'card' }),
      t({ category: 'food', date: '2026-05-09', accountId: 'bank' }),        // newest food → bank
      t({ category: 'fuel', date: '2026-05-10', accountId: 'card' }),        // newest expense overall → card
      t({ category: 'food', date: '2026-05-20', accountId: 'card', split: { isSplit: true } }),   // a split: ignored
    ];
    const { accountValueOf } = await import('../accountBalance');
    const bankValue = accountValueOf(accounts[0] as never);
    const cardValue = accountValueOf(accounts[1] as never);
    const offeredWithBank = [bankValue, cardValue];
    expect(usualAccount(txns, 'expense', 'food', accounts, offeredWithBank)).toBe(bankValue);
    expect(usualAccount(txns, 'expense', 'rent', accounts, offeredWithBank)).toBe(cardValue);  // no rent yet: the type's newest
    expect(usualAccount(txns, 'income', 'salary', accounts, offered)).toBe('');                // nothing fits
    expect(usualAccount([t({ accountId: 'old' })], 'expense', 'food', accounts, offeredWithBank)).toBe(''); // not offered
  });

  it('UXA149-HAB-002 · it applies to new entries only, until the person picks an account', () => {
    const form = src('components/transactions/TransactionFormModal.tsx');
    expect(form).toMatch(/if \(!open \|\| initial \|\| acctPicked \|\| seedProp\?\.accountId\) return;/);
    expect(form).toMatch(/onChange=\{e => \{ setAcctPicked\(true\);/);
    expect(form).toMatch(/setAcctPicked\(Boolean\(initial \|\| seedProp\?\.accountId\)\);/);
  });
});

describe('Finding 8 · a shared household feels shared', () => {
  it('UXA149-HH-001 · what others added this week, newest first, three at most; never my own; never posted bills', async () => {
    const { othersActivity, myMemberId } = await import('../householdActivity');
    const members = [
      { id: 'm-alex', name: 'Alex', role: 'primary', userId: 'u-alex' },
      { id: 'm-sam', name: 'Sam', role: 'partner', userId: 'u-sam' },
    ] as never[];
    const now = new Date('2026-12-11T12:00:00Z');
    const t = (id: string, o: Record<string, unknown>) => ({ id, type: 'expense', amount: 10, currency: 'USD', category: 'food', date: '2026-12-10', ...o }) as never;
    const txns = [
      t('a', { initiatedBy: 'u-sam', created_at: '2026-12-10T09:00:00Z' }),
      t('b', { initiatedBy: 'u-alex', created_at: '2026-12-11T09:00:00Z' }),                  // mine
      t('c', { memberId: 'm-sam', date: '2026-12-09' }),                                         // no creator: the member it is for
      t('d', { initiatedBy: 'u-sam', created_at: '2026-11-20T09:00:00Z' }),                   // over a week ago
      t('e', { initiatedBy: 'u-sam', created_at: '2026-12-11T08:00:00Z', recurringScheduleId: 's1' }), // a bill posted itself
    ];
    const me = myMemberId(members, 'Alex', 'u-alex');
    expect(me).toBe('m-alex');
    expect(othersActivity(txns, members, me, now).map(i => i.txn.id)).toEqual(['a', 'c']);
    expect(othersActivity(txns, [members[0]], me, now)).toEqual([]);     // one person: nothing to show
  });
});

describe('Finding 9 · notifications that learn', () => {
  it('UXA149-NT-001 · every card but the locked kinds offers Dismiss and "Turn off" for its kind, with Undo', () => {
    const sheet = src('components/layout/NotificationSheet.tsx');
    expect(sheet).toMatch(/\{!NOTIF_LOCKED\.includes\(n\.type as NotifType\) && \(/);
    expect(sheet).toMatch(/\{ label: `Turn off “\$\{NOTIF_TYPE_LABEL\[n\.type as NotifType\]\}”`, onSelect: \(\) => muteKind\(n\) \}/);
    expect(sheet).toMatch(/offerUndo\(toastNow, `No more “\$\{NOTIF_TYPE_LABEL\[n\.type as NotifType\]\}” notifications`, \(\) => updatePrefs\(\{ perType: before \}\)\)/);
  });
});

describe('Finding 7 · a designed ending for every month', () => {
  it('UXA149-MC-001 · the first week of a month sums up the one that closed; never later, never an empty month', async () => {
    const { monthClosed, previousMonthKey } = await import('../monthClosed');
    const t = (o: Record<string, unknown>) => ({ id: Math.random().toString(36), currency: 'USD', description: '', ...o }) as never;
    const txns = [
      t({ type: 'income', amount: 5000, date: '2026-11-01', category: 'salary' }),
      t({ type: 'expense', amount: 1200, date: '2026-11-05', category: 'housing' }),
      t({ type: 'expense', amount: 300, date: '2026-11-12', category: 'food' }),
      t({ type: 'expense', amount: 99, date: '2026-12-02', category: 'food' }),         // the new month: not counted
    ];
    expect(previousMonthKey(new Date(2026, 11, 3))).toBe('2026-11');
    expect(previousMonthKey(new Date(2027, 0, 2))).toBe('2026-12');
    const recap = monthClosed(txns, new Date(2026, 11, 3), 'USD', { USD: 1 })!;
    expect(recap).toMatchObject({ monthKey: '2026-11', income: 5000, spent: 1500, kept: 3500, keptPct: 70, entries: 3 });
    expect(recap.topCategory).toEqual({ id: 'housing', amount: 1200 });
    expect(monthClosed(txns, new Date(2026, 11, 8), 'USD', { USD: 1 })).toBeNull();     // past the first week
    expect(monthClosed(txns, new Date(2026, 9, 3), 'USD', { USD: 1 })).toBeNull();      // September had nothing
  });
});

describe('Finding 6 · capture from a notification', () => {
  it('UXA149-CAP-001 · budget alerts and bill reminders carry "Add expense", which opens a new entry', () => {
    const sw = readFileSync(resolve(__dirname, '..', '..', '..', 'public', 'push-sw.js'), 'utf8').replace(/\r\n/g, '\n');
    expect(sw).toMatch(/var ADD_EXPENSE_TYPES = \['budget_threshold', 'recurring_reminder'\];/);
    expect(sw).toMatch(/actions: ADD_EXPENSE_TYPES\.indexOf\(d\.type\) >= 0 \? \[\{ action: 'add-expense', title: 'Add expense' \}\] : \[\]/);
    expect(sw).toMatch(/event\.action === 'add-expense' \? '\/transactions\/new'/);
  });
});

describe('Plan Batch 2 #5 · lessons in the household\'s currency', () => {
  it('UXA149-LES-001 · rupee examples read in the household currency; India-only lessons stay with rupee households', async () => {
    const ev = await import('../evergreen');
    expect(ev.localiseMoney('Save ₹500 a week and ₹1.8 lakh a year', 'USD')).toBe('Save $500 a week and $180,000 a year');
    expect(ev.localiseMoney('A ₹2 crore home', 'GBP')).toBe('A £20,000,000 home');
    expect(ev.localiseMoney('Keep ₹15,000 aside', 'INR')).toBe('Keep ₹15,000 aside');
    ev.setLessonCurrency('USD');
    const usd = ev.allEvergreenCards();
    expect(usd.some(c => c.tags.includes('india'))).toBe(false);
    expect(usd.some(c => /₹/.test(c.title + c.body_md))).toBe(false);
    expect(ev.evergreenCategories()).not.toContain('India');
    ev.setLessonCurrency('INR');
    expect(ev.allEvergreenCards().some(c => c.tags.includes('india'))).toBe(true);
    expect(ev.evergreenCategories()).toContain('India');
  });
});

describe('Design system pair 2 · corners and tints (guards)', () => {
  const tsx: string[] = [];
  (function walk(d: string) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = resolve(d, e.name);
      if (e.isDirectory()) { if (e.name !== '__tests__') walk(p); } else if (e.name.endsWith('.tsx')) tsx.push(p);
    }
  })(resolve(__dirname, '..', '..'));
  const code = (f: string) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n').split('\n')
    .filter(l => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join('\n');
  const own = tsx.filter(f => !/[\\/]pages[\\/](LandingView|Landing)\.tsx$/.test(f));

  it('UXA149-DS-001 · corners come from the five steps (sm, r2, r3, r4, full)', () => {
    const off = /(^|[\s"'`!])rounded(-2xl|-lg|-md|-xl|-pill|-r1|-t|-r|-l|-b)?(?=[\s"'`])/m;
    for (const f of own) expect(code(f), f).not.toMatch(off);
  });

  it('UXA149-DS-002 · tints come from the three strengths (10, 16, 30%) and opacity tints from /10 and /15', () => {
    for (const f of own) {
      const c = code(f);
      // Under 50% is a tint; 70–80% mixes are near-solid fills (bars), a different job.
      for (const m of c.matchAll(/color-mix\(in srgb, [^%]*? (\d+)%, transparent\)/g)) {
        if (Number(m[1]) < 50) expect([10, 16, 30], `${f}: ${m[0]}`).toContain(Number(m[1]));
      }
      expect(c, f).not.toMatch(/\b(?:bg|border|ring)-[a-z-]+\/(5|8|16|20)(?=[\s"'`])/);
    }
  });
});

describe('Owner critique (copy sweep) · lists say a thing once, and red means past a limit', () => {
  it('UXA149-CW-001 · an overflow trigger is the ⋯ icon alone by default, never "⋯ More" on every row', () => {
    const m = src('components/ui/OverflowMenu.tsx');
    expect(m).toMatch(/label = ''/);
    for (const f of ['pages/Debts.tsx', 'pages/Insights.tsx', 'pages/Splits.tsx', 'pages/Budgets.tsx', 'components/layout/NotificationSheet.tsx']) {
      expect(src(f), f).not.toMatch(/<OverflowMenu[^>]*label="(More|⋯|…|\.\.\.)"/);
    }
  });
  it('UXA149-CW-002 · spending outside the budget is one calm group, not a red "over · not planned" row each', () => {
    const b = src('pages/Budgets.tsx');
    expect(b).toContain('data-testid="budget-outside"');
    expect(b).toMatch(/Outside this budget/);
    expect(b).not.toMatch(/over · not planned/);
    const d = src('pages/Dashboard.tsx');
    expect(d).toMatch(/Outside the budget/);
    expect(d).not.toMatch(/not planned/);
  });
  it('UXA149-CW-003 · the pace chart\'s limit is a reference line in dim ink, not an alarm', () => {
    expect(src('components/budgets/BudgetPaceChart.tsx')).not.toMatch(/text-caption text-terra/);
  });
});

describe('Expense amounts in ink (owner-approved reference) · red means something is off', () => {
  it('UXA149-EX-001 · an expense amount is ink with its "−"; income green, investment honey, transfer blue', () => {
    const row = src('components/transactions/TxnRow.tsx');
    expect(row).toMatch(/isXfer\s+\? 'text-denim'\s+:\s+'text-ink'/);
    expect(row).toMatch(/: isInv \? '↗' : isXfer \? '⇄' : '−'/);
  });
  it('UXA149-EX-002 · schedules, liabilities and the Reports "out" column are not red by type', () => {
    const rec = src('pages/Recurring.tsx');
    expect(rec).not.toMatch(/'income' \? 'text-sage' : 'text-terra'/);
    const nw = src('pages/NetWorth.tsx');
    expect(nw).toContain('Total liabilities');
    expect(nw).not.toMatch(/text-terra">Total/);
    expect(nw).not.toMatch(/maxChars=\{11\} className="font-semibold text-terra/);
    expect(src('pages/Reports.tsx')).not.toMatch(/amount=\{[dr]\.expense\}[^>]*text-terra/);
    expect(src('pages/Dashboard.tsx')).not.toMatch(/valueClass="text-terra"/);
  });
});
