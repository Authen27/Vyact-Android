import { describe, it, expect } from 'vitest';
import { appHandlesBack, backAction, isOverlayOpen, pressEscape, HOME_ROUTE } from '../nativeBack';

const base = { askOpen: false, overlayOpen: false, historyIndex: 0, pathname: HOME_ROUTE };

describe('Android Back (fork)', () => {
  it('BK-001 closes what is on top before anything else', () => {
    expect(backAction({ ...base, askOpen: true, overlayOpen: true, historyIndex: 3 })).toBe('ask');
    expect(backAction({ ...base, overlayOpen: true, historyIndex: 3, pathname: '/budgets' })).toBe('close-overlay');
  });

  it('BK-002 steps back through history, then Home, then leaves from Home', () => {
    expect(backAction({ ...base, historyIndex: 2, pathname: '/budgets' })).toBe('history-back');
    expect(backAction({ ...base, pathname: '/budgets' })).toBe('go-home');
    expect(backAction(base)).toBe('leave-app');
    expect(backAction({ ...base, historyIndex: 4 })).toBe('leave-app'); // Home is the start screen
  });

  it('BK-003 hands Back to Android only on Home with nothing open (predictive back-to-home)', () => {
    expect(appHandlesBack({ askOpen: false, overlayOpen: false, pathname: HOME_ROUTE })).toBe(false);
    expect(appHandlesBack({ askOpen: true, overlayOpen: false, pathname: HOME_ROUTE })).toBe(true);
    expect(appHandlesBack({ askOpen: false, overlayOpen: true, pathname: HOME_ROUTE })).toBe(true);
    expect(appHandlesBack({ askOpen: false, overlayOpen: false, pathname: '/transactions' })).toBe(true);
  });

  // The project's tests run in Node (no DOM), so the two DOM helpers get a stand-in document.
  it('BK-004 counts only overlays that are showing', () => {
    const el = (boxes: number) => ({ getClientRects: () => ({ length: boxes }) });
    const doc = (els: unknown[]) => ({ querySelectorAll: () => els }) as unknown as Document;
    expect(isOverlayOpen(doc([]))).toBe(false);
    expect(isOverlayOpen(doc([el(0)]))).toBe(false); // mounted but hidden
    expect(isOverlayOpen(doc([el(0), el(1)]))).toBe(true);
  });

  it('BK-005 closes the top layer with the same Escape the keyboard sends', () => {
    const g = globalThis as { KeyboardEvent?: unknown };
    const had = g.KeyboardEvent;
    g.KeyboardEvent = class extends Event {
      key: string;
      constructor(type: string, init: { key: string } & EventInit) { super(type, init); this.key = init.key; }
    };
    try {
      const seen: { type: string; key: string; bubbles: boolean }[] = [];
      const focused = { dispatchEvent: (e: Event & { key: string }) => { seen.push({ type: e.type, key: e.key, bubbles: e.bubbles }); return true; } };
      pressEscape({ activeElement: focused, body: null } as unknown as Document);
      expect(seen).toEqual([{ type: 'keydown', key: 'Escape', bubbles: true }]);
    } finally {
      g.KeyboardEvent = had;
    }
  });
});
