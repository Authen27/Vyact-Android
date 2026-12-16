// Vyact v10.141.0 (owner, 22 Nov 2026) — Settings › Pip's answers: the staff-only Pip transcript switch.
// Shown only to staff (admin_roles). On: each of YOUR Pip turns (question, answer, what you did with its card) is
// kept 30 days for review in the admin console. Off: nothing is kept, and what was kept is deleted.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../store';
import { pipTranscriptStatus, setPipTranscript, type TranscriptStatus } from '../../lib/pipTranscript';

export default function PipTranscriptToggle() {
  const toast = useStore(s => s.toast);
  const [status, setStatus] = useState<TranscriptStatus | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void pipTranscriptStatus().then(s => { if (live) setStatus(s); });
    return () => { live = false; };
  }, []);

  if (!status?.staff) return null;

  async function toggle() {
    if (!status) return;
    setBusy(true);
    try {
      setStatus(await setPipTranscript(!status.on));
      toast(status.on ? 'Pip transcript off — what was kept is deleted' : 'Pip transcript on — kept 30 days', 'success');
    } catch (e) {
      toast(`Not changed: ${(e as Error).message}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 pt-3 border-t border-line" data-testid="pip-transcript">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-body font-semibold text-ink">Keep my Pip transcript (staff)</div>
          <p className="text-meta text-ink-dim mt-0.5">
            Your own questions, Pip's answers and what you did with its cards, kept 30 days for review in the admin
            console. Only staff accounts have this; nobody else's words are ever stored.
          </p>
          <Link to="/staff/pip-eval" className="inline-block mt-1 text-meta font-medium text-accent hover:underline">Run Pip eval (staff) →</Link>
        </div>
        <button type="button" role="switch" aria-checked={status.on} aria-label="Keep my Pip transcript"
          onClick={() => void toggle()} disabled={busy}
          className="flex-shrink-0 w-11 h-6 rounded-full relative transition-colors disabled:opacity-60"
          style={{ background: status.on ? 'var(--accent)' : 'var(--well-bg)', boxShadow: 'var(--well-shadow)' }}>
          <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-[left]" style={{ left: status.on ? '1.375rem' : '0.125rem' }} />
        </button>
      </div>
    </div>
  );
}
