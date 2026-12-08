import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readCustomerDirectory } from '../src/features/customers/customer-directory.ts';

import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';

import { customerSeed } from '../src/features/customers/customer-seed.ts';

import { ApiError } from '../src/lib/api-error.ts';

const actor = {
  id: 'test-sales',
  name: 'Test Sales',
  email: 'sales@example.com',
  admin: false,
  active: true,
};

const input = {
  name: 'Ahmet Yılmaz',
  companyName: 'Example Software',
  email: 'ahmet@example.com',
  phone: '+905551234567',
};

test('directory preserves original records and ordering', async () => {
  const customers = await readCustomerDirectory(createMockCustomerService(), actor);

  assert.deepEqual(customers, customerSeed);
});

test('new customer is visible in directory, detail and list from the same service', async () => {
  const service = createMockCustomerService();

  const created = await service.createCustomer(actor, input);

  const directory = await readCustomerDirectory(service, actor);

  assert.equal(directory.length, 13);

  assert.deepEqual(
    directory.find((customer) => customer.id === created.id),
    created,
  );

  assert.deepEqual(await service.getCustomerById(actor, created.id), created);

  assert.equal(
    (
      await service.getCustomers(actor, {
        search: input.email,
      })
    ).items[0].id,
    created.id,
  );

  assert.equal(directory.filter((customer) => !customer.isArchived).length, 11);
});

test('directory reads every service page beyond 100 records', async () => {
  const seed = Array.from({ length: 205 }, (_, i) => ({
    ...customerSeed[0],

    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
  }));

  const directory = await readCustomerDirectory(createMockCustomerService(seed), actor);

  assert.equal(directory.length, 205);

  assert.equal(new Set(directory.map((customer) => customer.id)).size, 205);
});

test('directory handles zero records and rejects unauthenticated access', async () => {
  const service = createMockCustomerService([]);

  assert.deepEqual(await readCustomerDirectory(service, actor), []);

  await assert.rejects(
    readCustomerDirectory(service, null),
    (error) => error instanceof ApiError && error.status === 401,
  );
});
