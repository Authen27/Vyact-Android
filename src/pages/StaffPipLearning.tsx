// Vyact v10.152.0 — Staff › Pip learning (P1 of the Pip learning design, 11 Dec 2026).
//
// Where Pip makes people work hardest, from the friction signals every turn records (lib/pipSignals): codes only,
// never what anyone typed. One line per kind of question (intent): turns, friction per 100 turns, how often the app
// rather than the model wrote the answer, and the signals behind it. Staff only: admin_pip_friction refuses everyone
// else. Nothing here changes Pip; a person reads it and decides (Pip learnings are human-approved).
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { SIGNAL_LABELS, summariseFriction, type FrictionRow, type PipSignal } from '../lib/pipSignals';

const PERIODS = [4, 8, 12] as const;

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; rows: FrictionRow[] };

export default function StaffPipLearning() {
  const [weeks, setWeeks] = useState<number>(8);
  const [load, setLoad] = useState<Load>({ state: 'loading' });

  useEffect(() => {
    let live = true;
    setLoad({ state: 'loading' });
    void (async () => {
      if (!supabase) { if (live) setLoad({ state: 'error', message: 'This needs the cloud version of Vyact.' }); return; }
      const { data, error } = await supabase.rpc('admin_pip_friction', { p_weeks: weeks });
      if (!live) return;
      if (error) setLoad({ state: 'error', message: /admin|permission|denied/i.test(error.message) ? 'Staff only.' : `Couldn't load the signals. ${error.message}` });
      else setLoad({ state: 'ready', rows: (data ?? []) as FrictionRow[] });
    })();
    return () => { live = false; };
  }, [weeks]);

  const summary = useMemo(() => (load.state === 'ready' ? summariseFriction(load.rows) : []), [load]);
  const totals = useMemo(() => summary.reduce((a, s) => ({ turns: a.turns + s.turns, rough: a.rough + s.frictionTurns }), { turns: 0, rough: 0 }), [summary]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5" data-testid="staff-pip-learning">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-headline font-semibold text-ink">Pip learning</h1>
          <p className="text-small text-ink-mid mt-1 max-w-3xl">
            Where people had to work around Pip: asked again, said it doesn't match, rated it down, or changed a card before
            saving. Codes only, never what anyone typed. Staff only.
          </p>
        </div>
        <div role="group" aria-label="Period" className="flex gap-1">
          {PERIODS.map(w => (
            <button key={w} type="button" aria-pressed={weeks === w} onClick={() => setWeeks(w)}
              className={weeks === w ? 'btn-primary' : 'btn-ghost'}>{w} weeks</button>
          ))}
        </div>
      </header>

      {load.state === 'loading' && <p className="text-small text-ink-mid" role="status">Loading…</p>}
      {load.state === 'error' && <p className="text-small" role="alert" style={{ color: 'var(--crit-text)' }}>{load.message}</p>}

      {load.state === 'ready' && (summary.length === 0 ? (
        <section className="card-raised p-4">
          <p className="text-small text-ink-mid">No Pip turns in the last {weeks} weeks yet. Signals appear here once people ask Pip questions.</p>
        </section>
      ) : (
        <>
          <section className="card-raised p-4" data-testid="pip-learning-totals">
            <h2 className="text-title font-semibold text-ink">
              <span className="num">{totals.turns ? Math.round((1000 * totals.rough) / totals.turns) / 10 : 0}</span> rough turns per 100
              <span className="text-small font-normal text-ink-mid"> ({totals.rough} of {totals.turns} turns, last {weeks} weeks)</span>
            </h2>
          </section>

          <section className="card-raised p-4 space-y-2">
            <h2 className="text-title font-semibold text-ink">By kind of question</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-small" data-testid="pip-learning-table">
                <thead>
                  <tr className="text-left text-ink-dim">
                    <th className="py-1 pr-3 font-medium">Intent</th>
                    <th className="py-1 pr-3 font-medium">Turns</th>
                    <th className="py-1 pr-3 font-medium">Rough per 100</th>
                    <th className="py-1 pr-3 font-medium">Answered by the app</th>
                    <th className="py-1 pr-3 font-medium">What went wrong</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.map(s => (
                    <tr key={s.intent} className="border-t border-line align-top">
                      <td className="py-1.5 pr-3 text-ink num">{s.intent}</td>
                      <td className="py-1.5 pr-3 num">{s.turns}</td>
                      <td className="py-1.5 pr-3 num font-semibold">
                        {s.per100}
                        {s.trend.length > 1 && (
                          <span className="block text-caption font-normal text-ink-dim">{s.trend.map(t => t.per100).join(' → ')}</span>
                        )}
                      </td>
                      <td className="py-1.5 pr-3 num text-ink-mid">{Math.round(s.codeShare * 100)}%</td>
                      <td className="py-1.5 pr-3 text-ink-mid">
                        {s.top.length ? s.top.slice(0, 4).map(t => `${SIGNAL_LABELS[t.code as PipSignal] ?? t.code} (${t.count})`).join(' · ') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-meta text-ink-dim">
              Rough = a turn with any signal except 👍 or a card saved as proposed. The small figures are each week, oldest first.
            </p>
          </section>
        </>
      ))}
    </div>
  );
}
