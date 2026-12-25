// Mobile bottom tab bar (Aurora v10.1.1, Batch A board M1/M7).
// Five slots: Track · Plan · [ + ] · Analyze · ✦ Ask. The primary "+" add
// action sits dead-center and Ask is the far-right slot — both are actions,
// not routes. "Home" now lives on the header pip and "Profile" on the header
// avatar (account menu), so they are no longer tabs here. Secondary routes are
// reached via the SubNav pill scroller inside each section.
import { useNavigate, useLocation } from 'react-router-dom';
import { tapHaptic } from '../../lib/haptics';
import { ArrowLeftRight, Wallet, BarChart3, Sparkles, Plus } from 'lucide-react';
import { useStore } from '../../store';
import { SECTIONS, sectionForPath } from './navModel';

/** A section's landing page: its first route in the nav model. That's the
 *  same target the desktop TopBar tab opens (`s.routes[0].to`), so the two
 *  can't drift. v10.52.0: Analyze was hard-coded to /reports here while
 *  desktop opened /networth. */
function landingFor(id: string): string {
  const s = SECTIONS.find(x => x.id === id);
  if (!s) throw new Error(`navModel has no section "${id}"`);
  return s.routes[0].to;
}

const SECTION_TABS = [
  { id: 'track',   label: 'Track',   to: landingFor('track'),   icon: ArrowLeftRight },
  { id: 'plan',    label: 'Plan',    to: landingFor('plan'),    icon: Wallet },
  { id: 'analyze', label: 'Analyze', to: landingFor('analyze'), icon: BarChart3 },
] as const;

export default function MobileTabBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const openAddTxn = useStore(s => s.openAddTxn);
  const openAsk = useStore(s => s.openAsk);
  const section = sectionForPath(location.pathname);
  // v10.148.0 (Pip review) — on Pip the + sits level with the bar: lifted, it covered the composer's disclaimer
  // beside Send, and Pip's own composer is where an entry starts there.
  const onPip = location.pathname.startsWith('/chat');
  // v10.148.0 (Ask, option B) — Ask is "selected" only while Pip is open (the drawer or the Pip page); then it takes
  // the same pill as any selected tab and the section tab under it steps back.
  const askOpen = useStore(s => s.askOpen);
  const askOn = askOpen || onPip;

  const tabCls = 'flex flex-col items-center justify-center gap-0.5 min-w-[52px] min-h-[48px] px-1.5 py-1 rounded-r2 border-none bg-transparent cursor-pointer transition-colors';

  return (
    <nav
      aria-label="Primary"
      className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-line"
      style={{
        background: 'var(--glass-strong)',
        backdropFilter: 'var(--blur)',
        WebkitBackdropFilter: 'var(--blur)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="flex items-end justify-around px-1 py-1.5">
        {/* Track */}
        <TabButton tab={SECTION_TABS[0]} on={!askOn && section === 'track'} onClick={() => navigate(SECTION_TABS[0].to)} className={tabCls} />
        {/* Plan */}
        <TabButton tab={SECTION_TABS[1]} on={!askOn && section === 'plan'} onClick={() => navigate(SECTION_TABS[1].to)} className={tabCls} />

        {/* + Add (dead center, primary — board M1 .add-circle: 54px, lifted,
            coral glow) */}
        <button
          type="button"
          onClick={() => { tapHaptic(); openAddTxn(); }}
          aria-label="Add transaction"
          className={`flex items-center justify-center ${onPip ? 'w-[44px] h-[44px]' : 'w-[54px] h-[54px]'} rounded-full border-none cursor-pointer transition-[filter,transform] active:brightness-90 tab-plus-press`}
          style={{
            background: 'var(--accent)',
            color: 'var(--accent-ink)',
            transform: onPip ? 'none' : 'translateY(-16px)',
            boxShadow: '0 8px 22px color-mix(in srgb, var(--accent) 30%, transparent), var(--neu-sm)',
          }}
        >
          <Plus className="icon-strong" size={22} />
        </button>

        {/* Analyze */}
        <TabButton tab={SECTION_TABS[2]} on={!askOn && section === 'analyze'} onClick={() => navigate(SECTION_TABS[2].to)} className={tabCls} />

        {/* ✦ Ask — v10.148.0 (Android UX audit #13, option B): at rest the word is neutral like every tab and only the
            ✦ keeps Pip's coral, so Ask stands out without looking selected; open, it takes the selected pill. */}
        <button type="button" onClick={openAsk} aria-label="Ask Pip" aria-current={askOn ? 'page' : undefined} className={tabCls} data-testid="tab-ask"
          style={askOn
            ? { color: 'var(--accent-text)', background: 'color-mix(in srgb, var(--accent) 10%, transparent)' }
            : { color: 'var(--ff-ink-3)' }}>
          <Sparkles size={20} style={{ color: 'var(--accent-text)' }} />
          <span className="font-display text-[min(0.6875rem,13px)] font-semibold">Ask</span>
        </button>
      </div>
    </nav>
  );
}

function TabButton({ tab, on, onClick, className }: {
  tab: { label: string; icon: typeof ArrowLeftRight };
  on: boolean;
  onClick: () => void;
  className: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={on ? 'page' : undefined}
      className={className}
      /* Board §.m-tab.on — the active tab sits on an accent-tinted pill, not
         just a recolored icon. */
      style={on
        ? { color: 'var(--accent-text)', background: 'color-mix(in srgb, var(--accent) 10%, transparent)' }
        : { color: 'var(--ff-ink-3)' }}
    >
      <tab.icon size={20} />
      <span className="font-display text-[min(0.6875rem,13px)] font-semibold">{tab.label}</span>
    </button>
  );
}
