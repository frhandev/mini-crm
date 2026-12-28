import test from 'node:test';
import assert from 'node:assert/strict';
import { httpCustomers as api } from '../src/features/customers/http-customers.ts';
import { saveCustomerForm } from '../src/features/customers/customer-form.ts';

const id = '11111111-1111-4111-8111-111111111111';

const input = {
  name: 'Ali',
  companyName: 'ABC',
  email: 'a@b.co',
  phone: '1',
};

const customer = {
  id,
  ...input,
  createdAt: '2026-12-26T12:00:00Z',
  isArchived: false,
};

test('edit uses original ETag and CSRF, never retries conflict', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);

    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    if (options.method === 'GET') {
      return Response.json(customer, { headers: { ETag: '"v1"' } });
    }

    assert.equal(options.headers.get('If-Match'), '"v1"');

    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');

    assert.deepEqual(JSON.parse(options.body), input);

    return new Response(null, { status: 412 });
  });

  const c = await api.getCustomerById(null, id);

  await assert.rejects(saveCustomerForm(api, null, id, input, c.etag), { status: 412 });

  assert.equal(calls.length, 3);
});

test('missing ETag blocks save before network', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail());

  await assert.rejects(api.updateCustomer(null, id, input), { status: 428 });
});

test('archive accepts empty 204', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    assert.equal(options.method, 'PATCH');

    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');

    return new Response(null, { status: 204 });
  });

  await api.archiveCustomer(null, id);
});

// Package 04.04 regression tests

test('list forwards query parameters including false', async (t) => {
  const result = {
    items: [],
    page: 2,
    pageSize: 6,
    totalCount: 0,
    totalPages: 0,
  };

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const parsed = new URL(url, 'https://localhost:7080');

    assert.equal(parsed.pathname, '/api/customers');
    assert.equal(parsed.searchParams.get('search'), 'Konya & Test');
    assert.equal(parsed.searchParams.get('isArchived'), 'false');
    assert.equal(parsed.searchParams.get('page'), '2');
    assert.equal(parsed.searchParams.get('pageSize'), '6');
    assert.equal(parsed.searchParams.get('sortOrder'), 'oldest');

    assert.equal(options.method, 'GET');
    assert.equal(options.credentials, 'same-origin');
    assert.equal(options.cache, 'no-store');

    return Response.json(result);
  });

  assert.deepEqual(
    await api.getCustomers(null, {
      search: 'Konya & Test',
      isArchived: false,
      page: 2,
      pageSize: 6,
      sortOrder: 'oldest',
    }),
    result,
  );
});

test('create sends only editable customer fields', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);

    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    assert.equal(url, '/api/customers');
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'same-origin');
    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');
    assert.equal(options.headers.get('Content-Type'), 'application/json');

    assert.deepEqual(JSON.parse(options.body), input);

    return Response.json(customer, { status: 201 });
  });

  const result = await api.createCustomer(null, {
    ...input,
    id: 'untrusted-id',
    isArchived: true,
    admin: true,
    createdAt: 'untrusted-date',
    etag: 'untrusted-tag',
  });

  assert.equal(result.id, id);
  assert.equal(calls.length, 2);
});

test('customer 401 notifies session expiration', async (t) => {
  const browser = new EventTarget();

  let expired = 0;

  browser.addEventListener('crm:expired', () => {
    expired += 1;
  });

  globalThis.window = browser;

  t.after(() => {
    delete globalThis.window;
  });

  t.mock.method(globalThis, 'fetch', async () => {
    return new Response(null, { status: 401 });
  });

  await assert.rejects(api.getCustomers(null), { status: 401 });

  assert.equal(expired, 1);
});

test('customer 403 does not expire the session', async (t) => {
  const browser = new EventTarget();

  let expired = 0;

  browser.addEventListener('crm:expired', () => {
    expired += 1;
  });

  globalThis.window = browser;

  t.after(() => {
    delete globalThis.window;
  });

  t.mock.method(globalThis, 'fetch', async () => {
    return new Response(null, { status: 403 });
  });

  await assert.rejects(api.getCustomers(null), { status: 403 });

  assert.equal(expired, 0);
});

test('CSRF 401 expires session without sending mutation', async (t) => {
  const browser = new EventTarget();

  let expired = 0;
  const calls = [];

  browser.addEventListener('crm:expired', () => {
    expired += 1;
  });

  globalThis.window = browser;

  t.after(() => {
    delete globalThis.window;
  });

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return new Response(null, { status: 401 });
  });

  await assert.rejects(api.createCustomer(null, input), { status: 401 });

  assert.equal(expired, 1);
  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('failed CSRF request prevents mutation', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return new Response(null, { status: 500 });
  });

  await assert.rejects(api.createCustomer(null, input));

  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('invalid customer ID is rejected before network access', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail());

  await assert.rejects(api.getCustomerById(null, '../auth/me'), { status: 400 });
});
