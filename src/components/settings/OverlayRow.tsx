import type { ReactNode } from 'react';

// The Android-only Settings cards (crash reports, bank messages, experiments) use this so they look exactly like
// Settings' own rows: upstream's SettingRow (pages/Settings.tsx) is local to that page, so its look is copied here.
// Keep it in step with SettingRow: the v10.148 type scale (text-body / text-meta / text-lead) and a 14px line icon
// in the round well, never an emoji (one icon style for the app itself, v10.148.0).
export default function OverlayRow({ icon, label, value, open, onToggle, children, id }: {
  icon: ReactNode; label: string; value?: string; open: boolean; onToggle: () => void; children: ReactNode; id?: string;
}) {
  return (
    <div id={id}>
      <button
        type="button" onClick={onToggle} aria-expanded={open}
        className="w-full flex items-center gap-3 px-3.5 py-3 text-left border-none cursor-pointer bg-transparent"
      >
        <span
          className="w-7 h-7 rounded-full flex items-center justify-center text-small flex-shrink-0 text-ink-mid"
          style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}
        >
          {icon}
        </span>
        <span className="flex-1 text-body text-ink font-medium truncate">{label}</span>
        {value && <span className="text-meta text-ink-dim whitespace-nowrap truncate max-w-[45%]">{value}</span>}
        <span
          className="text-ink-dim text-lead leading-none flex-shrink-0"
          style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .15s ease' }}
          aria-hidden
        >
          ›
        </span>
      </button>
      {open && <div className="px-3.5 pb-3.5 text-small text-ink-mid leading-relaxed space-y-3">{children}</div>}
    </div>
  );
}
