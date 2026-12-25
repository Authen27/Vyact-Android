// v10.148.0 (design audit H2) — the ONE footer every entity form uses, so no form has to be learned anew:
//   [Cancel] [secondary?] [primary: verb + object]   — e.g. "Add budget" on a new one, "Save changes" on an edit
//   Delete                                            — a quiet link under the row, on an edit only
//   note                                              — one plain sentence above the row (never upper-case mono)
// The primary is never disabled to say "not ready": it validates on press and the form shows what is missing
// under the field (H3). It is disabled only while a save is in flight.
import type { ReactNode } from 'react';

interface Action { label: string; onClick: () => void }

interface Props {
  onCancel: () => void;
  primary: Action;
  /** e.g. "Add and start another". */
  secondary?: Action;
  /** e.g. Delete on an edit — a quiet link under the row. */
  destructive?: Action;
  /** A short sentence above the buttons ("Anything you don't allocate stays flexible."). */
  note?: ReactNode;
  saving?: boolean;
}

export default function FormFooter({ onCancel, primary, secondary, destructive, note, saving = false }: Props) {
  return (
    <div data-testid="form-footer">
      {note && <p className="text-small text-ink-mid mb-2.5 leading-snug">{note}</p>}
      {/* v10.149.0 (audit #13, WCAG 1.4.10) — one row at normal text sizes; at large sizes the buttons wrap instead of
          pushing the primary off the screen (each keeps a rem-based minimum, so it grows with the text). */}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onCancel} className="btn-ghost min-h-[48px] px-4 flex-grow-0">Cancel</button>
        {secondary && (
          <button type="button" onClick={secondary.onClick} disabled={saving}
            className="btn-secondary flex-1 basis-[6.5rem] min-h-[48px] disabled:opacity-60">
            {secondary.label}
          </button>
        )}
        <button type="button" onClick={primary.onClick} disabled={saving} aria-busy={saving || undefined}
          className="btn-primary flex-1 basis-[6.5rem] min-h-[48px] disabled:opacity-60 save-press">
          {saving ? 'Saving…' : primary.label}
        </button>
      </div>
      {destructive && (
        <div className="text-center mt-1.5">
          <button type="button" onClick={destructive.onClick} className="ui-action text-terra hover:underline min-h-[44px] px-3">
            {destructive.label}
          </button>
        </div>
      )}
    </div>
  );
}
