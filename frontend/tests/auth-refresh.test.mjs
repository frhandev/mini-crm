import test from 'node:test';
import assert from 'node:assert/strict';

import { authApi } from '../src/features/auth/auth-api.ts';

const member = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Selin Test',
  email: 'selin@example.com',
  admin: true,
  active: true,
};

test('REFRESH-01 me requests current account with cookies', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/auth/me');
    assert.equal(options.credentials, 'same-origin');
    assert.equal(options.cache, 'no-store');

    assert.equal(options.method ?? 'GET', 'GET');

    return Response.json(member);
  });

  assert.deepEqual(await authApi.me(), member);
});

test('REFRESH-02 me returns updated account information', async (t) => {
  const updated = {
    ...member,
    name: 'Updated Admin',
    email: 'updated@example.com',
  };

  let current = member;

  t.mock.method(globalThis, 'fetch', async () => Response.json(current));

  assert.deepEqual(await authApi.me(), member);

  current = updated;

  assert.deepEqual(await authApi.me(), updated);
});

test('REFRESH-03 expired session returns null', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }));

  assert.equal(await authApi.me(), null);
});

test('REFRESH-04 forbidden response is not treated as logout', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 403 }));

  await assert.rejects(authApi.me(), { status: 403 });
});

test('REFRESH-05 server failure is propagated', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 500 }));

  await assert.rejects(authApi.me(), { status: 500 });
});

test('REFRESH-06 network failure is propagated', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Network error');
  });

  await assert.rejects(authApi.me(), {
    name: 'TypeError',
    message: 'Network error',
  });
});
