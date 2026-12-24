// v10.148.0 (Part B) — who added an entry, as an 18 px initial instead of a name that truncated ("· S…"). The full
// name is its accessible name and tooltip.
export default function InitialAvatar({ name, testId }: { name: string; testId?: string }) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  return (
    <span role="img" aria-label={`Added by ${name}`} title={`Added by ${name}`} data-testid={testId}
      className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full text-caption font-semibold flex-shrink-0 align-middle"
      style={{ background: 'color-mix(in srgb, hsl(var(--denim)) 22%, var(--canvas))', color: 'var(--info-text)' }}>
      {initial}
    </span>
  );
}
