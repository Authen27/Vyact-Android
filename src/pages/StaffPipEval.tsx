// Vyact v10.144.1 (owner, 23 Nov 2026) — Staff › Pip eval.
//
// Runs Pip's question bank (lib/pipEval) against the REAL model, through the staff-only `pip-eval` function:
//   · Understanding — every wording: did the model pick the right intent and the right details?
//   · Answers       — the explain / forecast / plan questions answered end to end on the eval households: does the
//                     wording follow Pip's rules (a figure, assumptions stated, no unasked advice, no product)?
// The facts check (no model) runs in CI on every PR (pipEvalFacts.test.ts) and is shown here too.
// Staff only (admin_roles). The households are made up: no real household's data is ever sent. A development build
// also offers a dry run, where the "model" returns each case's ideal answer, to check the page itself for free.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Play, Square } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { pipTranscriptStatus } from '../lib/pipTranscript';
import type { ModelCall } from '../lib/askVyactLlm';
import { EVAL_CASES, SKILL_LABELS, type EvalCase, type Skill } from '../lib/pipEval/questions';
import { HOUSEHOLD_LABELS } from '../lib/pipEval/households';
import {
  answerCheck, answerItems, factsCheck, scorecard, understandingCheck, understandingItems, understandingSample,
  type CaseResult, type Check, type SkillScore,
} from '../lib/pipEval/score';

const DEV = import.meta.env.DEV;
// v10.144.2: one call at a time, spaced. The first live run (23 Nov) sent four at once and the model provider
// throttled 296 of 460 within ~180 ms. v10.145.2: the provider allows this account 10 calls a minute (Bedrock quota),
// so calls are spaced 6.7 s apart (9 a minute) and a throttled call waits long enough for the minute to pass.
const CONCURRENCY = 1;
const MIN_GAP_MS = 6_700;
const RETRY_DELAYS_MS = [10_000, 20_000, 40_000];
/** Minutes a run of n calls takes at this pace, for the buttons' notes. */
const minutesFor = (calls: number) => Math.ceil((calls * MIN_GAP_MS) / 60_000);
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

interface Run { check: Check; results: CaseResult[]; done: number; total: number; costUsd: number; startedAt: string; finishedAt?: string; dry: boolean }

/** The live transport: Pip's own prompts on the server, the production model, staff only. */
function evalCall(onCost: (usd: number) => void): ModelCall {
  let last = 0;
  const once = async (body: Record<string, unknown>): Promise<string> => {
    if (!supabase) throw new Error('No cloud connection');
    const wait = last + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const { data, error } = await supabase.functions.invoke<{ ok: boolean; text?: string; message?: string; error?: string; costUsd?: number | null }>('pip-eval', { body });
    if (error) {
      // The function's own answer (error code and message), not the client's "non-2xx status".
      const ctx = (error as { context?: Response }).context;
      const detail = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) as { error?: string; message?: string } | null : null;
      throw new Error(detail?.message ? `${detail.error ?? 'error'}: ${detail.message}` : error.message);
    }
    if (!data?.ok || !data.text) throw new Error(data?.message ?? 'no answer');
    if (typeof data.costUsd === 'number') onCost(data.costUsd);
    return data.text;
  };
  return async ({ op, user, offending }) => {
    const body = { op, input: user, ...(offending?.length ? { offending } : {}) };
    for (let attempt = 0; ; attempt++) {
      try {
        return await once(body);
      } catch (err) {
        if (attempt >= RETRY_DELAYS_MS.length) throw err;
        await sleep(RETRY_DELAYS_MS[attempt]);
      }
    }
  };
}

/** The dry run: a "model" that returns each case's ideal classification. Checks the page, costs nothing. */
function dryCall(k: EvalCase): ModelCall {
  return async ({ op }) => (op === 'classify'
    ? JSON.stringify({ id: k.ideal.id, entities: k.ideal.entities ?? {}, confidence: 0.9 })
    : 'Based on your last few months, here is what I found.');
}

async function inPool<T>(items: readonly T[], n: number, stopped: () => boolean, fn: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length && !stopped()) await fn(items[next++]);
  }));
}

export default function StaffPipEval() {
  const [staff, setStaff] = useState<boolean | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [running, setRunning] = useState(false);
  const [onlyFailing, setOnlyFailing] = useState(true);
  const stop = useRef(false);

  useEffect(() => {
    let live = true;
    void pipTranscriptStatus().then(s => { if (live) setStaff(s.staff); });
    return () => { live = false; };
  }, []);

  const counts = useMemo(() => ({
    cases: EVAL_CASES.length,
    gaps: EVAL_CASES.filter(k => k.gap).length,
    wordings: understandingItems().length,
    sample: understandingSample().length,
    answers: answerItems().length,
  }), []);

  async function start(check: Check, dry: boolean, sample = false) {
    stop.current = false;
    setRunning(true);
    const startedAt = new Date().toISOString();
    let cost = 0;
    const live = evalCall(usd => { cost += usd; });
    const results: CaseResult[] = [];
    const push = (r: CaseResult, total: number) => {
      results.push(r);
      setRun({ check, results: [...results], done: results.length, total, costUsd: cost, startedAt, dry });
    };
    try {
      if (check === 'facts') {
        for (const k of EVAL_CASES) { if (stop.current) break; push(await factsCheck(k), EVAL_CASES.length); }
      } else if (check === 'understanding') {
        const items = sample ? understandingSample() : understandingItems();
        setRun({ check, results: [], done: 0, total: items.length, costUsd: 0, startedAt, dry });
        await inPool(items, CONCURRENCY, () => stop.current, async ({ k, wording }) => {
          push(await understandingCheck(k, wording, dry ? dryCall(k) : live), items.length);
        });
      } else {
        const items = answerItems();
        setRun({ check, results: [], done: 0, total: items.length, costUsd: 0, startedAt, dry });
        await inPool(items, CONCURRENCY, () => stop.current, async k => {
          push(await answerCheck(k, dry ? dryCall(k) : live), items.length);
        });
      }
    } finally {
      setRun(r => (r ? { ...r, costUsd: cost, finishedAt: new Date().toISOString() } : r));
      setRunning(false);
    }
  }

  function download() {
    if (!run) return;
    const card = scorecard(run.check, run.results);
    const blob = new Blob([JSON.stringify({ ...run, scorecard: card }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pip-eval-${run.check}-${run.startedAt.slice(0, 16).replace(/[:T]/g, '-')}${run.dry ? '-dry' : ''}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (staff === null && !DEV) return <div className="p-6 text-ink-mid text-body">Checking access…</div>;
  if (!staff && !DEV) return <div className="p-6 text-ink-mid text-body">Pip eval is for staff only.</div>;

  const card = run ? scorecard(run.check, run.results) : [];
  const overall = card.reduce((a, s) => ({ total: a.total + s.total, passed: a.passed + s.passed }), { total: 0, passed: 0 });
  const failing = run ? run.results.filter(r => !r.pass && !r.gap) : [];
  const shown = run ? (onlyFailing ? failing : run.results) : [];
  const samples = run?.check === 'answers' ? run.results.slice(0, 10) : [];

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5" data-testid="staff-pip-eval">
      <header>
        <h1 className="text-headline font-semibold text-ink">Pip eval</h1>
        <p className="text-small text-ink-mid mt-1 max-w-3xl">
          {counts.cases} questions ({counts.gaps} marked GAP), {counts.wordings} wordings, on five made-up households:{' '}
          {Object.values(HOUSEHOLD_LABELS).join(' · ')}. No real household's data is sent. Staff only.
        </p>
      </header>

      <section className="card-raised p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <CheckButton title="Facts" note="No model. Pip's own logic on the ideal reading. Also runs in CI." disabled={running}
            onRun={() => void start('facts', false)} />
          <CheckButton title="Understanding" note={`Quick: every question once (${counts.sample} reads, about ${minutesFor(counts.sample)} minutes). Full: all ${counts.wordings} wordings (about ${minutesFor(counts.wordings)} minutes). A few cents.`} disabled={running || (!staff && !DEV)}
            onRun={() => void start('understanding', false)} onQuick={() => void start('understanding', false, true)} onDry={DEV ? () => void start('understanding', true) : undefined} />
          <CheckButton title="Answers" note={`${counts.answers} questions answered end to end by the real model (about ${minutesFor(counts.answers * 2)} minutes).`} disabled={running || (!staff && !DEV)}
            onRun={() => void start('answers', false)} onDry={DEV ? () => void start('answers', true) : undefined} />
        </div>
        {running && (
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 rounded-full" style={{ background: 'var(--well-bg)' }}>
              <div className="h-2 rounded-full" style={{ width: `${run && run.total ? (run.done / run.total) * 100 : 0}%`, background: 'var(--accent)' }} />
            </div>
            <span className="text-meta text-ink-mid num">{run?.done ?? 0} / {run?.total ?? 0}</span>
            <button type="button" className="btn-ghost" onClick={() => { stop.current = true; }}><Square size={14} aria-hidden /> Stop</button>
          </div>
        )}
      </section>

      {run && (
        <section className="card-raised p-4 space-y-3" data-testid="pip-eval-scorecard">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-title font-semibold text-ink">
              {run.check[0].toUpperCase() + run.check.slice(1)}{run.dry ? ' (dry run)' : ''}:{' '}
              <span className="num">{overall.total ? Math.round((overall.passed / overall.total) * 100) : 0}%</span>
              <span className="text-small font-normal text-ink-mid"> ({overall.passed} of {overall.total}{run.costUsd ? `, $${run.costUsd.toFixed(3)}` : ''})</span>
            </h2>
            <button type="button" className="btn-ghost" onClick={download} disabled={running}><Download size={14} aria-hidden /> Download results</button>
          </div>
          <ScoreTable card={card} />
        </section>
      )}

      {samples.length > 0 && (
        <section className="card-raised p-4 space-y-3">
          <h2 className="text-title font-semibold text-ink">Read these answers</h2>
          <p className="text-meta text-ink-mid">The rules are checked automatically; tone and usefulness need a person. Read these ten.</p>
          {samples.map(r => (
            <div key={r.id} className="border-t border-line pt-2">
              <div className="text-meta text-ink-dim">{r.id} · {HOUSEHOLD_LABELS[r.household as keyof typeof HOUSEHOLD_LABELS]} · {r.wording}</div>
              <p className="text-small text-ink whitespace-pre-wrap mt-1">{r.reply}</p>
              {r.problems.length > 0 && <p className="text-meta mt-1" style={{ color: 'var(--crit-text)' }}>{r.problems.join('; ')}</p>}
            </div>
          ))}
        </section>
      )}

      {run && (
        <section className="card-raised p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-title font-semibold text-ink">{onlyFailing ? `Failing (${failing.length})` : `All (${run.results.length})`}</h2>
            <label className="text-meta text-ink-mid flex items-center gap-1.5">
              <input type="checkbox" checked={onlyFailing} onChange={e => setOnlyFailing(e.target.checked)} /> Failing only
            </label>
          </div>
          <ul className="space-y-1.5">
            {shown.slice(0, 300).map((r, i) => (
              <li key={`${r.id}-${i}`} className="text-small border-t border-line pt-1.5">
                <span className="num text-ink-dim">{r.id}</span>{' '}
                <span className={r.pass ? 'text-ink-mid' : 'text-ink'}>{r.wording}</span>
                {r.gap && <span className="ml-1 text-caption text-ink-dim">(GAP)</span>}
                {!r.pass && <div className="text-meta" style={{ color: 'var(--crit-text)' }}>{r.problems.join('; ')}</div>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function CheckButton({ title, note, disabled, onRun, onQuick, onDry }: { title: string; note: string; disabled: boolean; onRun: () => void; onQuick?: () => void; onDry?: () => void }) {
  return (
    <div className="rounded-r2 p-3" style={{ background: 'var(--well-bg)' }}>
      <div className="text-body font-semibold text-ink">{title}</div>
      <p className="text-meta text-ink-mid mt-0.5 min-h-[32px]">{note}</p>
      <div className="flex gap-2 mt-2">
        {onQuick && <button type="button" className="btn-primary flex-1 disabled:opacity-60" onClick={onQuick} disabled={disabled}><Play size={14} aria-hidden /> Quick</button>}
        <button type="button" className={`${onQuick ? 'btn-ghost' : 'btn-primary flex-1'} disabled:opacity-60`} onClick={onRun} disabled={disabled}><Play size={14} aria-hidden /> {onQuick ? 'Full' : 'Run'}</button>
        {onDry && <button type="button" className="btn-ghost disabled:opacity-60" onClick={onDry} disabled={disabled}>Dry run</button>}
      </div>
    </div>
  );
}

function ScoreTable({ card }: { card: SkillScore[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-small">
        <thead>
          <tr className="text-left text-ink-dim">
            <th className="py-1 pr-3 font-medium">Skill</th><th className="py-1 pr-3 font-medium">Passed</th>
            <th className="py-1 pr-3 font-medium">Rate</th><th className="py-1 pr-3 font-medium">Bar</th>
            <th className="py-1 pr-3 font-medium">Gaps (not counted)</th>
          </tr>
        </thead>
        <tbody>
          {card.map(s => (
            <tr key={s.skill} className="border-t border-line">
              <td className="py-1.5 pr-3 text-ink">{SKILL_LABELS[s.skill as Skill]}</td>
              <td className="py-1.5 pr-3 num">{s.passed} / {s.total}</td>
              <td className="py-1.5 pr-3 num font-semibold" style={{ color: s.ok ? 'var(--good-text)' : 'var(--crit-text)' }}>{Math.round(s.rate * 100)}%</td>
              <td className="py-1.5 pr-3 num text-ink-mid">{Math.round(s.gate * 100)}%</td>
              <td className="py-1.5 pr-3 num text-ink-mid">{s.gaps}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
