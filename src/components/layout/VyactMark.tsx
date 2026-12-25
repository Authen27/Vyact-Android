// The Vyact mark: one entry (the dot) and what it moves (the strokes), each rising past the last.
//
// Pip stays the assistant's face; this is the brand's. The strokes take `currentColor` and the dot the accent, so it
// follows the theme. Motion is CSS (index.css, "The Vyact mark"), because it draws with the first paint and on the
// boot loader, before framer-motion is there. Every motion rests on the finished mark, and reduced motion shows only that.
import { useId, type CSSProperties } from 'react';
import { FULL, SMALL } from '../../lib/vyactMarkPaths';

/** grow: a beginning or an ending (launch, sign-in, a month closed) · logged: an entry was saved, or a refresh landed ·
 *  busy: waiting on the network, with no known end. */
export type MarkMotion = 'grow' | 'logged' | 'busy';

/** How far stroke `i` of `n` is drawn when the whole mark is at `p` (0–1): they start in turn and end together at 1. */
export function strokeProgress(p: number, i: number, n: number): number {
  const lag = 0.14 * i;
  const span = 1 - 0.14 * (n - 1);
  return Math.min(1, Math.max(0, (p - lag) / span));
}

export default function VyactMark({ size = 28, motion, progress, className = '' }: {
  size?: number;
  /** Plays once when the mark mounts (busy repeats). Give a new `key` to play it again. */
  motion?: MarkMotion;
  /** 0–1: the mark drawn that far, following a finger or a known amount. Wins over `motion`. */
  progress?: number;
  className?: string;
}) {
  const id = `vy-mark-${useId()}`;
  const cut = size < 32 ? SMALL : FULL;
  const drawn = progress !== undefined;
  const play = drawn ? undefined : motion;
  const masked = drawn || play === 'grow';
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden className={`vy-mark ${className}`.trim()} data-motion={play}>
      {masked && (
        <defs>
          {cut.strokes.map((s, i) => (
            <mask key={s.line} id={`${id}-${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
              <path className="vy-mark-cover" d={s.line} pathLength={1} fill="none" stroke="#fff" strokeWidth={s.w} strokeLinecap="square"
                strokeDasharray="1 2" strokeDashoffset={drawn ? 1.12 * (1 - strokeProgress(progress, i, cut.strokes.length)) : undefined}
                style={{ '--i': i } as CSSProperties} />
            </mask>
          ))}
        </defs>
      )}
      {cut.strokes.map((s, i) => (
        <path key={s.line} className="vy-mark-stroke" d={s.d} fill="currentColor" mask={masked ? `url(#${id}-${i})` : undefined}
          style={{ '--i': i } as CSSProperties} />
      ))}
      <circle className="vy-mark-dot" cx={cut.dot[0]} cy={cut.dot[1]} r={cut.dot[2]} fill="var(--accent)" />
    </svg>
  );
}
