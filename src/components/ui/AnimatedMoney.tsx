// Vyact — count-up money (v9.6.0). Animates the figure from its previous value
// to the new one, then hands the number to <Money> so all the currency/compact
// formatting is unchanged. Settles EXACTLY on the real amount — no overshoot — and
// is an instant set under reduced-motion.
//
// v10.148.0 (motion spec G) — counting every figure on every visit was noise. Now:
//   · a `hero` figure counts up from 0 the first time it is seen in a session;
//   · any figure with a `viewKey` counts from the value shown at the last visit, so it moves only when it
//     CHANGED since then (otherwise it simply shows);
//   · without either, it shows at once and only animates a change while on screen;
//   · at most 600 ms.
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import Money from './Money';

type Props = Omit<ComponentProps<typeof Money>, 'amount'> & {
  amount: number;
  /** Count-up duration in ms (capped at 600). */
  durationMs?: number;
  /** The screen's headline figure: counts up from 0 the first time this session. */
  hero?: boolean;
  /** Remembers the last value shown under this key (this session), to count only what changed. */
  viewKey?: string;
};

const SEEN_PREFIX = 'vt_seen_money_';
function lastSeen(key: string | undefined): number | null {
  if (!key) return null;
  try { const v = sessionStorage.getItem(SEEN_PREFIX + key); return v == null ? null : Number(v); } catch { return null; }
}
function remember(key: string | undefined, value: number) {
  if (!key) return;
  try { sessionStorage.setItem(SEEN_PREFIX + key, String(value)); } catch { /* fault-ok: no session storage; the figure just shows */ }
}

export default function AnimatedMoney({ amount, durationMs = 600, hero = false, viewKey, ...money }: Props) {
  const reduce = useReducedMotion();
  const start = (() => {
    if (reduce) return amount;
    const seen = lastSeen(viewKey);
    if (seen != null && Number.isFinite(seen)) return seen;
    return hero ? 0 : amount;
  })();
  const [display, setDisplay] = useState(start);
  const from = useRef(start);

  useEffect(() => {
    remember(viewKey, amount);
    if (reduce || from.current === amount) { setDisplay(amount); from.current = amount; return; }
    const controls = animate(from.current, amount, {
      duration: Math.min(600, durationMs) / 1000,
      ease: [0.22, 0.61, 0.36, 1],
      onUpdate: v => setDisplay(v),
      onComplete: () => { from.current = amount; },
    });
    return () => { from.current = amount; controls.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amount, reduce]);

  return <Money amount={display} {...money} />;
}
