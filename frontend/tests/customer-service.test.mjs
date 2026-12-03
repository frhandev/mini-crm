import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiError } from '../src/lib/api-error.ts';
import { customerSeed } from '../src/features/customers/customer-seed.ts';
import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';

// Isolated test identities; no browser session or shared singleton is modified.
const admin = {
  id: 'test-admin',
  name: 'Test Admin',
  email: 'admin@example.com',
  admin: true,
  active: true,
};
const sales = { ...admin, id: 'test-sales', admin: false };
const disabled = { ...sales, active: false };
const firstId = customerSeed[0].id;
const archivedId = customerSeed[10].id;
const missingId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const validInput = {
  name: 'Ahmet Yılmaz',
  companyName: 'Example Software',
  email: 'ahmet@example.com',
  phone: '+905551234567',
};

function hasStatus(status) {
  return (error) => error instanceof ApiError && error.status === status;
}

test('default list returns all 12 records and correct metadata', async () => {
  const result = await createMockCustomerService().getCustomers(admin);
  assert.equal(result.items.length, 12);
  assert.deepEqual(
    [result.page, result.pageSize, result.totalCount, result.totalPages],
    [1, 20, 12, 1],
  );
  assert.equal(result.items[0].companyName, 'Ufuk Enerji');
});

test('sales can list customers', async () => {
  assert.equal((await createMockCustomerService().getCustomers(sales)).totalCount, 12);
});

test('search matches company, name, and email', async () => {
  const service = createMockCustomerService();
  for (const search of [' atlas ', 'deniz aydın', 'iletisim1@example.com']) {
    const result = await service.getCustomers(admin, { search });
    assert.deepEqual(
      result.items.map((customer) => customer.id),
      [firstId],
    );
  }
});

test('Turkish case normalization matches IŞIK', async () => {
  const result = await createMockCustomerService().getCustomers(admin, { search: 'IŞIK' });
  assert.equal(result.items[0].name, 'Seda Işık');
});

test('archive filters return 10 active and 2 archived records', async () => {
  const service = createMockCustomerService();
  const active = await service.getCustomers(admin, { isArchived: false });
  const archived = await service.getCustomers(admin, { isArchived: true });
  assert.equal(active.totalCount, 10);
  assert.ok(active.items.every((customer) => !customer.isArchived));
  assert.equal(archived.totalCount, 2);
  assert.ok(archived.items.every((customer) => customer.isArchived));
});

test('search and filter are combined before pagination', async () => {
  const result = await createMockCustomerService().getCustomers(admin, {
    search: 'ada',
    isArchived: false,
  });
  assert.equal(result.totalCount, 0);
  assert.deepEqual(result.items, []);
});

test('pagination returns two distinct pages', async () => {
  const service = createMockCustomerService();
  const first = await service.getCustomers(admin, { page: 1, pageSize: 6 });
  const second = await service.getCustomers(admin, { page: 2, pageSize: 6 });
  assert.equal(first.totalPages, 2);
  assert.equal(second.totalCount, 12);
  assert.equal(first.items.length, 6);
  assert.equal(second.items.length, 6);
  assert.equal(new Set([...first.items, ...second.items].map((c) => c.id)).size, 12);
});

test('empty search and out-of-range page succeed with empty items', async () => {
  const service = createMockCustomerService();
  const empty = await service.getCustomers(admin, { search: 'no-match-999' });
  assert.deepEqual(empty, { items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 });
  const beyond = await service.getCustomers(admin, { page: 3, pageSize: 6 });
  assert.deepEqual(beyond, { items: [], page: 3, pageSize: 6, totalCount: 12, totalPages: 2 });
});

test('oldest and newest ordering work', async () => {
  const service = createMockCustomerService();
  assert.equal((await service.getCustomers(admin, { sortOrder: 'oldest' })).items[0].id, firstId);
  assert.equal(
    (await service.getCustomers(admin, { sortOrder: 'newest' })).items[0].companyName,
    'Ufuk Enerji',
  );
});

test('equal creation timestamps use deterministic ID ordering', async () => {
  const seed = customerSeed
    .slice(0, 2)
    .map((customer) => ({ ...customer, createdAt: customerSeed[0].createdAt }))
    .reverse();
  const service = createMockCustomerService(seed);
  assert.deepEqual(
    (await service.getCustomers(admin)).items.map((c) => c.id),
    [customerSeed[0].id, customerSeed[1].id],
  );
});

test('invalid pagination parameters return 400', async () => {
  const service = createMockCustomerService();
  for (const query of [
    { page: 0 },
    { page: 1.5 },
    { page: '1' },
    { pageSize: 0 },
    { pageSize: 101 },
    { pageSize: NaN },
  ]) {
    await assert.rejects(service.getCustomers(admin, query), hasStatus(400));
  }
});

test('invalid search, archival filter, and sort order return 400', async () => {
  const service = createMockCustomerService();
  for (const query of [
    null,
    [],
    { search: 1 },
    { isArchived: 'false' },
    { sortOrder: 'unknown' },
  ]) {
    await assert.rejects(service.getCustomers(admin, query), hasStatus(400));
  }
});

test('valid detail ID returns the requested record for either role', async () => {
  const service = createMockCustomerService();
  assert.equal((await service.getCustomerById(admin, firstId)).companyName, 'Atlas Teknoloji');
  assert.equal((await service.getCustomerById(sales, archivedId)).isArchived, true);
});

test('malformed ID returns 400 and missing UUID returns 404', async () => {
  const service = createMockCustomerService();
  await assert.rejects(service.getCustomerById(admin, 'invalid-id'), hasStatus(400));
  await assert.rejects(service.getCustomerById(admin, missingId), hasStatus(404));
});

test('create generates ID and UTC timestamp, ignores protected fields, and adds a record', async () => {
  const service = createMockCustomerService();
  const result = await service.createCustomer(sales, {
    ...validInput,
    name: ' Ahmet Yılmaz ',
    id: firstId,
    createdAt: 'fake',
    isArchived: true,
  });
  assert.notEqual(result.id, firstId);
  assert.match(result.id, /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i);
  assert.equal(new Date(result.createdAt).toISOString(), result.createdAt);
  assert.equal(result.name, validInput.name);
  assert.equal(result.isArchived, false);
  assert.deepEqual(await service.getCustomerById(sales, result.id.toUpperCase()), result);
  assert.equal((await service.getCustomers(admin)).totalCount, 13);
});

test('invalid customer creation does not modify the store', async () => {
  const service = createMockCustomerService();
  for (const input of [
    null,
    { ...validInput, name: ' ' },
    { ...validInput, companyName: '' },
    { ...validInput, email: 'bad' },
    { ...validInput, phone: '' },
  ]) {
    await assert.rejects(service.createCustomer(admin, input), hasStatus(400));
  }
  assert.equal((await service.getCustomers(admin)).totalCount, 12);
});

test('update preserves identifier, creation timestamp, and archive status', async () => {
  const service = createMockCustomerService();
  const previous = await service.getCustomerById(sales, firstId);
  const updated = await service.updateCustomer(sales, firstId, {
    ...validInput,
    id: missingId,
    createdAt: 'fake',
    isArchived: true,
  });
  assert.equal(updated.id, previous.id);
  assert.equal(updated.createdAt, previous.createdAt);
  assert.equal(updated.isArchived, previous.isArchived);
  assert.equal(updated.companyName, validInput.companyName);
  assert.deepEqual(await service.getCustomerById(admin, firstId), updated);
});

test('invalid update leaves the original record unchanged', async () => {
  const service = createMockCustomerService();
  const previous = await service.getCustomerById(admin, firstId);
  await assert.rejects(
    service.updateCustomer(admin, firstId, { ...validInput, name: '' }),
    hasStatus(400),
  );
  await assert.rejects(service.updateCustomer(admin, missingId, validInput), hasStatus(404));
  assert.deepEqual(await service.getCustomerById(admin, firstId), previous);
});

test('archived record editing is provisional and does not restore the record', async () => {
  const service = createMockCustomerService();
  const updated = await service.updateCustomer(admin, archivedId, validInput);
  assert.equal(updated.isArchived, true);
  assert.equal(updated.id, archivedId);
});

test('admin archive preserves record identity and count; repeat is idempotent', async () => {
  const service = createMockCustomerService();
  const previous = await service.getCustomerById(admin, firstId);
  assert.equal(await service.archiveCustomer(admin, firstId), undefined);
  await service.archiveCustomer(admin, firstId);
  assert.deepEqual(await service.getCustomerById(admin, firstId), {
    ...previous,
    isArchived: true,
  });
  assert.equal((await service.getCustomers(admin)).totalCount, 12);
  assert.equal((await service.getCustomers(admin, { isArchived: true })).totalCount, 3);
});

test('sales cannot archive a customer', async () => {
  const service = createMockCustomerService();
  await assert.rejects(service.archiveCustomer(sales, firstId), hasStatus(403));
  assert.equal((await service.getCustomerById(admin, firstId)).isArchived, false);
});

test('unauthenticated and disabled actors cannot perform any operation', async () => {
  const service = createMockCustomerService();
  for (const actor of [null, disabled]) {
    await assert.rejects(service.getCustomers(actor), hasStatus(401));
    await assert.rejects(service.getCustomerById(actor, firstId), hasStatus(401));
    await assert.rejects(service.createCustomer(actor, validInput), hasStatus(401));
    await assert.rejects(service.updateCustomer(actor, firstId, validInput), hasStatus(401));
    await assert.rejects(service.archiveCustomer(actor, firstId), hasStatus(401));
  }
});

test('admin archiving a missing record returns 404', async () => {
  await assert.rejects(
    createMockCustomerService().archiveCustomer(admin, missingId),
    hasStatus(404),
  );
});

test('returned records are defensive copies and instances remain isolated', async () => {
  const service = createMockCustomerService();
  const original = customerSeed[0].name;
  const detail = await service.getCustomerById(admin, firstId);
  detail.name = 'Modified outside service';
  const list = await service.getCustomers(admin, { sortOrder: 'oldest' });
  list.items[0].name = 'Modified list';
  assert.equal((await service.getCustomerById(admin, firstId)).name, original);
  await service.archiveCustomer(admin, firstId);
  assert.equal(
    (await createMockCustomerService().getCustomerById(admin, firstId)).isArchived,
    false,
  );
  assert.equal(customerSeed[0].isArchived, false);
});
