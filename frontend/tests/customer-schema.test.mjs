import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createCustomerSchema } from '../src/features/customers/customer-schema.ts';

import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';

const valid = {
  name: 'Ahmet Yılmaz',
  companyName: 'Example Software',
  email: 'ahmet@example.com',
  phone: '+905551234567',
};

test('valid customer passes and surrounding whitespace is trimmed', () => {
  const padded = Object.fromEntries(
    Object.entries(valid).map(([key, value]) => [key, ` ${value} `]),
  );

  assert.deepEqual(createCustomerSchema.parse(padded), valid);
});

test('all four fields reject blank or whitespace-only values', () => {
  for (const key of Object.keys(valid)) {
    assert.equal(
      createCustomerSchema.safeParse({
        ...valid,
        [key]: '   ',
      }).success,
      false,
    );
  }
});

test('invalid email syntax is rejected', () => {
  for (const email of ['invalid', 'name@', 'name@example', 'name @example.com']) {
    assert.equal(
      createCustomerSchema.safeParse({
        ...valid,
        email,
      }).success,
      false,
    );
  }
});

test('missing or non-string fields are rejected', () => {
  assert.equal(
    createCustomerSchema.safeParse({
      ...valid,
      phone: 123,
    }).success,
    false,
  );

  const { name: _name, ...missing } = valid;

  assert.equal(createCustomerSchema.safeParse(missing).success, false);
});

test('unknown system-managed fields are stripped by the object schema', () => {
  assert.deepEqual(
    createCustomerSchema.parse({
      ...valid,
      id: 'forged',
      createdAt: 'fake',
      isArchived: true,
    }),
    valid,
  );
});

test('parsed form data is accepted by the existing service', async () => {
  const actor = {
    id: 'sales',
    name: 'Sales',
    email: 'sales@example.com',
    admin: false,
    active: true,
  };

  const service = createMockCustomerService();

  const created = await service.createCustomer(actor, createCustomerSchema.parse(valid));

  for (const [key, value] of Object.entries(valid)) {
    assert.equal(created[key], value);
  }

  assert.equal(created.isArchived, false);

  assert.equal((await service.getCustomers(actor)).totalCount, 13);
});
