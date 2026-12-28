import test from 'node:test';
import assert from 'node:assert/strict';

import { authApi, csrfToken } from '../src/features/auth/auth-api.ts';

const member = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Selin Test',
  email: 'selin@example.com',
  admin: true,
  active: true,
};

const credentials = {
  email: 'selin@example.com',
  password: 'Example!Password123',
};

test('AUTH-RESPONSE-01 valid member is accepted', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(member));

  assert.deepEqual(await authApi.me(), member);
});

test('AUTH-RESPONSE-02 invalid JSON is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('invalid json'));

  await assert.rejects(authApi.me(), {
    status: 500,
  });
});

test('AUTH-RESPONSE-03 invalid member ID is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...member,
      id: 'invalid',
    }),
  );

  await assert.rejects(authApi.me(), {
    status: 500,
  });
});

test('AUTH-RESPONSE-04 zero UUID is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...member,
      id: '00000000-0000-0000-0000-000000000000',
    }),
  );

  await assert.rejects(authApi.me(), {
    status: 500,
  });
});

test('AUTH-RESPONSE-05 invalid admin type is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...member,
      admin: 'true',
    }),
  );

  await assert.rejects(authApi.me(), {
    status: 500,
  });
});

test('AUTH-RESPONSE-06 inactive member is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...member,
      active: false,
    }),
  );

  await assert.rejects(authApi.me(), {
    status: 500,
  });
});

test('AUTH-RESPONSE-07 additional fields are discarded', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...member,
      passwordHash: 'test-placeholder',
      securityStamp: 'test-placeholder',
    }),
  );

  assert.deepEqual(await authApi.me(), member);
});

test('AUTH-RESPONSE-08 invalid CSRF token prevents login', async (t) => {
  let calls = 0;

  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;

    return Response.json({ token: '' });
  });

  await assert.rejects(authApi.login(credentials), { status: 500 });

  assert.equal(calls, 1);
});

test('AUTH-RESPONSE-09 login sends allowlisted fields', async (t) => {
  let calls = 0;

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls += 1;

    if (url === '/api/auth/csrf') {
      return Response.json({
        token: 'test-csrf-token',
      });
    }

    assert.equal(url, '/api/auth/login');
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'same-origin');
    assert.equal(options.cache, 'no-store');

    assert.equal(options.headers['X-CSRF-TOKEN'], 'test-csrf-token');

    assert.deepEqual(JSON.parse(options.body), credentials);

    return Response.json(member);
  });

  const result = await authApi.login({
    ...credentials,
    admin: true,
    active: true,
  });

  assert.deepEqual(result, member);
  assert.equal(calls, 2);
});

test('AUTH-RESPONSE-10 malformed login response is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === '/api/auth/csrf') {
      return Response.json({
        token: 'test-token',
      });
    }

    return Response.json({
      admin: true,
    });
  });

  await assert.rejects(authApi.login(credentials), { status: 500 });
});

test('AUTH-RESPONSE-11 logout accepts expired session', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === '/api/auth/csrf') {
      return Response.json({
        token: 'test-token',
      });
    }

    return new Response(null, { status: 401 });
  });

  await assert.doesNotReject(authApi.logout());
});

test('AUTH-RESPONSE-12 expired CSRF request ends logout', async (t) => {
  let calls = 0;

  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;

    return new Response(null, { status: 401 });
  });

  await assert.doesNotReject(authApi.logout());

  assert.equal(calls, 1);
});

test('AUTH-RESPONSE-13 logout server failure is propagated', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === '/api/auth/csrf') {
      return Response.json({
        token: 'test-token',
      });
    }

    return new Response(null, { status: 500 });
  });

  await assert.rejects(authApi.logout(), {
    status: 500,
  });
});

test('AUTH-RESPONSE-14 missing CSRF token is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({}));

  await assert.rejects(csrfToken(), {
    status: 500,
  });
});
