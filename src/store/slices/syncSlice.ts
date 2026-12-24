// Vyact — sync coordination + UI chrome slice (TD-25 increment 7).
//
// R3/R4 refresh-based sync surface (manualRefresh full-sweep, subscribeRealtime
// convergence triggers, lastSyncedAt) plus the small UI state the store owns
// (theme, loading, toasts). Moved verbatim; reads the store via get().
import type { StateCreator } from 'zustand';
import type { Theme } from '../../types';
import type { Store } from '../../store';
import { readLocalString, setLocalString } from '../localJson';
import { subscribeBudgets } from '../../lib/realtime';
import { toastLifetimeMs } from '../../lib/toastPolicy';

export interface ToastAction { label: string; run: () => void; }
export interface ToastMsg { id: string; text: string; type: 'success' | 'error' | 'info' | 'warning'; action?: ToastAction; /** An entry was saved: the Vyact mark takes it, in place of the tick. */ mark?: boolean; }

export interface SyncSlice {
  theme: Theme;
  loading: boolean;
  toasts: ToastMsg[];
  // R4 (sync fix) — refresh-based sync surface.
  lastSyncedAt: number | null;        // epoch ms of the cloud read behind the rows shown (F1a)
  manualRefresh: () => Promise<void>; // full-sweep resync behind the Refresh button
  /** F1a — once the background cloud reads have landed, refresh again (no-op without a cloud). */
  settleFromCloud: () => Promise<void>;
  subscribeRealtime: (householdId: string) => () => void;
  setTheme: (t: Theme) => void;
  toast: (text: string, type?: ToastMsg['type'], action?: ToastAction, mark?: boolean) => void;
  dismissToast: (id: string) => void;
}

export const createSyncSlice: StateCreator<Store, [], [], SyncSlice> = (set, get) => ({
  // Aurora (v10): dark "Nocturne" is the primary theme. Stored prefs win;
  // 'warm' remains the attribute name for the light "Mist" theme.
  theme: (readLocalString('theme', 'dark') as Theme) || 'dark',
  loading: true,
  toasts: [],
  lastSyncedAt: null,   // R4 (sync fix) — set by refresh(): the cloud read behind what it shows (F1a)

  // R4 (sync fix) — manual full-sweep resync behind the Refresh control.
  // Clears the per-device delta cursors + synced sentinels (forceFullResync)
  // so the next refresh does a FULL pull of every entity — this is also the
  // R1 safety net that catches any tombstone a delta window might have missed
  // (a deleted row whose timestamp somehow fell outside the cursor). Falls back
  // to a plain refresh in local-only mode (no forceFullResync on the adapter).
  manualRefresh: async () => {
    const { adapter, currentHouseholdId } = get();
    const fullSweep = (adapter as { forceFullResync?: (hid: string) => void }).forceFullResync;
    if (typeof fullSweep === 'function' && currentHouseholdId) {
      try { fullSweep.call(adapter, currentHouseholdId); } catch { /* fault-ok: forceFullResync only clears device markers, each already guarded; the refresh below runs */ }
    }
    await get().refresh();
    // F1a — that refresh painted the device's copy while the full pull ran; show what the pull brought.
    await get().settleFromCloud();
  },

  // v10.110.0 (F1a, audit FE-SYN-08) — a refresh paints the device's copy and pulls from the cloud in
  // the background. This waits for those pulls, then refreshes once more, so the screen (and
  // "Synced · <time>") reflect the cloud. One extra refresh, never a chain: the refresh it runs
  // starts its own pulls, which this does not wait for.
  settleFromCloud: async () => {
    const { adapter } = get();
    if (typeof adapter.cloudSettled !== 'function') return;
    await adapter.cloudSettled();
    await get().refresh();
  },

  // R3 (sync fix): refresh-based sync, not real-time.
  // Per the product decision, devices converge ON REFRESH rather than via a
  // live socket. The previous `postgres_changes` subscription was also
  // misconfigured (no `table`, one household filter for every table — it could
  // not reliably deliver). We retire it and instead pull whenever the app is
  // likely stale: the tab becomes visible, the window regains focus, the device
  // comes back online, plus a gentle foreground poll. A trailing debounce
  // collapses bursts and avoids overlapping reads clobbering each other.
  subscribeRealtime: (householdId) => {
    if (typeof window === 'undefined') return () => {/* noop */};
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const trigger = () => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => { debounce = null; void get().refresh(); }, 400);
    };
    const onVisible = () => { if (document.visibilityState === 'visible') trigger(); };
    // Foreground-only poll (90s) so a long-open tab still converges without a
    // manual action; skipped while hidden to avoid waking a backgrounded tab.
    const poll = setInterval(() => { if (document.visibilityState === 'visible') trigger(); }, 90_000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', trigger);
    window.addEventListener('online', trigger);
    // v9.5.0 — near-real-time budgets: a household-scoped Supabase Realtime socket
    // that refetches ONLY budgets on any change. This is an accelerator on top of
    // the refresh triggers above — if the socket drops, the triggers still converge.
    const unsubBudgets = get().cloudEnabled
      ? subscribeBudgets(householdId, () => { void get().refetchBudgets(); })
      : () => { /* local-only: no socket */ };
    return () => {
      if (debounce) clearTimeout(debounce);
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', trigger);
      window.removeEventListener('online', trigger);
      unsubBudgets();
    };
  },

  setTheme: (theme) => {
    setLocalString('theme', theme);
    set({ theme });
    const root = document.documentElement;
    if (theme === 'system') {
      const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.toggle('dark', dark);
      root.dataset.theme = dark ? 'dark' : 'warm';
    } else {
      root.classList.toggle('dark', theme === 'dark');
      root.dataset.theme = theme;
    }
  },

  toast: (text, type = 'success', action, mark) => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
    set(s => ({ toasts: [...s.toasts, { id, text, type, action, mark }] }));
    // An actionable toast (e.g. Undo) lingers longer so it can actually be used; an error or a
    // warning stays 10 s (W6, audit FE-UIS-08) and has its own close button.
    setTimeout(() => get().dismissToast(id), toastLifetimeMs(type, !!action));
  },
  dismissToast: (id) => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })),
});
