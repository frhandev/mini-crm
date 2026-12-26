import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../src/lib/api-error.ts';
import {
  httpQuotations as api,
  QuotationWriteOutcomeUnknownError,
} from '../src/features/quotations/http-quotations.ts';
import {
  saveNewQuotation,
  getQuotationCreationError,
} from '../src/features/quotations/quotation-creation.ts';
import {
  saveDraftQuotation,
  saveQuotationStatus,
  getQuotationMutationError,
  requiresQuotationReload,
} from '../src/features/quotations/quotation-mutations.ts';

const id = '11111111-1111-4111-8111-111111111111';
const customerId = '22222222-2222-4222-8222-222222222222';
const tag = '"33333333-3333-4333-8333-333333333333"';
const nextTag = '"44444444-4444-4444-8444-444444444444"';
const finalTag = '"55555555-5555-4555-8555-555555555555"';
const items = [{ description: ' Hosting ', quantity: 2, unitPrice: 500 }];
const input = {
  customerId,
  items: [{ description: 'Hosting', quantity: 2, unitPrice: 500 }],
};
const quote = {
  id,
  reference: 'QUO-2026-0001',
  customerId,
  createdAt: '2026-12-26T12:00:00Z',
  status: 'Draft',
  items: input.items,
  totalAmount: 1000,
};

function respond(data = quote, etag = tag, status = 200) {
  return Response.json(data, { status, headers: { ETag: etag } });
}

function mockWrite(t, handler) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);
    if (url === '/api/auth/csrf') return Response.json({ token: 'csrf' });
    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');
    return handler(url, options);
  });
  return calls;
}

test('creation helper trims fields and returns persisted reference and ETag', async (t) => {
  const calls = mockWrite(t, (url, options) => {
    assert.equal(url, '/api/quotations');
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), input);
    return respond(quote, tag, 201);
  });
  assert.deepEqual(await saveNewQuotation(api, null, 'normal', customerId, items), {
    status: 'created',
    quotation: { ...quote, etag: tag },
  });
  assert.deepEqual(calls, ['/api/auth/csrf', '/api/quotations']);
});

test('draft helper forwards original ETag and returns persisted new version', async (t) => {
  const calls = mockWrite(t, (url, options) => {
    assert.equal(url, '/api/quotations/' + id);
    assert.equal(options.method, 'PUT');
    assert.equal(options.headers.get('If-Match'), tag);
    assert.deepEqual(JSON.parse(options.body), input);
    return respond(quote, nextTag);
  });
  assert.deepEqual(await saveDraftQuotation(api, null, 'normal', id, customerId, items, tag), {
    status: 'updated',
    quotation: { ...quote, etag: nextTag },
  });
  assert.equal(calls.length, 2);
});

test('status helper chains server versions through Sent and terminal outcomes', async (t) => {
  for (const terminal of ['Accepted', 'Rejected']) {
    let version = tag;
    const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
      if (url === '/api/auth/csrf') return Response.json({ token: 'csrf' });
      assert.equal(url, '/api/quotations/' + id + '/status');
      assert.equal(options.method, 'PATCH');
      assert.equal(options.headers.get('X-CSRF-TOKEN'), 'csrf');
      assert.equal(options.headers.get('If-Match'), version);
      const status = version === tag ? 'Sent' : terminal;
      assert.deepEqual(JSON.parse(options.body), { status });
      version = version === tag ? nextTag : finalTag;
      return respond({ ...quote, status }, version);
    });
    const sent = await saveQuotationStatus(api, null, 'normal', id, 'Sent', tag);
    assert.equal(sent.quotation.status, 'Sent');
    assert.equal(sent.quotation.etag, nextTag);
    const done = await saveQuotationStatus(api, null, 'normal', id, terminal, sent.quotation.etag);
    assert.equal(done.quotation.status, terminal);
    assert.equal(done.quotation.etag, finalTag);
    assert.equal(mock.mock.callCount(), 4);
    mock.mock.restore();
  }
});

test('preview never sends a request in any write helper', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Preview must not fetch'));
  for (const scenario of ['dirty', 'invalid']) {
    assert.deepEqual(await saveNewQuotation(api, null, scenario, customerId, items), {
      status: 'preview',
    });
    assert.deepEqual(await saveDraftQuotation(api, null, scenario, id, customerId, items, tag), {
      status: 'preview',
    });
    assert.deepEqual(await saveQuotationStatus(api, null, scenario, id, 'Sent', tag), {
      status: 'preview',
    });
  }
});

test('stale ETag propagates 412 without automatic retry', async (t) => {
  const calls = mockWrite(t, () => new Response(null, { status: 412 }));
  await assert.rejects(saveDraftQuotation(api, null, 'normal', id, customerId, items, tag), {
    status: 412,
  });
  assert.deepEqual(calls, ['/api/auth/csrf', '/api/quotations/' + id]);
});

test('missing ETag blocks draft and status before CSRF', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('No request allowed'));
  await assert.rejects(saveDraftQuotation(api, null, 'normal', id, customerId, items), {
    status: 428,
  });
  await assert.rejects(saveQuotationStatus(api, null, 'normal', id, 'Sent'), { status: 428 });
});

test('conflict errors require reload and expose safe messages', async (t) => {
  for (const status of [404, 409, 412, 428]) {
    const error = new ApiError(status, 'private details');
    assert.equal(requiresQuotationReload(error), true);
    assert.doesNotMatch(getQuotationMutationError(error, 'update'), /private details/);
  }
  for (const status of [400, 401, 403, 500]) {
    assert.equal(requiresQuotationReload(new ApiError(status, '')), false);
  }
  const unknown = new QuotationWriteOutcomeUnknownError();
  assert.equal(getQuotationCreationError(unknown), unknown.message);
  assert.equal(getQuotationMutationError(unknown, 'status'), unknown.message);
  mockWrite(t, () => new Response(null, { status: 409 }));
  await assert.rejects(saveNewQuotation(api, null, 'normal', customerId, items), (error) => {
    assert.equal(error.status, 409);
    assert.match(getQuotationCreationError(error), /teklif listesini kontrol edin/);
    return true;
  });
});

test('successful write missing ETag has unknown outcome', async (t) => {
  const calls = mockWrite(t, () => Response.json(quote, { status: 201 }));
  await assert.rejects(
    saveNewQuotation(api, null, 'normal', customerId, items),
    QuotationWriteOutcomeUnknownError,
  );
  assert.equal(calls.length, 2);
});

test('network failure after write begins has unknown outcome', async (t) => {
  const calls = mockWrite(t, () => {
    throw new TypeError('Network disconnected');
  });
  await assert.rejects(
    saveNewQuotation(api, null, 'normal', customerId, items),
    QuotationWriteOutcomeUnknownError,
  );
  assert.equal(calls.length, 2);
});

test('server 500 after write begins has unknown outcome', async (t) => {
  const calls = mockWrite(t, () => new Response(null, { status: 500 }));
  await assert.rejects(
    saveQuotationStatus(api, null, 'normal', id, 'Sent', tag),
    QuotationWriteOutcomeUnknownError,
  );
  assert.equal(calls.length, 2);
});

test('malformed write response has unknown outcome', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === '/api/auth/csrf') return Response.json({ token: 'csrf' });
    return new Response('invalid json', { headers: { ETag: tag } });
  });
  await assert.rejects(
    saveDraftQuotation(api, null, 'normal', id, customerId, items, tag),
    QuotationWriteOutcomeUnknownError,
  );
  assert.equal(mock.mock.callCount(), 2);
});
