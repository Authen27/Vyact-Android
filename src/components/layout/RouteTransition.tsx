// v10.148.0 (motion spec A + B; Pip/search/motion review §3) — pages no longer swap instantly.
//   · Deeper or shallower in the same tab (a list → its detail, Settings → a sub-page): a PUSH slides the new page
//     in from 24 px right, a POP from 24 px left, with a fade (300 ms house spring). Direction comes from the
//     history index React Router keeps (a higher index is forward).
//   · Another bottom tab (another section): a 180 ms crossfade and no slide — native tab bars do not slide.
//   · Reduced motion: a 150 ms crossfade for both (opacity is not motion).
// Enter-only by design: the old page leaves at once, so nothing renders twice and a slow page never holds up
// the next one. Composite-only properties (transform, opacity); the transform ends as `none`.
import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { sectionForPath } from './navModel';
import { spring } from '../../lib/motion';

type Kind = 'first' | 'push' | 'pop' | 'tab';

export default function RouteTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const reduce = useReducedMotion();
  const idx = (typeof window !== 'undefined' ? (window.history.state as { idx?: number } | null)?.idx : 0) ?? 0;
  const prev = useRef<{ path: string; idx: number } | null>(null);

  let kind: Kind = 'first';
  const before = prev.current;
  if (before && before.path !== location.pathname) {
    kind = sectionForPath(before.path) !== sectionForPath(location.pathname) ? 'tab'
      : idx < before.idx ? 'pop' : 'push';
  }
  useEffect(() => { prev.current = { path: location.pathname, idx }; }, [location.pathname, idx]);

  const initial = kind === 'first' ? false
    : reduce || kind === 'tab' ? { opacity: 0 }
    : { opacity: 0, x: kind === 'push' ? 24 : -24 };
  const transition = reduce ? { duration: 0.15 } : kind === 'tab' ? { duration: 0.18, ease: 'linear' as const } : spring;

  return (
    <motion.div key={location.pathname} initial={initial} animate={{ opacity: 1, x: 0 }} transition={transition}
      data-route-transition={kind}>
      {children}
    </motion.div>
  );
}
