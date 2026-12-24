// v10.148.0 (design audit H6) — one date field that SHOWS the household's date format ("Dec 9, 2026",
// "9 Dec 2026" or "2026-12-09", Settings ▸ Date format) instead of the browser's mm/dd/yyyy, where "12/09/2026"
// could be 12 Sep or 9 Dec on a money record.
//
// The native date input is still the control (it carries the label, the value and the platform picker), laid
// transparently over the formatted face so a tap or click opens the picker. Keyboard focus lands on it, and the
// face shows the focus ring (.date-field:focus-within in index.css).
import { CalendarDays } from 'lucide-react';
import type { ReactNode } from 'react';
import { useStore } from '../../store';
import { formatDate, today, addDaysISO } from '../../lib/format';

interface Props {
  value: string;
  onChange: (iso: string) => void;
  /** Accessible name of the control (e.g. "Pick a date", "First payment date"). */
  label: string;
  /** Show the visible label too (above the field). */
  showLabel?: boolean;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  hint?: ReactNode;
  error?: string;
  id?: string;
  className?: string;
}

export default function DateField({
  value, onChange, label, showLabel = false, min, max, disabled, required, placeholder = 'Choose a date', hint, error, id, className = '',
}: Props) {
  const dateFormat = useStore(s => s.profile.dateFormat);
  return (
    <div className={className}>
      {showLabel && <label htmlFor={id} className="ui-label block mb-1.5">{label}</label>}
      <div className={`date-field relative ${disabled ? 'opacity-60' : ''}`}>
        <div aria-hidden
          className={`input h-[44px] py-0 px-3 w-full min-w-0 flex items-center gap-2 num ${value ? 'text-ink' : 'text-ink-dim'}`}
          style={error ? { borderColor: 'hsl(var(--terra))' } : undefined}>
          <CalendarDays aria-hidden size={16} className="text-ink-dim shrink-0" />
          {/* v10.149.0 — "Today" / "Yesterday" in place of the date they are (the full date is the title): a half-width
              field on a phone cannot fit both, and a cut-off date is worse than either. */}
          <span className="truncate" title={value ? formatDate(value, dateFormat) : undefined}>
            {value ? (value === today() ? 'Today' : value === addDaysISO(today(), -1) ? 'Yesterday' : formatDate(value, dateFormat)) : placeholder}
          </span>
        </div>
        <input
          id={id}
          type="date"
          aria-label={label}
          value={value}
          min={min}
          max={max}
          disabled={disabled}
          required={required}
          aria-invalid={error ? true : undefined}
          onChange={e => onChange(e.target.value)}
          onClick={e => { try { (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.(); } catch { /* fault-ok: an older browser opens it on its own */ } }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        />
      </div>
      {(error || hint) && (
        <p role={error ? 'alert' : undefined} className={`text-meta mt-2 leading-relaxed ${error ? 'text-terra' : 'text-ink-mid'}`}>{error || hint}</p>
      )}
    </div>
  );
}
