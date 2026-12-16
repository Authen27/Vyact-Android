// Vyact v10.145.0 (Pip eval, 23 Nov 2026) — what a Pip answer must say, checked the same way by Pip itself
// (askVyactBackend: a forecast that leaves out its basis gets it added) and by the eval (pipEval/score.ts).
// The first live eval found a forecast for a household with 12 days of entries that never said so, and an
// affordability answer that never said what it assumed: a prompt rule alone does not guarantee either.

/** The answer says what it rests on or assumes. */
export const STATES_ASSUMPTIONS = /\b(assum\w*|based on|if (your|you|spending|income|nothing)|usual(ly)?|average|\d+ (completed )?months?|so far|history|after (your )?card|at (your|this) (rate|pace))\b/i;

/** The answer says the history is too short to rely on. */
export const STATES_THIN_HISTORY = /\b(not enough|too (little|short|new)|only (\d+|a few|twelve) days|enough history|few (days|weeks)|just (started|begun)|more (history|data|months)|limited (history|data)|less than a (full )?month|rough guide)\b/i;

/** The sentences of an answer, split after . or ? followed by a space. */
export const sentencesOf = (text: string): string[] => text.split(/(?<=[.?])\s+/).map(s => s.trim()).filter(Boolean);

/** At most `n` sentences of an answer, in order (the direct answer comes first, by the phrasing rules). */
export function firstSentences(text: string, n: number): string {
  const s = sentencesOf(text);
  return s.length <= n ? text : s.slice(0, n).join(' ');
}
