// v10.149.0 (interaction audit #8) — "Run your home's money together" should feel together: the Dashboard shows
// what the OTHER people in the household added lately, so a partner's entries do not just silently appear.
//
// Rules: entries added by someone other than you (the member whose account added it, else the member it is
// for), in the last 7 days, newest first, at most three. Bills a schedule posted and loan legs are left out: no one
// "added" those. Nothing shows for a one-person household.
import type { Member, Transaction } from '../types';

export interface ActivityItem { txn: Transaction; who: Member; at: string }

const DAY = 86_400_000;

/** The member who is "me" on this device: my account's member, else the one named like my profile, else the first. */
export function myMemberId(members: Member[], profileName: string | undefined, userId: string | undefined): string {
  if (userId) { const mine = members.find(m => m.userId === userId); if (mine) return mine.id; }
  if (profileName) {
    const byName = members.find(m => m.name.trim().toLowerCase() === profileName.trim().toLowerCase());
    if (byName) return byName.id;
  }
  return members[0]?.id ?? '';
}

export function othersActivity(txns: Transaction[], members: Member[], meId: string, now: Date = new Date(), limit = 3): ActivityItem[] {
  if (members.length < 2) return [];
  const byUser = new Map(members.filter(m => m.userId).map(m => [m.userId!, m]));
  const byId = new Map(members.map(m => [m.id, m]));
  const since = now.getTime() - 7 * DAY;
  const out: ActivityItem[] = [];
  for (const t of txns) {
    if (t.recurringScheduleId || t.emiSplit || t.linkedDebtId) continue;
    const who = (t.initiatedBy && byUser.get(t.initiatedBy)) || (t.memberId && byId.get(t.memberId)) || undefined;
    if (!who || who.id === meId) continue;
    const at = t.created_at ?? `${t.date}T12:00:00`;
    const when = new Date(at).getTime();
    if (!Number.isFinite(when) || when < since || when > now.getTime() + DAY) continue;
    out.push({ txn: t, who, at });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
