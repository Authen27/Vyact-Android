// v10.148.2 (interaction audit, finding 1) — delete from a list without asking first, with Undo.
//
// Cooper: don't confirm what can be undone. A list delete hides the item at once and says so with an Undo; the
// delete itself runs when Undo's 8 seconds are up, or as soon as the person leaves the page (lib/undoable.ts
// deferCommit + DeferredFlush). Undo puts the item straight back, and nothing was ever written.
//
// Why hold rather than delete-then-restore: in the cloud a delete is a soft delete, so saving the row again would
// not bring it back reliably. Holding writes nothing until the person has had their chance.
//
// What still asks first (it cannot be undone, or it affects other people): deleting a household, leaving one,
// removing a member, account erasure, deleting a loan with payments, and every delete made from inside a form
// (the form closes by navigating, which would commit the hold at once).
import { useCallback, useState } from 'react';
import { useStore } from '../store';
import { deferCommit } from './undoable';

export function useHeldRemovals() {
  const toast = useStore(s => s.toast);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());

  const show = useCallback((id: string) => setHidden(h => {
    if (!h.has(id)) return h;
    const next = new Set(h); next.delete(id); return next;
  }), []);

  /** Hide `id` now; run `commit` after the Undo window. A failed commit brings the item back and says why. */
  const hold = useCallback((id: string, text: string, commit: () => Promise<unknown>) => {
    setHidden(h => new Set(h).add(id));
    deferCommit(toast, text, async () => {
      try {
        await commit();
      } catch (e) {
        show(id);
        toast(`Could not delete: ${(e as Error).message}`, 'error');
      }
    }, () => show(id));
  }, [toast, show]);

  /** The same for several items at once: one toast, one Undo, one commit. */
  const holdMany = useCallback((ids: string[], text: string, commit: () => Promise<unknown>) => {
    setHidden(h => { const next = new Set(h); for (const id of ids) next.add(id); return next; });
    const showAll = () => setHidden(h => { const next = new Set(h); for (const id of ids) next.delete(id); return next; });
    deferCommit(toast, text, async () => {
      try { await commit(); } catch (e) { showAll(); toast(`Could not delete: ${(e as Error).message}`, 'error'); }
    }, showAll);
  }, [toast]);

  return { hidden, hold, holdMany };
}
