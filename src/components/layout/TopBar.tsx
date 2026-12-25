// Aurora top app bar (v10, handoff §6.1) — replaces the left sidebar.
// Sticky glass bar: 3px rail gradient, pip wordmark, sliding section pill
// (Track · Plan · Analyze), Jump-to ⌘K search button, notifications, account.
import { useNavigate, useLocation } from 'react-router-dom';
import { Search, Sparkles } from 'lucide-react';
import Brand from './Brand';
import AccountMenu from './AccountMenu';
import NotificationCenter from './NotificationCenter';
import { useStore } from '../../store';
import { SECTIONS, sectionForPath } from './navModel';

const IS_MAC = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);

export function SectionTabs() {
  const navigate = useNavigate();
  const location = useLocation();
  const section = sectionForPath(location.pathname);
  const idx = Math.max(0, SECTIONS.findIndex(s => s.id === section));
  const known = SECTIONS.some(s => s.id === section);

  return (
    <div
      className="relative inline-flex p-1 rounded-full"
      style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-inset)' }}
      role="tablist" aria-label="Sections"
    >
      {known && (
        <span
          aria-hidden
          className="absolute top-1 bottom-1 rounded-full transition-[left] duration-[260ms] ease-spring"
          style={{
            left: `calc(4px + ${idx} * ((100% - 8px) / ${SECTIONS.length}))`,
            width: `calc((100% - 8px) / ${SECTIONS.length})`,
            background: 'var(--canvas)',
            boxShadow: 'var(--neu-sm)',
          }}
        />
      )}
      {SECTIONS.map(s => {
        const on = s.id === section;
        return (
          <button
            key={s.id}
            role="tab" aria-selected={on}
            onClick={() => navigate(s.routes[0].to)}
            className="relative z-[1] border-none bg-transparent px-4 sm:px-5 py-2 font-display font-semibold text-body whitespace-nowrap cursor-pointer transition-colors"
            style={{ color: on ? 'var(--accent-text)' : 'var(--ff-ink-3)' }}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

export default function TopBar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const openAsk = useStore(s => s.openAsk);
  const askOpen = useStore(s => s.askOpen);

  return (
    /* Board M1 — phones have no fixed top bar; MobileHeader (in Layout) owns
       the mobile chrome, so this whole bar is ≥sm only. */
    <header
      className="hidden sm:block sticky top-0 z-50 border-b border-line"
      // ANDROID-OVERLAY — paddingTop (not just relying on `sticky top-0`) clears the Android status
      // bar in landscape / on a tablet, where this bar (not MobileHeader) renders.
      style={{
        background: 'var(--glass)', backdropFilter: 'var(--blur)', WebkitBackdropFilter: 'var(--blur)',
        paddingTop: 'env(safe-area-inset-top, 0px)',
      }}
    >
      <div aria-hidden className="h-[3px] opacity-85" style={{ background: 'var(--rail)' }} />
      <div className="max-w-[1320px] mx-auto px-4 lg:px-7 py-2.5 flex items-center gap-3 lg:gap-4 flex-wrap">
        <Brand />

        {/* Section tabs — center on wide screens, own row on tablet, hidden
            on phones (the bottom tab bar owns section switching there). */}
        <div className="hidden sm:flex order-3 basis-full justify-center lg:order-none lg:basis-auto lg:flex-none lg:mx-auto">
          <SectionTabs />
        </div>

        <div className="flex items-center gap-2.5 ml-auto">
          <button
            onClick={onOpenPalette}
            aria-label="Search everything in Vyact, or ask Pip"
            className="flex items-center gap-2 h-10 px-3.5 rounded-full border-none cursor-pointer text-ink-dim"
            style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-inset)' }}
          >
            <Search size={16} />
            <span className="hidden md:inline text-small">Search everything…</span>
            <span className="kbd-hint hidden md:inline mono-label px-1.5 py-0.5 rounded-r2" style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>
              {IS_MAC ? '⌘K' : 'Ctrl K'}
            </span>
          </button>
          {/* ✦ Ask chip (handoff §6.1 / Batch A board D1) — opens the Ask Vyact
              drawer. Desktop only; on phones Ask is the far-right tab-bar slot.
              v10.148.0 (Android UX audit #13, option B) — the word is ink like the other controls and only the ✦
              keeps Pip's coral; while Pip is open the chip takes the accent-tinted "selected" look. */}
          <button
            onClick={openAsk}
            aria-label="Ask Pip"
            aria-pressed={askOpen}
            data-testid="ask-chip"
            className="hidden sm:flex items-center gap-1.5 h-10 px-3.5 rounded-full border-none cursor-pointer"
            style={askOpen
              ? { background: 'color-mix(in srgb, var(--accent) 14%, var(--canvas))', boxShadow: 'var(--neu-sm)', color: 'var(--accent-text)' }
              : { background: 'var(--canvas)', boxShadow: 'var(--neu-sm)', color: 'var(--ff-ink-2)' }}
          >
            <Sparkles size={16} style={{ color: 'var(--accent-text)' }} />
            <span className="font-display font-semibold text-small">Ask</span>
          </button>
          <NotificationCenter />
          {/* Aurora 4.0 HDR2 — no household chip: the avatar carries a household badge and its
              menu holds the switcher, as on phones. */}
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
