import { useId } from 'react';
// Aurora amount field (v10.1, forms doctrine; keypad removed v10.5.4 — the
// OS's own number keyboard covers typing fine, so the bespoke in-sheet keypad
// was just an extra tap away from a control the device already provides).
// Operates on a decimal STRING so partial entry ("46.") round-trips cleanly;
// the parent parses to a number on save.

/** Strip a free-typed/pasted string down to a valid decimal: digits, at most
 *  one dot, max 2 decimal places. W8a (audit FE-UIC-10): commas are kept as typed — a decimal
 *  comma ("12,50") or grouping ("1,50,000") — and read by lib/amountInput.ts `parseAmount` on save;
 *  stripping them here turned "12,50" into 1250. */
export function sanitizeAmount(raw: string): string {
  let out = raw.replace(/[^0-9.,]/g, '');
  const firstDot = out.indexOf('.');
  if (firstDot !== -1) {
    out = out.slice(0, firstDot + 1) + out.slice(firstDot + 1).replace(/\./g, '');
  }
  const dot = out.indexOf('.');
  if (dot !== -1 && out.length - dot > 3) out = out.slice(0, dot + 3);
  return out;
}

/** Big mono editable amount input with currency prefix (board §.amount —
 *  38px mobile / 40px desktop, 24px muted currency, bare on the sheet).
 *  v10.35.0 — no longer auto-focuses. A programmatic focus on a real mobile
 *  input pops the OS keyboard immediately on open, and Chrome's own
 *  autofill-candidate outline showed up around it uninvited; the field is
 *  the first, largest control on the page and still an obvious first tap. */
export function AmountField({ value, currencySymbol = '$', onChange, error, ariaLabel = 'Amount' }: {
  value: string; currencySymbol?: string; onChange: (v: string) => void;
  /** v10.147.0 (UX audit D) — shown under the amount, tied to it for screen readers. */
  error?: string;
  /** v10.153.0 — the field's accessible name, when a form has more than one amount. */
  ariaLabel?: string;
}) {
  const errorId = useId();
  // v10.147.0 (UX audit G): the input is as wide as its figure, so the symbol sits beside it ("$ 0" had a gap).
  const chars = Math.min(12, Math.max(1, (value || '0').length));
  return (
    <div className="py-1">
      <div className="flex items-baseline justify-center gap-1">
        <span className="text-headline font-medium text-ink-dim">{currencySymbol}</span>
        <input
          type="text" inputMode="decimal" autoComplete="off" placeholder="0"
          aria-label={ariaLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="num font-bold text-display sm:text-display leading-none tracking-tight text-ink bg-transparent border-none outline-none text-left"
          style={{ width: `${chars + 0.6}ch` }}
          value={value}
          onChange={e => onChange(sanitizeAmount(e.target.value))}
        />
      </div>
      {error && <p id={errorId} className="text-center text-meta mt-1" style={{ color: 'var(--crit-text)' }}>{error}</p>}
    </div>
  );
}
