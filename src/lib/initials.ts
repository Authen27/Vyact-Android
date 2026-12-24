// v10.154.1 (persona review; owner decision 19 Dec 2026) — one helper for avatar initials and member names.
// Four copies kept symbols ("Emma & Daan" → "E&") and showed "?" for a nameless member.

/** Up to two initials from letters and digits only: "Emma & Daan" → "ED", "ravi" → "RA". Never "?". */
export function initialsOf(name: string | null | undefined, fallback = '•'): string {
  const words = String(name ?? '').split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (words.length === 0) return fallback;
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** A member's name as people read it: their name, else the name part of their email, else "A new member". */
export function memberDisplayName(name: string | null | undefined, email?: string | null): string {
  const n = String(name ?? '').trim();
  if (n && !n.includes('@')) return n;
  const address = n.includes('@') ? n : String(email ?? '').trim();
  const local = address.split('@')[0]?.replace(/[._-]+/g, ' ').replace(/\d+$/, '').trim() ?? '';
  if (local) return local.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  return 'A new member';
}
