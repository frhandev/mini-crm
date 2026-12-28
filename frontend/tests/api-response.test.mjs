import test from 'node:test';
import assert from 'node:assert/strict';

import { parseCustomer, parseQuotation, parseMember, parsePage } from '../src/lib/api-response.ts';

import { httpCustomers } from '../src/features/customers/http-customers.ts';

import {
  httpQuotations,
  QuotationWriteOutcomeUnknownError,
} from '../src/features/quotations/http-quotations.ts';

import { httpUsers } from '../src/features/users/http-users.ts';

import { httpCompanySettings } from '../src/features/settings/http-company-settings.ts';

const id = '11111111-1111-4111-8111-111111111111';

const customerId = '22222222-2222-4222-8222-222222222222';

const tag = '"33333333-3333-4333-8333-333333333333"';

const zeroId = '00000000-0000-0000-0000-000000000000';

const customer = {
  id: customerId,
  name: 'Ali',
  companyName: 'Test Company',
  email: 'ali@example.com',
  phone: '05000000000',
  createdAt: '2026-12-26T12:00:00Z',
  isArchived: false,
};

const member = {
  id,
  name: 'Test User',
  email: 'user@example.com',
  admin: true,
  active: true,
};

const quotation = {
  id,
  customerId,
  reference: 'QUO-2026-0001',
  createdAt: '2026-12-26T12:00:00Z',
  status: 'Draft',
  items: [
    {
      description: 'Service',
      quantity: 2,
      unitPrice: 10.25,
    },
  ],
  totalAmount: 20.5,
};

function page(items) {
  return {
    items,
    page: 1,
    pageSize: 20,
    totalCount: items.length,
    totalPages: items.length ? 1 : 0,
  };
}

test('RESPONSE-01 valid customer is accepted', () => {
  assert.deepEqual(parseCustomer(customer), customer);
});

test('RESPONSE-02 invalid customer fields are rejected', () => {
  for (const invalid of [
    null,
    [],
    { ...customer, id: zeroId },
    { ...customer, name: '' },
    { ...customer, isArchived: 'false' },
    { ...customer, createdAt: 'invalid-date' },
    { ...customer, phone: 123 },
  ]) {
    assert.throws(() => parseCustomer(invalid), { status: 500 });
  }
});

test('RESPONSE-03 extra customer fields are discarded', () => {
  assert.deepEqual(
    parseCustomer({
      ...customer,
      admin: true,
      etag: 'untrusted',
      internalData: 'test',
    }),
    customer,
  );
});

test('RESPONSE-04 malformed pagination is rejected', () => {
  for (const invalid of [
    null,
    [],
    { ...page([]), items: null },
    { ...page([]), page: 0 },
    { ...page([]), pageSize: 101 },
    { ...page([]), totalCount: -1 },
    { ...page([]), totalPages: 5 },
    { ...page([customer]), totalCount: 0 },
  ]) {
    assert.throws(() => parsePage(invalid, parseCustomer), { status: 500 });
  }
});

test('RESPONSE-05 malformed customer list fails closed', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(page([customer, { ...customer, id: zeroId }])),
  );

  await assert.rejects(httpCustomers.getCustomers(null), { status: 500 });
});

test('RESPONSE-06 invalid JSON becomes a controlled API error', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>Invalid response</html>'));

  await assert.rejects(httpCustomers.getCustomers(null), { status: 500 });
});

test('RESPONSE-07 customer detail requires ETag', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(customer));

  await assert.rejects(httpCustomers.getCustomerById(null, customerId), { status: 500 });
});

test('RESPONSE-08 customer detail rejects mismatched ID', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ...customer, id }, { headers: { ETag: '"v1"' } }),
  );

  await assert.rejects(httpCustomers.getCustomerById(null, customerId), { status: 500 });
});

test('RESPONSE-09 valid quotation preserves persisted amount', () => {
  const result = parseQuotation({
    ...quotation,
    totalAmount: 123.45,
  });

  assert.equal(result.totalAmount, 123.45);
});

test('RESPONSE-10 malformed quotation items are rejected', () => {
  const invalidItems = [
    null,
    undefined,
    {},
    'invalid',
    [null],
    [{}],
    [{ description: 'Development', quantity: -1, unitPrice: 500 }],
    [{ description: 'Development', quantity: 2, unitPrice: -500 }],
  ];

  for (const items of invalidItems) {
    assert.throws(
      () => parseQuotation({ ...quotation, items }),
      { status: 500 },
      `Expected rejection for items: ${JSON.stringify(items)}`,
    );
  }
});

test('RESPONSE-11 invalid quotation status and amount rejected', () => {
  for (const invalid of [
    { ...quotation, status: 'Unknown' },
    { ...quotation, totalAmount: -1 },
    { ...quotation, totalAmount: Infinity },
    { ...quotation, totalAmount: NaN },
    { ...quotation, customerId: zeroId },
  ]) {
    assert.throws(() => parseQuotation(invalid), { status: 500 });
  }
});

test('RESPONSE-12 malformed quotation list is rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(page([{ ...quotation, status: 'Invalid' }])),
  );

  await assert.rejects(httpQuotations.getQuotations(null), { status: 500 });
});

test('RESPONSE-13 malformed write result is not retried', async (t) => {
  let calls = 0;

  t.mock.method(globalThis, 'fetch', async (url) => {
    calls += 1;

    if (url === '/api/auth/csrf') {
      return Response.json({ token: 'csrf' });
    }

    return Response.json(
      { ...quotation, items: null },
      {
        status: 201,
        headers: { ETag: tag },
      },
    );
  });

  await assert.rejects(
    httpQuotations.createQuotation(null, {
      customerId,
      items: quotation.items,
    }),
    QuotationWriteOutcomeUnknownError,
  );

  assert.equal(calls, 2);
});

test('RESPONSE-14 invalid member data is rejected', async (t) => {
  assert.throws(() => parseMember({ ...member, id: zeroId }), { status: 500 });

  t.mock.method(globalThis, 'fetch', async () => Response.json([{ ...member, name: ' ' }]));

  await assert.rejects(httpUsers.getMembers(null), { status: 500 });
});

test('RESPONSE-15 invalid company settings are rejected', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      companyName: '',
      contactEmail: 'info@example.com',
      language: 'tr-TR',
      currency: 'TRY',
    }),
  );

  await assert.rejects(httpCompanySettings.getSettings(), { status: 500 });
});

test('RESPONSE-16 untrusted markup remains plain data', () => {
  const markup = '<img src=x onerror=alert(1)>';

  const result = parseCustomer({
    ...customer,
    name: markup,
  });

  assert.equal(result.name, markup);
});

test('RESPONSE-17 valid empty draft is accepted', () => {
  const draft = {
    ...quotation,
    status: 'Draft',
    items: [],
    totalAmount: 0,
  };

  assert.deepEqual(parseQuotation(draft), draft);
});

test('RESPONSE-18 valid fractional quotation quantity is accepted', () => {
  const fractionalQuotation = {
    ...quotation,
    items: [
      {
        description: 'Consulting',
        quantity: 1.5,
        unitPrice: 100,
      },
    ],
    totalAmount: 150,
  };

  assert.deepEqual(parseQuotation(fractionalQuotation), fractionalQuotation);
});
