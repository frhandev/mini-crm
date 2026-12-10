import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { ApiError } from '../src/lib/api-error.ts';

import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';

import { getPageRecovery } from '../src/features/customers/customer-list-query.ts';

import { createMockQuotationService } from '../src/features/quotations/mock-quotation-service.ts';

import { quotationSeed } from '../src/features/quotations/quotation-seed.ts';

import {
  initialQuotationListControls,
  isQuotationSearchPending,
  quotationListReducer,
  toQuotationListQuery,
} from '../src/features/quotations/quotation-list-query.ts';

import { startQuotationListRequest } from '../src/features/quotations/quotation-list-loader.ts';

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

const initial = initialQuotationListControls;

function setup(seed = quotationSeed) {
  return createMockQuotationService(createMockCustomerService(), seed);
}

function read(service, actor, query) {
  return new Promise((resolve) => startQuotationListRequest(service, actor, query, resolve));
}

function defer() {
  let resolve, reject;

  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });

  return { promise, resolve, reject };
}

test('QL-01: initial query preserves six rows and newest ordering', () => {
  assert.deepEqual(toQuotationListQuery(initial), {
    search: '',
    status: undefined,
    customerId: undefined,
    sortOrder: 'newest',
    page: 1,
    pageSize: 6,
  });
});

test('QL-02: search commits only current trimmed input and resets the page', () => {
  const second = quotationListReducer(initial, {
    type: 'pageChanged',
    value: 2,
  });

  const typing = quotationListReducer(second, {
    type: 'searchChanged',
    value: '  QUO-2026-0036  ',
  });

  assert.equal(isQuotationSearchPending(typing), true);

  assert.equal(toQuotationListQuery(typing).search, '');

  assert.equal(
    quotationListReducer(typing, {
      type: 'searchCommitted',
      value: 'old',
    }),
    typing,
  );

  const committed = quotationListReducer(typing, {
    type: 'searchCommitted',
    value: typing.searchInput,
  });

  assert.equal(committed.search, 'QUO-2026-0036');

  assert.equal(committed.page, 1);

  assert.equal(isQuotationSearchPending(committed), false);

  const whitespace = quotationListReducer(committed, {
    type: 'searchChanged',
    value: ' QUO-2026-0036 ',
  });

  assert.equal(isQuotationSearchPending(whitespace), false);
});

test('QL-03: filters and ordering reset page while retaining other controls', () => {
  const customerId = quotationSeed[0].customerId;

  let state = quotationListReducer(initial, {
    type: 'pageChanged',
    value: 4,
  });

  state = quotationListReducer(state, {
    type: 'statusChanged',
    value: 'Draft',
  });

  assert.equal(state.page, 1);

  state = quotationListReducer(state, {
    type: 'pageChanged',
    value: 2,
  });

  state = quotationListReducer(state, {
    type: 'customerChanged',
    value: customerId,
  });

  assert.equal(state.page, 1);

  state = quotationListReducer(state, {
    type: 'pageChanged',
    value: 3,
  });

  state = quotationListReducer(state, {
    type: 'sortChanged',
    value: 'oldest',
  });

  assert.deepEqual(toQuotationListQuery(state), {
    search: '',
    status: 'Draft',
    customerId,
    sortOrder: 'oldest',
    page: 1,
    pageSize: 6,
  });

  assert.equal(
    quotationListReducer(state, {
      type: 'pageChanged',
      value: 0,
    }),
    state,
  );

  assert.equal(
    quotationListReducer(state, {
      type: 'pageChanged',
      value: 1.5,
    }),
    state,
  );

  assert.equal(
    toQuotationListQuery(
      quotationListReducer(state, {
        type: 'customerChanged',
        value: '',
      }),
    ).customerId,
    undefined,
  );

  assert.equal(
    toQuotationListQuery(
      quotationListReducer(state, {
        type: 'statusChanged',
        value: '',
      }),
    ).status,
    undefined,
  );
});

test('QL-04: service orders the full result before slicing pages', async () => {
  const service = setup();

  const newest = await service.getQuotations(admin, {
    pageSize: 6,
  });

  const oldest = await service.getQuotations(sales, {
    pageSize: 6,
    sortOrder: 'oldest',
  });

  const next = await service.getQuotations(sales, {
    page: 2,
    pageSize: 6,
    sortOrder: 'oldest',
  });

  const expected = [...quotationSeed].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id),
  );

  assert.deepEqual(
    newest.items.map((q) => q.id),
    quotationSeed.slice(0, 6).map((q) => q.id),
  );

  assert.deepEqual(
    oldest.items.map((q) => q.id),
    expected.slice(0, 6).map((q) => q.id),
  );

  assert.deepEqual(
    next.items.map((q) => q.id),
    expected.slice(6, 12).map((q) => q.id),
  );

  await assert.rejects(
    service.getQuotations(admin, {
      sortOrder: 'invalid',
    }),
    { status: 400 },
  );
});

test('QL-05: equal timestamps use a stable ID tie-break in both directions', async () => {
  const seed = quotationSeed.slice(0, 3).map((q) => ({
    ...q,
    createdAt: '2026-01-01T00:00:00.000Z',
  }));

  const service = setup(seed);

  const expected = seed.map((q) => q.id).sort((a, b) => a.localeCompare(b));

  for (const sortOrder of ['oldest', 'newest']) {
    const result = await service.getQuotations(admin, {
      sortOrder,
    });

    assert.deepEqual(
      result.items.map((q) => q.id),
      expected,
    );
  }
});

test('QL-06: loader forwards actor and exact query and retains service metadata', async () => {
  const service = setup();
  const quote = quotationSeed[0];

  const query = {
    search: quote.reference,
    customerId: quote.customerId,
    status: quote.status,
    pageSize: 6,
    sortOrder: 'oldest',
  };

  const expected = await service.getQuotations(sales, query);

  const reader = {
    getQuotations(actor, received) {
      assert.equal(actor, sales);
      assert.equal(received, query);

      return service.getQuotations(actor, received);
    },
  };

  assert.deepEqual(await read(reader, sales, query), {
    status: 'success',
    data: expected,
  });

  assert.equal(expected.totalCount, 1);
});

test('QL-07: empty results and out-of-range pages remain recoverable successes', async () => {
  const service = setup();

  const empty = await read(service, admin, {
    search: 'not-found',
    pageSize: 6,
  });

  assert.equal(empty.status, 'success');

  assert.deepEqual(empty.data.items, []);

  assert.equal(getPageRecovery(empty.data), null);

  const out = await read(service, admin, {
    page: 99,
    pageSize: 6,
  });

  assert.equal(out.status, 'success');

  assert.equal(getPageRecovery(out.data), 6);
});

test('QL-08: failures map to safe messages and a subsequent retry succeeds', async () => {
  const service = setup();

  assert.deepEqual(await read(service, null, {}), {
    status: 'error',
    message: 'Oturum açmanız gerekiyor.',
  });

  for (const error of [new ApiError(403, 'private'), new Error('private')]) {
    const result = await read(
      {
        getQuotations: async () => {
          throw error;
        },
      },
      admin,
      {},
    );

    assert.equal(result.status, 'error');

    assert.ok(!result.message.includes('private'));
  }

  assert.equal((await read(service, admin, {})).status, 'success');
});

test('QL-09: cleanup suppresses a stale response after a newer request completes', async () => {
  const old = defer();
  const newer = defer();
  const received = [];

  const cleanup = startQuotationListRequest(
    {
      getQuotations: () => old.promise,
    },
    admin,
    {},
    (result) => received.push(result),
  );

  cleanup();

  startQuotationListRequest(
    {
      getQuotations: () => newer.promise,
    },
    admin,
    {},
    (result) => received.push(result),
  );

  const data = await setup().getQuotations(admin, {
    pageSize: 6,
  });

  newer.resolve(data);

  await setImmediate();

  old.resolve({
    ...data,
    items: [],
    totalCount: 0,
  });

  await setImmediate();

  assert.deepEqual(received, [
    {
      status: 'success',
      data,
    },
  ]);
});

test('QL-10: cleanup ignores a delayed failure after leaving the route', async () => {
  const pending = defer();
  const received = [];

  const cleanup = startQuotationListRequest(
    {
      getQuotations: () => pending.promise,
    },
    admin,
    {},
    (result) => received.push(result),
  );

  cleanup();

  pending.reject(new Error('late failure'));

  await setImmediate();

  assert.deepEqual(received, []);
});
