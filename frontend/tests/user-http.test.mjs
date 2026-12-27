import test from 'node:test';
import assert from 'node:assert/strict';

import { httpUsers as api } from '../src/features/users/http-users.ts';

import { accountMessages } from '../src/lib/account-policy.ts';

const id = '11111111-1111-4111-8111-111111111111';

const input = {
  name: 'Ahmet Yilmaz',
  email: 'ahmet@example.com',
  admin: false,
};

const password = 'Test!Password123';

const member = {
  id,
  ...input,
  active: true,
};

function watchExpiration(t) {
  const browser = new EventTarget();
  let count = 0;

  browser.addEventListener('crm:expired', () => {
    count += 1;
  });

  globalThis.window = browser;

  t.after(() => {
    delete globalThis.window;
  });

  return () => count;
}

test('USR-HTTP-01 list uses GET and session cookies', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/users');
    assert.equal(options.method, 'GET');
    assert.equal(options.credentials, 'same-origin');
    assert.equal(options.cache, 'no-store');

    assert.equal(options.headers.has('X-CSRF-TOKEN'), false);

    return Response.json([member]);
  });

  assert.deepEqual(await api.getMembers(null), [member]);
});

test('USR-HTTP-02 create sends password and editable fields only', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);

    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    assert.equal(url, '/api/users');
    assert.equal(options.method, 'POST');

    assert.equal(options.credentials, 'same-origin');

    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');

    assert.equal(options.headers.get('Content-Type'), 'application/json');

    assert.deepEqual(JSON.parse(options.body), {
      ...input,
      password,
    });

    return Response.json(member, { status: 201 });
  });

  const result = await api.createMember(null, {
    ...input,
    password,
    id: 'untrusted-id',
    active: false,
    securityStamp: 'untrusted-stamp',
    passwordHash: 'untrusted-hash',
  });

  assert.deepEqual(result, member);

  assert.deepEqual(calls, ['/api/auth/csrf', '/api/users']);
});

test('USR-HTTP-03 update never sends password or protected fields', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    assert.equal(url, '/api/users/' + id);
    assert.equal(options.method, 'PUT');

    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');

    assert.deepEqual(JSON.parse(options.body), input);

    return Response.json(member);
  });

  assert.deepEqual(
    await api.updateMember(null, id, {
      ...input,
      password,
      active: false,
      id: 'untrusted-id',
    }),
    member,
  );
});

test('USR-HTTP-04 deactivate uses PATCH and CSRF', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    assert.equal(url, '/api/users/' + id + '/deactivate');

    assert.equal(options.method, 'PATCH');
    assert.equal(options.body, undefined);

    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');

    return Response.json({
      ...member,
      active: false,
    });
  });

  const result = await api.deactivateMember(null, id);

  assert.equal(result.active, false);
});

test('USR-HTTP-05 missing password blocks network access', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected network request'));

  await assert.rejects(api.createMember(null, input), { status: 400 });
});

test('USR-HTTP-06 short password blocks network access', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected network request'));

  await assert.rejects(
    api.createMember(null, {
      ...input,
      password: 'short',
    }),
    { status: 400 },
  );
});

test('USR-HTTP-07 invalid user ID blocks network access', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected network request'));

  await assert.rejects(api.updateMember(null, '../auth/me', input), { status: 400 });

  await assert.rejects(api.deactivateMember(null, '00000000-0000-0000-0000-000000000000'), {
    status: 400,
  });
});

test('USR-HTTP-08 401 expires the session', async (t) => {
  const expired = watchExpiration(t);

  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }));

  await assert.rejects(api.getMembers(null), { status: 401 });

  assert.equal(expired(), 1);
});

test('USR-HTTP-09 403 does not expire the session', async (t) => {
  const expired = watchExpiration(t);

  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 403 }));

  await assert.rejects(api.getMembers(null), { status: 403 });

  assert.equal(expired(), 0);
});

test('USR-HTTP-10 CSRF 401 prevents mutation and expires session', async (t) => {
  const expired = watchExpiration(t);
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return new Response(null, { status: 401 });
  });

  await assert.rejects(
    api.createMember(null, {
      ...input,
      password,
    }),
    { status: 401 },
  );

  assert.equal(expired(), 1);

  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('USR-HTTP-11 CSRF failure prevents mutation', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return new Response(null, { status: 500 });
  });

  await assert.rejects(
    api.createMember(null, {
      ...input,
      password,
    }),
  );

  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('USR-HTTP-12 missing CSRF token prevents mutation', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return Response.json({});
  });

  await assert.rejects(
    api.createMember(null, {
      ...input,
      password,
    }),
    { status: 500 },
  );

  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('USR-HTTP-13 duplicate email maps to Turkish error', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    return Response.json(
      {
        title: 'The email address is already in use.',
      },
      { status: 409 },
    );
  });

  await assert.rejects(
    api.createMember(null, {
      ...input,
      password,
    }),
    {
      status: 409,
      message: accountMessages.duplicateEmail,
    },
  );

  assert.equal(calls.length, 2);
});

test('USR-HTTP-14 self-deactivation maps to Turkish error', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    return Response.json(
      {
        title: 'You cannot deactivate your own account.',
      },
      { status: 409 },
    );
  });

  await assert.rejects(api.deactivateMember(null, id), {
    status: 409,
    message: accountMessages.selfDisable,
  });
});

test('USR-HTTP-15 self-demotion maps to Turkish error', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    return Response.json(
      {
        title: 'You cannot remove your own administrator role.',
      },
      { status: 409 },
    );
  });

  await assert.rejects(api.updateMember(null, id, input), {
    status: 409,
    message: accountMessages.selfRole,
  });
});

test('USR-HTTP-16 last administrator conflict maps correctly', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    return Response.json(
      {
        title: 'At least one active administrator is required.',
      },
      { status: 409 },
    );
  });

  await assert.rejects(api.deactivateMember(null, id), {
    status: 409,
    message: accountMessages.lastAdmin,
  });
});

test('USR-HTTP-17 malformed list response is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ items: [member] }));

  await assert.rejects(api.getMembers(null), { status: 500 });
});

test('USR-HTTP-18 malformed member response is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json([
      {
        ...member,
        admin: 'false',
      },
    ]),
  );

  await assert.rejects(api.getMembers(null), { status: 500 });
});

test('USR-HTTP-19 sensitive response fields are discarded', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json([
      {
        ...member,
        passwordHash: 'unexpected',
        securityStamp: 'unexpected',
      },
    ]),
  );

  assert.deepEqual(await api.getMembers(null), [member]);
});

test('USR-HTTP-20 invalid input is rejected before network access', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected network request'));

  await assert.rejects(
    api.createMember(null, {
      ...input,
      email: 'invalid-email',
      password,
    }),
    { status: 400 },
  );

  await assert.rejects(
    api.createMember(null, {
      ...input,
      admin: 'false',
      password,
    }),
    { status: 400 },
  );
});

test('USR-HTTP-21 unknown user returns 404', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    return new Response(null, { status: 404 });
  });

  await assert.rejects(api.deactivateMember(null, id), { status: 404 });
});

test('USR-HTTP-22 backend failure never returns mock data', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 500 }));

  await assert.rejects(api.getMembers(null), { status: 500 });
});

test('USR-HTTP-23 mutation 401 expires session without retry', async (t) => {
  const expired = watchExpiration(t);
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    return new Response(null, { status: 401 });
  });

  await assert.rejects(api.updateMember(null, id, input), { status: 401 });

  assert.equal(expired(), 1);

  assert.deepEqual(calls, ['/api/auth/csrf', '/api/users/' + id]);
});
