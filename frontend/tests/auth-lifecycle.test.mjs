import test from 'node:test';
import assert from 'node:assert/strict';

import { createAuthLifecycle } from '../src/features/auth/auth-lifecycle.ts';

function deferred() {
  let resolve;

  const promise = new Promise((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

test('LIFECYCLE-01 latest read is current', () => {
  const lifecycle = createAuthLifecycle();

  const first = lifecycle.beginRead();
  const second = lifecycle.beginRead();

  assert.equal(lifecycle.isCurrent(first), false);
  assert.equal(lifecycle.isCurrent(second), true);
});

test('LIFECYCLE-02 expiration invalidates pending reads', () => {
  const lifecycle = createAuthLifecycle();

  const ticket = lifecycle.beginRead();

  lifecycle.invalidate();

  assert.equal(lifecycle.isCurrent(ticket), false);
});

test('LIFECYCLE-03 logout invalidates earlier refresh', () => {
  const lifecycle = createAuthLifecycle();

  const refresh = lifecycle.beginRead();
  const logout = lifecycle.beginMutation('logout');

  assert.notEqual(logout, null);
  assert.equal(lifecycle.isCurrent(refresh), false);
  assert.equal(lifecycle.isCurrent(logout), true);
});

test('LIFECYCLE-04 refresh is blocked during logout', () => {
  const lifecycle = createAuthLifecycle();

  const logout = lifecycle.beginMutation('logout');

  assert.equal(lifecycle.beginRead(), null);
  assert.equal(lifecycle.isCurrent(logout), true);
});

test('LIFECYCLE-05 refresh is blocked during login', () => {
  const lifecycle = createAuthLifecycle();

  const login = lifecycle.beginMutation('login');

  assert.equal(lifecycle.beginRead(), null);
  assert.equal(lifecycle.isCurrent(login), true);
});

test('LIFECYCLE-06 duplicate login is blocked', () => {
  const lifecycle = createAuthLifecycle();

  const first = lifecycle.beginMutation('login');

  assert.notEqual(first, null);
  assert.equal(lifecycle.beginMutation('login'), null);
});

test('LIFECYCLE-07 duplicate logout is blocked', () => {
  const lifecycle = createAuthLifecycle();

  const first = lifecycle.beginMutation('logout');

  assert.notEqual(first, null);
  assert.equal(lifecycle.beginMutation('logout'), null);
});

test('LIFECYCLE-08 login and logout cannot overlap', () => {
  const lifecycle = createAuthLifecycle();

  lifecycle.beginMutation('login');

  assert.equal(lifecycle.beginMutation('logout'), null);

  lifecycle.finishMutation();

  lifecycle.beginMutation('logout');

  assert.equal(lifecycle.beginMutation('login'), null);
});

test('LIFECYCLE-09 reads resume after mutation completes', () => {
  const lifecycle = createAuthLifecycle();

  lifecycle.beginMutation('logout');
  lifecycle.invalidate();
  lifecycle.finishMutation();

  const ticket = lifecycle.beginRead();

  assert.notEqual(ticket, null);
  assert.equal(lifecycle.isCurrent(ticket), true);
});

test('LIFECYCLE-10 stale refresh cannot restore logged-out state', async () => {
  const lifecycle = createAuthLifecycle();

  const response = deferred();

  let user = { id: 'old-user' };

  const ticket = lifecycle.beginRead();

  const refresh = response.promise.then((member) => {
    if (lifecycle.isCurrent(ticket)) {
      user = member;
    }
  });

  lifecycle.beginMutation('logout');
  lifecycle.invalidate();

  user = null;

  lifecycle.finishMutation();

  response.resolve({ id: 'old-user' });

  await refresh;

  assert.equal(user, null);
});

test('LIFECYCLE-11 expiration invalidates pending login', () => {
  const lifecycle = createAuthLifecycle();

  const login = lifecycle.beginMutation('login');

  lifecycle.invalidate();

  assert.equal(lifecycle.isCurrent(login), false);

  lifecycle.finishMutation();

  assert.notEqual(lifecycle.beginMutation('login'), null);
});

test('LIFECYCLE-12 failed mutation releases the lock', async () => {
  const lifecycle = createAuthLifecycle();

  async function failingLogout() {
    lifecycle.beginMutation('logout');

    try {
      throw new Error('Network failure');
    } finally {
      lifecycle.finishMutation();
    }
  }

  await assert.rejects(failingLogout(), {
    message: 'Network failure',
  });

  assert.notEqual(lifecycle.beginMutation('logout'), null);
});
