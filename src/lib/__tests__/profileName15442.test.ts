// v10.154.2 — three ways the person's name went missing.
//   1. After a Google sign-in the profile was read before the session was ready: the cloud read answered
//      null (no user / a failed select), the empty device copy answered null too, and the store showed ''.
//   2. The first save of a new name came back with the OLD cloud name (read before the queued write
//      landed), which was also copied over the device's copy; only the second save stuck.
//   3. Creating a household sent the default profile, name '' included, and blanked the person's name.
// Made-up names only.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import type { Profile } from '../../types';
import { SupabaseAdapter } from '../supabaseAdapter';
import { HybridAdapter } from '../hybridAdapter';
import { IdbDriver, setDriverForTests } from '../sync/outbox';
import { CACHE_EPOCH } from '../cacheInvalidation';
import ls from '../localStorageCompat';
import { useStore } from '../../store';
import { defaultProfile, resetProfileReloadForTests } from '../../store/slices/dataSlice';

vi.mock('../supabase', () => ({ isCloudEnabled: () => false, supabase: null }));

class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  get length() { return this.m.size; }
  key(i: number) { return Array.from(this.m.keys())[i] ?? null; }
}
const g = globalThis as unknown as { localStorage?: MemStorage };

const PROFILE: Profile = { ...defaultProfile, name: 'Rowan Testwell', email: 'rowan@example.com' };

/** A client whose getUser and two selects answer what the test says. */
function sbWith(user: { id: string; email: string } | null, prof: { data: unknown; error: unknown }, hh: { data: unknown; error: unknown }): SupabaseClient {
  const select = (res: { data: unknown; error: unknown }) => ({
    select: () => ({ eq: () => ({ single: vi.fn().mockResolvedValue(res) }) }),
  });
  return {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user }, error: user ? null : { message: 'Auth session missing!' } }) },
    from: vi.fn((table: string) => select(table === 'profiles' ? prof : hh)),
  } as unknown as SupabaseClient;
}

describe('1 · the cloud read never answers "no profile" when it simply could not read', () => {
  it('PN-15442-001 · no session yet → throws, not null', async () => {
    const a = new SupabaseAdapter(sbWith(null, { data: null, error: null }, { data: null, error: null }));
    await expect(a.getProfile('h1')).rejects.toThrow();
  });
  it('PN-15442-002 · a failed profiles select → throws, not null', async () => {
    const a = new SupabaseAdapter(sbWith({ id: 'u1', email: 'rowan@example.com' },
      { data: null, error: { message: 'JWT expired', code: 'PGRST301' } },
      { data: { type: 'family', base_currency: 'GBP' }, error: null }));
    await expect(a.getProfile('h1')).rejects.toThrow();
  });
  it('PN-15442-003 · both rows read → the merged profile', async () => {
    const a = new SupabaseAdapter(sbWith({ id: 'u1', email: 'rowan@example.com' },
      { data: { display_name: 'Rowan Testwell' }, error: null },
      { data: { type: 'family', base_currency: 'GBP' }, error: null }));
    expect(await a.getProfile('h1')).toMatchObject({ name: 'Rowan Testwell', baseCurrency: 'GBP' });
  });
});

describe('2 · the hybrid adapter: a saved name sticks the first time', () => {
  let driver: IdbDriver;
  let adapter: HybridAdapter;
  let hid: string;
  beforeEach(async () => {
    g.localStorage = new MemStorage();
    driver = new IdbDriver();
    await driver.transaction(rows => rows.clear());
    setDriverForTests(driver);
    vi.stubGlobal('navigator', { onLine: true });
    hid = crypto.randomUUID();
    adapter = new HybridAdapter({} as SupabaseClient);
    vi.spyOn(adapter.cloud, 'currentUserId').mockResolvedValue('alice');
    // Hold the queued write: the cloud has not received it yet.
    vi.spyOn(adapter, 'flushQueue').mockResolvedValue(undefined as never);
    ls.setString('cache_owner_uid', 'alice');
    ls.setString('cache_epoch', CACHE_EPOCH);
  });
  afterEach(async () => { await driver.close(); setDriverForTests(null); vi.restoreAllMocks(); vi.unstubAllGlobals(); delete g.localStorage; });

  it('PN-15442-004 · updateProfile returns the new name, not the cloud’s old one, and the device copy keeps it', async () => {
    await adapter.cache.updateProfile(hid, PROFILE);
    vi.spyOn(adapter.cloud, 'getProfile').mockResolvedValue(PROFILE);       // still the old name
    const saved = await adapter.updateProfile(hid, { name: 'Rowan Newname' });
    expect(saved.name).toBe('Rowan Newname');
    expect((await adapter.cache.getProfile(hid))?.name).toBe('Rowan Newname');
  });
  it('PN-15442-005 · a read while the save is still queued shows the queued name', async () => {
    await adapter.cache.updateProfile(hid, PROFILE);
    vi.spyOn(adapter.cloud, 'getProfile').mockResolvedValue(PROFILE);
    await adapter.updateProfile(hid, { name: 'Rowan Newname' });
    expect((await adapter.getProfile(hid))?.name).toBe('Rowan Newname');
    expect((await adapter.cache.getProfile(hid))?.name).toBe('Rowan Newname');
  });
  it('PN-15442-006 · cloud unreachable → the device copy', async () => {
    await adapter.cache.updateProfile(hid, PROFILE);
    vi.spyOn(adapter.cloud, 'getProfile').mockRejectedValue(new Error('Auth session missing!'));
    expect((await adapter.getProfile(hid))?.name).toBe('Rowan Testwell');
  });
  it('PN-15442-010 · the queued save lands while the cloud read is in flight → the old cloud copy still does not win', async () => {
    await adapter.cache.updateProfile(hid, PROFILE);
    await adapter.updateProfile(hid, { name: 'Rowan Newname' });
    // The read started before the write landed (old name), and the flush acked the op meanwhile.
    vi.spyOn(adapter.cloud, 'getProfile').mockImplementation(async () => {
      await driver.transaction(rows => rows.clear());
      return PROFILE;
    });
    expect((await adapter.getProfile(hid))?.name).toBe('Rowan Newname');
    expect((await adapter.cache.getProfile(hid))?.name).toBe('Rowan Newname');
  });
});

describe('store: the name is never blanked by a load that found no profile, and is read again', () => {
  const session = (id: string) => ({ user: { id, email: `${id}@example.com` }, access_token: 't1' } as Session);
  function fakeAdapter(getProfile: () => Promise<Profile | null>) {
    return {
      list: vi.fn().mockResolvedValue([]),
      getProfile: vi.fn(getProfile),
      updateProfile: vi.fn(async (_h: string, p: Partial<Profile>) => ({ ...defaultProfile, ...p })),
      createHousehold: vi.fn(async (name: string, type: string, baseCurrency: string) => ({ id: 'house-2', name, type, baseCurrency })),
      listHouseholds: vi.fn().mockResolvedValue([]),
    };
  }
  beforeEach(() => {
    useStore.setState({ ...useStore.getInitialState(), cloudEnabled: true, currentHouseholdId: 'house-1',
      recordNetWorthSnapshot: vi.fn().mockResolvedValue(undefined) });
  });
  afterEach(() => { resetProfileReloadForTests(); vi.restoreAllMocks(); vi.useRealTimers(); });

  it('PN-15442-007 · refresh with no profile keeps the name on screen', async () => {
    const a = fakeAdapter(async () => null);
    useStore.setState({ adapter: a as never, session: session('alice'), profile: PROFILE });
    await useStore.getState().refresh();
    expect(useStore.getState().profile.name).toBe('Rowan Testwell');
  });
  it('PN-15442-008 · a load that found no profile is read again once the session is ready', async () => {
    let ready = false;
    const a = fakeAdapter(async () => (ready ? PROFILE : null));
    useStore.setState({ adapter: a as never, session: session('alice'), profile: defaultProfile });
    await useStore.getState().refresh();
    expect(useStore.getState().profile.name).toBe('');
    ready = true;
    // Supabase announces the settled session (SIGNED_IN / TOKEN_REFRESHED) for the same user.
    useStore.getState().setSession({ ...session('alice'), access_token: 't2' });
    await vi.waitFor(() => expect(useStore.getState().profile.name).toBe('Rowan Testwell'));
  });
  it('PN-15442-009 · creating a household sends only the household’s own fields — never the name', async () => {
    const a = fakeAdapter(async () => PROFILE);
    useStore.setState({ adapter: a as never, session: session('alice'), profile: PROFILE,
      switchHousehold: vi.fn().mockResolvedValue(undefined) });
    await useStore.getState().createHousehold('Second home', 'couple', 'EUR');
    const patch = a.updateProfile.mock.calls[0][1] as Partial<Profile>;
    expect(patch).toEqual({ baseCurrency: 'EUR', household: 'couple' });
    expect(patch).not.toHaveProperty('name');
  });
  it('PN-15442-011 · saving the name with no device copy yet keeps the email and currency on screen', async () => {
    const a = fakeAdapter(async () => null);
    // The device has no profile (post-sign-in): the cache answers its fallback — empty email, USD.
    a.updateProfile.mockImplementation(async (_h: string, p: Partial<Profile>) => ({ ...defaultProfile, email: '', baseCurrency: 'USD', ...p }));
    useStore.setState({ adapter: a as never, session: session('alice'),
      profile: { ...PROFILE, baseCurrency: 'GBP' } });
    await useStore.getState().updateProfile({ name: 'Rowan Newname' });
    const p = useStore.getState().profile;
    expect(p.name).toBe('Rowan Newname');
    expect(p.email).toBe('rowan@example.com');
    expect(p.baseCurrency).toBe('GBP');
  });
  it('PN-15442-012 · at most one re-read timer is pending at a time', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const a = fakeAdapter(async () => null);
    useStore.setState({ adapter: a as never, session: session('alice'), profile: PROFILE });
    await useStore.getState().refresh();
    await useStore.getState().refresh();
    expect(a.getProfile).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1600);
    expect(a.getProfile).toHaveBeenCalledTimes(3);   // one timer, one re-read — not two
  });
});
