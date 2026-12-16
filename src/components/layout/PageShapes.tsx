// v10.148.0 (desktop templates, owner-approved 10 Dec) — the page shapes inside the shared frame (Layout's 1320px
// content edges). Each page picks the shape that matches its job instead of stretching one column across the window.
//
//  · ListDetail — a list with a 340px panel beside it from 1024px up (the panel holds the page's summary: totals,
//    calendar, strategy). The panel comes FIRST in the DOM, so on phones and tablets it sits above the list exactly
//    where the page's summary sat before: the phone layout does not change.
//  · Column — one column up to 720px (forms, Households): labels and values stay close together.
//  · SettingsShape — a sticky section menu beside a 720px column from 1024px up; below that, just the column.
import type { ReactNode } from 'react';

export function ListDetail({ aside, asideLabel, children }: { aside?: ReactNode; asideLabel: string; children: ReactNode }) {
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6 lg:items-start" data-shape="list-detail">
      {aside != null && aside !== false && (
        <aside aria-label={asideLabel} className="min-w-0 lg:order-2 lg:sticky lg:top-[124px]">{aside}</aside>
      )}
      <div className="min-w-0 lg:order-1">{children}</div>
    </div>
  );
}

export function Column({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`max-w-[720px] w-full ${className}`} data-shape="column">{children}</div>;
}

export interface SectionLink { id: string; label: string }

export function SettingsShape({ sections, navLabel, children }: { sections: SectionLink[]; navLabel: string; children: ReactNode }) {
  return (
    <div className="lg:grid lg:grid-cols-[200px_minmax(0,720px)] lg:gap-8 lg:items-start" data-shape="settings">
      <nav aria-label={navLabel} className="hidden lg:block lg:sticky lg:top-[124px]">
        <ul className="space-y-0.5">
          {sections.map(s => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="block rounded-r2 px-3 py-2 text-body text-ink-mid hover:text-ink hover:bg-coral-tint/40 focus-visible:text-ink">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 w-full max-w-[720px]">{children}</div>
    </div>
  );
}
