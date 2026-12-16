// ANDROID (fork-only, 16 Dec 2026) — what the hardware Back button and the back gesture do in the app.
//
// Capacitor's default, with no listener, was `webView.goBack()`: Back changed the page *underneath* an open sheet,
// and on Home it did nothing, so Back never left the app. Android's rule is: close what is on top, then step back,
// then leave from the start screen. This file decides; components/layout/NativeBackHandler.tsx acts.

export const HOME_ROUTE = '/dashboard';

// Everything the app layers over a page. Each one closes on Escape (Radix dialogs and sheets, the notification sheet,
// the account menu, the ⋯ menu, the + menu, the insight reels, the command palette, and full-screen forms, which carry
// role="dialog" + data-form-page). The policy-update sheet is the one that ignores Escape: it must be answered.
export const OVERLAY_SELECTOR = '[role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="menu"]';

export interface BackState {
  /** Pip's panel is open (FloatingTools closes it with its own Back listener). */
  askOpen: boolean;
  /** A sheet, menu, dialog or full-screen form is showing. */
  overlayOpen: boolean;
  /** React Router's history index (window.history.state.idx); 0 = nothing to go back to. */
  historyIndex: number;
  pathname: string;
}

export type BackAction = 'ask' | 'close-overlay' | 'history-back' | 'go-home' | 'leave-app';

export function backAction(s: BackState): BackAction {
  if (s.askOpen) return 'ask';
  if (s.overlayOpen) return 'close-overlay';
  // Home is the start screen: Back there leaves, whatever came before (Android's rule for a bottom-nav app).
  if (s.pathname === HOME_ROUTE) return 'leave-app';
  if (s.historyIndex > 0) return 'history-back';
  return 'go-home';
}

/**
 * Whether the app should take Back itself. When it would only leave the app (Home, nothing open), it hands Back to
 * Android instead, so the system shows its predictive back-to-home preview (enableOnBackInvokedCallback) and moves the
 * app to the background the native way.
 */
export function appHandlesBack(s: Omit<BackState, 'historyIndex'>): boolean {
  return s.askOpen || s.overlayOpen || s.pathname !== HOME_ROUTE;
}

/** A visible overlay is in the document (a closed Radix layer is unmounted; a hidden one has no box). */
export function isOverlayOpen(doc: Document = document): boolean {
  return Array.from(doc.querySelectorAll<HTMLElement>(OVERLAY_SELECTOR)).some(el => el.getClientRects().length > 0);
}

/** Close the top layer the same way the keyboard does: an Escape keydown from the focused element. */
export function pressEscape(doc: Document = document): void {
  const target = (doc.activeElement as HTMLElement | null) ?? doc.body;
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
}

export function historyIndex(): number {
  const idx = (window.history.state as { idx?: unknown } | null)?.idx;
  return typeof idx === 'number' ? idx : 0;
}
