import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  getCustomerFormValues,
  saveCustomerForm,
  getCustomerFormError,
} from '../src/features/customers/customer-form.ts';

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

const first = customerSeed[0];

const archived = customerSeed.find((customer) => customer.isArchived);

const values = {
  name: 'Updated Contact',
  companyName: 'Updated Company',
  email: 'updated@example.com',
  phone: '+905551234567',
};

const save = (service, actor, id, input = values) => saveCustomerForm(service, actor, id, input);

test('create defaults are empty; edit defaults contain only independent editable fields', () => {
  assert.deepEqual(getCustomerFormValues(), {
    name: '',
    companyName: '',
    email: '',
    phone: '',
  });

  const defaults = getCustomerFormValues(first);

  assert.deepEqual(defaults, {
    name: first.name,
    companyName: first.companyName,
    email: first.email,
    phone: first.phone,
  });

  defaults.name = 'Changed locally';

  assert.notEqual(defaults.name, first.name);
});

test('shared save selects only the correct operation and sends only editable fields', async () => {
  const calls = [];

  const service = {
    createCustomer: async (actor, input) => {
      calls.push(['create', actor, input]);
      return first;
    },

    updateCustomer: async (actor, id, input) => {
      calls.push(['update', actor, id, input]);
      return first;
    },
  };

  const payload = {
    ...values,
    id: 'forged',
    isArchived: true,
    createdAt: 'fake',
  };

  await save(service, admin, undefined, payload);

  await save(service, sales, first.id, payload);

  assert.deepEqual(calls, [
    ['create', admin, values],
    ['update', sales, first.id, values],
  ]);
});

test('both active roles update an existing record without changing count or metadata', async () => {
  for (const actor of [admin, sales]) {
    const service = createMockCustomerService();

    const updated = await save(service, actor, first.id, {
      ...values,
      id: 'fake',
      isArchived: true,
    });

    assert.deepEqual(updated, {
      ...first,
      ...values,
    });

    assert.equal((await service.getCustomers(actor)).totalCount, customerSeed.length);

    assert.deepEqual(await service.getCustomerById(actor, first.id), updated);
  }
});

test('editing an archived record preserves archive status and quotation relationship', async () => {
  const service = createMockCustomerService();

  const history = [
    {
      id: 'Q1',
      customerId: archived.id,
      reference: 'Q1',
      createdAt: '2026-04-01',
      status: 'Accepted',
      items: [],
    },
  ];

  const updated = await save(service, sales, archived.id);

  assert.equal(updated.isArchived, true);

  assert.equal(updated.id, archived.id);

  assert.equal(updated.createdAt, archived.createdAt);

  assert.deepEqual(getCustomerQuotationHistory(history, updated.id), history);
});

test('updated values are visible in detail, search and shared directory', async () => {
  const service = createMockCustomerService();

  const updated = await save(service, sales, first.id);

  assert.deepEqual(await service.getCustomerById(sales, first.id), updated);

  assert.deepEqual((await service.getCustomers(sales, { search: values.email })).items, [updated]);

  assert.deepEqual(
    (await readCustomerDirectory(service, sales)).find((c) => c.id === first.id),
    updated,
  );
});

test('create then update retains one new record and returns normalized values for reset', async () => {
  const service = createMockCustomerService();

  const created = await save(service, sales, undefined);

  const updated = await save(service, sales, created.id, {
    ...values,
    name: '  New Name  ',
  });

  assert.equal(updated.id, created.id);

  assert.equal(updated.createdAt, created.createdAt);

  assert.equal(updated.name, 'New Name');

  assert.equal(getCustomerFormValues(updated).name, 'New Name');

  assert.equal((await service.getCustomers(sales)).totalCount, customerSeed.length + 1);
});

test('invalid edit, absent record and malformed identifier do not create or change records', async () => {
  const service = createMockCustomerService();

  await assert.rejects(save(service, sales, first.id, { ...values, email: 'invalid' }), {
    status: 400,
  });

  await assert.rejects(save(service, sales, '00000000-0000-4000-8000-999999999999'), {
    status: 404,
  });

  await assert.rejects(save(service, sales, ''), { status: 400 });

  assert.deepEqual(await service.getCustomerById(sales, first.id), first);

  assert.equal((await service.getCustomers(sales)).totalCount, customerSeed.length);
});

test('unauthenticated and disabled actors cannot update through shared save', async () => {
  const service = createMockCustomerService();

  for (const actor of [null, { ...sales, active: false }]) {
    await assert.rejects(save(service, actor, first.id), { status: 401 });
  }

  assert.deepEqual(await service.getCustomerById(admin, first.id), first);
});

test('safe form errors preserve known validation messages and hide unexpected details', () => {
  for (const status of [400, 401, 403]) {
    assert.equal(getCustomerFormError(new ApiError(status, 'Known error')), 'Known error');
  }

  assert.equal(getCustomerFormError(new ApiError(404, 'Internal detail')), 'Müşteri bulunamadı.');

  for (const error of [new ApiError(500, 'Secret'), new Error('Secret'), null]) {
    assert.equal(getCustomerFormError(error), 'Müşteri kaydedilemedi. Lütfen tekrar deneyin.');
  }
});
