import { test } from '../fixtures/app';

type BlockedCase = {
  title: string;
  reason: string;
};

function registerBacklogSuite(
  suiteTitle: string,
  todoCases: readonly string[],
  blockedCases: readonly BlockedCase[] = [],
) {
  test.describe(suiteTitle, () => {
    for (const title of todoCases) {
      test(title, async () => {
        test.fixme(true, 'Backlog placeholder until the executable spec lands.');
      });
    }

    for (const blockedCase of blockedCases) {
      test(blockedCase.title, async () => {
        test.fixme(true, blockedCase.reason);
      });
    }
  });
}

// This file is the inventory backlog register. It exists so every open row in
// TEST_CASE_INVENTORY.md has a matching Playwright test ID in code, even when
// the app/page-object/test-hook surface is not ready for a full executable
// implementation yet. As executable specs land, move the ID into a dedicated
// suite and delete its todo/fixme entry here.


registerBacklogSuite('§1 TXN-FC · Transaction Creation backlog', [
  'TXN-FC-006 · future-date policy matches the decided product rule',
]);



registerBacklogSuite('§5 BDGT-FC · Budgets backlog', [], [
  {
    title: 'BDGT-FC-008 · budget surplus follows the Phase C allocation rule',
    reason: 'Blocked on Auto-Linking Phase C budget-surplus routing.',
  },
]);


registerBacklogSuite('§8 ASSET-FC · Assets backlog', [
  'ASSET-FC-005 · manual value edits create an audit trail entry',
]);

registerBacklogSuite('§11 NOTIF-FC · Notifications backlog', [
  'NOTIF-FC-006 · web-push opt-in flow works when supported @cloud',
]);

registerBacklogSuite('§12 RPT-FC · Reports backlog', [
  'RPT-FC-005 · CSV export contains the same rows used to build the charts',
]);

// §13 PULSE-FC retired in v10.109.0: the Pulse Score is archived (owner, 16 Oct 2026).

registerBacklogSuite('§14 AUTH-FC · Auth backlog', [
  'AUTH-FC-001 · sign-up succeeds with a valid email and strong password @cloud',
  'AUTH-FC-002 · weak password is rejected with inline guidance @cloud',
  'AUTH-FC-003 · invalid email format is rejected @cloud',
  'AUTH-FC-004 · sign-in with valid credentials lands on the dashboard @cloud',
  'AUTH-FC-005 · wrong-password sign-in shows a generic error @cloud',
  'AUTH-FC-006 · sign-out clears the session and redirects to auth sign-in @cloud',
  'AUTH-FC-007 · reset-password email link sets a new password @cloud',
  'AUTH-FC-008 · accepting a household invitation joins the shared household @cloud',
  'AUTH-FC-009 · session restores from the refresh token after browser restart @cloud',
  'AUTH-FC-011 · reset page offers magic-link and Google fallback when cloud is enabled @cloud',
]);


registerBacklogSuite('§16 HH-FC · Household backlog', [
  'HH-FC-001 · creating a second household adds it to the switcher @cloud',
  'HH-FC-002 · switching households isolates data with no cross-bleed @cloud',
  'HH-FC-003 · adding a member populates the transaction member dropdown @cloud',
  'HH-FC-004 · changing a member role updates the badge @cloud',
  'HH-FC-005 · invite-by-email shows pending until accepted @cloud',
  'HH-FC-006 · viewer role enforces read-only access @cloud',
  'HH-FC-007 · create household from the /households page @cloud',
  'HH-FC-008 · owner deletes a household from Danger Zone @cloud',
  'HH-REG-001 · deleting a household with existing activity never hits the activity_log FK violation @cloud',
  'HH-REG-002 · a failed household creation surfaces an error toast instead of silently doing nothing @cloud',
]);

registerBacklogSuite('§17 SYNC-FC · Sync backlog', [
  'SYNC-FC-001 · local edits sync to the cloud on the next push @cloud',
  'SYNC-FC-002 · cloud edits propagate to a second open session @cloud',
  'SYNC-FC-003 · optimistic concurrency rejects stale updates @cloud',
  'SYNC-FC-004 · empty cloud responses do not clobber the local cache @cloud',
  'SYNC-FC-005 · forced full resync works from Settings @cloud',
  'SYNC-FC-006 · offline edits queue and flush on reconnect @cloud',
]);



registerBacklogSuite('§23 FX-FC · FX backlog', [
  'FX-FC-004 · cloud numeric strings parse through parseMoneyFromCloud @cloud',
]);


registerBacklogSuite('§27 ERR-FC · Error resilience backlog', [
  'ERR-FC-001 · adapter network failures surface a toast and retain local cache @cloud',
  'ERR-FC-002 · schema migration failures show a recoverable error with backup link',
  'ERR-FC-003 · forceFullResync re-establishes per-entity sync sentinels @cloud',
  'ERR-FC-005 · localStorage quota exhaustion shows a clear recoverable error',
]);