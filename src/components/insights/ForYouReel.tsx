// Vyact — "For You" full-screen reel (Insights Hub §3, v9.5.3).
//
// The personal-insight feed presented as a reel: one insight per full-screen
// panel, vertical scroll-snap (swipe up/down on mobile, arrow keys on desktop),
// a progress rail, and an always-present Cancel (✕) to exit. Finite by design
// (3–5 cards, then an end panel) — anti-doomscroll, per the strategy brief.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { X, ArrowRight, BookOpen, ChevronUp, Sparkles } from 'lucide-react';
import type { FeedCard } from '../../lib/insightsFeed';
import EstimatedTag from '../ui/EstimatedTag';
import { useFocusTrap } from '../../lib/focusTrap';
import { periodLabel } from '../../lib/format';

interface Props {
  cards: FeedCard[];
  startIndex?: number;
  onClose: () => void;
  /** Open an evergreen lesson by id (nudge_to_learn cards). */
  onOpenLearn: (id: string) => void;
}

const toneBg: Record<FeedCard['tone'], string> = {
  neutral: 'from-denim/20 via-bg to-bg',
  positive: 'from-sage/25 via-bg to-bg',
  constructive: 'from-honey/20 via-bg to-bg',
};

export default function ForYouReel({ cards, startIndex = 0, onClose, onOpenLearn }: Props) {
  const navigate = useNavigate();
  const scroller = useRef<HTMLDivElement>(null);
  // v10.133.0 (Q5, FE-UIS-07): Tab stays in the reel, and closing it returns focus to the card that opened it.
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef);
  const [active, setActive] = useState(startIndex);

  // Lock body scroll while the reel owns the screen; restore on unmount.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Jump to the requested start panel once mounted.
  useEffect(() => {
    const el = scroller.current?.children[startIndex] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: 'auto' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Esc cancels; arrows move between panels.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = active + (e.key === 'ArrowDown' ? 1 : -1);
        const el = scroller.current?.children[next] as HTMLElement | undefined;
        el?.scrollIntoView({ behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onClose]);

  // Track which panel is centred for the progress rail.
  function onScroll() {
    const el = scroller.current;
    if (!el) return;
    setActive(Math.round(el.scrollTop / el.clientHeight));
  }

  const total = cards.length + 1; // +1 for the end panel

  // Portalled to <body> — see EvergreenReel.tsx for why: <main> (Layout.tsx)
  // establishes its own stacking context via z-index, trapping any descendant
  // z-index (however high) below true siblings of <main> like MobileTabBar.
  return createPortal(
    <div ref={dialogRef} tabIndex={-1} className="fixed inset-0 z-[200] bg-bg outline-none" role="dialog" aria-label="Your insights" aria-modal="true">
      {/* Cancel — always reachable */}
      <button
        onClick={onClose}
        aria-label="Close insights"
        className="absolute top-4 right-4 z-20 w-11 h-11 rounded-full bg-ink/10 hover:bg-ink/15 text-ink flex items-center justify-center backdrop-blur-sm"
      >
        <X size={20} />
      </button>

      {/* Progress rail */}
      <div className="absolute top-5 left-4 z-20 flex flex-col gap-1.5">
        {Array.from({ length: total }).map((_, i) => (
          <span key={i} className={`w-1 rounded-full transition-all ${i === active ? 'h-5 bg-coral' : 'h-2 bg-ink/15'}`} />
        ))}
      </div>

      <div
        ref={scroller}
        onScroll={onScroll}
        className="h-full overflow-y-auto snap-y snap-mandatory scroll-smooth"
        style={{ scrollbarWidth: 'none' }}
      >
        {cards.map((c, i) => (
          <section key={c.id} className={`h-full w-full snap-start flex flex-col items-center justify-center px-7 text-center bg-gradient-to-b ${toneBg[c.tone]}`}>
            <div className="text-5xl mb-5" aria-hidden>{c.emoji}</div>
            {c.period && <p className="text-body text-ink-dim mb-2">{periodLabel(c.period)}</p>}
            {c.estimated && <EstimatedTag confidence="estimated" title="Projection or unconfirmed inputs. Review the calculation basis." className="mb-3" />}
            <div className="text-headline leading-tight font-medium text-ink max-w-md [overflow-wrap:anywhere]">{c.big}</div>
            <p className="text-lead text-ink-mid mt-4 max-w-sm leading-relaxed">{c.line}</p>
            {c.basis && <p className="text-meta text-ink-dim mt-3 max-w-md leading-relaxed">{c.basis}</p>}

            <div className="flex items-center gap-2.5 mt-7">
              {(c.to || c.learnId) && (
                <button
                  onClick={() => { if (c.learnId) onOpenLearn(c.learnId); else if (c.to) { onClose(); navigate(c.to); } }}
                  className="btn-primary inline-flex items-center gap-1.5"
                >
                  {c.learnId ? <><BookOpen size={16} /> Read the idea</> : <>See the detail <ArrowRight size={16} /></>}
                </button>
              )}
            </div>

            {i === 0 && cards.length > 1 && (
              <div className="absolute bottom-7 flex flex-col items-center text-ink-dim animate-bounce">
                {/* v10.148.1 — the arrow points the way to swipe (it was rotated to point down), and the label reads in
                    the body face, sentence case, like every other label since v10.148.0. */}
                <ChevronUp size={20} aria-hidden data-testid="reel-swipe-hint-arrow" />
                <span className="text-caption font-medium">Swipe up</span>
              </div>
            )}
          </section>
        ))}

        {/* End panel — finite, no infinite scroll */}
        <section className="h-full w-full snap-start flex flex-col items-center justify-center px-7 text-center">
          <span aria-hidden className="well w-[52px] h-[52px] !rounded-r3 inline-flex items-center justify-center text-ink-mid mb-4"><Sparkles size={22} /></span>
          <div className="display-italic text-headline text-ink mb-2">That's your read for now</div>
          <p className="text-lead text-ink-mid max-w-xs mb-6">A short, finite look — not an endless scroll. Come back tomorrow for fresh insights.</p>
          <button onClick={onClose} className="btn-secondary">Done</button>
        </section>
      </div>
    </div>,
    document.body,
  );
}
