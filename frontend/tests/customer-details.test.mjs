import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  startCustomerDetailRequest,
  getCustomerQuotationHistory,
} from '../src/features/customers/customer-details.ts';

import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';

import { customerSeed } from '../src/features/customers/customer-seed.ts';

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

const flush = () => new Promise((resolve) => setImmediate(resolve));

function read(service, actor, id) {
  return new Promise((resolve) => startCustomerDetailRequest(service, actor, id, resolve));
}

function quote(id, customerId, createdAt, status = 'Draft') {
  return {
    id,
    reference: id,
    customerId,
    createdAt,
    status,
    items: [],
  };
}

test('detail reader calls only getCustomerById with the requested actor and ID', async () => {
  const calls = [];

  const service = {
    getCustomerById: async (actor, id) => {
      calls.push({ actor, id });
      return first;
    },
  };

  assert.deepEqual(await read(service, sales, first.id), {
    status: 'success',
    customer: first,
  });

  assert.deepEqual(calls, [{ actor: sales, id: first.id }]);
});

test('both active roles can read an existing customer including archived records', async () => {
  const service = createMockCustomerService();

  for (const actor of [admin, sales]) {
    assert.deepEqual(await read(service, actor, first.id), {
      status: 'success',
      customer: first,
    });

    assert.deepEqual(await read(service, actor, archived.id), {
      status: 'success',
      customer: archived,
    });
  }
});

test('new customer can be read directly and starts with empty quotation history', async () => {
  const service = createMockCustomerService();

  const created = await service.createCustomer(sales, {
    name: 'New Contact',
    companyName: 'New Company',
    email: 'new@example.com',
    phone: '5551234567',
  });

  assert.deepEqual(await read(service, sales, created.id), {
    status: 'success',
    customer: created,
  });

  assert.deepEqual(
    getCustomerQuotationHistory([quote('Q1', first.id, '2026-04-01')], created.id),
    [],
  );
});

test('missing, malformed and unknown identifiers map to missing state', async () => {
  const service = createMockCustomerService();

  for (const id of [undefined, 'invalid', '00000000-0000-4000-8000-999999999999']) {
    assert.deepEqual(await read(service, sales, id), { status: 'missing' });
  }
});

test('authentication and unexpected service failures remain errors, not missing records', async () => {
  const service = createMockCustomerService();

  assert.deepEqual(await read(service, null, first.id), { status: 'error' });

  assert.deepEqual(await read(service, { ...sales, active: false }, first.id), { status: 'error' });

  for (const error of [
    new ApiError(403, 'Forbidden'),
    new ApiError(500, 'Internal'),
    new Error('Secret'),
  ]) {
    const reader = {
      getCustomerById: async () => {
        throw error;
      },
    };

    assert.deepEqual(await read(reader, sales, first.id), { status: 'error' });
  }
});

test('a new detail request can succeed after a failed request', async () => {
  let calls = 0;

  const service = {
    getCustomerById: async () => {
      if (++calls === 1) {
        throw new Error('Temporary failure');
      }

      return first;
    },
  };

  assert.deepEqual(await read(service, sales, first.id), { status: 'error' });

  assert.deepEqual(await read(service, sales, first.id), {
    status: 'success',
    customer: first,
  });

  assert.equal(calls, 2);
});

test('cleanup ignores an obsolete successful result after a newer request', async () => {
  let resolveOld;

  const results = [];

  const old = new Promise((resolve) => {
    resolveOld = resolve;
  });

  const service = {
    getCustomerById: (_actor, id) => (id === first.id ? old : Promise.resolve(archived)),
  };

  const cancel = startCustomerDetailRequest(service, sales, first.id, (result) => {
    results.push(result);
  });

  cancel();

  startCustomerDetailRequest(service, sales, archived.id, (result) => results.push(result));

  await flush();

  resolveOld(first);

  await flush();

  assert.deepEqual(results, [
    {
      status: 'success',
      customer: archived,
    },
  ]);
});

test('cleanup ignores a late rejection after leaving the detail page', async () => {
  let rejectOld;

  const results = [];

  const old = new Promise((_resolve, reject) => {
    rejectOld = reject;
  });

  const cancel = startCustomerDetailRequest(
    { getCustomerById: () => old },
    sales,
    first.id,
    (result) => results.push(result),
  );

  cancel();

  rejectOld(new Error('Late failure'));

  await flush();

  assert.deepEqual(results, []);
});

test('history includes only matching customer quotations, all statuses and deterministic newest-first order', () => {
  const rows = Object.freeze([
    quote('Q4', first.id, '2026-04-01', 'Rejected'),
    quote('Q2', first.id, '2026-04-02', 'Sent'),
    quote('Q1', first.id, '2026-04-02', 'Draft'),
    quote('OTHER', archived.id, '2026-04-04', 'Accepted'),
    quote('Q3', first.id, '2026-04-03', 'Accepted'),
  ]);

  assert.deepEqual(
    getCustomerQuotationHistory(rows, first.id).map((row) => row.id),
    ['Q3', 'Q1', 'Q2', 'Q4'],
  );

  assert.deepEqual(
    rows.map((row) => row.id),
    ['Q4', 'Q2', 'Q1', 'OTHER', 'Q3'],
  );
});

test('archived customer retains history and unknown customer has empty history', () => {
  const rows = [quote('Q1', archived.id, '2026-04-01', 'Accepted')];

  assert.deepEqual(getCustomerQuotationHistory(rows, archived.id), rows);

  assert.deepEqual(getCustomerQuotationHistory(rows, 'unknown'), []);
});
