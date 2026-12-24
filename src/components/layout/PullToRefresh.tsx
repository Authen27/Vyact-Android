// v10.149.0 (interaction audit #4) — pull down at the top of a list to fetch the latest.
//
// Phones only (a coarse pointer), and only on the pages that list money (Dashboard, Transactions, Splits, Budgets,
// Recurring, Debts, Accounts). The pull follows the finger at half speed; past THRESHOLD it says "Release to
// refresh", and letting go reloads the household (store.refresh) and works out notifications again. A pull that
// stops short springs back and does nothing. The status line is announced politely. Reloading the page does the
// same, so the gesture is never the only way.
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../../store';
import { haptic } from '../../lib/haptics';
import VyactMark from './VyactMark';

export const PULL_THRESHOLD = 70;
const MAX_PULL = 96;
const PAGES = ['/dashboard', '/transactions', '/splits', '/budgets', '/recurring', '/debts', '/accounts'];

export function pullsOn(pathname: string): boolean {
  return PAGES.some(p => pathname === p || pathname.startsWith(`${p}/`));
}

type Phase = 'idle' | 'pulling' | 'ready' | 'refreshing' | 'done';

export default function PullToRefresh() {
  const { pathname } = useLocation();
  const refresh = useStore(s => s.refresh);
  const refreshNotifications = useStore(s => s.refreshNotifications);
  const [pull, setPull] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const start = useRef<number | null>(null);
  const busy = useRef(false);
  const pulled = useRef(0);
  const enabled = pullsOn(pathname);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || !window.matchMedia?.('(pointer: coarse)').matches) return;
    const onStart = (e: TouchEvent) => {
      if (busy.current || window.scrollY > 0 || e.touches.length !== 1) { start.current = null; return; }
      // Not from inside an open sheet or dialog: those scroll and drag on their own.
      if ((e.target as Element | null)?.closest?.('[role="dialog"]')) { start.current = null; return; }
      start.current = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (start.current === null) return;
      const dy = e.touches[0].clientY - start.current;
      if (dy <= 0 || window.scrollY > 0) { pulled.current = 0; setPull(0); setPhase('idle'); return; }
      const d = Math.min(dy * 0.5, MAX_PULL);
      pulled.current = d;
      setPull(d);
      setPhase(d >= PULL_THRESHOLD ? 'ready' : 'pulling');
    };
    const onEnd = () => {
      if (start.current === null) return;
      start.current = null;
      const reached = pulled.current >= PULL_THRESHOLD;
      pulled.current = 0;
      setPull(0);
      if (!reached || busy.current) { setPhase('idle'); return; }
      busy.current = true;
      setPhase('refreshing');
      haptic('tap');
      void (async () => {
        try { await refresh(); await refreshNotifications(); setPhase('done'); }
        catch { setPhase('idle'); }
        finally {
          busy.current = false;
          setTimeout(() => setPhase(ph => (ph === 'done' ? 'idle' : ph)), 900);
        }
      })();
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [enabled, refresh, refreshNotifications]);

  if (!enabled) return null;
  const label = phase === 'ready' ? 'Release to refresh' : phase === 'refreshing' ? 'Refreshing…'
    : phase === 'done' ? 'Up to date' : 'Pull to refresh';
  const shown = phase !== 'idle';
  return (
    <div aria-live="polite" role="status" data-testid="pull-to-refresh" data-phase={phase}
      className="fixed left-0 right-0 z-[60] flex justify-center pointer-events-none sm:hidden"
      style={{ top: `calc(env(safe-area-inset-top) + ${Math.max(pull, shown ? 52 : 0) - 44}px)`, opacity: shown ? 1 : 0, transition: start.current === null ? 'top .2s ease, opacity .2s ease' : 'none' }}>
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-meta font-medium text-ink"
        style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>
        {/* The mark is drawn by the pull, passes colour while the household loads, and takes the result once. */}
        {phase === 'refreshing' ? <VyactMark key="busy" size={20} motion="busy" />
          : phase === 'done' ? <VyactMark key="done" size={20} motion="logged" />
            : <VyactMark key="pull" size={20} progress={pull / PULL_THRESHOLD} />}
        {shown ? label : ''}
      </span>
    </div>
  );
}
