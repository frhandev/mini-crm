import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startCustomerListRequest } from '../src/features/customers/customer-list-loader.ts';

import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';

const admin = {
  id: 'test-admin',
  name: 'Test Admin',
  email: 'admin@example.com',
  admin: true,
  active: true,
};

const sales = {
  ...admin,
  id: 'test-sales',
  admin: false,
};

const flush = () => new Promise((resolve) => setImmediate(resolve));

function deferred() {
  let resolve;
  let reject;

  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });

  return { promise, resolve, reject };
}

function response(page = 1) {
  return {
    items: [],
    page,
    pageSize: 6,
    totalCount: 0,
    totalPages: 0,
  };
}

test('loader delivers service-backed page and metadata for both roles', async () => {
  for (const actor of [admin, sales]) {
    const service = createMockCustomerService();

    const results = [];

    startCustomerListRequest(service, actor, { page: 2, pageSize: 6 }, (result) => {
      results.push(result);
    });

    await flush();

    assert.equal(results.length, 1);

    assert.equal(results[0].status, 'success');

    assert.equal(results[0].data.page, 2);

    assert.equal(results[0].data.totalCount, 12);

    assert.equal(results[0].data.items.length, 6);
  }
});

test('empty query result is success, not an error', async () => {
  const results = [];

  startCustomerListRequest(
    createMockCustomerService(),
    admin,
    {
      search: 'no-match-999',
      pageSize: 6,
    },
    (result) => results.push(result),
  );

  await flush();

  assert.deepEqual(results, [
    {
      status: 'success',
      data: response(),
    },
  ]);
});

test('missing actor produces an authentication error', async () => {
  const results = [];

  startCustomerListRequest(createMockCustomerService(), null, {}, (result) => results.push(result));

  await flush();

  assert.deepEqual(results, [
    {
      status: 'error',
      message: 'Oturum açmanız gerekiyor.',
    },
  ]);
});

test('invalid list query produces a safe error', async () => {
  const results = [];

  startCustomerListRequest(createMockCustomerService(), admin, { page: 0 }, (result) =>
    results.push(result),
  );

  await flush();

  assert.deepEqual(results, [
    {
      status: 'error',
      message: 'Müşteriler yüklenemedi. Lütfen tekrar deneyin.',
    },
  ]);
});

test('unexpected failure does not expose raw error details', async () => {
  const results = [];

  const service = {
    getCustomers: async () => {
      throw new Error('Internal test detail');
    },
  };

  startCustomerListRequest(service, admin, {}, (result) => results.push(result));

  await flush();

  assert.deepEqual(results, [
    {
      status: 'error',
      message: 'Müşteriler yüklenemedi. Lütfen tekrar deneyin.',
    },
  ]);
});

test('cleanup ignores a late successful request when a newer request completes', async () => {
  const old = deferred();
  const current = deferred();

  const results = [];

  const service = {
    getCustomers: (_actor, query) => (query.page === 1 ? old.promise : current.promise),
  };

  const cancel = startCustomerListRequest(service, admin, { page: 1 }, (result) =>
    results.push(result),
  );

  cancel();

  startCustomerListRequest(service, admin, { page: 2 }, (result) => results.push(result));

  current.resolve(response(2));

  await flush();

  old.resolve(response(1));

  await flush();

  assert.deepEqual(results, [
    {
      status: 'success',
      data: response(2),
    },
  ]);
});

test('cleanup ignores a late rejected request after unmount', async () => {
  const pending = deferred();
  const results = [];

  const cancel = startCustomerListRequest(
    {
      getCustomers: () => pending.promise,
    },
    admin,
    {},
    (result) => results.push(result),
  );

  cancel();

  pending.reject(new Error('Late failure'));

  await flush();

  assert.deepEqual(results, []);
});

test('a new request can succeed after an earlier failure', async () => {
  let calls = 0;

  const results = [];

  const service = {
    getCustomers: async () => {
      calls += 1;

      if (calls === 1) {
        throw new Error('Temporary failure');
      }

      return response();
    },
  };

  startCustomerListRequest(service, admin, {}, (result) => results.push(result));

  await flush();

  startCustomerListRequest(service, admin, {}, (result) => results.push(result));

  await flush();

  assert.equal(calls, 2);

  assert.equal(results[0].status, 'error');

  assert.deepEqual(results[1], {
    status: 'success',
    data: response(),
  });
});
