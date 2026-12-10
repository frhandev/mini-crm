import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { ApiError } from '../src/lib/api-error.ts';
import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';
import { customerSeed } from '../src/features/customers/customer-seed.ts';
import { getCustomerQuotationHistory } from '../src/features/customers/customer-details.ts';
import { createMockQuotationService } from '../src/features/quotations/mock-quotation-service.ts';
import { quotationSeed } from '../src/features/quotations/quotation-seed.ts';
import { startQuotationDetailRequest } from '../src/features/quotations/quotation-details.ts';
import { readQuotationDirectory } from '../src/features/quotations/quotation-directory.ts';

const admin = { id: 'admin', name: 'Admin', email: 'admin@example.com', admin: true, active: true };
const sales = { ...admin, id: 'sales', admin: false };
const missingId = '00000000-0000-4000-8000-999999999999';

function setup(seed = quotationSeed) {
  const customers = createMockCustomerService();
  return { customers, service: createMockQuotationService(customers, seed) };
}

function readDetail(service, actor, id) {
  return new Promise((resolve) => startQuotationDetailRequest(service, actor, id, resolve));
}

function defer() {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

test('QD-01: direct detail forwards actor and ID and returns the full service response', async () => {
  const { service } = setup();
  const id = quotationSeed[0].id;
  const expected = await service.getQuotationById(admin, id);
  const reader = {
    getQuotationById(actor, receivedId) {
      assert.equal(actor, admin);
      assert.equal(receivedId, id);
      return service.getQuotationById(actor, receivedId);
    },
  };
  assert.deepEqual(await readDetail(reader, admin, id), {
    status: 'success',
    quotation: expected,
  });
});

test('QD-02: both roles can read historical quotes of archived customers and empty drafts', async () => {
  const { service } = setup();
  const archived = customerSeed.find((c) => c.isArchived);
  const historical = quotationSeed.find((q) => q.customerId === archived.id);
  const emptyDraft = quotationSeed.find((q) => q.status === 'Draft' && !q.items.length);
  for (const actor of [admin, sales]) {
    for (const quote of [historical, emptyDraft]) {
      const result = await readDetail(service, actor, quote.id);
      assert.equal(result.status, 'success');
      assert.equal(result.quotation.id, quote.id);
      assert.deepEqual(result.quotation.items, quote.items);
    }
  }
});

test('QD-03: absent, malformed and unknown IDs map to missing; failures remain errors', async () => {
  const { service } = setup();
  for (const id of [undefined, '', 'invalid', missingId]) {
    assert.deepEqual(await readDetail(service, admin, id), { status: 'missing' });
  }
  const id = quotationSeed[0].id;
  assert.deepEqual(await readDetail(service, null, id), { status: 'error' });
  for (const error of [
    new ApiError(403, 'private'),
    new ApiError(500, 'private'),
    new Error('private'),
  ]) {
    const reader = {
      getQuotationById: async () => {
        throw error;
      },
    };
    assert.deepEqual(await readDetail(reader, admin, id), { status: 'error' });
  }
  assert.equal((await readDetail(service, admin, id)).status, 'success');
});

test('QD-04: detail cleanup suppresses obsolete success and rejection', async () => {
  const { service } = setup();
  const old = defer();
  const late = defer();
  const received = [];
  const callback = (result) => received.push(result);
  const id = quotationSeed[0].id;
  const cancelOld = startQuotationDetailRequest(
    { getQuotationById: () => old.promise },
    admin,
    id,
    callback,
  );
  const cancelLate = startQuotationDetailRequest(
    { getQuotationById: () => late.promise },
    admin,
    id,
    callback,
  );
  cancelOld();
  cancelLate();
  const currentId = quotationSeed[1].id;
  startQuotationDetailRequest(service, admin, currentId, callback);
  await setImmediate();
  old.resolve(await service.getQuotationById(admin, id));
  late.reject(new Error('late failure'));
  await setImmediate();
  assert.deepEqual(received, [
    { status: 'success', quotation: await service.getQuotationById(admin, currentId) },
  ]);
});

test('QD-05: directory returns all pages in newest order and forwards the customer filter', async () => {
  const base = quotationSeed[0];
  const seed = Array.from({ length: 205 }, (_, i) => ({
    ...base,
    id: `00000000-0000-4000-8000-${String(9000 + i).padStart(12, '0')}`,
    reference: `QUO-2026-${String(1000 + i).padStart(4, '0')}`,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
  }));
  const { service } = setup(seed);
  const queries = [];
  const reader = {
    getQuotations(actor, query) {
      assert.equal(actor, sales);
      queries.push(query);
      return service.getQuotations(actor, query);
    },
  };
  const result = await readQuotationDirectory(reader, sales, base.customerId);
  assert.equal(result.length, 205);
  assert.deepEqual(
    result.map((q) => q.id),
    [...seed].reverse().map((q) => q.id),
  );
  assert.deepEqual(
    queries,
    [1, 2, 3].map((page) => ({
      customerId: base.customerId,
      page,
      pageSize: 100,
      sortOrder: 'newest',
    })),
  );
});

test('QD-06: history keeps every status, archived relationships and empty results', async () => {
  const { service } = setup();
  const directory = await readQuotationDirectory(service, admin);
  assert.deepEqual(
    directory.map((q) => q.id),
    quotationSeed.map((q) => q.id),
  );
  for (const customer of customerSeed) {
    const history = await readQuotationDirectory(service, sales, customer.id);
    assert.deepEqual(history, getCustomerQuotationHistory(directory, customer.id));
  }
  assert.deepEqual(await readQuotationDirectory(service, admin, missingId), []);
  assert.deepEqual(await readQuotationDirectory(setup([]).service, admin), []);
});

test('QD-07: a failed directory page rejects the whole read and a retry starts at page one', async () => {
  const { service } = setup();
  let fail = true;
  const calls = [];
  const reader = {
    async getQuotations(actor, query) {
      calls.push(query.page);
      if (fail && query.page === 2) throw new ApiError(500, 'failed');
      const result = await service.getQuotations(actor, { ...query, pageSize: 20 });
      return result;
    },
  };
  await assert.rejects(readQuotationDirectory(reader, admin), { status: 500 });
  fail = false;
  assert.equal((await readQuotationDirectory(reader, admin)).length, 36);
  assert.deepEqual(calls, [1, 2, 1, 2]);
  await assert.rejects(readQuotationDirectory(service, null), { status: 401 });
});

test('QD-08: list, details, history and dashboard directory see the same new and updated quote', async () => {
  const { service, customers } = setup([]);
  const customer = await customers.createCustomer(sales, {
    name: 'New Contact',
    companyName: 'New Company',
    email: 'new@example.com',
    phone: '5551234567',
  });
  const input = {
    customerId: customer.id,
    items: [{ description: 'Support', quantity: 2, unitPrice: 125 }],
  };
  const created = await service.createQuotation(sales, input);
  const updated = await service.updateQuotation(admin, created.id, {
    ...input,
    items: [{ ...input.items[0], quantity: 3 }],
  });
  assert.equal(updated.totalAmount, 375);
  assert.deepEqual(await readDetail(service, sales, created.id), {
    status: 'success',
    quotation: updated,
  });
  const sent = await service.changeQuotationStatus(admin, created.id, { status: 'Sent' });
  await customers.archiveCustomer(admin, customer.id);
  const accepted = await service.changeQuotationStatus(sales, created.id, { status: 'Accepted' });
  assert.equal(sent.reference, accepted.reference);
  assert.deepEqual((await service.getQuotations(admin)).items, [accepted]);
  assert.deepEqual(await readDetail(service, sales, created.id), {
    status: 'success',
    quotation: accepted,
  });
  assert.deepEqual(await readQuotationDirectory(service, sales, customer.id), [accepted]);
  assert.deepEqual(await readQuotationDirectory(service, admin), [accepted]);
});
