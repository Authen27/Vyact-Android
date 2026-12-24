import { useEffect, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { useStore } from '../../store';
import { Select } from '../ui/Input';
import OverlayRow from './OverlayRow';
import {
  EXPERIMENTS, QA_BUILD, analyticsInstanceId, experimentsSnapshot, refreshExperiments, setOverride, subscribeExperiments,
} from '../../lib/experiments';

// Settings > About > Experiments: the tester panel for Firebase A/B Testing (Android tester build only,
// VITE_AB_QA=1; renders nothing elsewhere). It answers the three questions a hypothesis check needs:
//   is this phone getting the experiment (values + where each came from), can I see each variant (force one here),
//   and are the goal events arriving (the log, plus the Analytics ID to find this phone in Firebase).
// Testers' results are tagged build_variant=qa, so they can be left out of the real ones.

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function ExperimentsCard() {
  const toast = useStore(s => s.toast);
  const [open, setOpen] = useState(false);
  const [snap, setSnap] = useState(experimentsSnapshot);
  const [busy, setBusy] = useState(false);
  const [instanceId, setInstanceId] = useState<string | null>(null);

  useEffect(() => subscribeExperiments(() => setSnap(experimentsSnapshot())), []);
  useEffect(() => { if (open) void analyticsInstanceId().then(setInstanceId); }, [open]);

  if (!QA_BUILD) return null;

  async function fetchNow() {
    setBusy(true);
    try { await refreshExperiments(); setSnap(experimentsSnapshot()); }
    finally { setBusy(false); }
  }

  async function copyId() {
    if (!instanceId) return;
    try { await navigator.clipboard.writeText(instanceId); toast('Analytics ID copied.', 'success'); }
    catch { toast('Could not copy. Select the ID and copy it.', 'warning'); }
  }

  const status = !snap.available
    ? 'Not in this build (no Firebase config)'
    : snap.lastFetch
      ? `${snap.lastFetch.ok ? 'Fetched' : 'Fetch failed'} at ${time(snap.lastFetch.at)}${snap.lastFetch.error ? ` · ${snap.lastFetch.error}` : ''}`
      : 'Fetching…';

  return (
    <OverlayRow id="experiments" icon={<FlaskConical size={14} aria-hidden />} label="Experiments" value="Tester build"
      open={open} onToggle={() => setOpen(o => !o)}>
      <p>{status}. Values change here as soon as an experiment starts in Firebase.</p>
      <div className="flex items-center gap-2 flex-wrap">
        <button className="btn-secondary" disabled={busy || !snap.available} onClick={() => void fetchNow()}>
          {busy ? 'Fetching…' : 'Fetch now'}
        </button>
      </div>

      {Object.entries(EXPERIMENTS).map(([key, def]) => {
        const v = snap.values[key];
        const forced = snap.overrides[key];
        return (
          <div key={key} className="well p-3 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-body text-ink font-medium break-all">{key}</span>
              <span className="text-meta text-ink-dim whitespace-nowrap">{forced ? `${forced} · forced` : `${v.value} · ${v.source}`}</span>
            </div>
            <p className="text-meta text-ink-dim">{def.what}</p>
            <label className="block">
              <span className="sr-only">Variant for {key}</span>
              <Select value={forced ?? ''} onChange={e => setOverride(key, e.target.value || undefined)}>
                <option value="">Follow Firebase</option>
                {def.values.map(x => <option key={x} value={x}>Force {x}</option>)}
              </Select>
            </label>
          </div>
        );
      })}

      <div className="space-y-1">
        <span className="block text-meta text-ink-dim">Analytics app instance ID (to find this phone in Firebase)</span>
        <div className="flex items-center gap-2">
          <code className="text-meta text-ink break-all flex-1">{instanceId ?? (snap.analytics ? 'Loading…' : 'Not in this build')}</code>
          {instanceId && <button className="btn-secondary" onClick={() => void copyId()}>Copy</button>}
        </div>
      </div>

      <div className="space-y-1">
        <span className="block text-meta text-ink-dim">What this phone sent and saw (newest first)</span>
        {snap.log.length === 0
          ? <p className="text-meta text-ink-dim">Nothing yet. Add an entry or open a page, then look again.</p>
          : (
            <ul className="text-meta text-ink-mid space-y-0.5 max-h-56 overflow-y-auto">
              {snap.log.map((e, i) => (
                <li key={`${e.at}-${i}`}><span className="text-ink-dim">{time(e.at)}</span> · {e.kind} · <span className="text-ink">{e.name}</span>{e.detail ? ` · ${e.detail}` : ''}</li>
              ))}
            </ul>
          )}
      </div>
    </OverlayRow>
  );
}
