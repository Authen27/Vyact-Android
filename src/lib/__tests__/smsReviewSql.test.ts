import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { replayMigrations } from './helpers/replayMigrations';

// v10.146.0 — bank messages from the Android app, finished on WhatsApp. Every migration is replayed (the real
// schema, triggers and checks), then the new functions run as the app and as the webhook would call them.
//   register_sms_device / revoke_sms_device — a phone's key, by the person, in the app.
//   sms_review_save — the ONLY writer of a transaction from an item: every field confirmed, account by id,
//                     claim-first on the WhatsApp message that said YES, the note included, the household's day.
//   purge_sms_review_items / the membership trigger — nothing is kept past its time or its person.

const UID = {
  owner: '10000000-0000-4000-8000-0000000000a1', member: '10000000-0000-4000-8000-0000000000a2',
  viewer: '10000000-0000-4000-8000-0000000000a3', outsider: '10000000-0000-4000-8000-0000000000a4',
} as const;
type Who = keyof typeof UID;
const BANK = '40000000-0000-4000-8000-0000000000b1';
const CARD = '40000000-0000-4000-8000-0000000000b2';
const FOREIGN = '40000000-0000-4000-8000-0000000000b3';
const DEVICE = '50000000-0000-4000-8000-0000000000c1';
const VIEWER_DEVICE = '50000000-0000-4000-8000-0000000000c2';

let db: PGlite;
let H1 = '';
let H2 = '';
let n = 0;

async function as<T = Record<string, unknown>>(who: Who, sql: string): Promise<{ rows: T[] } | { error: string; code: string }> {
  const claims = JSON.stringify({ sub: UID[who], role: 'authenticated', email: `${who}@vyact.test` }).replace(/'/g, "''");
  await db.exec(`begin; select set_config('request.jwt.claims', '${claims}', true); set local role authenticated;`);
  try {
    const r = await db.query<T>(sql);
    await db.exec('commit');
    return { rows: r.rows };
  } catch (e) {
    await db.exec('rollback');
    return { error: (e as Error).message, code: (e as { code?: string }).code ?? '?' };
  }
}

/** An item as the phone would upload it, with the answers given so far. */
async function item(fields: Record<string, string | number | null> = {}): Promise<string> {
  n += 1;
  const row = {
    device_id: DEVICE, profile_id: UID.member, household_id: H1, client_id: `c${n}`,
    detected_at: '2026-11-02T20:00:00Z', direction: 'debit', amount: 450, currency: 'INR', merchant: 'SWIGGY',
    category: 'food_dining', account_id: BANK, payment_mode: 'upi', note: 'dinner with Priya', ...fields,
  };
  const cols = Object.keys(row);
  const r = await db.query<{ id: string }>(
    `insert into sms_review_items (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
    Object.values(row),
  );
  return r.rows[0].id;
}

async function save(itemId: string, profile: string = UID.member, message = `wamid.${(n += 1)}`): Promise<Record<string, unknown>> {
  const r = await db.query<{ r: Record<string, unknown> }>('select sms_review_save($1, $2, $3) as r', [profile, itemId, message]);
  return r.rows[0].r;
}

beforeAll(async () => {
  ({ db } = await replayMigrations());
  const users = (Object.keys(UID) as Who[]).map((w) => `('${UID[w]}', '${w}@vyact.test', now(), '{"display_name": "${w}"}'::jsonb)`);
  await db.exec(`insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ${users.join(', ')}`);
  H1 = (await db.query<{ id: string }>('select id from households where created_by = $1', [UID.owner])).rows[0].id;
  H2 = (await db.query<{ id: string }>('select id from households where created_by = $1', [UID.outsider])).rows[0].id;
  await db.exec(`
    update households set type = 'family', base_currency = 'INR', timezone = 'Asia/Kolkata' where id in ('${H1}', '${H2}');
    insert into memberships (household_id, user_id, role, display_name) values
      ('${H1}', '${UID.member}', 'member', 'member'), ('${H1}', '${UID.viewer}', 'viewer', 'viewer');
    insert into accounts (id, household_id, kind, name, currency, payment_modes) values
      ('${BANK}', '${H1}', 'bank', 'HDFC ··1234', 'INR', array['upi','debit_card']),
      ('${CARD}', '${H1}', 'credit_card', 'Amex ··9876', 'INR', array['swipe','online']),
      ('${FOREIGN}', '${H2}', 'bank', 'Theirs', 'INR', array['upi']);
    insert into sms_devices (id, profile_id, household_id, key_hash) values
      ('${DEVICE}', '${UID.member}', '${H1}', '${'a'.repeat(64)}'),
      ('${VIEWER_DEVICE}', '${UID.viewer}', '${H1}', '${'b'.repeat(64)}');
  `);
}, 120_000);

afterAll(async () => { await db?.close(); });

describe('a phone is registered by its person (v10.146.0)', () => {
  it('SMS-SQL-001 · a member gets a key once; only its SHA-256 is kept', async () => {
    const r = await as<{ r: { key: string; device_id: string } }>('member', `select register_sms_device('${H1}', 'Pixel') as r`);
    expect('rows' in r).toBe(true);
    const { key, device_id } = (r as { rows: { r: { key: string; device_id: string } }[] }).rows[0].r;
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    const row = (await db.query<{ key_hash: string; label: string; ok: boolean }>(
      `select key_hash, label, key_hash = encode(sha256(convert_to($1, 'UTF8')), 'hex') as ok from sms_devices where id = $2`, [key, device_id])).rows[0];
    expect(row.ok).toBe(true);
    expect(row.key_hash).not.toBe(key);
    expect(row.label).toBe('Pixel');
  });

  it('SMS-SQL-002 · a viewer, or someone outside the household, is refused', async () => {
    for (const who of ['viewer', 'outsider'] as const) {
      const r = await as(who, `select register_sms_device('${H1}', null)`);
      expect('error' in r && r.code).toBe('42501');
    }
  });

  it('SMS-SQL-003 · at most three live phones a person: a fourth retires the least recently used', async () => {
    for (let i = 0; i < 4; i++) await as('owner', `select register_sms_device('${H1}', 'Phone ${i}')`);
    const live = (await db.query<{ label: string }>(
      `select label from sms_devices where profile_id = $1 and revoked_at is null order by created_at`, [UID.owner])).rows;
    expect(live.map((d) => d.label)).toEqual(['Phone 1', 'Phone 2', 'Phone 3']);
  });

  it('SMS-SQL-004 · a person revokes only their own phone', async () => {
    expect((await as<{ r: boolean }>('owner', `select revoke_sms_device('${DEVICE}') as r`) as { rows: { r: boolean }[] }).rows[0].r).toBe(false);
    const mine = (await db.query<{ id: string }>(`select id from sms_devices where profile_id = $1 and revoked_at is null limit 1`, [UID.owner])).rows[0].id;
    expect((await as<{ r: boolean }>('owner', `select revoke_sms_device('${mine}') as r`) as { rows: { r: boolean }[] }).rows[0].r).toBe(true);
  });

  it('SMS-SQL-005 · the app cannot read or write the tables themselves', async () => {
    for (const sql of ['select * from sms_review_items', 'select * from sms_devices',
      `update sms_review_items set note = 'x'`, `delete from sms_devices`]) {
      const r = await as('member', sql);
      expect('error' in r, sql).toBe(true);
    }
  });
});

describe('sms_review_save writes one transaction, only when every detail is confirmed', () => {
  it('SMS-SQL-010 · a complete item becomes one expense: the account by id, the note, the mode, the household\'s day', async () => {
    const id = await item();
    const r = await save(id);
    expect(r.status).toBe('saved');
    const t = (await db.query<Record<string, unknown>>(
      `select type, amount::float as amount, category, account_id, to_account_id, note, payment_mode, description, date::text as date, created_by
         from transactions where id = $1`, [r.transaction_id])).rows[0];
    expect(t).toMatchObject({ type: 'expense', amount: 450, category: 'food_dining', account_id: BANK, to_account_id: null,
      note: 'dinner with Priya', payment_mode: 'upi', description: 'SWIGGY', date: '2026-11-03', created_by: UID.member });
    const it = (await db.query<{ status: string; resolved_txn_id: string; closed_at: string | null }>(
      'select status, resolved_txn_id, closed_at from sms_review_items where id = $1', [id])).rows[0];
    expect(it).toMatchObject({ status: 'resolved', resolved_txn_id: r.transaction_id });
    expect(it.closed_at).not.toBeNull();
  });

  it('SMS-SQL-011 · saving twice writes once', async () => {
    const id = await item();
    const first = await save(id);
    expect((await save(id)).status).toBe('already_saved');
    expect((await db.query('select 1 from transactions where id = $1', [first.transaction_id])).rows).toHaveLength(1);
  });

  it('SMS-SQL-012 · a replayed WhatsApp message saves nothing (claim first)', async () => {
    const a = await item(); const b = await item();
    expect((await save(a, UID.member, 'wamid.same')).status).toBe('saved');
    expect((await save(b, UID.member, 'wamid.same')).status).toBe('duplicate');
    expect((await db.query<{ status: string }>('select status from sms_review_items where id = $1', [b])).rows[0].status).toBe('awaiting');
  });

  it('SMS-SQL-013 · a missing category, account or note: nothing is written', async () => {
    for (const missing of ['category', 'account_id', 'note']) {
      const id = await item({ [missing]: null });
      expect((await save(id)).status, missing).toBe('incomplete');
    }
  });

  it('SMS-SQL-014 · a received amount is income into the account; a mode the account does not use is dropped', async () => {
    const id = await item({ direction: 'credit', category: 'salary', merchant: 'ACME', payment_mode: 'cheque', note: 'October pay' });
    const r = await save(id);
    const t = (await db.query<Record<string, unknown>>('select type, account_id, to_account_id, payment_mode from transactions where id = $1',
      [r.transaction_id])).rows[0];
    expect(t).toMatchObject({ type: 'income', account_id: null, to_account_id: BANK, payment_mode: null });
  });

  it('SMS-SQL-015 · another currency, another household\'s account, or an archived one is refused', async () => {
    expect(await save(await item({ currency: 'USD' }))).toMatchObject({ status: 'error', reason: 'currency_mismatch' });
    expect(await save(await item({ account_id: FOREIGN }))).toMatchObject({ status: 'error', reason: 'account_unavailable' });
    await db.exec(`update accounts set is_archived = true where id = '${CARD}'`);
    expect(await save(await item({ account_id: CARD, payment_mode: 'swipe' }))).toMatchObject({ status: 'error', reason: 'account_unavailable' });
    await db.exec(`update accounts set is_archived = false where id = '${CARD}'`);
  });

  it('SMS-SQL-016 · a viewer\'s item is not written; someone else\'s item is not found', async () => {
    const mine = await item({ device_id: VIEWER_DEVICE, profile_id: UID.viewer });
    expect(await save(mine, UID.viewer)).toMatchObject({ status: 'error', reason: 'read_only_member' });
    expect((await save(await item(), UID.owner)).status).toBe('not_found');
  });

  it('SMS-SQL-017 · an ignored item is closed for good', async () => {
    const id = await item({ status: 'ignored' });
    expect((await save(id)).status).toBe('closed');
  });
});

describe('nothing is kept past its time or its person', () => {
  it('SMS-SQL-020 · closed items go 7 days after closing, anything after 8 days; open recent ones stay', async () => {
    const closedOld = await item({ status: 'ignored' });
    await db.exec(`update sms_review_items set closed_at = now() - interval '8 days' where id = '${closedOld}'`);
    const stale = await item();
    await db.exec(`update sms_review_items set created_at = now() - interval '9 days' where id = '${stale}'`);
    const fresh = await item();
    const r = (await db.query<{ r: { sms_review_items: number } }>('select purge_sms_review_items() as r')).rows[0].r;
    expect(r.sms_review_items).toBeGreaterThanOrEqual(2);
    const left = (await db.query<{ id: string }>('select id from sms_review_items where id = any($1)', [[closedOld, stale, fresh]])).rows;
    expect(left.map((x) => x.id)).toEqual([fresh]);
  });

  it('SMS-SQL-021 · the daily retention job runs the purge', async () => {
    const r = (await db.query<{ r: Record<string, unknown> }>('select run_retention() as r')).rows[0].r;
    expect(r).toHaveProperty('sms_review_items');
  });

  it('SMS-SQL-022 · leaving the household removes the person\'s phones and their items', async () => {
    await item();
    await db.exec(`delete from memberships where household_id = '${H1}' and user_id = '${UID.member}'`);
    expect((await db.query('select 1 from sms_devices where profile_id = $1', [UID.member])).rows).toHaveLength(0);
    expect((await db.query('select 1 from sms_review_items where profile_id = $1', [UID.member])).rows).toHaveLength(0);
  });

  it('SMS-SQL-023 · WhatsApp can hold the review question, and STOP SMS can be stored', async () => {
    await db.exec(`insert into whatsapp_pending_turns (profile_id, household_id, kind) values ('${UID.owner}', '${H1}', 'sms_review')`);
    await db.exec(`insert into whatsapp_preferences (profile_id, muted_topics) values ('${UID.owner}', array['sms'])
                   on conflict (profile_id) do update set muted_topics = array['sms']`);
    expect((await db.query('select 1 from whatsapp_pending_turns where kind = $1', ['sms_review'])).rows).toHaveLength(1);
  });
});
