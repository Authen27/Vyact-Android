// Vyact — data-core slice (TD-25 final increment).
// Household-scoped entity state + bootstrap (init), the refresh stale-sequence
// guard, and every CRUD / money action. Composed into `useStore` by
// store/index.ts; reads/writes the rest of the store via get()/set().
import type { StateCreator } from 'zustand';
import type { Store } from '../../store';
import type {
  Transaction, Budget, BudgetAllocation, Goal, Member, Debt, Asset, Account, SavedView,
  Profile, ExchangeRates, HouseholdMeta,
  RecurringSchedule, PayLoanInput, PayLoanResult, LoanDue, ReconciliationEntry,
} from '../../types';
import { LocalStorageAdapter, type DataAdapter } from '../../lib/dataAdapter';
import { HybridAdapter } from '../../lib/hybridAdapter';
import { buildSeed } from '../../lib/seed';
import { DEFAULT_RATES } from '../../constants';
import { isCloudEnabled, supabase } from '../../lib/supabase';
import {
  loanView, loanAccountOf, loanOutstanding, planLoanPayment, latestLoanPayment, loanDueFromView, LoanPaymentRefused,
} from '../../lib/loanSchedule';
import { uid, setNumberSystem, defaultNumberSystem, nowMonthKey, today } from '../../lib/format';
import { readNumberSystemPref, writeNumberSystemPref } from '../../lib/numberSystemPref';
import {
  registerOnboardingSync, hydrateOnboardingFromCloud, shouldOnboard,
  type HouseholdOnboarding,
} from '../../lib/onboardingState';
import { accountValueOf } from '../../lib/accountBalance';
import { mergeProgress, writeLocalEducationProgress, readLocalEducationProgress } from '../../lib/educationProgress';
import { expected, unexpected, failedWrite } from '../../lib/faults';
import { keepLocalChanges, withRow, withoutRow } from '../../lib/rowMerge';
import { computeNetWorth } from '../../lib/netWorth';
import { nextHouseholdAfterExit } from '../../lib/householdTypes';
import { purgeHouseholdCache } from '../../lib/cacheInvalidation';
import {
  hasPositionData, mergeSnapshot, shouldRecordSnapshot, snapshotFromProjection, type NetWorthSnapshot,
} from '../../lib/netWorthSnapshots';
import { readLocalString, setLocalString } from '../localJson';
import { importLegacyRecurring } from '../legacyRecurring';
import { syncPush } from '../../lib/webPush';
import { track } from '../../lib/analytics';
import { appNavigate } from '../../lib/appNavigation';
import { can } from '../../lib/permissions';
import { maybeAskForReview } from '../../lib/playStore';
import { landIn } from '../landIn';

export interface DataSlice {
  // ── data ────────────────────────────────────────────────────
  adapter: DataAdapter;
  households: HouseholdMeta[];
  currentHouseholdId: string;
  transactions: Transaction[];
  budgets: Budget[];
  /** v9.1 §4 — per-category sub-limits, keyed by budgetId. Cloud-synced child rows. */
  budgetAllocations: BudgetAllocation[];
  goals: Goal[];
  members: Member[];
  debts: Debt[];
  assets: Asset[];
  /** v7.1.2 — first-class accounts (Money Map), in every mode: Cash in Hand always, plus whatever the
   *  Accounts screen holds. Since T5b (v10.121.0) every picker reads them (the Money Map flag is retired). */
  accounts: Account[];
  /** v7.3 — per-user saved filter views (Money Map Item #4). Owner-
   *  scoped on the server via RLS; the array here is whatever the
   *  current user can see (their own + shared rows from household). */
  savedViews: SavedView[];
  /** v10.30.0 — recorded monthly Net Worth snapshots, months ascending (never reconstructed). */
  netWorthSnapshots: NetWorthSnapshot[];
  profile: Profile;
  rates: ExchangeRates;

  // ── v7: recurring + notifications ───────────────────────────
  // recurringSchedules + notifications/prefs live in RecurringSlice / NotifySlice (TD-25).

  // cloud/auth (CloudAuthSlice) + theme/loading/toasts (SyncSlice) folded in via extends (TD-25).
  // Modal state (txn/goal/budget/debt/asset/account) lives in ModalSlice (TD-25).

  // ── actions ─────────────────────────────────────────────────
  init: () => Promise<void>;
  refresh: () => Promise<void>;
  /** v10.154.2 — read the profile again if the last load found none (the session was not ready yet). */
  reloadProfileIfPending: () => Promise<void>;
  /** v9.5.0 — budgets-only refetch, fired by the realtime accelerator (cheap; budgets are small). */
  refetchBudgets: () => Promise<void>;
  /** v10.30.0 — record this month's Net Worth snapshot once the position is loaded (first write wins). */
  recordNetWorthSnapshot: () => Promise<void>;
  switchHousehold: (id: string) => Promise<void>;
  createHousehold: (name: string, type: HouseholdMeta['type'], baseCurrency: string) => Promise<HouseholdMeta>;
  deleteHousehold: (id: string) => Promise<void>;
  renameHousehold: (id: string, name: string) => Promise<void>;

  // CRUD
  upsertTransaction: (t: Partial<Transaction>) => Promise<Transaction>;
  removeTransaction: (id: string) => Promise<void>;
  // Entity CRUD (budget/allocation/goal/member/debt/asset/account/savedView)
  // lives in CrudSlice (store/slices/crudSlice.ts, TD-25); reconcileAccount in
  // ReconcileSlice — both folded into Store via `extends`.

  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  /** v7.3 — Money Map Migration B. Mark a topic completed/dismissed and
   *  persist via the adapter. Caller passes either or both timestamps via
   *  the patch shape `{ completed_at?, dismissed_at? }` (defaults to now). */
  markEducation: (topicId: string, patch?: { completed_at?: string; dismissed_at?: string }) => Promise<void>;

  // v7 — recurring
  // recurring actions live in RecurringSlice (store/slices/recurringSlice.ts, TD-25).

  // v7 — notifications
  // notification actions live in NotifySlice (store/slices/notifySlice.ts, TD-25).

  // ── W4f (v10.75.0; owner decision D19) — loans ────────────────────────────────
  /**
   * The ONE way money pays a loan. Cloud: `pay_loan` — the server computes the split (interest
   * first, then principal, per instalment) and writes the interest expense + principal transfer
   * atomically; online only. Local-only: the same rules (lib/loanSchedule.ts), written in sequence.
   * A refusal is a LoanPaymentRefused with pay_loan's code (loanErrorMessage words it).
   */
  payLoan: (input: PayLoanInput) => Promise<PayLoanResult>;
  /** What pay_loan accepts today for this loan: the Pay form prefills from it. */
  loanDue: (debtId: string) => Promise<LoanDue>;
  /** Undo the LATEST payment on a loan (owner: the latest only), atomically in the cloud. */
  reverseLoanPayment: (debtId: string, operationId: string) => Promise<void>;
  /** Close a loan: its account reconciled to zero (offset + dated log, never a transaction). */
  markLoanPaidOff: (debtId: string, note?: string) => Promise<void>;
  /** D17 — refused while money is owed on the loan; a receivable deletes freely. */
  deleteDebt: (debtId: string) => Promise<void>;

  // auth lifecycle (CloudAuthSlice) + sync surface / theme / toast (SyncSlice)
  // are folded in via `extends` (TD-25).
}

export const defaultProfile: Profile = {
  name: '', email: '', baseCurrency: 'USD', language: 'en',
  household: 'family', dateFormat: 'us', numberSystem: 'western',
  payoffStrategy: 'avalanche', extraPayment: 0,
};

// readLocalJson/readLocalString/setLocalJson/setLocalString/removeLocal moved to
// store/localJson.ts (TD-25) so extracted slices can share them.

// v8.1.2 — monotonically increasing refresh sequence. Module-scoped (not store
// state) so bumping it never triggers a re-render. refresh() uses it to discard
// stale, out-of-order completions (see refresh()).
let refreshSeq = 0;

// v10.154.2 — set when a load came back with no profile (right after a Google sign-in the session can
// still be settling). The next session event, or a short timer, reads the profile once more.
let profileReloadPending = false;
const PROFILE_RELOAD_DELAY_MS = 1500;
let profileReloadTimer: ReturnType<typeof setTimeout> | null = null;
function clearProfileReloadTimer(): void {
  if (profileReloadTimer) clearTimeout(profileReloadTimer);
  profileReloadTimer = null;
}
/** Test hook: forget a pending profile re-read (module state outlives a store reset). */
export function resetProfileReloadForTests(): void {
  clearProfileReloadTimer();
  profileReloadPending = false;
}

/** The person-level fields the screen keeps when a load found no profile — never blanked to defaults. */
function keepPersonFields(p: Profile): Partial<Profile> {
  return { name: p.name, email: p.email, language: p.language, dateFormat: p.dateFormat, pipAnswerLength: p.pipAnswerLength };
}

// v10.30.0 — at most one Net Worth snapshot attempt per (household, month) per
// window, so a viewer, an offline device or a database without the table never
// calls the recorder on every 90-second refresh.
const SNAPSHOT_RETRY_MS = 10 * 60_000;
let snapshotAttempt: { household: string; month: string; at: number } | null = null;
/** Local-only household id that was filled with the first-run demo data. */
const DEMO_SEEDED_KEY = 'demo_seeded_household';

// Adapter selector: HybridAdapter when cloud env is set, otherwise LocalStorageAdapter.
// The store calls adapter methods; the rest of the app doesn't know which is in use.
const initialAdapter: DataAdapter = (isCloudEnabled() && supabase)
  ? new HybridAdapter(supabase)
  : new LocalStorageAdapter();

export const createDataSlice: StateCreator<Store, [], [], DataSlice> = (set, get) => {
  // T5b (v10.121.0; audit XC-ARC-10) — a write after an await lands only in the household it was made for.
  const commit = landIn(set, get);
  return ({
  adapter: initialAdapter,
  households: [],
  currentHouseholdId: 'local',
  transactions: [], budgets: [], budgetAllocations: [], goals: [], members: [], debts: [], assets: [], accounts: [],
  savedViews: [],
  netWorthSnapshots: [],
  profile: defaultProfile,
  rates: { ...DEFAULT_RATES },

  // cloud/auth state (CloudAuthSlice), theme/loading/toasts (SyncSlice), and the
  // modal/reconcile/notify/recurring slices are composed via the spreads above.

  init: async () => {
    const { adapter, cloudEnabled, session } = get();
    set({ loading: true });
    // In cloud mode, only initialise data if we have a session.
    // Otherwise the AuthGate will route to sign-in and call init again post-auth.
    if (cloudEnabled && !session) {
      set({ loading: false });
      return;
    }
    const households = await adapter.listHouseholds();
    const activeHouseholdId = await adapter.getActiveHousehold();
    // v6.4: Prefer the household the user was last viewing in cloud mode.
    // The last cloud household id is stored on sign-out so a fresh sign-in lands
    // on the same household whose cache (legacy per-household keys) we still hold locally.
    const lastCloudHid = (cloudEnabled && typeof localStorage !== 'undefined')
      ? readLocalString('last_cloud_hid', null)
      : null;
    const preferredId = lastCloudHid && households.some(h => h.id === lastCloudHid)
      ? lastCloudHid
      : activeHouseholdId;
    const active = households.length
      ? (households.find(h => h.id === preferredId)?.id || households[0].id)
      : 'local';
    set({ households, currentHouseholdId: active });

    // v8 — onboarding cloud sync. In cloud mode, write-throughs persist the
    // per-household state to `households.onboarding`; hydrate the local cache
    // from the authoritative cloud value so a second device reflects it. In
    // local-only mode the localStorage cache is already durable → no persister.
    if (cloudEnabled) {
      registerOnboardingSync((hid, rec) => {
        if (hid === 'local') return;
        void adapter.updateHousehold(hid, { onboarding: rec as unknown as Record<string, unknown> })
          .catch(e => { if (typeof console !== 'undefined') console.warn('[Vyact] onboarding sync failed', e); });
      });
      for (const h of households) {
        hydrateOnboardingFromCloud(h.id, h.onboarding as Partial<HouseholdOnboarding> | undefined);
      }
    } else {
      registerOnboardingSync(null);
    }

    if (cloudEnabled && active !== 'local') {
      try { setLocalString('last_cloud_hid', active); } catch { /* fault-ok: device storage is optional (private mode, quota); the household is picked again at the next sign-in */ }
    }
    await get().refresh();

    // First-run seed (local mode only — cloud users get an empty household)
    const { transactions, budgets, members } = get();
    if (!cloudEnabled && !transactions.length && !budgets.length && !members.length && active === 'local') {
      const seed = buildSeed();
      await adapter.replaceAll('transactions', active, seed.transactions);
      await adapter.replaceAll('budgets',      active, seed.budgets);
      await adapter.replaceAll('goals',        active, seed.goals);
      await adapter.replaceAll('members',      active, seed.members);
      await adapter.replaceAll('debts',        active, seed.debts);
      await adapter.replaceAll('assets',       active, seed.assets);
      // v10.53.0 (#68) — the demo now uses the current model: accounts, budget
      // allocations and recurring schedules.
      await adapter.replaceAll('accounts',          active, seed.accounts);
      await adapter.replaceAll('budgetAllocations', active, seed.budgetAllocations);
      await adapter.replaceAll('recurring',         active, seed.recurring);
      // Put them in the store now, not only via the refresh() below: on first run that
      // refresh can be superseded by another in flight (it then bails as stale), and
      // ensureDefaultCashAccount would see no accounts and write a second Cash in Hand.
      // Same for the rest: if transactions aren't in the store when loading ends, the
      // onboarding gate takes the demo for a fresh household and sends it to /onboarding.
      set({
        transactions: seed.transactions, budgets: seed.budgets, goals: seed.goals, members: seed.members,
        debts: seed.debts, assets: seed.assets,
        accounts: seed.accounts, budgetAllocations: seed.budgetAllocations, recurringSchedules: seed.recurring,
      });
      await adapter.updateProfile(active, seed.profile);
      // v10.30.0 — demo rows carry no marker, so remember that this household
      // began as the demo: its invented figures must never become recorded history.
      try { setLocalString(DEMO_SEEDED_KEY, active); } catch { /* fault-ok: device storage is optional (private mode, quota); only a demo household is marked */ }
      await get().refresh();
    }
    // v10.133.0 (Track Q5; audit FE-SYN-13, owner 20 Oct 2026): the v6.4 "anonymous → cloud" import is gone
    // (lib/migration.ts). It could never run: the sign-in purge (cacheInvalidation) clears the local copy it would
    // have read, and since v4.1 nobody has data from before their account.
    // v8.9 — the pre-cloud recurring list joins the household (store/legacyRecurring.ts; since T5b a
    // schedule that fails to store is kept and tried again, never dropped).
    try {
      if (await importLegacyRecurring(adapter, active, get().recurringSchedules.length > 0)) {
        set({ recurringSchedules: await adapter.list<RecurringSchedule>('recurring', active) });
      }
    } catch (e) { unexpected(e, 'init.legacyRecurring'); }

    // v7: run recurring + refresh notifications on every load
    await get().runRecurringEngine();
    void get().refreshNotifications();
    void get().refreshSharedSplits();
    // v10.48.0 — keep this device's push registration right (active household, a
    // subscription the browser replaced or an update wiped). Silent in a browser; the Android app (T4d,
    // on by default) asks Android's notification permission once, the first time.
    if (get().cloudEnabled && active && active !== 'local') void syncPush(active, get().notificationPrefs);

    // Every household gets a default Cash account from day one (idempotent —
    // no-op once one exists). Runs after refresh()/seeding so `accounts` is
    // populated either way. T5b — offline it runs again on the next load; any other failure is recorded.
    try { await get().ensureDefaultCashAccount(); } catch (e) { failedWrite(e, 'init.ensureDefaultCashAccount'); }

    set({ loading: false });
    void get().recordNetWorthSnapshot();
    // v10.110.0 (F1a) — the first paint came from the device's copy; once the cloud reads it started
    // have landed, paint again, so the screen and "Synced" show the cloud within a second of opening
    // the app rather than at the next poll.
    void get().settleFromCloud();
  },

  refresh: async () => {
    const { adapter, currentHouseholdId } = get();
    // v8.1.2 — realtime fires refresh() on every postgres change, so multiple
    // refreshes can be in flight at once. Capture a sequence number + the active
    // household; after the awaits, bail if a NEWER refresh has started or the
    // household has switched. Without this, an older snapshot (e.g. a cloud read
    // that lagged a just-written row) can resolve last and clobber newer state,
    // which is what made the dashboard totals freeze after a couple of txns.
    const seq = ++refreshSeq;
    const seqHid = currentHouseholdId;
    const isStale = () => seq !== refreshSeq || get().currentHouseholdId !== seqHid;
    // v10.111.0 (F1b, audit FE-SYN-06; owner: "row-level merge") — what the screen showed when this
    // refresh began. Its reads can wait a network round trip (the profile is read from the cloud); a
    // row saved, edited or deleted here meanwhile keeps its on-screen state when the refresh lands
    // (`keepLocalChanges`), instead of the old list coming back and the save looking lost.
    const started = get();
    const [transactions, budgets, goals, members, debts, assets, accounts, savedViews, recurringList, budgetAllocations, profile, rates, netWorthSnapshots] = await Promise.all([
      adapter.list<Transaction>('transactions', currentHouseholdId),
      adapter.list<Budget>('budgets',           currentHouseholdId),
      adapter.list<Goal>('goals',               currentHouseholdId),
      adapter.list<Member>('members',           currentHouseholdId),
      adapter.list<Debt>('debts',               currentHouseholdId),
      adapter.list<Asset>('assets',             currentHouseholdId),
      adapter.list<Account>('accounts',         currentHouseholdId),
      adapter.list<SavedView>('savedViews',     currentHouseholdId).catch(() => [] as SavedView[]),
      adapter.list<RecurringSchedule>('recurring', currentHouseholdId).catch(() => [] as RecurringSchedule[]),
      // Budget-sync fix (Phase 3): record the fault + keep current allocations
      // instead of silently swallowing a read failure into [] (looks like loss).
      adapter.list<BudgetAllocation>('budgetAllocations', currentHouseholdId)
        .catch((e) => { unexpected(e, 'refresh:budgetAllocations'); return get().budgetAllocations; }),
      adapter.getProfile(currentHouseholdId),
      // W3b (D14): one currency per household — exchange rates are no longer read.
      Promise.resolve({} as ExchangeRates),
      // v10.30.0 — recorded Net Worth history. A failed read shows no history;
      // it is never data loss (the rows stay where they are).
      typeof adapter.listNetWorthSnapshots === 'function'
        ? adapter.listNetWorthSnapshots(currentHouseholdId)
          .catch((e): NetWorthSnapshot[] => { expected(e, 'refresh:netWorthSnapshots'); return []; })
        : Promise.resolve([] as NetWorthSnapshot[]),
    ]);
    // v6.4: hydrate per-budget local period metadata (DB schema lacks an
    // extras column on budgets so period info is a client-side overlay).
    // Removed 2026-06-01: PR #20 added the real `period` / `period_start` /
    // `period_end` columns to `budgets`; the adapter row mapper now returns
    // them directly and the local overlay is dead code.
    // Drop this result if a newer refresh superseded it (or the household
    // switched) while our reads were in flight — applying it would overwrite
    // fresher data with a stale snapshot.
    if (isStale()) return;
    const hydratedBudgets = budgets;
    // v6.4: Defensive — if every entity comes back empty AND we previously
    // had data in memory, the cloud is almost certainly degraded (RLS issue,
    // schema not deployed, transient outage). Hold the last-known state and
    // surface a warning instead of presenting a blank app to the user, who
    // would otherwise assume their data has been deleted.
    const prev = get();
    const allEmpty = !transactions.length && !budgets.length && !goals.length &&
      !members.length && !debts.length && !assets.length;
    const prevHadData = (prev.transactions.length + prev.budgets.length + prev.goals.length +
      prev.members.length + prev.debts.length + prev.assets.length) > 0;
    if (allEmpty && prevHadData && prev.currentHouseholdId === currentHouseholdId) {
      // Refresh in-memory profile + rates only; keep entity arrays as-is.
      // v10.148.0 (M1) — with no choice made, the currency's own system (INR → lakh/crore).
      const baseProfile = profile ? { ...defaultProfile, ...profile } : prev.profile;
      const overlaidNs = readNumberSystemPref(currentHouseholdId) ?? defaultNumberSystem(baseProfile.baseCurrency);
      const mergedProfile = { ...baseProfile, numberSystem: overlaidNs };
      set({
        profile: mergedProfile,
        rates: rates && Object.keys(rates).length ? rates : prev.rates,
      });
      setNumberSystem(mergedProfile.numberSystem === 'indian' ? 'indian' : 'western');
      prev.toast('Cloud sync looked empty — keeping local data. Use Force Resync if needed.', 'warning');
      return;
    }
    // v10.154.2 — no profile came back (the session was not ready, or the cloud could not be read and
    // the device had no copy): keep the person's name on screen and read again shortly. It used to
    // fall to defaultProfile, and the name showed empty while the database still held it.
    const baseProfile = profile
      ? { ...defaultProfile, ...profile, educationProgress: profile.educationProgress ?? readLocalEducationProgress() }
      : { ...defaultProfile, ...keepPersonFields(started.profile), educationProgress: readLocalEducationProgress() };
    profileReloadPending = !profile && get().cloudEnabled && Boolean(get().session);
    // At most one re-read timer at a time (a burst of refreshes schedules one).
    if (profileReloadPending && !profileReloadTimer) {
      profileReloadTimer = setTimeout(() => { profileReloadTimer = null; void get().reloadProfileIfPending(); }, PROFILE_RELOAD_DELAY_MS);
    }
    // v10.148.0 (M1) — with no choice made, the currency's own system (INR → lakh/crore).
    const overlaidNs = readNumberSystemPref(currentHouseholdId) ?? defaultNumberSystem(baseProfile.baseCurrency);
    const mergedProfile = { ...baseProfile, numberSystem: overlaidNs };
    const now = get();
    set({
      transactions: keepLocalChanges(transactions, started.transactions, now.transactions),
      budgets: keepLocalChanges(hydratedBudgets, started.budgets, now.budgets),
      goals: keepLocalChanges(goals, started.goals, now.goals),
      members: keepLocalChanges(members, started.members, now.members),
      debts: keepLocalChanges(debts, started.debts, now.debts),
      assets: keepLocalChanges(assets, started.assets, now.assets),
      accounts: keepLocalChanges(accounts, started.accounts, now.accounts),
      savedViews: keepLocalChanges(savedViews, started.savedViews, now.savedViews),
      recurringSchedules: keepLocalChanges(recurringList, started.recurringSchedules, now.recurringSchedules),
      budgetAllocations: keepLocalChanges(budgetAllocations, started.budgetAllocations, now.budgetAllocations),
      netWorthSnapshots,
      profile: now.profile !== started.profile ? now.profile : mergedProfile,
      rates,
      // v10.110.0 (F1a, audit FE-SYN-08; owner: "last cloud time only") — "Synced" names the cloud read
      // the rows just shown come from (the oldest across the synced entities). This refresh read the
      // device's copy; stamping now said "Synced · just now" for hours while every cloud read failed.
      // With no cloud read yet this session, the last time stands. Local-only mode has no cloud.
      lastSyncedAt: typeof adapter.cloudReadAt === 'function'
        ? adapter.cloudReadAt(currentHouseholdId) ?? prev.lastSyncedAt
        : Date.now(),
    });
    setNumberSystem(get().profile.numberSystem === 'indian' ? 'indian' : 'western');
    void get().recordNetWorthSnapshot();

    // ── Recurring migrations: RETIRED (v10.20.7) ────────────────────────────
    //
    // Two migrations used to run here on every load. Both are gone, and this is
    // a deliberate reset rather than a tidy-up.
    //
    // 1. backfillSchedulesFromTransactions (v7.3) recreated a schedule for any
    //    transaction marked `recurring` whose signature matched nothing. It had
    //    NO concept of a deliberate deletion, so deleting a schedule and
    //    reloading brought it back — announced by a "Recovered 1 recurring
    //    schedule" toast that read as helpful. That is the whole of the
    //    long-running "deletion doesn't work" report. 45 transactions in
    //    production still carry a `recurring` marker, so this would have kept
    //    resurrecting schedules on any device that had not run it yet.
    //
    // 2. The v10.20.5 re-key rewrote unstorable ids. It has served its purpose
    //    and its remaining risk is duplication: re-keying changes the primary
    //    key, so it inserts rather than updates.
    //
    // Nothing replaces them. `recurring_schedules` is now an ordinary synced
    // entity: what the cloud holds is what exists, and a delete is final. The
    // stale caches those migrations fed on are cleared at the session boundary
    // by lib/cacheInvalidation.ts, so no device re-uploads a schedule the cloud
    // does not have.

  },

  reloadProfileIfPending: async () => {
    if (!profileReloadPending) return;
    const { adapter, currentHouseholdId, profile: before } = get();
    if (currentHouseholdId === 'local') return;
    let profile: Profile | null = null;
    try { profile = await adapter.getProfile(currentHouseholdId); } catch (e) { expected(e, 'refresh:profileReload'); }
    if (!profile) return;                       // still not readable: the next session event tries again
    profileReloadPending = false;
    clearProfileReloadTimer();
    // A household switch (commit drops it), or the person's own edit meanwhile, wins.
    if (get().profile !== before) return;
    const base = { ...defaultProfile, ...profile, educationProgress: profile.educationProgress ?? readLocalEducationProgress() };
    commit(currentHouseholdId, () => ({ profile: { ...base, numberSystem: readNumberSystemPref(currentHouseholdId) ?? defaultNumberSystem(base.baseCurrency) } }));
  },

  // v9.5.0 — budgets-only refetch (the realtime accelerator's onChange). Unlike
  // refresh() it touches only budgets + allocations, so a near-real-time budget
  // update never re-pulls every entity.
  refetchBudgets: async () => {
    const { adapter, currentHouseholdId } = get();
    const [budgets, budgetAllocations] = await Promise.all([
      adapter.list<Budget>('budgets', currentHouseholdId),
      // Budget-sync fix (Phase 3): don't SILENTLY swallow an allocation-read
      // failure into [] — that renders every budget as un-allocated and looks like
      // data loss. Record the fault and keep the current allocations instead.
      adapter.list<BudgetAllocation>('budgetAllocations', currentHouseholdId)
        .catch((e) => { unexpected(e, 'refetchBudgets:budgetAllocations'); return get().budgetAllocations; }),
    ]);
    commit(currentHouseholdId, { budgets, budgetAllocations });
  },

  recordNetWorthSnapshot: async () => {
    const { adapter, currentHouseholdId, loading, cloudEnabled } = get();
    if (typeof adapter.recordNetWorthSnapshot !== 'function') return;
    if (!cloudEnabled && readLocalString(DEMO_SEEDED_KEY, null) === currentHouseholdId) return;
    // v10.54.0 — not before onboarding is done. Onboarding sets the currency and
    // the opening balances, and a snapshot is permanent (first write wins):
    // production recorded "0 USD" for a household a minute before it became INR
    // with ₹20,000 in cash (2 Oct 2026).
    // Same test as App.tsx's onboarding gate: an existing household (transactions, or
    // onboardedAt) is never sent to onboarding, so it records as before.
    const { transactions: txns, profile: prof } = get();
    if (shouldOnboard(currentHouseholdId) && !(txns.length > 0 || !!prof.onboardedAt)) return;
    const month = nowMonthKey();
    if (snapshotAttempt && snapshotAttempt.household === currentHouseholdId && snapshotAttempt.month === month
        && Date.now() - snapshotAttempt.at < SNAPSHOT_RETRY_MS) return;
    const state = get();
    const projection = computeNetWorth(
      { assets: state.assets, accounts: state.accounts, debts: state.debts, transactions: state.transactions },
      state.profile.baseCurrency, state.rates,
    );
    if (!shouldRecordSnapshot({ loading, hasPosition: hasPositionData(projection), snapshots: state.netWorthSnapshots, month })) return;
    // A cache-first adapter may still be serving rows the cloud has not confirmed
    // this session; recording those would lock a stale month in (first write wins).
    if (typeof adapter.positionIsCloudFresh === 'function' && !adapter.positionIsCloudFresh(currentHouseholdId)) return;
    snapshotAttempt = { household: currentHouseholdId, month, at: Date.now() };
    try {
      const stored = await adapter.recordNetWorthSnapshot(currentHouseholdId, snapshotFromProjection(projection, month));
      if (!stored || get().currentHouseholdId !== currentHouseholdId) return;
      set({ netWorthSnapshots: mergeSnapshot(get().netWorthSnapshots.filter(row => row.month !== stored.month), stored) });
    } catch (error) {
      expected(error, 'netWorthSnapshots.record');
    }
  },

  switchHousehold: async (id) => {
    const { adapter, cloudEnabled } = get();
    await adapter.setActiveHousehold(id);
    // F1a (FE-SYN-08) — the sync time belongs to the household it was read for.
    // v10.154.1 (persona review; owner decision 19 Dec 2026) — the old household's figures go at once: no
    // screen shows them under the new household's name while it loads.
    set({
      currentHouseholdId: id, lastSyncedAt: null, loading: true,
      transactions: [], budgets: [], budgetAllocations: [], goals: [], members: [], debts: [], assets: [],
      accounts: [], recurringSchedules: [], savedViews: [], netWorthSnapshots: [], myRole: undefined,
    });
    if (cloudEnabled && id !== 'local') {
      try { setLocalString('last_cloud_hid', id); } catch { /* fault-ok: device storage is optional (private mode, quota); the household is picked again at the next sign-in */ }
    }
    try { await get().refresh(); } finally { set({ loading: false }); }
    void get().settleFromCloud();         // F1a — paint the new household's cloud rows once they land
    void get().refreshNotifications();   // reload the new household's notifications (cross-device)
    void get().refreshSharedSplits();
    // v10.48.0 — this device's pushes follow the household it has open.
    if (cloudEnabled && id !== 'local') void syncPush(id, get().notificationPrefs);
    try { await get().ensureDefaultCashAccount(); } catch (e) { failedWrite(e, 'switchHousehold.ensureDefaultCashAccount'); }
    void get().recordNetWorthSnapshot();
    get().toast('Switched profile', 'success');
  },

  createHousehold: async (name, type, baseCurrency) => {
    const { adapter } = get();
    const h = await adapter.createHousehold(name, type, baseCurrency);
    // v10.154.2 — only the new household's own fields. The profile row is the PERSON's (shared by all
    // their households): sending defaultProfile wrote display_name = '' and blanked their name.
    await adapter.updateProfile(h.id, { baseCurrency, household: type });
    const households = await adapter.listHouseholds();
    set({ households });
    track('household_created', { segment: households.length > 1 ? 'household' : 'individual' });
    await get().switchHousehold(h.id);
    return h;
  },

  deleteHousehold: async (id) => {
    const { adapter, currentHouseholdId } = get();

    // DELETE FIRST, THEN SWITCH. The old order switched to 'local' before
    // attempting the delete, so a refused delete left the user evicted from a
    // household that still existed — and because the adapter could not tell a
    // refusal from a success, it then reported "Profile deleted" anyway.
    //
    // `deleteHousehold` now throws WriteNotAppliedError when the server changes
    // nothing, so an unauthorised delete surfaces as an error and the user stays
    // exactly where they were.
    await adapter.deleteHousehold(id);

    // W7a (INT-HH-13): land on a household the person is still in, not the local placeholder.
    // v10.133.0 (Q5): and the deleted household's cache leaves the device first (purgeHouseholdCache).
    const households = await get().adapter.listHouseholds();
    set({ households });
    await purgeHouseholdCache(id);
    if (id === currentHouseholdId) await get().switchHousehold(nextHouseholdAfterExit(households, id) ?? 'local');
    get().toast('Profile deleted', 'warning');
  },

  renameHousehold: async (id, name) => {
    const { adapter } = get();
    await adapter.updateHousehold(id, { name });
    set({ households: await adapter.listHouseholds() });
  },

  // ── CRUD ─────────────────────────────────────────────────────
  upsertTransaction: async (t) => {
    const { adapter, currentHouseholdId, transactions, accounts } = get();
    if (t.id && transactions.find(row => row.id === t.id)?.emiSplit) {
      throw new Error('Loan payment corrections require an atomic reversal; individual legs cannot be edited');
    }

    // Money-Model B1.1 (A2) — no transaction without an account. Default the
    // funding source to the system Cash account so the rule never blocks fast entry.
    if (!t.id) {
      if ((t.type === 'expense' || t.type === 'income' || t.type === 'transfer')
          && !t.accountId && !t.paymentMethod) {
        t = { ...t, accountId: 'cash', paymentMethod: 'cash' };
      }
    }

    // v9 §2.4 — resolve the encoded picker values ('cash' / 'asset:<id>' /
    // 'debt:<id>') to real account uuids so the FK matrix holds. The encoded
    // string stays in paymentMethod for display compatibility.
    const resolveUuid = (v: string | undefined): string | undefined => {
      if (!v) return undefined;
      const acc = accounts.find(a => a.id === v || accountValueOf(a) === v);
      return acc?.id;
    };
    const fromUuid = resolveUuid(t.accountId ?? t.paymentMethod);
    const toUuid   = resolveUuid(t.toAccountId ?? t.linkedToAssetId);
    // v10.134.0 (Q6): a split's repayments name a real account too (the server checks it is the household's).
    if (t.split?.participants?.some(p => p.paidInto)) {
      t = { ...t, split: { ...t.split, participants: t.split.participants.map(p =>
        (p.paidInto ? { ...p, paidInto: resolveUuid(p.paidInto) ?? p.paidInto } : p)) } };
    }
    if (t.type === 'expense') {
      t = { ...t, accountId: fromUuid ?? t.accountId, toAccountId: undefined };
    } else if (t.type === 'income') {
      t = { ...t, accountId: undefined, toAccountId: toUuid ?? fromUuid ?? t.accountId };
    } else if (t.type === 'investment' && t.assetId) {
      // v10.26.0 (R4) — an investment moves money between an ACCOUNT and an
      // investment ASSET. A withdrawal names only the receiving account; a buy
      // names only the paying one. Either way the asset must exist, or the
      // money would leave an account and arrive nowhere.
      if (!get().assets.some(a => a.id === t.assetId)) {
        throw new Error('Choose the investment this money moves into or out of');
      }
      const withdrawal = !!t.toAccountId && !t.accountId;
      t = withdrawal
        ? { ...t, category: '', accountId: undefined, paymentMethod: undefined, toAccountId: toUuid ?? t.toAccountId }
        : { ...t, category: '', accountId: fromUuid ?? t.accountId, toAccountId: undefined };
      // v10.27.0 — a local-only build (Money Map off) offers legacy encoded
      // picker values ('cash' / 'asset:<id>') that may not resolve to an account
      // uuid. The encoded value still folds (debitAccountOf reads paymentMethod),
      // exactly as transfers already do, so a buy must not be refused for it.
      if (!(withdrawal ? t.toAccountId : (t.accountId ?? t.paymentMethod))) {
        throw new Error(withdrawal ? 'Choose the account the money arrives in' : 'Choose the account the money is paid from');
      }
    } else if (t.type === 'transfer' || t.type === 'investment') {
      // v9 D1 — transfers/investments are ONE row with both FKs; no category.
      t = { ...t, category: '', accountId: fromUuid ?? t.accountId, toAccountId: toUuid ?? t.toAccountId };
      // §4.4 guard: from ≠ to.
      if (t.accountId && t.accountId === t.toAccountId) {
        throw new Error('Transfer needs two different accounts');
      }
    }

    // v10.25.0 (R3) — a payment mode is one the PAYING account is used with
    // (income: the receiving account). An investment never carries one. The
    // form only offers the account's modes; for every other writer a mode the
    // account does not use is DROPPED, never an error — the same rule as
    // whatsapp_log_transaction. A recurring schedule saved with "UPI" must keep
    // posting after UPI is removed from its account; the mode is descriptive,
    // the money is not.
    if (t.paymentMode) {
      const payingId = t.type === 'income' ? t.toAccountId : t.accountId;
      const paying = accounts.find(a => a.id === payingId);
      if (t.type === 'investment'
          || (paying?.paymentModes?.length && !paying.paymentModes.includes(t.paymentMode))) {
        t = { ...t, paymentMode: null };
      }
    }

    // Audit F2 — a NEW loan_emi expense is NEVER stored as a plain expense.
    // The old branch keyed create-vs-edit on `!t.id`, but the form pre-assigns
    // an id, so it was unreachable and EMIs landed as raw expenses. The
    // explicit command above is the primary path; this safety net catches any
    // other create path (recurring engine, imports). Create-vs-edit is decided
    // by presence in the store collection — not by whether the caller
    // pre-assigned an id.
    const isNewTxn = !t.id || !transactions.some(x => x.id === t.id);
    if (isNewTxn && t.type === 'expense' && t.category === 'loan_emi' && t.linkedDebtId && t.amount) {
      // W4f (D19): an EMI is pay_loan's — the server splits it; this row's id is the operation id.
      const res = await get().payLoan({
        operationId: t.id, debtId: t.linkedDebtId, kind: 'emi', amount: t.amount, date: t.date,
        fundingAccountId: t.accountId ?? t.paymentMethod, memberId: t.memberId, description: t.description,
      });
      const leg = res.transactions.find(row => row.type === 'expense') ?? res.transactions[0];
      if (!leg) throw new Error('Loan payment produced no entry');
      return leg;
    }

    // TD-03 phase A (PR #11): when this is an EDIT of an existing txn
    // (we have both an id and a known updated_at from a prior read),
    // pass the version as the optimistic-concurrency precondition so
    // the cloud rejects the write if someone else has edited the same
    // row in the meantime. New txns (no updated_at yet) keep the legacy
    // last-write-wins insert path.
    const expectedUpdatedAt = t.id && t.updated_at ? t.updated_at : undefined;
    const saved = await adapter.upsert('transactions', currentHouseholdId, t, expectedUpdatedAt);
    // v10.49.0 (#30) — a Play review ask on the household's 10th entry (Android app only; inert until launch).
    if (isNewTxn) void maybeAskForReview(transactions.length + 1);
    if (isNewTxn && transactions.length === 0 && t.type) {
      track('first_transaction_logged', { track: t.type as 'expense' | 'income' | 'transfer' | 'investment' });
      // v10.49.0 (marketing #32) — right after the household's first entry, invite a partner:
      // money shared is money tracked. Cloud only (local mode has no one to invite), and only
      // for someone allowed to invite.
      // v10.153.0 (owner decision 19 Dec 2026): never in a Personal household, which is just for one person.
      if (get().cloudEnabled && can(get().myRole, 'invite_member') && get().profile.household !== 'personal') {
        get().toast('First entry saved. Invite your partner so you both see the same money.', 'success', {
          label: 'Invite', run: () => appNavigate('/households?invite=1'),
        }, true);
      }
    }
    // F1b (FE-SYN-06) — into the CURRENT list: one captured before the await would undo anything a
    // refresh or another save changed meanwhile.
    commit(currentHouseholdId, s => ({ transactions: withRow(s.transactions, saved as Transaction) }));
    // v10.48.0 — an expense can cross a budget line's 80% / 100%: raise it now,
    // not at the next reload (TD-39).
    if (saved.type === 'expense') void get().refreshNotifications();
    return saved as Transaction;
  },
  removeTransaction: async (id) => {
    const { adapter, currentHouseholdId, transactions } = get();
    // v7.0.3 — Transfer pair: deleting either half removes the other half too.
    const target = transactions.find(x => x.id === id);
    if (target?.emiSplit) {
      throw new Error('Loan payment corrections require an atomic reversal; individual legs cannot be deleted');
    }
    const tag = target?.note?.match(/__tg:[A-Za-z0-9_-]+/)?.[0];
    if (tag) {
      const pair = transactions.filter(x => x.note?.includes(tag));
      await Promise.all(pair.map(p => adapter.remove('transactions', currentHouseholdId, p.id)));
      commit(currentHouseholdId, s => ({ transactions: s.transactions.filter(x => !x.note?.includes(tag)) }));
      return;
    }
    await adapter.remove('transactions', currentHouseholdId, id);
    commit(currentHouseholdId, s => ({ transactions: withoutRow(s.transactions, id) }));
  },
  // Entity CRUD (budget/allocation/goal/member/debt/asset/account/savedView) lives
  // in CrudSlice (store/slices/crudSlice.ts, TD-25), composed via the spread above.

  updateProfile: async (patch) => {
    const { adapter, currentHouseholdId, profile } = get();
    // v7.4.4 — numberSystem is not yet a DB column. Persist locally,
    // strip from the cloud patch so the adapter doesn't drop other fields,
    // and apply immediately.
    let nsOverride: 'western' | 'indian' | undefined;
    let cloudPatch: typeof patch = patch;
    if (patch.numberSystem !== undefined) {
      nsOverride = patch.numberSystem;
      writeNumberSystemPref(currentHouseholdId, nsOverride);
      const { numberSystem: _ns, ...rest } = patch;
      cloudPatch = rest;
    }
    // v10.154.2 — the screen takes only the patch sent (below), not the adapter's answer: with no device
    // copy yet (just after sign-in) that answer is built on fallbacks (empty email, USD).
    if (Object.keys(cloudPatch).length) await adapter.updateProfile(currentHouseholdId, cloudPatch);
    // Household Type / base currency are HOUSEHOLD-level fields, not user-profile
    // fields — persist them to the household record itself via updateHousehold,
    // not just the profile blob. supabaseAdapter.updateProfile already writes
    // these to `households` internally, so this is a harmless no-op there; for
    // the local adapter this is the ONLY path that actually persists
    // HouseholdMeta.type/baseCurrency — without it, a Household Type change
    // looked applied in-session (see the in-memory patch below) but silently
    // reverted on reload because it was never written to the household record.
    if (patch.household !== undefined || patch.baseCurrency !== undefined) {
      await adapter.updateHousehold(currentHouseholdId, {
        ...(patch.household    !== undefined ? { type: patch.household } : {}),
        ...(patch.baseCurrency !== undefined ? { baseCurrency: patch.baseCurrency } : {}),
      });
    }
    const merged = { ...profile, ...cloudPatch, ...(nsOverride ? { numberSystem: nsOverride } : {}) };
    // Keep the in-memory households list in sync so the drawer's "· {currency}"
    // label / type badge updates immediately instead of staying stale until the
    // next full reload.
    const households = (patch.baseCurrency !== undefined || patch.household !== undefined)
      ? get().households.map(h => h.id === currentHouseholdId
          ? { ...h,
              baseCurrency: patch.baseCurrency ?? h.baseCurrency,
              type: (patch.household ?? h.type) as HouseholdMeta['type'] }
          : h)
      : get().households;
    // v10.54.0 — account currency IS the household's: the DB trigger relabels
    // every account when the base currency changes. Mirror it here, or the open
    // session keeps the old label and converts a balance it shouldn't (onboarding,
    // 2 Oct 2026: ₹20,000 cash held as "20,000 USD" showed a ₹16.6 lakh net worth).
    const accounts = patch.baseCurrency !== undefined
      ? get().accounts.map(a => (a.currency === patch.baseCurrency ? a : { ...a, currency: patch.baseCurrency! }))
      : get().accounts;
    set({ households });   // the list of households is the person's, whichever is open
    // T5b (XC-ARC-10) — the profile and the accounts are the household's: only if it is still open.
    if (commit(currentHouseholdId, { profile: merged, accounts })) {
      setNumberSystem(merged.numberSystem === 'indian' ? 'indian' : 'western');
    }
  },
  markEducation: async (topicId, patch) => {
    const { profile, cloudEnabled } = get();
    const ts = new Date().toISOString();
    const topic = { ...(patch?.completed_at ? { completed_at: patch.completed_at } : { completed_at: ts }), ...(patch?.dismissed_at ? { dismissed_at: patch.dismissed_at } : {}) };
    // If neither key was supplied, default to completed.
    const finalTopic = patch && (patch.completed_at || patch.dismissed_at) ? patch : topic;
    const nextProgress = mergeProgress(profile.educationProgress ?? {}, topicId, finalTopic);
    set({ profile: { ...profile, educationProgress: nextProgress } });
    if (cloudEnabled) {
      // On screen already; a failed save is recorded (T5b), and the tip may show again on another device.
      try { await get().updateProfile({ educationProgress: nextProgress }); } catch (e) { failedWrite(e, 'markEducation.save'); }
    } else {
      writeLocalEducationProgress(nextProgress);
    }
  },

  // ── W4f (v10.75.0; owner decision D19) — loans ────────────────────────────────
  payLoan: async (input) => {
    const { adapter, currentHouseholdId, cloudEnabled } = get();
    const actorId = get().session?.user.id;
    const debt = get().debts.find(d => d.id === input.debtId);
    if (!debt) throw new Error('Debt not found');
    const accounts = get().accounts;
    const funding = input.fundingAccountId
      ? accounts.find(a => a.id === input.fundingAccountId || accountValueOf(a) === input.fundingAccountId)
      : accounts.find(a => a.kind === 'cash' && !a.isArchived);
    if (!funding || funding.isArchived || !['cash', 'bank'].includes(funding.kind)) {
      throw new LoanPaymentRefused('funding_account_invalid');
    }
    const date = input.date || today();
    const operationId = input.operationId ?? uid();
    const currency = get().profile.baseCurrency;   // W3b: one currency per household

    if (cloudEnabled) {
      // The database is the durability boundary; nothing here goes through the queue.
      const online = typeof navigator === 'undefined' || navigator.onLine;
      if (!adapter.payLoan || !online) throw new Error('Loan payments require an online connection');
      const res = await adapter.payLoan(currentHouseholdId, { ...input, operationId, date, fundingAccountId: funding.id });
      if (get().currentHouseholdId === currentHouseholdId && get().session?.user.id === actorId) {
        commit(currentHouseholdId, state => ({
          transactions: [...state.transactions.filter(row => !res.transactions.some(saved => saved.id === row.id)), ...res.transactions],
          debts: state.debts.map(row => (row.id === res.debt.id ? res.debt : row)),
          accounts: res.loanAccount
            ? [...state.accounts.filter(row => row.id !== res.loanAccount!.id), res.loanAccount]
            : state.accounts,
        }));
      }
      void get().refreshNotifications();
      return res;
    }

    // Local-only household: pay_loan's own rules, applied here. The legs are written in sequence (there
    // is no server to make them one transaction); each keeps what it changed, so it can be undone.
    // Track E, E7 (spec INV-7, TD-31): the payment is ONE event. If a later write fails, the earlier ones
    // are undone (`undoLocalPayment`) and the error is raised, so a payment never half-applies.
    const view = loanView(debt, accounts, get().transactions, currency, date);
    const plan = planLoanPayment(view, {
      kind: input.kind, amount: input.amount, date, choice: input.choice,
      bankInterest: input.bankInterest, bankPrincipal: input.bankPrincipal,
    }, currency);
    let loanAccount = loanAccountOf(debt, accounts);
    let createdAccount: Account | undefined;
    if (!loanAccount && plan.principal > 0) {
      loanAccount = createdAccount = await get().upsertAccount({
        id: uid(), kind: 'loan', name: debt.name, currency, openingBalance: -debt.currentBalance,
        debtId: debt.id, isDefault: false, isArchived: false,
      });
    }
    const written: Transaction[] = [];
    /** Undo what this payment wrote, newest first. A step that cannot be undone is reported, never swallowed. */
    const undoLocalPayment = async () => {
      for (const row of [...written].reverse()) {
        try {
          await adapter.remove('transactions', currentHouseholdId, row.id);
          commit(currentHouseholdId, { transactions: get().transactions.filter(t => t.id !== row.id) });
        } catch (e) { unexpected(e, `payLoan:rollback transaction ${row.id}`); }
      }
      if (createdAccount) {
        try {
          await adapter.remove('accounts', currentHouseholdId, createdAccount.id);
          commit(currentHouseholdId, { accounts: get().accounts.filter(a => a.id !== createdAccount!.id) });
        } catch (e) { unexpected(e, `payLoan:rollback account ${createdAccount.id}`); }
      }
    };
    try {
      const description = input.description?.trim()
        || `${debt.name}${input.kind === 'prepayment' ? ' prepayment' : input.kind === 'payoff' ? ' payoff' : ' EMI'}`;
      const emiSplit: NonNullable<Transaction['emiSplit']> = {
        interest: plan.interest, principal: plan.principal, debt_id: debt.id, kind: input.kind,
        instalment_no: plan.instalmentNo, operation_id: operationId,
        partPaymentChoice: input.kind === 'prepayment' ? (input.choice ?? 'reduce_tenure') : undefined,
        before: { emi: debt.minimumPayment, due: debt.dueDate ?? null, closes: plan.closes, paidOff: !!debt.paidOffAt, balance: debt.currentBalance },
      };
      let expenseId: string | undefined;
      if (plan.interest > 0) {
        const expense = {
          id: uid(), type: 'expense', amount: plan.interest, currency, date, description, category: 'loan_emi',
          memberId: input.memberId, accountId: funding.id, debtId: debt.id, linkedDebtId: debt.id, emiSplit,
        } as Transaction;
        written.push(await adapter.upsert('transactions', currentHouseholdId, expense) as Transaction);
        expenseId = expense.id;
      }
      if (plan.principal > 0 && loanAccount) {
        const transfer = {
          id: uid(), type: 'transfer', amount: plan.principal, currency, date, description: `${description} - principal`,
          category: '', memberId: input.memberId, accountId: funding.id, toAccountId: loanAccount.id,
          debtId: debt.id, linkedDebtId: debt.id, linkedTxnId: expenseId, emiSplit,
        } as Transaction;
        written.push(await adapter.upsert('transactions', currentHouseholdId, transfer) as Transaction);
      }
      commit(currentHouseholdId, { transactions: [...get().transactions, ...written] });
      const saved = await get().upsertDebt({
        ...debt, currentBalance: plan.outstandingAfter, minimumPayment: plan.emiAfter,
        instalmentsPaid: (debt.instalmentsPaid ?? 0) + (plan.closes ? 1 : 0), dueDate: plan.dueAfter ?? undefined,
        paidOffAt: plan.paidOff ? new Date().toISOString() : debt.paidOffAt,
      });
      void get().refreshNotifications();
      return {
        status: 'success', operationId, interest: plan.interest, principal: plan.principal, instalmentNo: plan.instalmentNo,
        closesInstalment: plan.closes, paidOff: plan.paidOff, outstandingAfter: plan.outstandingAfter,
        nextDueDate: plan.dueAfter, emiAfter: plan.emiAfter, debt: saved, loanAccount: loanAccount ?? null, transactions: written,
      };
    } catch (e) {
      await undoLocalPayment();
      throw e;
    }
  },

  loanDue: async (debtId) => {
    const { adapter, currentHouseholdId, cloudEnabled, debts, accounts, transactions, profile } = get();
    const online = typeof navigator === 'undefined' || navigator.onLine;
    if (cloudEnabled && adapter.loanDue && online) return adapter.loanDue(currentHouseholdId, debtId);
    const debt = debts.find(d => d.id === debtId);
    if (!debt) throw new Error('Debt not found');
    return loanDueFromView(loanView(debt, accounts, transactions, profile.baseCurrency, today()), transactions);
  },

  reverseLoanPayment: async (debtId, operationId) => {
    const { adapter, currentHouseholdId, cloudEnabled } = get();
    if (cloudEnabled) {
      const online = typeof navigator === 'undefined' || navigator.onLine;
      if (!adapter.reverseLoanPayment || !online) throw new Error('Undoing a loan payment requires an online connection');
      const res = await adapter.reverseLoanPayment(currentHouseholdId, operationId);
      commit(currentHouseholdId, state => ({
        transactions: state.transactions.filter(row => !res.removedTransactionIds.includes(row.id)),
        debts: res.debt ? state.debts.map(row => (row.id === res.debt!.id ? res.debt! : row)) : state.debts,
      }));
      void get().refreshNotifications();
      return;
    }
    const { transactions, debts } = get();
    const legs = transactions.filter(row => row.emiSplit?.operation_id === operationId);
    if (!legs.length) throw new LoanPaymentRefused('payment_unavailable');
    if (latestLoanPayment(debtId, transactions)?.operationId !== operationId) throw new LoanPaymentRefused('not_latest_payment');
    for (const leg of legs) await adapter.remove('transactions', currentHouseholdId, leg.id);
    commit(currentHouseholdId, { transactions: get().transactions.filter(row => row.emiSplit?.operation_id !== operationId) });
    const debt = debts.find(d => d.id === debtId);
    const before = legs[0].emiSplit?.before;
    if (debt && before) {
      await get().upsertDebt({
        ...debt, minimumPayment: before.emi, dueDate: before.due ?? undefined, currentBalance: before.balance,
        instalmentsPaid: Math.max(0, (debt.instalmentsPaid ?? 0) - (before.closes ? 1 : 0)),
        paidOffAt: before.paidOff ? debt.paidOffAt : undefined,
      });
    }
    void get().refreshNotifications();
  },

  markLoanPaidOff: async (debtId, note) => {
    const { adapter, currentHouseholdId, cloudEnabled } = get();
    if (cloudEnabled) {
      const online = typeof navigator === 'undefined' || navigator.onLine;
      if (!adapter.markLoanPaidOff || !online) throw new Error('Closing a loan requires an online connection');
      const res = await adapter.markLoanPaidOff(currentHouseholdId, debtId, note);
      commit(currentHouseholdId, state => ({
        debts: state.debts.map(row => (row.id === res.debt.id ? res.debt : row)),
        accounts: res.loanAccount ? state.accounts.map(row => (row.id === res.loanAccount!.id ? res.loanAccount! : row)) : state.accounts,
      }));
      void get().refreshNotifications();
      return;
    }
    const { debts, accounts, transactions, profile } = get();
    const debt = debts.find(d => d.id === debtId);
    if (!debt) throw new Error('Debt not found');
    let account = loanAccountOf(debt, accounts);
    if (!account) {
      account = await get().upsertAccount({
        id: uid(), kind: 'loan', name: debt.name, currency: profile.baseCurrency, openingBalance: -debt.currentBalance,
        debtId: debt.id, isDefault: false, isArchived: false,
      });
    }
    // Reconcile, never post: the outstanding goes to zero through the account's offset, with a dated log.
    const owed = loanOutstanding(debt, get().accounts, transactions);
    const at = new Date().toISOString();
    const entry: ReconciliationEntry = { at, delta: owed, kind: 'loan', stated_value: 0, note: note?.trim() || 'Marked paid off' };
    await get().upsertAccount({
      ...account, isArchived: true, lastReconciledAt: at,
      ...(owed !== 0 ? {
        reconciliationOffset: Math.round(((account.reconciliationOffset ?? 0) + owed) * 100) / 100,
        reconciliationLog: [...(account.reconciliationLog ?? []), entry],
      } : {}),
    });
    await get().upsertDebt({ ...debt, currentBalance: 0, dueDate: undefined, autoRecord: false, paidOffAt: debt.paidOffAt ?? at });
    void get().refreshNotifications();
  },

  deleteDebt: async (debtId) => {
    const { adapter, currentHouseholdId, cloudEnabled, debts, accounts, transactions } = get();
    const debt = debts.find(d => d.id === debtId);
    if (!debt) return;
    const isLoan = (debt.direction ?? 'owed_by_me') === 'owed_by_me';
    if (isLoan) {
      const owed = loanOutstanding(debt, accounts, transactions);
      if (owed > 0) throw new LoanPaymentRefused('debt_not_paid_off', owed);
    }
    if (cloudEnabled) {
      const online = typeof navigator === 'undefined' || navigator.onLine;
      if (!adapter.deleteDebt || !online) throw new Error('Deleting a debt requires an online connection');
      await adapter.deleteDebt(currentHouseholdId, debtId);
    } else {
      await adapter.remove('debts', currentHouseholdId, debtId);
      const account = loanAccountOf(debt, accounts);
      if (account && !account.isArchived) await get().upsertAccount({ ...account, isArchived: true });
    }
    commit(currentHouseholdId, state => ({
      debts: state.debts.filter(row => row.id !== debtId),
      accounts: state.accounts.map(row => (row.kind === 'loan' && row.debtId === debtId ? { ...row, isArchived: true } : row)),
    }));
  },

});
};
