import type { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { replayMigrations } from './helpers/replayMigrations';
import { PIP_SIGNALS } from '../pipSignals';

// v10.152.0 — Pip learning P1. Every migration is replayed, then the new functions run as the app would call them:
// a turn is recorded by a member of its household, unknown codes are dropped, later signals merge into the turn's own
// row only, staff read the friction report, nothing else can read the table, and no text column exists.

const UID = {
  owner: '10000000-0000-4000-8000-0000000000a1', member: '10000000-0000-4000-8000-0000000000a2',
  outsider: '10000000-0000-4000-8000-0000000000a4',
} as const;
type Who = keyof typeof UID;
let db: PGlite;
let H1 = '';

async function as<T = Record<string, unknown>>(who: Who, sql: string): Promise<{ rows: T[] } | { error: string }> {
  const claims = JSON.stringify({ sub: UID[who], role: 'authenticated', email: `${who}@vyact.test` }).replace(/'/g, "''");
  await db.exec(`begin; select set_config('request.jwt.claims', '${claims}', true); set local role authenticated;`);
  try {
    const r = await db.query<T>(sql);
    await db.exec('commit');
    return { rows: r.rows };
  } catch (e) {
    await db.exec('rollback');
    return { error: (e as Error).message };
  }
}
const ok = <T,>(r: { rows: T[] } | { error: string }): T[] => { if ('error' in r) throw new Error(r.error); return r.rows; };

beforeAll(async () => {
  ({ db } = await replayMigrations());
  const users = (Object.keys(UID) as Who[]).map((w) => `('${UID[w]}', '${w}@vyact.test', now(), '{"display_name": "${w}"}'::jsonb)`);
  await db.exec(`insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ${users.join(', ')}`);
  H1 = (await db.query<{ id: string }>('select id from households where created_by = $1', [UID.owner])).rows[0].id;
  await db.exec(`update households set type = 'family' where id = '${H1}';
    insert into memberships (household_id, user_id, role, display_name) values ('${H1}', '${UID.member}', 'member', 'member');
    insert into admin_roles (user_id, role) values ('${UID.owner}', 'super') on conflict do nothing;`);
}, 120_000);

afterAll(async () => { await db?.close(); });

describe('pip_turns: codes per turn, never text (v10.152.0)', () => {
  it('UXA152-SQL-001 · a member records a turn; unknown codes are dropped; an outsider cannot record for the household', async () => {
    const r = ok(await as<{ ok: boolean }>('member',
      `select record_pip_turn('${H1}', 't1', 'interpret.lookup', 'ok', 'model', array['mismatch','rephrase','not_a_code'], 3300) as ok`));
    expect(r[0].ok).toBe(true);
    const row = (await db.query<{ signals: string[]; answered_by: string }>(`select signals, answered_by from pip_turns where turn_id = 't1'`)).rows[0];
    expect(row).toEqual({ signals: ['mismatch', 'rephrase'], answered_by: 'model' });
    expect(ok(await as<{ ok: boolean }>('outsider', `select record_pip_turn('${H1}', 't2', 'x', 'ok', 'code', array['clarify'], 1) as ok`))[0].ok).toBe(false);
  });
  it('UXA152-SQL-002 · later signals merge into the person\'s own turn only', async () => {
    expect(ok(await as<{ ok: boolean }>('member', `select add_pip_turn_signals('t1', array['thumbs_down','down_wrong_numbers','rephrase']) as ok`))[0].ok).toBe(true);
    expect(ok(await as<{ ok: boolean }>('owner', `select add_pip_turn_signals('t1', array['thumbs_up']) as ok`))[0].ok).toBe(false);
    const row = (await db.query<{ signals: string[] }>(`select signals from pip_turns where turn_id = 't1'`)).rows[0];
    expect(row.signals).toEqual(['down_wrong_numbers', 'mismatch', 'rephrase', 'thumbs_down']);
  });
  it('UXA152-SQL-003 · nobody reads the table directly; staff read the friction report; others are refused', async () => {
    expect('error' in (await as('member', 'select * from pip_turns'))).toBe(true);
    ok(await as('member', `select record_pip_turn('${H1}', 't3', 'interpret.lookup', 'ok', 'code', array['card_saved'], 900)`));
    const report = ok(await as<{ intent: string; turns: number; friction_turns: number; friction_per_100: string; answered_by_code: number; signals: Record<string, number> }>(
      'owner', 'select * from admin_pip_friction(4)'));
    const lookup = report.find(r => r.intent === 'interpret.lookup')!;
    expect([Number(lookup.turns), Number(lookup.friction_turns), Number(lookup.friction_per_100), Number(lookup.answered_by_code)]).toEqual([2, 1, 50, 1]);
    expect(lookup.signals).toMatchObject({ mismatch: 1, card_saved: 1 });
    expect('error' in (await as('member', 'select * from admin_pip_friction(4)'))).toBe(true);
  });
  it('UXA152-SQL-004 · no column can hold what was asked or answered; old rows go after 180 days', async () => {
    const cols = (await db.query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = 'pip_turns'`)).rows.map(r => r.column_name);
    expect(cols.some(c => /^(question|answer|reply|text|message|content|body|words)$/.test(c))).toBe(false);
    await db.exec(`update pip_turns set created_at = now() - interval '200 days' where turn_id = 't3'`);
    expect((await db.query<{ n: number }>('select purge_old_pip_turns(180) as n')).rows[0].n).toBe(1);
  });
  it('UXA152-SIG-005 · the app\'s codes and the database\'s are the same list', async () => {
    const codes = (await db.query<{ c: string[] }>('select pip_signal_codes() as c')).rows[0].c;
    expect([...codes].sort()).toEqual([...PIP_SIGNALS].sort());
    expect(readFileSync(resolve(__dirname, '../../../../supabase/migrations/20261211120000_pip_turn_signals.sql'), 'utf8'))
      .toContain("v_result := v_result || public.purge_sms_review_items();");
  });
});
