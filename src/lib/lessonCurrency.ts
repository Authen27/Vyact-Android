// v10.149.0 — the household's currency for lessons, kept apart from lib/evergreen.ts so the app shell can set it
// without pulling the whole lesson library (evergreenCards.json) into the entry chunk (GATE-06).
let current = 'INR';
export function setLessonCurrency(currency: string): void { if (currency) current = currency; }
export function lessonCurrency(): string { return current; }
