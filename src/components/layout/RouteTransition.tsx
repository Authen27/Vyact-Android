// v10.148.0 (motion spec A + B; Pip/search/motion review §3) — pages no longer swap instantly.
//   · Deeper or shallower in the same tab (a list → its detail, Settings → a sub-page): a PUSH slides the new page
//     in from 24 px right, a POP from 24 px left, with a fade (300 ms house spring). Direction comes from the
//     history index React Router keeps (a higher index is forward).
//   · Another bottom tab (another section): a crossfade and no slide — native tab bars do not slide.
//   · Reduced motion: a 150 ms crossfade for both (opacity is not motion).
// Enter-only by design: the old page leaves at once, so nothing renders twice and a slow page never holds up
// the next one. Composite-only properties (transform, opacity); the transform ends as `none`.
//
// v10.154.3 (Android re-audit, 16 Dec 2026):
//   · Sub-tabs of one section (Budgets · Recurring · Debts · Accounts) slide by their ORDER, not by history: a tab
//     to the left comes in from the left. Tapping a sub-tab always pushed history, so every one slid in from the
//     right, whichever way you went (Material "shared axis X").
//   · Another section: fade-through — the page fades in and settles from 98.5 % scale on an emphasized
//     decelerate (210 ms), instead of a 180 ms linear fade that read as a flicker.
//   · Rendered INSIDE the route <Suspense> (App.tsx), not around it. Keyed by path, the wrapper used to remount the
//     Suspense boundary on every navigation, so React Router's transition (every location change is a
//     startTransition) could not keep the old page up while the next page's code loaded: the first visit to each
//     page flashed the skeleton with "Loading your household…", and the enter animation played on the skeleton.
import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { SECTIONS, sectionForPath } from './navModel';
import { spring } from '../../lib/motion';

export type Kind = 'first' | 'push' | 'pop' | 'tab';

/** Material 3 "emphasized decelerate": quick out of the gate, long gentle settle. */
export const FADE_THROUGH = { duration: 0.21, ease: [0.05, 0.7, 0.1, 1] as [number, number, number, number] };

/** Position of a path among its section's sub-tabs, or -1 for a page that is not one (a detail, a sub-page). */
function subTabIndex(path: string): number {
  for (const s of SECTIONS) {
    const i = s.routes.findIndex(r => r.to === path);
    if (i >= 0) return i;
  }
  return -1;
}

/** How the page at `path` arrives, given where the person was (`before`) and React Router's history index. */
export function transitionKind(before: { path: string; idx: number } | null, path: string, idx: number): Kind {
  if (!before || before.path === path) return 'first';
  if (sectionForPath(before.path) !== sectionForPath(path)) return 'tab';
  const from = subTabIndex(before.path), to = subTabIndex(path);
  if (from >= 0 && to >= 0) return to > from ? 'push' : 'pop';
  return idx < before.idx ? 'pop' : 'push';
}

export default function RouteTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const reduce = useReducedMotion();
  const idx = (typeof window !== 'undefined' ? (window.history.state as { idx?: number } | null)?.idx : 0) ?? 0;
  const prev = useRef<{ path: string; idx: number } | null>(null);

  const kind = transitionKind(prev.current, location.pathname, idx);
  useEffect(() => { prev.current = { path: location.pathname, idx }; }, [location.pathname, idx]);

  const initial = kind === 'first' ? false
    : reduce ? { opacity: 0 }
    : kind === 'tab' ? { opacity: 0, scale: 0.985 }
    : { opacity: 0, x: kind === 'push' ? 24 : -24 };
  const transition = reduce ? { duration: 0.15 } : kind === 'tab' ? FADE_THROUGH : spring;

  return (
    <motion.div key={location.pathname} initial={initial} animate={{ opacity: 1, x: 0, scale: 1 }} transition={transition}
      data-route-transition={kind}>
      {children}
    </motion.div>
  );
}
