import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mockMembers, MOCK_PASSWORD } from '../src/features/auth/mock-accounts.ts';
import {
  authenticate,
  saveMockSession,
  restoreMockSession,
  clearMockSession,
} from '../src/features/auth/mock-auth-service.ts';
import { createMockUserService } from '../src/features/users/mock-user-service.ts';
import { createMockCompanySettingsService } from '../src/features/settings/mock-company-settings-service.ts';
import { getAccountError, runAccountMutation } from '../src/lib/account-policy.ts';
import { ApiError } from '../src/lib/api-error.ts';

const [admin, sales, disabled] = mockMembers;
const input = { name: '  Test Kullanıcı  ', email: ' TEST@EXAMPLE.COM ', admin: false };
const credentials = (email, password = MOCK_PASSWORD) => ({ email, password });
const edit = (member, changes = {}) => ({
  name: member.name,
  email: member.email,
  admin: member.admin,
  ...changes,
});
const setup = () => {
  const users = createMockUserService();
  return { users, settings: createMockCompanySettingsService(users) };
};
function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('ACC-01: seeds, returned values and service instances are isolated', () => {
  const { users } = setup();
  const initial = users.getMembers(admin);
  assert.deepEqual(initial, mockMembers);
  initial[0].name = 'Tampered';
  assert.deepEqual(users.getMembers(admin), mockMembers);
  const added = users.createMember(admin, input);
  added.active = false;
  assert.equal(users.getMembers(admin).length, 4);
  assert.equal(users.getActiveMemberSnapshot(added.id).active, true);
  assert.deepEqual(setup().users.getMembers(admin), mockMembers);
});

test('ACC-02: all administrative operations reject anonymous, inactive, unknown and sales actors', () => {
  const { users, settings } = setup();
  for (const [actor, status] of [
    [null, 401],
    [disabled, 401],
    [{ ...admin, id: 'unknown' }, 401],
    [sales, 403],
    [{ ...sales, admin: true }, 403],
  ]) {
    for (const action of [
      () => users.getMembers(actor),
      () => users.createMember(actor, input),
      () => users.updateMember(actor, sales.id, edit(sales)),
      () => users.deactivateMember(actor, sales.id),
      () => settings.getSettings(actor),
      () =>
        settings.updateSettings(actor, { companyName: 'Test', contactEmail: 'test@example.com' }),
    ])
      assert.throws(action, { status });
  }
  assert.deepEqual(users.getMembers(admin), mockMembers);
});

test('ACC-03: creation normalizes fields, ignores protected metadata and allows demo login', () => {
  const { users } = setup();
  const member = users.createMember(admin, { ...input, id: admin.id, active: false });
  assert.match(member.id, /^[0-9a-f-]{36}$/);
  assert.notEqual(member.id, admin.id);
  assert.deepEqual(
    { ...member, id: undefined },
    {
      id: undefined,
      name: 'Test Kullanıcı',
      email: 'test@example.com',
      admin: false,
      active: true,
    },
  );
  assert.deepEqual(authenticate(credentials(' TEST@EXAMPLE.COM '), users), {
    ok: true,
    user: member,
  });
  assert.equal(authenticate(credentials(member.email, 'wrong'), users).ok, false);
});

test('ACC-04: invalid inputs and duplicate emails are rejected atomically', () => {
  const { users } = setup();
  const initial = users.getMembers(admin);
  for (const bad of [
    null,
    [],
    { ...input, name: ' ' },
    { ...input, name: 'x'.repeat(101) },
    { ...input, email: 'invalid' },
    { ...input, email: 'x'.repeat(255) + '@example.com' },
    { ...input, admin: 'true' },
  ]) {
    assert.throws(() => users.createMember(admin, bad), { status: 400 });
    assert.throws(() => users.updateMember(admin, sales.id, bad), { status: 400 });
  }
  for (const email of [admin.email.toUpperCase(), ' ' + disabled.email + ' ']) {
    assert.throws(() => users.createMember(admin, { ...input, email }), { status: 409 });
    assert.throws(() => users.updateMember(admin, sales.id, { ...input, email }), { status: 409 });
  }
  assert.deepEqual(users.getMembers(admin), initial);
});

test('ACC-05: editing identity and role preserves ID, active state and login consistency', () => {
  const { users, settings } = setup();
  const updated = users.updateMember(admin, sales.id, {
    ...input,
    admin: true,
    id: admin.id,
    active: false,
  });
  assert.equal(updated.id, sales.id);
  assert.equal(updated.active, true);
  assert.equal(updated.admin, true);
  assert.equal(authenticate(credentials(sales.email), users).ok, false);
  assert.deepEqual(authenticate(credentials(updated.email), users), { ok: true, user: updated });
  // The authoritative role is live, not the stale actor's role flag.
  assert.equal(users.getMembers(sales).length, 3);
  assert.equal(settings.getSettings(sales).currency, 'TRY');
  users.updateMember(admin, sales.id, edit(updated, { admin: false }));
  assert.throws(() => users.getMembers(updated), { status: 403 });
  assert.throws(() => settings.getSettings(updated), { status: 403 });
});

test('ACC-06: self-deactivation and self-demotion fail, while self-profile edits update the stable snapshot', () => {
  const { users } = setup();
  const before = users.getActiveMemberSnapshot(admin.id);
  assert.throws(() => users.deactivateMember(admin, admin.id), { status: 409 });
  assert.throws(() => users.updateMember(admin, admin.id, edit(admin, { admin: false })), {
    status: 409,
  });
  assert.equal(users.getActiveMemberSnapshot(admin.id), before);
  const updated = users.updateMember(
    admin,
    admin.id,
    edit(admin, { name: 'Yeni Yönetici', email: 'new-admin@example.com' }),
  );
  assert.deepEqual(users.getActiveMemberSnapshot(admin.id), updated);
  assert.notEqual(users.getActiveMemberSnapshot(admin.id), before);
  assert.equal(users.getActiveMemberSnapshot(admin.id), users.getActiveMemberSnapshot(admin.id));
  assert.ok(Object.isFrozen(users.getActiveMemberSnapshot(admin.id)));
  assert.equal(updated.admin, true);
});

test('ACC-07: deactivation preserves records, is repeat-safe and blocks login and stale actor access', () => {
  const { users, settings } = setup();
  const second = users.createMember(admin, { ...input, admin: true });
  const disabledMember = users.deactivateMember(admin, second.id);
  assert.deepEqual(disabledMember, { ...second, active: false });
  assert.deepEqual(users.deactivateMember(admin, second.id), disabledMember);
  assert.equal(users.getMembers(admin).length, 4);
  assert.equal(users.getActiveMemberSnapshot(second.id), null);
  assert.equal(authenticate(credentials(second.email), users).ok, false);
  assert.throws(() => settings.getSettings(second), { status: 401 });
  assert.equal(users.updateMember(admin, second.id, edit(second, { name: 'Pasif' })).active, false);
});

test('ACC-08: malformed and missing IDs do not change records', () => {
  const { users } = setup();
  const initial = users.getMembers(admin);
  for (const [id, status] of [
    ['invalid', 400],
    ['00000000-0000-4000-8000-999999999999', 404],
  ]) {
    assert.throws(() => users.updateMember(admin, id, input), { status });
    assert.throws(() => users.deactivateMember(admin, id), { status });
  }
  assert.deepEqual(users.getMembers(admin), initial);
});

test('ACC-09: subscriptions publish successful snapshots only and unsubscribe cleanly', () => {
  const { users } = setup();
  const observed = [];
  const stop = users.subscribe(() => observed.push(users.getActiveMemberSnapshot(admin.id)));
  const previous = users.getActiveMemberSnapshot(admin.id);
  users.createMember(admin, input);
  assert.equal(observed[0], previous);
  assert.throws(() => users.createMember(admin, input), { status: 409 });
  assert.equal(observed.length, 1);
  const changed = users.updateMember(admin, admin.id, edit(admin, { name: 'Changed' }));
  assert.deepEqual(observed[1], changed);
  stop();
  users.updateMember(admin, admin.id, edit(changed, { name: 'Again' }));
  assert.equal(observed.length, 2);
});

test('ACC-10: session restoration reads live identity and rejects disabled or reset accounts', () => {
  const { users } = setup();
  const storage = memoryStorage();
  assert.equal(restoreMockSession(users, storage), null);
  saveMockSession(sales.id, storage);
  assert.deepEqual(restoreMockSession(users, storage), sales);
  const edited = users.updateMember(admin, sales.id, edit(sales, { name: 'Updated Sales' }));
  assert.deepEqual(restoreMockSession(users, storage), edited);
  users.deactivateMember(admin, sales.id);
  assert.equal(restoreMockSession(users, storage), null);
  const added = users.createMember(admin, input);
  saveMockSession(added.id, storage);
  assert.deepEqual(restoreMockSession(users, storage), added);
  assert.equal(restoreMockSession(setup().users, storage), null);
  saveMockSession(admin.id, storage);
  clearMockSession(storage);
  assert.equal(restoreMockSession(users, storage), null);
});

test('ACC-11: seed credentials, invalid credentials and unavailable session storage remain safe', () => {
  const { users } = setup();
  assert.deepEqual(authenticate(credentials(admin.email), users), { ok: true, user: admin });
  assert.deepEqual(authenticate(credentials(sales.email), users), { ok: true, user: sales });
  const expected = authenticate(credentials(disabled.email), users);
  assert.equal(expected.ok, false);
  assert.deepEqual(authenticate(credentials('unknown@example.com'), users), expected);
  assert.deepEqual(authenticate(credentials(admin.email, 'bad'), users), expected);
  assert.deepEqual(authenticate(null, users), expected);
  const broken = {
    getItem() {
      throw Error('storage');
    },
    setItem() {
      throw Error('storage');
    },
    removeItem() {
      throw Error('storage');
    },
  };
  assert.doesNotThrow(() => saveMockSession(admin.id, broken));
  assert.equal(restoreMockSession(users, broken), null);
  assert.doesNotThrow(() => clearMockSession(broken));
});

test('ACC-12: settings update persists across reads without allowing language or currency writes', () => {
  const { settings } = setup();
  const old = settings.getSettings(admin);
  const saved = settings.updateSettings(admin, {
    companyName: '  Yeni Şirket  ',
    contactEmail: ' SALES@EXAMPLE.COM ',
    language: 'en',
    currency: 'USD',
  });
  assert.deepEqual(saved, {
    companyName: 'Yeni Şirket',
    contactEmail: 'sales@example.com',
    language: 'tr-TR',
    currency: 'TRY',
  });
  assert.deepEqual(settings.getSettings(admin), saved);
  saved.companyName = 'Tampered';
  assert.equal(settings.getSettings(admin).companyName, 'Yeni Şirket');
  assert.deepEqual(setup().settings.getSettings(admin), old);
});

test('ACC-13: invalid settings changes are atomic and non-normal scenarios never mutate', () => {
  const { users, settings } = setup();
  const old = settings.getSettings(admin);
  for (const value of [
    null,
    [],
    { companyName: '', contactEmail: 'x@example.com' },
    { companyName: 'x'.repeat(151), contactEmail: 'x@example.com' },
    { companyName: 'Test', contactEmail: 'bad' },
  ]) {
    assert.throws(() => settings.updateSettings(admin, value), { status: 400 });
  }
  for (const scenario of ['loading', 'empty', 'error', 'success', 'invalid', 'dirty']) {
    assert.deepEqual(
      runAccountMutation(scenario, () => users.createMember(admin, input)),
      { status: 'preview' },
    );
    assert.deepEqual(
      runAccountMutation(scenario, () => users.updateMember(admin, sales.id, input)),
      { status: 'preview' },
    );
    assert.deepEqual(
      runAccountMutation(scenario, () => users.deactivateMember(admin, sales.id)),
      { status: 'preview' },
    );
    assert.deepEqual(
      runAccountMutation(scenario, () =>
        settings.updateSettings(admin, { companyName: 'Changed', contactEmail: 'x@example.com' }),
      ),
      { status: 'preview' },
    );
  }
  assert.deepEqual(users.getMembers(admin), mockMembers);
  assert.deepEqual(settings.getSettings(admin), old);
  assert.equal(
    runAccountMutation('normal', () => users.createMember(admin, input)).status,
    'saved',
  );
});

test('ACC-14: error messages mask unexpected details and preserve known validation guidance', () => {
  for (const status of [400, 401, 403, 404, 409, 500]) {
    assert.ok(
      !getAccountError(new ApiError(status, 'internal-secret')).includes('internal-secret'),
    );
  }
  assert.ok(!getAccountError(new Error('internal-secret')).includes('internal-secret'));
  const { users } = setup();
  try {
    users.createMember(admin, { ...input, email: admin.email });
    assert.fail('expected duplicate email error');
  } catch (cause) {
    assert.match(getAccountError(cause), /zaten kullanılıyor/);
  }
});
