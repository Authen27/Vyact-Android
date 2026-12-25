// v10.148.0 (Part B: lists without clutter) — a day inside a month list. The date is said ONCE, here ("Today · Tue,
// Dec 9"), so the rows under it carry only their own facts (category, account, who added it) and never truncate a
// repeated date. The heading reads the whole date to a screen reader ("Tuesday 9 December 2026"). It is not sticky:
// the month list clips its rows (rounded corners), and a sticky header inside a clipping box is pushed down over the
// first row instead of sticking.
// List option B (owner, 10 Dec) — beside the date only "spent $X", and only when the caller passes it (a day with two
// or more spends). Never a net: a single-row day repeated its row, and a payday net hid the mortgage.
import type { ReactNode } from 'react';
import { dayHeaderLabel, dayFullLabel, fmt } from '../../lib/format';

interface Props {
  date: string;
  /** What the day spent, shown as "spent $X"; omit (or null) for a day with fewer than two spends. */
  spent?: number | null;
  currency: string;
  dateFormat?: 'us' | 'eu' | 'iso';
  /** Future rows from schedules: "planned" beside the date. */
  planned?: boolean;
  children: ReactNode;
}

export default function DayGroup({ date, spent, currency, dateFormat = 'us', planned, children }: Props) {
  return (
    <section data-testid="day-group" data-date={date}>
      <div className="day-header flex items-center gap-2 px-4 py-1.5 border-b border-line"
        style={{ background: 'color-mix(in srgb, var(--sunken) 60%, var(--canvas))' }}>
        <h3 className="text-meta font-semibold text-ink-mid" aria-label={dayFullLabel(date)} data-testid="day-header">
          {dayHeaderLabel(date, dateFormat)}{planned ? <span className="font-normal text-ink-dim"> · planned</span> : null}
        </h3>
        {spent != null && spent > 0 && (
          <span className="ml-auto text-meta text-ink-dim" data-testid="day-spent">
            spent <span className="num">{fmt(spent, currency)}</span>
          </span>
        )}
      </div>
      {children}
    </section>
  );
}
