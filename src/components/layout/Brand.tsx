// The Vyact mark + wordmark. Pip (the assistant's face, below) keeps his coral face on any theme;
// wordmark is "Vy" in ink + "act" in the accent, per handoff §10.
import { useId } from 'react';
import { Link } from 'react-router-dom';
import VyactMark from './VyactMark';

// v10.157.0 — Pip wears AI sparkles: three at 32 px and up, one below (the same full/small pairing as the
// Vyact mark). The viewBox widens to make room above the head; the box stays size × size, so layouts don't move.
// Owner-approved variant A (24 Dec 2026).
const SPARKLE = '#F2C978';
function sparkle(x: number, y: number, r: number) {
  const k = r * 0.28;
  return `M${x} ${y - r} C ${x + k} ${y - k}, ${x + k} ${y - k}, ${x + r} ${y} C ${x + k} ${y + k}, ${x + k} ${y + k}, ${x} ${y + r} ` +
    `C ${x - k} ${y + k}, ${x - k} ${y + k}, ${x - r} ${y} C ${x - k} ${y - k}, ${x - k} ${y - k}, ${x} ${y - r} Z`;
}
const SPARKLES_FULL = [sparkle(28.5, 3.2, 4.2), sparkle(33.4, 8.6, 2.3), sparkle(23.2, -1.6, 1.7)];
const SPARKLES_SMALL = [sparkle(29.2, 3.6, 5.0)];

export function Pip({ size = 28 }: { size?: number }) {
  // Unique per instance — TopBar (desktop) and MobileHeader both mount a
  // <Pip> at once; a shared literal id="pip-grad" is a duplicate-DOM-id bug.
  const gradId = `pip-grad-${useId()}`;
  const sparkles = size < 32 ? SPARKLES_SMALL : SPARKLES_FULL;
  return (
    <svg viewBox="-1 -5 38 39" width={size} height={size} aria-hidden>
      <defs>
        <radialGradient id={gradId} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#F4B6A8" />
          <stop offset="100%" stopColor="#E26D5C" />
        </radialGradient>
      </defs>
      <path d="M18 3 C 27 3, 33 9, 33 18 C 33 27, 27 33, 18 33 C 9 33, 3 27, 3 18 C 3 9, 9 3, 18 3 Z" fill={`url(#${gradId})`} stroke="#2A2522" strokeWidth="1.2" />
      <ellipse cx="13" cy="16" rx="1.4" ry="1.8" fill="#2A2522" />
      <ellipse cx="23" cy="16" rx="1.4" ry="1.8" fill="#2A2522" />
      <circle cx="9.5" cy="20" r="1.6" fill="#F4B6A8" opacity="0.8" />
      <circle cx="26.5" cy="20" r="1.6" fill="#F4B6A8" opacity="0.8" />
      <path d="M14 22 Q 18 25, 22 22" stroke="#2A2522" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M18 3 Q 16 -1, 14 1 Q 17 3, 18 3 Z" fill="#85A88A" stroke="#2A2522" strokeWidth="0.8" />
      {sparkles.map(d => <path key={d} d={d} fill={SPARKLE} stroke="#2A2522" strokeWidth="0.7" strokeLinejoin="round" />)}
    </svg>
  );
}

export default function Brand({ size = 26 }: { size?: number }) {
  return (
    <Link
      to="/dashboard"
      aria-label="Vyact — go to dashboard"
      className="flex items-center gap-2 rounded-r2 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral/40"
    >
      <VyactMark size={size} className="text-ink" />
      <span className="font-display font-semibold text-title leading-none text-ink tracking-tight">
        Vy<span style={{ color: 'var(--accent)' }}>act</span>
      </span>
    </Link>
  );
}
