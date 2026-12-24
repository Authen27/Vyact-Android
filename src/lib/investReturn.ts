// v10.154.1 (persona review; owner decision 19 Dec 2026) — "Add an investment" from an Invest entry leaves the
// entry form for the asset form. Coming back, the entry returns as it was typed, with the new investment
// selected; an older seed or draft never replaces it. Held in memory only (never stored), for one round trip.

const MAX_AGE_MS = 30 * 60_000;
interface Held<T> { draft: T; assetIds: string[]; at: number }
let held: Held<unknown> | null = null;

/** Keep the entry being typed, and the investments that already exist, before opening the asset form. */
export function holdInvestDraft<T>(draft: T, assetIds: readonly string[]): void {
  held = { draft, assetIds: [...assetIds], at: Date.now() };
}

/** The held entry, if one is waiting and recent. Does not clear it (a dev double render reads it twice). */
export function peekInvestDraft<T>(now = Date.now()): Held<T> | null {
  if (!held) return null;
  if (now - held.at > MAX_AGE_MS) { held = null; return null; }
  return held as Held<T>;
}

/** Clear the held entry once the form has taken it back. */
export function releaseInvestDraft(at: number): void {
  if (held?.at === at) held = null;
}

/** The investment added during the round trip: the newest one that was not there before. */
export function addedInvestment<A extends { id: string }>(assets: readonly A[], before: readonly string[]): A | undefined {
  const fresh = assets.filter(a => !before.includes(a.id));
  return fresh[fresh.length - 1];
}
