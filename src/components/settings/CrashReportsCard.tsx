import { useState } from 'react';
import { Bug } from 'lucide-react';
import { useStore } from '../../store';
import { crashReportsAvailable, crashReportsOn, setCrashReports } from '../../lib/crashReporting';
import OverlayRow from './OverlayRow';

// Settings ▸ About ▸ "Crash reports" (Android app, builds with Firebase's config only: everywhere else
// crashReportsAvailable() is false and nothing renders). This is the prominent disclosure and the one place
// crash reports are switched on; until then nothing is sent (rule R6, ANDROID-BUILD-RULES.md).
// Drawn with OverlayRow, which matches the page's own SettingRow (line icon, v10.148 type scale).

export default function CrashReportsCard() {
  const toast = useStore(s => s.toast);
  const [on, setOn] = useState(crashReportsOn);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!crashReportsAvailable()) return null;

  async function change(next: boolean) {
    setBusy(true);
    try {
      const done = await setCrashReports(next);
      if (!done) { toast('Could not change crash reports. Try again.', 'warning'); return; }
      setOn(next);
      toast(next ? 'Crash reports are on.' : 'Crash reports are off.', next ? 'success' : 'info');
    } finally { setBusy(false); }
  }

  return (
    <OverlayRow id="crash-reports" icon={<Bug size={14} aria-hidden />} label="Crash reports" value={on ? 'On' : 'Off'}
      open={open} onToggle={() => setOpen(o => !o)}>
      <p>
        If Vyact crashes, it can send a report to Google (Firebase Crashlytics) so the problem can be found and fixed.
      </p>
      <ul className="list-disc pl-5 space-y-1">
        <li>A report holds the technical error, your phone model, the Android and app versions, and a random install ID.</li>
        <li>Vyact does not put your transactions, amounts, names or anything you typed into a report.</li>
        <li>It is off until you turn it on here, and you can turn it off at any time.</li>
        <li>This is only in the Android app.</li>
      </ul>
      <div className="flex items-center gap-2 flex-wrap">
        {on
          ? <button className="btn-secondary" disabled={busy} onClick={() => change(false)}>Turn off</button>
          : <button className="btn-primary" disabled={busy} onClick={() => change(true)}>{busy ? 'Working…' : 'Turn on'}</button>}
      </div>
    </OverlayRow>
  );
}
