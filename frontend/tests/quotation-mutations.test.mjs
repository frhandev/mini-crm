import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../src/lib/api-error.ts';
import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';
import { customerSeed } from '../src/features/customers/customer-seed.ts';
import { createMockQuotationService } from '../src/features/quotations/mock-quotation-service.ts';
import { readQuotationDirectory } from '../src/features/quotations/quotation-directory.ts';
import {
  MAX_UNIT_PRICE,
  sumQuotationTotalsMinorUnits,
} from '../src/features/quotations/quotation-money.ts';
import {
  getAllowedQuotationTransitions,
  getQuotationTransitionError,
  getQuotationMutationError,
  saveDraftQuotation,
  saveQuotationStatus,
} from '../src/features/quotations/quotation-mutations.ts';

const admin = { id: 'admin', name: 'Admin', email: 'admin@example.com', admin: true, active: true };
const sales = { ...admin, id: 'sales', admin: false };
const active = customerSeed.find((customer) => !customer.isArchived);
const other = customerSeed.find((customer) => !customer.isArchived && customer.id !== active.id);
const item = { description: 'Hosting', quantity: 1, unitPrice: 1200 };
const setup = () => {
  const customers = createMockCustomerService();
  return { customers, service: createMockQuotationService(customers, []) };
};
const create = (service, items = [item]) =>
  service.createQuotation(admin, { customerId: active.id, items });
const update = (service, quote, items, customerId = quote.customerId, actor = sales) =>
  saveDraftQuotation(service, actor, 'normal', quote.id, customerId, items);
const change = (service, quote, status, actor = sales) =>
  saveQuotationStatus(service, actor, 'normal', quote.id, status);

test('QT-01: allowed transitions match the state machine and return independent arrays', () => {
  assert.deepEqual(getAllowedQuotationTransitions('Draft'), ['Sent']);
  assert.deepEqual(getAllowedQuotationTransitions('Sent'), ['Accepted', 'Rejected']);
  assert.deepEqual(getAllowedQuotationTransitions('Accepted'), []);
  assert.deepEqual(getAllowedQuotationTransitions('Rejected'), []);
  getAllowedQuotationTransitions('Draft').push('Accepted');
  assert.deepEqual(getAllowedQuotationTransitions('Draft'), ['Sent']);
});

test('QT-02: transition guidance rejects invalid, empty, archived and invalid-amount sends', () => {
  const quote = { status: 'Draft', items: [item] };
  assert.equal(getQuotationTransitionError(quote, active, 'Sent'), undefined);
  assert.ok(getQuotationTransitionError(quote, active, 'Accepted'));
  assert.ok(getQuotationTransitionError({ ...quote, items: [] }, active, 'Sent'));
  assert.ok(getQuotationTransitionError(quote, { isArchived: true }, 'Sent'));
  assert.ok(
    getQuotationTransitionError(
      { ...quote, items: [{ ...item, quantity: 1.2345 }] },
      active,
      'Sent',
    ),
  );
  assert.ok(
    getQuotationTransitionError(
      { ...quote, items: [{ ...item, unitPrice: MAX_UNIT_PRICE }, item] },
      active,
      'Sent',
    ),
  );
  const sent = { ...quote, status: 'Sent' };
  assert.equal(getQuotationTransitionError(sent, { isArchived: true }, 'Accepted'), undefined);
  assert.equal(getQuotationTransitionError(sent, { isArchived: true }, 'Rejected'), undefined);
  assert.ok(getQuotationTransitionError({ ...quote, status: 'Accepted' }, active, 'Draft'));
});

test('QT-03: every non-normal scenario bypasses both mutation methods', async () => {
  const { service } = setup();
  const q = await create(service);
  const forbidden = {
    updateQuotation() {
      assert.fail('preview must not update');
    },
    changeQuotationStatus() {
      assert.fail('preview must not transition');
    },
  };
  for (const scenario of ['loading', 'empty', 'error', 'success', 'invalid', 'dirty']) {
    assert.deepEqual(await saveDraftQuotation(forbidden, sales, scenario, q.id, active.id, []), {
      status: 'preview',
    });
    assert.deepEqual(await saveQuotationStatus(forbidden, sales, scenario, q.id, 'Sent'), {
      status: 'preview',
    });
    await saveDraftQuotation(service, sales, scenario, q.id, active.id, []);
    await saveQuotationStatus(service, sales, scenario, q.id, 'Sent');
  }
  assert.deepEqual(await service.getQuotationById(admin, q.id), q);
});

test('QT-04: draft helper forwards the existing ID and only editable DTO fields', async () => {
  const { service } = setup();
  const original = await create(service);
  const edited = {
    ...item,
    description: '  Hosting Plus  ',
    quantity: 2,
    id: 'ui-only',
    key: 123,
    totalAmount: 1,
  };
  const calls = [];
  const writer = {
    async updateQuotation(...args) {
      calls.push(args);
      return service.updateQuotation(...args);
    },
  };
  const result = await update(writer, original, [edited]);
  assert.equal(result.status, 'updated');
  assert.deepEqual(calls, [
    [
      sales,
      original.id,
      {
        customerId: original.customerId,
        items: [{ description: 'Hosting Plus', quantity: 2, unitPrice: 1200 }],
      },
    ],
  ]);
  assert.notEqual(calls[0][2].items[0], edited);
  assert.equal(result.quotation.totalAmount, 2400);
  assert.equal((await service.getQuotations(admin)).totalCount, 1);
});

test('QT-05: status helper forwards only the actor, existing ID and target status', async () => {
  const { service } = setup();
  const q = await create(service);
  const calls = [];
  const writer = {
    async changeQuotationStatus(...args) {
      calls.push(args);
      return service.changeQuotationStatus(...args);
    },
  };
  const result = await change(writer, q, 'Sent', admin);
  assert.deepEqual(calls, [[admin, q.id, { status: 'Sent' }]]);
  assert.deepEqual(result, { status: 'updated', quotation: { ...q, status: 'Sent' } });
});

test('QT-06: mutation errors remain operation-specific and do not expose internal details', () => {
  for (const operation of ['update', 'status']) {
    for (const status of [400, 401, 403, 404, 409, 500]) {
      const message = getQuotationMutationError(new ApiError(status, 'internal-secret'), operation);
      assert.ok(message.length > 0);
      assert.ok(!message.includes('internal-secret'));
    }
    assert.equal(
      getQuotationMutationError(new Error('internal-secret'), operation),
      getQuotationMutationError(null, operation),
    );
  }
  assert.notEqual(
    getQuotationMutationError(null, 'update'),
    getQuotationMutationError(null, 'status'),
  );
  assert.match(getQuotationMutationError(new ApiError(409, 'secret'), 'update'), /Güncel kaydı/);
});

test('QT-07: both roles edit drafts without replacing identity and all readers agree', async () => {
  const { service } = setup();
  const original = await create(service);
  for (const actor of [admin, sales]) {
    const result = await update(
      service,
      original,
      [{ ...item, quantity: 1.005, unitPrice: 1 }],
      other.id,
      actor,
    );
    assert.equal(result.status, 'updated');
    const q = result.quotation;
    assert.equal(q.id, original.id);
    assert.equal(q.reference, original.reference);
    assert.equal(q.createdAt, original.createdAt);
    assert.equal(q.status, 'Draft');
    assert.equal(q.totalAmount, 1.01);
    assert.deepEqual(await service.getQuotationById(actor, q.id), q);
    assert.deepEqual((await service.getQuotations(actor)).items, [q]);
    assert.deepEqual(await readQuotationDirectory(service, actor, active.id), []);
    assert.deepEqual(await readQuotationDirectory(service, actor, other.id), [q]);
    assert.equal(sumQuotationTotalsMinorUnits(await readQuotationDirectory(service, actor)), 101n);
  }
});

test('QT-08: archived draft cannot be saved or sent until reassigned to an active customer', async () => {
  const { service, customers } = setup();
  const original = await create(service);
  await customers.archiveCustomer(admin, active.id);
  await assert.rejects(update(service, original, [item]), { status: 409 });
  await assert.rejects(change(service, original, 'Sent'), { status: 409 });
  assert.deepEqual(await service.getQuotationById(admin, original.id), original);
  const moved = (await update(service, original, [item], other.id)).quotation;
  assert.equal(moved.customerId, other.id);
  assert.equal((await change(service, moved, 'Sent')).quotation.status, 'Sent');
});

test('QT-09: empty drafts can be saved but not sent; invalid monetary edits remain atomic', async () => {
  const { service } = setup();
  const original = await create(service);
  const empty = (await update(service, original, [])).quotation;
  assert.equal(empty.totalAmount, 0);
  assert.deepEqual(empty.items, []);
  await assert.rejects(change(service, empty, 'Sent'), { status: 409 });
  for (const items of [
    [{ ...item, unitPrice: 1.005 }],
    [{ ...item, quantity: 0 }],
    [{ ...item, unitPrice: MAX_UNIT_PRICE, quantity: 2 }],
  ]) {
    await assert.rejects(update(service, empty, items), { status: 400 });
  }
  assert.deepEqual(await service.getQuotationById(admin, empty.id), empty);
});

test('QT-10: both terminal outcomes preserve amounts and reject repeated or reverse transitions', async () => {
  const { service, customers } = setup();
  const drafts = [await create(service), await create(service)];
  const sent = await Promise.all(drafts.map((q) => change(service, q, 'Sent', admin)));
  await customers.archiveCustomer(admin, active.id);
  for (const [index, outcome] of ['Accepted', 'Rejected'].entries()) {
    const q = sent[index].quotation;
    await assert.rejects(update(service, q, [item], other.id), { status: 409 });
    const result = (await change(service, q, outcome)).quotation;
    assert.deepEqual(result, { ...q, status: outcome });
    for (const status of ['Draft', 'Sent', 'Accepted', 'Rejected']) {
      await assert.rejects(change(service, result, status), { status: 409 });
    }
    await assert.rejects(update(service, result, [], other.id), { status: 409 });
    assert.deepEqual(await service.getQuotationById(admin, result.id), result);
    assert.deepEqual((await service.getQuotations(admin, { status: outcome })).items, [result]);
  }
});

test('QT-11: unauthorized and missing-record mutation attempts preserve the store', async () => {
  const { service } = setup();
  const q = await create(service);
  for (const actor of [null, { ...admin, active: false }]) {
    await assert.rejects(update(service, q, [], q.customerId, actor), { status: 401 });
    await assert.rejects(change(service, q, 'Sent', actor), { status: 401 });
  }
  const missing = { ...q, id: '00000000-0000-4000-8000-999999999999' };
  await assert.rejects(update(service, missing, []), { status: 404 });
  await assert.rejects(change(service, missing, 'Sent'), { status: 404 });
  assert.deepEqual(await service.getQuotationById(admin, q.id), q);
  assert.equal((await service.getQuotations(admin)).totalCount, 1);
});

test('QT-12: overlapping helper update and send cannot overwrite the winning mutation', async () => {
  const customers = createMockCustomerService();
  let pause = false;
  let release;
  const reader = {
    async getCustomerById(actor, id) {
      if (pause)
        await new Promise((resolve) => {
          release = resolve;
        });
      return customers.getCustomerById(actor, id);
    },
  };
  const service = createMockQuotationService(reader, []);
  const original = await create(service);
  pause = true;
  const updating = update(service, original, []);
  pause = false;
  const sent = (await change(service, original, 'Sent')).quotation;
  release();
  await assert.rejects(updating, { status: 409 });
  assert.deepEqual(await service.getQuotationById(admin, original.id), sent);
});
