import test from 'node:test';
import assert from 'node:assert/strict';

import {
  httpQuotations as api,
  QuotationWriteOutcomeUnknownError,
} from '../src/features/quotations/http-quotations.ts';

const id = '11111111-1111-4111-8111-111111111111';

const customerId = '22222222-2222-4222-8222-222222222222';

const tag = '"33333333-3333-4333-8333-333333333333"';

const nextTag = '"44444444-4444-4444-8444-444444444444"';

const input = {
  customerId,
  items: [
    {
      description: 'Laptop',
      quantity: 2,
      unitPrice: 500,
    },
  ],
};

const quotation = {
  id,
  reference: 'QUO-2026-0001',
  customerId,
  createdAt: '2026-12-26T12:00:00Z',
  status: 'Draft',
  items: input.items,
  totalAmount: 1000,
};

function versionedResponse(data = quotation, etag = tag, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      ETag: etag,
    },
  });
}

function observeExpiration(t) {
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

test('list forwards supported query parameters', async (t) => {
  const result = {
    items: [quotation],
    page: 2,
    pageSize: 6,
    totalCount: 7,
    totalPages: 2,
  };

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const parsed = new URL(url, 'https://localhost:7080');

    assert.equal(parsed.pathname, '/api/quotations');

    assert.equal(parsed.searchParams.get('search'), 'Konya & Test');

    assert.equal(parsed.searchParams.get('status'), 'Draft');

    assert.equal(parsed.searchParams.get('customerId'), customerId);

    assert.equal(parsed.searchParams.get('page'), '2');

    assert.equal(parsed.searchParams.get('pageSize'), '6');

    assert.equal(parsed.searchParams.get('sortOrder'), 'oldest');

    assert.equal(options.method, 'GET');

    assert.equal(options.credentials, 'same-origin');

    assert.equal(options.cache, 'no-store');

    return Response.json(result);
  });

  assert.deepEqual(
    await api.getQuotations(null, {
      search: 'Konya & Test',
      status: 'Draft',
      customerId,
      page: 2,
      pageSize: 6,
      sortOrder: 'oldest',
    }),
    result,
  );
});

test('detail preserves the response ETag', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, `/api/quotations/${id}`);

    return versionedResponse();
  });

  const result = await api.getQuotationById(null, id);

  assert.deepEqual(result, {
    ...quotation,
    etag: tag,
  });
});

test('create filters protected fields and preserves ETag', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);

    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    assert.equal(url, '/api/quotations');
    assert.equal(options.method, 'POST');

    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');

    assert.equal(options.headers.get('Content-Type'), 'application/json');

    assert.equal(options.headers.has('If-Match'), false);

    assert.deepEqual(JSON.parse(options.body), input);

    return versionedResponse(quotation, tag, 201);
  });

  const result = await api.createQuotation(null, {
    ...input,
    id: 'untrusted-id',
    status: 'Accepted',
    reference: 'untrusted-reference',
    totalAmount: 1,
    etag: 'untrusted-tag',

    items: input.items.map((item) => ({
      ...item,
      id: 'untrusted-item-id',
      totalAmount: 1,
    })),
  });

  assert.equal(result.id, id);
  assert.equal(result.totalAmount, 1000);
  assert.equal(result.etag, tag);
  assert.equal(calls.length, 2);
});

test('update sends the original ETag and returns the new version', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    assert.equal(url, `/api/quotations/${id}`);
    assert.equal(options.method, 'PUT');

    assert.equal(options.headers.get('If-Match'), tag);

    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');

    assert.deepEqual(JSON.parse(options.body), input);

    return versionedResponse(quotation, nextTag);
  });

  const result = await api.updateQuotation(
    null,
    id,
    {
      ...input,
      totalAmount: 1,
      status: 'Accepted',
    },
    tag,
  );

  assert.equal(result.etag, nextTag);
});

test('status mutation sends only status and the original ETag', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    assert.equal(url, `/api/quotations/${id}/status`);

    assert.equal(options.method, 'PATCH');

    assert.equal(options.headers.get('If-Match'), tag);

    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');

    assert.deepEqual(JSON.parse(options.body), { status: 'Sent' });

    return versionedResponse(
      {
        ...quotation,
        status: 'Sent',
      },
      nextTag,
    );
  });

  const result = await api.changeQuotationStatus(
    null,
    id,
    {
      status: 'Sent',
      totalAmount: 1,
      customerId: 'untrusted-customer',
    },
    tag,
  );

  assert.equal(result.status, 'Sent');
  assert.equal(result.etag, nextTag);
});

test('missing ETag prevents update and status requests', async (t) => {
  t.mock.method(globalThis, 'fetch', () => {
    assert.fail('Network access is not allowed');
  });

  await assert.rejects(api.updateQuotation(null, id, input), { status: 428 });

  await assert.rejects(
    api.changeQuotationStatus(null, id, {
      status: 'Sent',
    }),
    { status: 428 },
  );
});

test('malformed ETags prevent network access', async (t) => {
  t.mock.method(globalThis, 'fetch', () => {
    assert.fail('Network access is not allowed');
  });

  for (const invalidTag of [
    '*',
    'unquoted',
    `W/${tag}`,
    '"00000000-0000-0000-0000-000000000000"',
    '"AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA"',
    `${tag}, ${nextTag}`,
  ]) {
    await assert.rejects(api.updateQuotation(null, id, input, invalidTag), { status: 400 });
  }
});

test('invalid UUIDs are rejected before network access', async (t) => {
  t.mock.method(globalThis, 'fetch', () => {
    assert.fail('Network access is not allowed');
  });

  for (const invalidId of ['../auth/me', 'invalid', '00000000-0000-0000-0000-000000000000']) {
    await assert.rejects(api.getQuotationById(null, invalidId), { status: 400 });

    await assert.rejects(
      api.getQuotations(null, {
        customerId: invalidId,
      }),
      { status: 400 },
    );

    await assert.rejects(
      api.createQuotation(null, {
        ...input,
        customerId: invalidId,
      }),
      { status: 400 },
    );
  }
});

test('missing response ETag is treated as an API failure', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    return Response.json(quotation);
  });

  await assert.rejects(api.getQuotationById(null, id), { status: 500 });
});

test('invalid response ETag is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    return versionedResponse(quotation, 'invalid-tag');
  });

  await assert.rejects(api.getQuotationById(null, id), { status: 500 });
});

test('HTTP 401 notifies session expiration', async (t) => {
  const expired = observeExpiration(t);

  t.mock.method(globalThis, 'fetch', async () => {
    return new Response(null, {
      status: 401,
    });
  });

  await assert.rejects(api.getQuotations(null), { status: 401 });

  assert.equal(expired(), 1);
});

test('HTTP 403 preserves the session', async (t) => {
  const expired = observeExpiration(t);

  t.mock.method(globalThis, 'fetch', async () => {
    return new Response(null, {
      status: 403,
    });
  });

  await assert.rejects(api.getQuotations(null), { status: 403 });

  assert.equal(expired(), 0);
});

test('CSRF 401 expires session without sending mutation', async (t) => {
  const expired = observeExpiration(t);

  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return new Response(null, {
      status: 401,
    });
  });

  await assert.rejects(api.createQuotation(null, input), { status: 401 });

  assert.equal(expired(), 1);

  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('failed CSRF acquisition prevents mutation', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return new Response(null, {
      status: 500,
    });
  });

  await assert.rejects(api.createQuotation(null, input), { status: 500 });

  assert.deepEqual(calls, ['/api/auth/csrf']);
});

test('empty CSRF token prevents mutation', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);

    return Response.json({
      token: '',
    });
  });

  await assert.rejects(api.createQuotation(null, input), { status: 500 });

  assert.deepEqual(calls, ['/api/auth/csrf']);
});

for (const status of [400, 401, 403, 404, 409, 412, 428, 500]) {
  test(`HTTP ${status} is preserved without retry`, async (t) => {
    const calls = [];

    t.mock.method(globalThis, 'fetch', async (url) => {
      calls.push(url);

      if (url === '/api/auth/csrf') {
        return Response.json({
          token: 'csrf',
        });
      }

      return new Response(null, {
        status,
      });
    });

    await assert.rejects(
      api.updateQuotation(null, id, input, tag),
      status === 500 ? QuotationWriteOutcomeUnknownError : { status },
    );

    assert.deepEqual(calls, ['/api/auth/csrf', `/api/quotations/${id}`]);
  });
}

test('network failures are propagated without fallback', async (t) => {
  let calls = 0;

  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;

    throw new TypeError('Network unavailable');
  });

  await assert.rejects(api.getQuotations(null), TypeError);

  assert.equal(calls, 1);
});
