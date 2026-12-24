// v10.148.0 (design audit H3) — one validation pattern for every form, the transaction form's:
//   · Save is always enabled (never a disabled button with no reason);
//   · pressing it shows what is missing UNDER the field (Field's `error`), never before the person has typed;
//   · focus moves to the first field that needs attention.
// Field (components/ui/Input.tsx) marks its control aria-invalid when it has an error, so "the first field
// that needs attention" is simply the first aria-invalid control on the form page, in reading order.

export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

/** True when there is nothing to fix. */
export const noErrors = (errors: FieldErrors): boolean => Object.values(errors).every(v => !v);

/** After the errors render, focus the first control marked aria-invalid (or `fallbackSelector`). */
export function focusFirstInvalid(fallbackSelector?: string): void {
  if (typeof window === 'undefined') return;
  requestAnimationFrame(() => {
    const scope = document.querySelector('[data-form-page]') ?? document;
    const el = (scope.querySelector('[aria-invalid="true"]')
      ?? (fallbackSelector ? scope.querySelector(fallbackSelector) : null)) as HTMLElement | null;
    el?.focus();
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  });
}

/** Drop one field's error as soon as the person edits it. */
export function clearError<K extends string>(errors: FieldErrors<K>, key: K): FieldErrors<K> {
  if (!errors[key]) return errors;
  const next = { ...errors };
  delete next[key];
  return next;
}
