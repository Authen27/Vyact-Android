// Account menu (Aurora · board M7). The avatar (person, not household) opens
// this menu: a header (avatar + name + email · role), the account routes as
// board `.mrow` cards, the theme segmented control, sync status, and sign out.
// Mobile → a full-width top PullDownSheet (M7). Desktop → the anchored glass
// dropdown (the D-pattern equivalent). Aurora 4.0 (HDR1/HDR2): household
// switching moved here from the header chip — the avatar wears a household badge
// and the menu's first row opens the switcher (HouseholdSheet); the
// "Households" route row still goes to household management.
// v10.133.0 (Track Q5; audit FE-UIS-07): the desktop dropdown keeps focus (useFocusTrap), Escape closes it, and focus
// returns to the avatar; the phone's sheet is a PullDownSheet, which does the same.
import { useEffect, useRef, useState } from 'react';
import { useFocusTrap } from '../../lib/focusTrap';
import { useNavigate, useLocation } from 'react-router-dom';
import { Sun, Moon, Monitor, LogOut, ChevronRight } from 'lucide-react';
import { useStore } from '../../store';
import { signOut as authSignOut } from '../../lib/auth';
import { roleLabel } from '../../lib/permissions';
import { ACCOUNT_ROUTES } from './navModel';
import PullDownSheet from '../ui/PullDownSheet';
import SyncStatusBadge from './SyncStatusBadge';
import HouseholdSheet from './HouseholdSheet';
import { PROFILE_TYPES } from '../../constants';
import { normalizeHouseholdType } from '../../lib/householdTypes';
import type { Theme } from '../../types';

const THEME_MODES: { key: Theme; label: string; icon: typeof Sun }[] = [
  { key: 'warm',   label: 'Light', icon: Sun },
  { key: 'dark',   label: 'Dark',  icon: Moon },
  { key: 'system', label: 'Auto',  icon: Monitor },
];

export default function AccountMenu({ trigger = 'pill' }: { trigger?: 'pill' | 'avatar' }) {
  const [open, setOpen] = useState(false);
  const [hhOpen, setHhOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dropdownRef, open && trigger === 'pill');
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useStore(s => s.theme);
  const setTheme = useStore(s => s.setTheme);
  const households = useStore(s => s.households);
  const currentId = useStore(s => s.currentHouseholdId);
  const cloudEnabled = useStore(s => s.cloudEnabled);
  const session = useStore(s => s.session);
  const profile = useStore(s => s.profile);
  const myRole = useStore(s => s.myRole);
  const active = households.find(h => h.id === currentId);
  const hhType = PROFILE_TYPES[normalizeHouseholdType(active?.type)];

  const displayName = profile.name?.trim() || active?.name || 'My Household';
  const initials = displayName.split(/\s+/).map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  const role = myRole ? roleLabel(myRole) : (!cloudEnabled ? 'Owner' : null);
  const subline = [cloudEnabled ? (session?.user?.email ?? 'Cloud sync') : 'Local-only mode', role]
    .filter(Boolean).join(' · ');

  useEffect(() => {
    const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  // Close after navigating.
  useEffect(() => { setOpen(false); }, [location.pathname]);
  // The desktop dropdown closes on Escape (the phone sheet has its own).
  useEffect(() => {
    if (!open || trigger !== 'pill') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, trigger]);

  const avatar = (size: number, font: number) => (
    <span
      className="rounded-full flex items-center justify-center font-display font-bold flex-shrink-0"
      style={{ width: size, height: size, fontSize: font, background: 'var(--coral-grad)', color: 'var(--accent-ink)' }}
    >
      {initials}
    </span>
  );

  // HDR1/HDR2 — the household badge on the avatar: the active household's type icon.
  const badge = (
    // v10.148.0 (Android UX audit #19) — smaller and further out, so it no longer covers the second initial.
    <span aria-hidden className="absolute -right-[6px] -bottom-[5px] w-[15px] h-[15px] rounded-full flex items-center justify-center text-caption leading-none"
      style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>
      {hhType.icon}
    </span>
  );

  // Full-width segmented control (chips flex-1). Rendered stacked UNDER the
  // "Theme" label so it never overflows the narrow (300px) desktop dropdown —
  // an inline .mrow with three labeled chips did (the "Auto" chip was clipped
  // by the glass panel edge). Works identically in the wider mobile sheet.
  const themeControl = (
    <div className="flex gap-1 p-1 rounded-full w-full" style={{ background: 'var(--sunken)', boxShadow: 'var(--neu-inset)' }}
      role="radiogroup" aria-label="Theme">
      {THEME_MODES.map(m => {
        const on = theme === m.key;
        return (
          <button
            key={m.key}
            onClick={() => setTheme(m.key)}
            role="radio" aria-checked={on}
            className="flex-1 h-8 rounded-full border-none flex items-center justify-center gap-1.5 font-display text-caption font-semibold cursor-pointer"
            style={on
              ? { background: 'var(--canvas)', boxShadow: 'var(--neu-sm)', color: 'var(--accent-text)' }
              : { background: 'transparent', color: 'var(--ff-ink-3)' }}
          >
            <m.icon size={14} /> {m.label}
          </button>
        );
      })}
    </div>
  );

  // Board §.mrow — neu card row: sunken-inset icon tile · label · chevron.
  const Body = (
    <div className="flex flex-col gap-2.5">
      {/* Header — avatar + name + email · role. */}
      <div className="flex items-center gap-3 px-0.5 pt-0.5 pb-1">
        {avatar(46, 16)}
        <div className="flex-1 min-w-0">
          <div className="font-display font-bold text-lead text-ink truncate">{displayName}</div>
          <div className="text-meta text-ink-dim truncate">{subline}</div>
        </div>
      </div>

      {/* HDR1/HDR2 — the household switcher (was the header chip). */}
      {active && (
        <button
          type="button"
          onClick={() => { setOpen(false); setHhOpen(true); }}
          aria-label={`Switch household — ${active.name}`}
          className="flex items-center gap-3 px-3.5 py-3 rounded-r2 border-none cursor-pointer text-left"
          style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}
        >
          <span className="w-[34px] h-[34px] rounded-r2 flex items-center justify-center flex-shrink-0 text-lead"
            style={{ background: 'var(--well-bg)', boxShadow: 'var(--well-shadow)', border: '1px solid var(--well-border)' }} aria-hidden>
            {hhType.icon}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-semibold text-body text-ink truncate">{active.name}</span>
            <span className="block text-meta text-ink-dim">{hhType.label} household</span>
          </span>
          <span className="text-small font-medium flex-shrink-0" style={{ color: 'var(--accent-text)' }}>Switch</span>
        </button>
      )}

      {ACCOUNT_ROUTES.map(r => (
        <button
          key={r.to}
          type="button"
          onClick={() => { setOpen(false); navigate(r.to); }}
          className="flex items-center gap-3 px-3.5 py-3 rounded-r2 border-none cursor-pointer text-left"
          style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}
        >
          <span className="w-[34px] h-[34px] rounded-r2 flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--well-bg)', boxShadow: 'var(--well-shadow)', border: '1px solid var(--well-border)' }}>
            <r.icon size={16} className="text-ink-mid" />
          </span>
          <span className="flex-1 font-semibold text-body text-ink">{r.label}</span>
          <ChevronRight size={16} className="text-ink-dim flex-shrink-0" />
        </button>
      ))}

      {/* Theme row (board §.mrow) — label on top, the segmented control
          stacked full-width below it so three labeled chips fit at any
          container width (the desktop dropdown is only 300px). */}
      <div className="flex flex-col gap-2.5 px-3.5 py-2.5 rounded-r2"
        style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>
        <div className="flex items-center gap-3">
          <span className="w-[34px] h-[34px] rounded-r2 flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--well-bg)', boxShadow: 'var(--well-shadow)', border: '1px solid var(--well-border)' }}>
            <Moon size={16} className="text-ink-mid" />
          </span>
          <span className="flex-1 font-semibold text-body text-ink">Theme</span>
        </div>
        {themeControl}
      </div>

      {/* Sync status. */}
      <div className="flex items-center justify-between gap-2 px-1 pt-0.5 font-mono text-caption tracking-wider uppercase text-ink-dim">
        <span className="truncate min-w-0">{cloudEnabled ? 'Cloud sync' : 'Local-only mode'}</span>
        <span className="flex-shrink-0"><SyncStatusBadge /></span>
      </div>

      {/* Sign out — crit color (board M7). */}
      {cloudEnabled && session && (
        <button
          onClick={async () => {
            // Aurora 4.0 CF19 — nothing is lost, so no question: sign out at once.
            try { await authSignOut(); } catch { /* fault-ok: the auth listener clears the session either way */ }
          }}
          title={session.user?.email || ''}
          className="w-full flex items-center justify-center gap-1.5 mt-0.5 py-2.5 font-mono text-caption tracking-[0.15em] uppercase cursor-pointer border-none bg-transparent"
          style={{ color: 'var(--crit-text)' }}
        >
          <LogOut size={14} /> Sign out
        </button>
      )}
    </div>
  );

  const triggerBtn = trigger === 'avatar' ? (
    <button
      onClick={() => setOpen(o => !o)}
      aria-label="Account menu" aria-expanded={open}
      className="relative w-[34px] h-[34px] rounded-full border-none cursor-pointer flex items-center justify-center font-display font-bold text-meta flex-shrink-0"
      style={{ background: 'var(--coral-grad)', color: 'var(--accent-ink)' }}
    >
      {initials}
      {active && badge}
    </button>
  ) : (
    <button
      onClick={() => setOpen(o => !o)}
      aria-label="Account menu" aria-expanded={open}
      className="flex items-center h-10 px-1.5 rounded-full border-none cursor-pointer"
      style={{ background: 'var(--canvas)', boxShadow: open ? 'var(--neu-inset)' : 'var(--neu-sm)' }}
    >
      <span className="relative w-[30px] h-[30px] rounded-full flex items-center justify-center font-display font-bold text-caption"
        style={{ background: 'var(--coral-grad)', color: 'var(--accent-ink)' }}>
        {initials}
        {active && badge}
      </span>
    </button>
  );

  // Mobile (avatar trigger) → M7 full-width pull-down sheet.
  if (trigger === 'avatar') {
    return (
      <>
        {triggerBtn}
        <PullDownSheet
          open={open}
          onClose={() => setOpen(false)}
          ariaLabel="Account menu"
          header={<div className="pt-6 pb-1" />}
        >
          {Body}
        </PullDownSheet>
        <HouseholdSheet open={hhOpen} onClose={() => setHhOpen(false)} />
      </>
    );
  }

  // Desktop (pill trigger) → anchored glass dropdown.
  return (
    <div ref={ref} className="relative">
      {triggerBtn}
      {open && (
        <div ref={dropdownRef} tabIndex={-1} role="dialog" aria-label="Account menu"
          className="glass-panel absolute right-0 top-[calc(100%+10px)] w-[300px] rounded-r3 p-3 z-[60] outline-none">
          {Body}
        </div>
      )}
      <HouseholdSheet open={hhOpen} onClose={() => setHhOpen(false)} />
    </div>
  );
}
