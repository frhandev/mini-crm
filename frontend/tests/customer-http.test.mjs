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

test('edit uses original ETag and CSRF, never retries conflict', async (t) => {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);

    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    if (options.method === 'GET') {
      return Response.json({ id }, { headers: { ETag: '"v1"' } });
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
