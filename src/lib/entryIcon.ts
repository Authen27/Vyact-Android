// v10.154.1 (persona review BUG-15) — one icon for an entry or a schedule, so the same schedule looks the same
// in Recurring, the bill calendar and Transactions: a move between accounts 🔄, an investment 📈, else its category's.
import { getCat } from '../constants';

export function entryIcon(type: string | undefined, category: string | undefined): string {
  if (type === 'transfer') return '🔄';
  if (type === 'investment') return '📈';
  return getCat(category ?? '').icon;
}
