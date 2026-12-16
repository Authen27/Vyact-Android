// v10.146.0 — the `sms-fallback` Edge Function: the Android app's bank messages that still need details.
// A phone authenticates with its own key (stored only as a SHA-256), may upload, read back and close ITS OWN items,
// and only the parsed fields are stored. The evening WhatsApp prompt waits for Meta's approval of its template.
// Mocked Supabase client; not a deployed-function test.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { captureHandler, queryResult } from './helpers/edgeHarness';

const api = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock('https://esm.sh/@supabase/supabase-js@2.45.0', () => ({ createClient: () => api }));

const KEY = 'ab'.repeat(32);
const HASH = createHash('sha256').update(KEY).digest('hex');
const DEVICE = { id: 'd1', profile_id: 'p1', household_id: 'h1', revoked_at: null };
const ACCT = '40000000-0000-4000-8000-0000000000b1';
const FOREIGN = '40000000-0000-4000-8000-0000000000b9';

type Q = ReturnType<typeof queryResult>;
let queues: Record<string, Q[]>;
let made: Record<string, Q[]>;
const queue = (table: string, ...results: Q[]) => { (queues[table] ??= []).push(...results); };

let handler: (r: Request) => Promise<Response>;
const post = (body: unknown, key: string | null = KEY) => handler(new Request('https://edge.example.com/sms-fallback', {
  method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { 'x-sms-device-key': key } : {}) }, body: JSON.stringify(body),
}));

/** The device lookup, the membership check and the last-seen stamp every request starts with. */
const signedIn = (device: unknown = DEVICE, member = true) => {
  queue('sms_devices', queryResult(device), queryResult(null));
  queue('memberships', queryResult(member ? { id: 'm1' } : null));
};

beforeEach(async () => {
  vi.resetModules();
  queues = {}; made = {};
  api.from.mockImplementation((t: string) => {
    const q = queues[t]?.shift() ?? queryResult(null);
    (made[t] ??= []).push(q);
    return q;
  });
  handler = await captureHandler(() => import('../../../../supabase/functions/sms-fallback/index'));
});
afterEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); });

describe('sms-fallback (v10.146.0)', () => {
  it('SMS-FB-001 · no key, an unknown key or a revoked phone is refused, and nothing is read', async () => {
    expect((await post({ action: 'status', client_ids: [] }, null)).status).toBe(401);
    expect((await post({ action: 'status', client_ids: [] }, 'short')).status).toBe(401);
    queue('sms_devices', queryResult(null));
    expect((await post({ action: 'status', client_ids: [] })).status).toBe(401);
    queue('sms_devices', queryResult({ ...DEVICE, revoked_at: '2026-11-01T00:00:00Z' }));
    const res = await post({ action: 'status', client_ids: [] });
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe('unknown_device');
    expect(made.sms_review_items).toBeUndefined();
  });

  it('SMS-FB-002 · the key is looked up by its SHA-256, never stored or compared as sent', async () => {
    signedIn();
    await post({ action: 'status', client_ids: [] });
    const lookup = made.sms_devices[0];
    expect(lookup.eq).toHaveBeenCalledWith('key_hash', HASH);
    expect(JSON.stringify(lookup.eq.mock.calls)).not.toContain(KEY);
  });

  it('SMS-FB-003 · someone no longer in the household is refused', async () => {
    signedIn(DEVICE, false);
    expect((await post({ action: 'status', client_ids: ['a'] })).status).toBe(403);
  });

  it('SMS-FB-004 · an upload stores the parsed fields only; another currency and another household\'s account are not taken', async () => {
    signedIn();
    queue('households', queryResult({ base_currency: 'INR', timezone: 'Asia/Kolkata' }));
    queue('accounts', queryResult([{ id: ACCT }]));
    queue('sms_review_items', queryResult([]), queryResult(null), queryResult(null),
      queryResult([{ amount: 450, direction: 'debit' }, { amount: 99, direction: 'debit' }]));
    const at = new Date(Date.now() - 3_600_000).toISOString();
    const res = await post({ action: 'upload', notify: false, items: [
      { client_id: 'a1', detected_at: at, direction: 'debit', amount: 450, currency: 'INR', merchant: 'SWIGGY',
        account_id: ACCT, body: 'Rs 450 debited … OTP 123456' },
      { client_id: 'a2', detected_at: at, direction: 'debit', amount: 99, currency: 'INR', account_id: FOREIGN },
      { client_id: 'a3', detected_at: at, direction: 'debit', amount: 20, currency: 'USD' },
      { client_id: 'a1', detected_at: at, direction: 'debit', amount: 450, currency: 'INR' },
    ] });
    expect(res.status).toBe(200);
    const out = await res.json();
    expect(out).toMatchObject({ accepted: 2, open: 2, sent: false });
    expect(out.refused).toEqual([{ client_id: 'a3', reason: 'other_currency' }, { client_id: 'a1', reason: 'repeated' }]);
    const inserts = made.sms_review_items.flatMap((q) => q.insert.mock.calls.map((c: unknown[]) => c[0] as Record<string, unknown>));
    expect(inserts).toHaveLength(2);
    expect(inserts[0]).toMatchObject({ client_id: 'a1', account_id: ACCT, device_id: 'd1', profile_id: 'p1', household_id: 'h1', merchant: 'SWIGGY' });
    expect(inserts[1]).toMatchObject({ client_id: 'a2', account_id: null });   // not this household's account
    expect(JSON.stringify(inserts)).not.toMatch(/OTP|debited|body/);
  });

  it('SMS-FB-005 · a saved or ignored item is never reopened by a later upload', async () => {
    signedIn();
    queue('households', queryResult({ base_currency: 'INR', timezone: 'Asia/Kolkata' }));
    queue('sms_review_items', queryResult([{ client_id: 'a1', status: 'resolved' }]), queryResult([]));
    const at = new Date(Date.now() - 60_000).toISOString();
    const out = await (await post({ action: 'upload', items: [{ client_id: 'a1', detected_at: at, direction: 'debit', amount: 5, currency: 'INR' }] })).json();
    expect(out.accepted).toBe(0);
    const writes = made.sms_review_items.flatMap((q) => [...q.insert.mock.calls, ...q.update.mock.calls]);
    expect(writes).toHaveLength(0);
  });

  it('SMS-FB-006 · until Meta approves the evening template, nothing is sent and the phone is told why', async () => {
    signedIn();
    queue('households', queryResult({ base_currency: 'INR', timezone: 'Asia/Kolkata' }));
    queue('sms_review_items', queryResult([]), queryResult(null), queryResult([{ amount: 450, direction: 'debit' }]));
    const at = new Date(Date.now() - 60_000).toISOString();
    const out = await (await post({ action: 'upload', notify: true,
      items: [{ client_id: 'b1', detected_at: at, direction: 'debit', amount: 450, currency: 'INR' }] })).json();
    expect(out).toMatchObject({ accepted: 1, open: 1, sent: false, reason: 'template_not_approved' });
    expect(made.whatsapp_identities).toBeUndefined();
  });

  it('SMS-FB-007 · status and resolve act only on this phone\'s items, and resolve closes only open ones', async () => {
    signedIn();
    queue('sms_review_items', queryResult([{ client_id: 'a1', status: 'resolved', resolved_txn_id: 't1' }]));
    const st = await (await post({ action: 'status', client_ids: ['a1'] })).json();
    expect(st.items).toEqual([{ client_id: 'a1', status: 'resolved', transaction_id: 't1' }]);
    expect(made.sms_review_items[0].eq).toHaveBeenCalledWith('device_id', 'd1');

    signedIn();
    queue('sms_review_items', queryResult([{ id: 'x' }]), queryResult([]));
    const rs = await (await post({ action: 'resolve', items: [{ client_id: 'a1', status: 'resolved' }, { client_id: 'a2', status: 'ignored' }] })).json();
    expect(rs.closed).toBe(1);
    const q = made.sms_review_items.slice(-2);
    for (const x of q) {
      expect(x.eq).toHaveBeenCalledWith('device_id', 'd1');
      expect(x.in).toHaveBeenCalledWith('status', ['awaiting', 'asked']);
    }
  });

  it('SMS-FB-008 · more than 50 items, or an unknown action, is refused', async () => {
    signedIn();
    expect((await post({ action: 'upload', items: Array.from({ length: 51 }, () => ({})) })).status).toBe(413);
    signedIn();
    expect((await post({ action: 'drop_table' })).status).toBe(400);
  });
});
