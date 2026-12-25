// v10.148.0 (motion spec E/H) — a light haptic where the device has one. A haptic is not motion, so reduced motion
// keeps it.
// v10.149.0 (interaction audit #2) — three kinds with one meaning each, matched to importance (Saffer):
//   'tap'      a press that acts (the + button, a swipe past its threshold);
//   'success'  something was saved;
//   'warning'  the form refused (what is missing is said under the field).
// Nothing on scroll, navigation or a plain tap. In the Android app the Capacitor Haptics plugin is used when the
// APK carries it (window.Capacitor.Plugins.Haptics, reached like nativePush), because Android's WebView only
// honours navigator.vibrate with the VIBRATE permission; elsewhere the Vibration API (Chrome on Android). iOS
// Safari and desktops have neither and ignore it. Settings → Appearance → "Vibration" turns it off on this device.

export type HapticKind = 'tap' | 'success' | 'warning';
const KEY = 'vyact_haptics';
const PATTERN: Record<HapticKind, number | number[]> = { tap: 10, success: 14, warning: [18, 50, 18] };

interface HapticsPlugin {
  impact: (o: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>;
  notification: (o: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }) => Promise<void>;
}
function plugin(): HapticsPlugin | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { Capacitor?: { Plugins?: { Haptics?: HapticsPlugin } } }).Capacitor?.Plugins?.Haptics ?? null;
}

/** On unless turned off on this device. */
export function hapticsOn(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
export function setHapticsOn(on: boolean): void {
  try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch { /* fault-ok: storage unavailable; it stays on */ }
}

export function haptic(kind: HapticKind = 'tap'): void {
  if (!hapticsOn()) return;
  try {
    const h = plugin();
    if (h) {
      void (kind === 'tap' ? h.impact({ style: 'LIGHT' }) : h.notification({ type: kind === 'success' ? 'SUCCESS' : 'WARNING' })).catch(() => { /* fault-ok: the plugin refused (no motor, or turned off in the OS); vibration is a nicety */ });
      return;
    }
    (navigator as Navigator & { vibrate?: (p: number | number[]) => boolean }).vibrate?.(PATTERN[kind]);
  } catch { /* fault-ok: no vibration on this device */ }
}

/** The original light tap (kept for its callers). */
export function tapHaptic(): void { haptic('tap'); }
