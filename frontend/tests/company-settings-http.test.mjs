import test from 'node:test';
import assert from 'node:assert/strict';

import { httpCompanySettings as api } from '../src/features/settings/http-company-settings.ts';

const input = {
  companyName: 'Mini CRM',
  contactEmail: 'info@example.com',
};

const settings = {
  ...input,
  language: 'tr-TR',
  currency: 'TRY',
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

test('SET-HTTP-01 GET uses correct endpoint and cookies', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/settings/company');
    assert.equal(options.method, 'GET');
    assert.equal(options.credentials, 'same-origin');
    assert.equal(options.cache, 'no-store');

    assert.equal(options.headers.has('X-CSRF-TOKEN'), false);

    return Response.json(settings);
  });

  assert.deepEqual(await api.getSettings(null), settings);
});

test('SET-HTTP-02 PUT sends CSRF and allowed fields only', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);

    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    assert.equal(url, '/api/settings/company');
    assert.equal(options.method, 'PUT');

    assert.equal(options.credentials, 'same-origin');

    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');

    assert.equal(options.headers.get('Content-Type'), 'application/json');

    assert.deepEqual(JSON.parse(options.body), input);

    return Response.json(settings);
  });

  const result = await api.updateSettings(null, {
    ...input,
    id: 99,
    language: 'en-US',
    currency: 'USD',
  });

  assert.deepEqual(result, settings);

  assert.deepEqual(calls, ['/api/auth/csrf', '/api/settings/company']);
});

test('SET-HTTP-03 input is normalized', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    assert.deepEqual(JSON.parse(options.body), input);

    return Response.json(settings);
  });

  await api.updateSettings(null, {
    companyName: '  Mini CRM  ',
    contactEmail: '  INFO@EXAMPLE.COM  ',
  });
});

test('SET-HTTP-04 empty company name is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected request'));

  await assert.rejects(
    api.updateSettings(null, {
      ...input,
      companyName: '   ',
    }),
    { status: 400 },
  );
});

test('SET-HTTP-05 oversized company name is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected request'));

  await assert.rejects(
    api.updateSettings(null, {
      ...input,
      companyName: 'A'.repeat(151),
    }),
    { status: 400 },
  );
});

test('SET-HTTP-06 invalid email is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected request'));

  await assert.rejects(
    api.updateSettings(null, {
      ...input,
      contactEmail: 'invalid',
    }),
    { status: 400 },
  );
});

test('SET-HTTP-07 oversized email is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected request'));

  await assert.rejects(
    api.updateSettings(null, {
      ...input,
      contactEmail: 'a'.repeat(255) + '@example.com',
    }),
    { status: 400 },
  );
});

test('SET-HTTP-08 null characters are rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected request'));

  await assert.rejects(
    api.updateSettings(null, {
      ...input,
      companyName: 'Mini\0CRM',
    }),
    { status: 400 },
  );
});

test('SET-HTTP-09 GET 401 expires the session', async (t) => {
  const expired = watchExpiration(t);

  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }));

  await assert.rejects(api.getSettings(null), { status: 401 });

  assert.equal(expired(), 1);
});

test('SET-HTTP-10 GET 403 preserves the session', async (t) => {
  const expired = watchExpiration(t);

  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 403 }));

  await assert.rejects(api.getSettings(null), { status: 403 });

  assert.equal(expired(), 0);
});

test('SET-HTTP-11 CSRF 401 blocks PUT and expires session', async (t) => {
  const expired = watchExpiration(t);
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return new Response(null, { status: 401 });
  });

  await assert.rejects(api.updateSettings(null, input), { status: 401 });

  assert.equal(expired(), 1);

  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('SET-HTTP-12 CSRF failure blocks PUT', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return new Response(null, { status: 500 });
  });

  await assert.rejects(api.updateSettings(null, input));

  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('SET-HTTP-13 missing CSRF token blocks PUT', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return Response.json({});
  });

  await assert.rejects(api.updateSettings(null, input), { status: 500 });

  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('SET-HTTP-14 PUT 401 expires session without retry', async (t) => {
  const expired = watchExpiration(t);
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    return new Response(null, { status: 401 });
  });

  await assert.rejects(api.updateSettings(null, input), { status: 401 });

  assert.equal(expired(), 1);

  assert.deepEqual(calls, ['/api/auth/csrf', '/api/settings/company']);
});

test('SET-HTTP-15 PUT 403 preserves session', async (t) => {
  const expired = watchExpiration(t);

  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    return new Response(null, { status: 403 });
  });

  await assert.rejects(api.updateSettings(null, input), { status: 403 });

  assert.equal(expired(), 0);
});

test('SET-HTTP-16 backend validation failure is handled', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    return new Response(null, { status: 400 });
  });

  await assert.rejects(api.updateSettings(null, input), { status: 400 });
});

test('SET-HTTP-17 invalid settings response is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...settings,
      companyName: 123,
    }),
  );

  await assert.rejects(api.getSettings(null), { status: 500 });
});

test('SET-HTTP-18 unexpected language or currency is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...settings,
      currency: 'USD',
    }),
  );

  await assert.rejects(api.getSettings(null), { status: 500 });
});

test('SET-HTTP-19 extra response fields are discarded', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...settings,
      id: 1,
      unexpected: 'value',
    }),
  );

  assert.deepEqual(await api.getSettings(null), settings);
});

test('SET-HTTP-20 backend failure never returns mock settings', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 500 }));

  await assert.rejects(api.getSettings(null), { status: 500 });
});
