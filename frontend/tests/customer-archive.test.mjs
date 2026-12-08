import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  archiveCustomerRecord,
  canArchiveCustomer,
  getCustomerArchiveError,
} from '../src/features/customers/customer-archive.ts';

import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';

import { customerSeed } from '../src/features/customers/customer-seed.ts';

import { readCustomerDirectory } from '../src/features/customers/customer-directory.ts';

import { getCustomerQuotationHistory } from '../src/features/customers/customer-details.ts';

import { ApiError } from '../src/lib/api-error.ts';

const admin = {
  id: 'admin',
  name: 'Admin',
  email: 'admin@example.com',
  admin: true,
  active: true,
};

const sales = {
  ...admin,
  id: 'sales',
  admin: false,
};

const first = customerSeed.find((customer) => !customer.isArchived);

const archived = customerSeed.find((customer) => customer.isArchived);

test('archive action is available only to active admins for active customers', () => {
  assert.equal(canArchiveCustomer(admin, first), true);

  assert.equal(canArchiveCustomer(sales, first), false);

  assert.equal(canArchiveCustomer(null, first), false);

  assert.equal(canArchiveCustomer({ ...admin, active: false }, first), false);

  assert.equal(canArchiveCustomer(admin, archived), false);
});

test('archive awaits the service with the actor and ID before returning a new snapshot', async () => {
  const original = Object.freeze({
    ...first,
  });

  const calls = [];

  let complete;

  const pending = new Promise((resolve) => {
    complete = resolve;
  });

  const service = {
    archiveCustomer: (actor, id) => {
      calls.push([actor, id]);

      return pending;
    },
  };

  let finished = false;

  const result = archiveCustomerRecord(service, admin, original).then((customer) => {
    finished = true;

    return customer;
  });

  await Promise.resolve();

  assert.equal(finished, false);

  assert.equal(original.isArchived, false);

  assert.deepEqual(calls, [[admin, original.id]]);

  complete();

  const updated = await result;

  assert.deepEqual(updated, {
    ...original,
    isArchived: true,
  });

  assert.notEqual(updated, original);
});

test('admin archive preserves identity, fields, timestamp and total count', async () => {
  const service = createMockCustomerService();

  const updated = await archiveCustomerRecord(service, admin, first);

  assert.deepEqual(updated, {
    ...first,
    isArchived: true,
  });

  assert.deepEqual(await service.getCustomerById(sales, first.id), updated);

  assert.equal((await service.getCustomers(admin)).totalCount, customerSeed.length);
});

test('archive updates active and archived filters and shared directory', async () => {
  const service = createMockCustomerService();

  const beforeActive = (
    await service.getCustomers(admin, {
      isArchived: false,
    })
  ).totalCount;

  const beforeArchived = (
    await service.getCustomers(admin, {
      isArchived: true,
    })
  ).totalCount;

  await archiveCustomerRecord(service, admin, first);

  const active = await service.getCustomers(sales, {
    isArchived: false,
  });

  const inactive = await service.getCustomers(sales, {
    isArchived: true,
  });

  assert.equal(active.totalCount, beforeActive - 1);

  assert.equal(inactive.totalCount, beforeArchived + 1);

  assert.equal(
    active.items.some((c) => c.id === first.id),
    false,
  );

  assert.equal(
    inactive.items.some((c) => c.id === first.id),
    true,
  );

  const directory = await readCustomerDirectory(service, sales);

  assert.equal(directory.find((c) => c.id === first.id).isArchived, true);

  assert.equal(
    directory.filter((c) => !c.isArchived).some((c) => c.id === first.id),
    false,
  );
});

test('archived customer retains quotation history and editing cannot restore the record', async () => {
  const service = createMockCustomerService();

  const quotes = [
    {
      id: 'Q1',
      reference: 'Q1',
      customerId: first.id,
      createdAt: '2026-04-01',
      status: 'Accepted',
      items: [],
    },
    {
      id: 'Q2',
      reference: 'Q2',
      customerId: archived.id,
      createdAt: '2026-04-02',
      status: 'Draft',
      items: [],
    },
  ];

  const before = getCustomerQuotationHistory(quotes, first.id);

  const result = await archiveCustomerRecord(service, admin, first);

  const edited = await service.updateCustomer(sales, result.id, {
    name: result.name,
    companyName: 'Updated Company',
    email: result.email,
    phone: result.phone,
  });

  assert.equal(edited.isArchived, true);

  assert.deepEqual(getCustomerQuotationHistory(quotes, edited.id), before);
});

test('service rejects sales, missing actors and disabled admins even through archive helper', async () => {
  const service = createMockCustomerService();

  for (const [actor, status] of [
    [sales, 403],
    [null, 401],
    [{ ...admin, active: false }, 401],
  ]) {
    await assert.rejects(archiveCustomerRecord(service, actor, first), { status });
  }

  assert.deepEqual(await service.getCustomerById(admin, first.id), first);
});

test('missing and malformed IDs fail without altering existing records', async () => {
  const service = createMockCustomerService();

  for (const [id, status] of [
    ['invalid', 400],
    ['00000000-0000-4000-8000-999999999999', 404],
  ]) {
    await assert.rejects(archiveCustomerRecord(service, admin, { ...first, id }), { status });
  }

  assert.deepEqual(await service.getCustomerById(admin, first.id), first);

  assert.equal((await service.getCustomers(admin)).totalCount, customerSeed.length);
});

test('repeat archive is idempotent and a failed request can be retried', async () => {
  const service = createMockCustomerService();

  let attempts = 0;

  const flaky = {
    archiveCustomer: async (actor, id) => {
      if (++attempts === 1) {
        throw new Error('Temporary failure');
      }

      await service.archiveCustomer(actor, id);
    },
  };

  await assert.rejects(archiveCustomerRecord(flaky, admin, first), /Temporary failure/);

  assert.deepEqual(await service.getCustomerById(admin, first.id), first);

  const result = await archiveCustomerRecord(flaky, admin, first);

  const repeated = await archiveCustomerRecord(service, admin, result);

  assert.deepEqual(repeated, result);

  assert.deepEqual(await service.getCustomerById(admin, first.id), result);

  assert.equal(attempts, 2);

  assert.equal((await service.getCustomers(admin)).totalCount, customerSeed.length);
});

test('archive error messages classify known statuses and hide unexpected details', () => {
  const known = [
    [400, 'Geçersiz müşteri kimliği.'],
    [401, 'Oturum açmanız gerekiyor.'],
    [403, 'Bu işlem için yönetici yetkisi gerekir.'],
    [404, 'Müşteri bulunamadı.'],
  ];

  for (const [status, message] of known) {
    assert.equal(getCustomerArchiveError(new ApiError(status, 'Private details')), message);
  }

  for (const error of [new ApiError(500, 'Secret'), new Error('Secret'), null]) {
    assert.equal(getCustomerArchiveError(error), 'Müşteri arşivlenemedi. Lütfen tekrar deneyin.');
  }
});
