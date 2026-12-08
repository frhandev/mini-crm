import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  customerListReducer,
  initialCustomerListControls,
  isSearchPending,
  toCustomerListQuery,
  scheduleSearchCommit,
  getPageRecovery,
  SEARCH_DEBOUNCE_MS,
} from '../src/features/customers/customer-list-query.ts';

import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';

const initial = initialCustomerListControls;

const reduce = (state, type, value) => customerListReducer(state, { type, value });

const actor = {
  id: 'test-sales',
  name: 'Test Sales',
  email: 'sales@example.com',
  admin: false,
  active: true,
};

test('initial controls map to the existing service query', () => {
  assert.deepEqual(toCustomerListQuery(initial), {
    search: '',
    isArchived: undefined,
    sortOrder: 'newest',
    page: 1,
    pageSize: 6,
  });
});

test('typing changes only draft search until the query is committed', () => {
  const secondPage = reduce(initial, 'pageChanged', 2);

  const draft = reduce(secondPage, 'searchChanged', ' Atlas ');

  assert.equal(draft.searchInput, ' Atlas ');
  assert.equal(isSearchPending(draft), true);
  assert.equal(toCustomerListQuery(draft).search, '');
  assert.equal(draft.page, 2);

  const committed = reduce(draft, 'searchCommitted', 'Atlas');

  assert.equal(isSearchPending(committed), false);
  assert.equal(committed.search, 'Atlas');
  assert.equal(committed.page, 1);
});

test('stale search commit cannot overwrite a newer draft', () => {
  const draft = reduce(initial, 'searchChanged', 'Nova');

  assert.equal(reduce(draft, 'searchCommitted', 'Atlas'), draft);
});

test('whitespace-only edits do not create a new committed search', () => {
  const draft = reduce(initial, 'searchChanged', '   ');

  assert.equal(isSearchPending(draft), false);

  assert.equal(reduce(draft, 'searchCommitted', ''), draft);
});

test('typed archive filters map to API booleans and reset the page', () => {
  const secondPage = reduce(initial, 'pageChanged', 2);

  const active = reduce(secondPage, 'filterChanged', 'active');

  assert.equal(active.page, 1);
  assert.equal(toCustomerListQuery(active).isArchived, false);

  const archived = reduce(secondPage, 'filterChanged', 'archived');

  assert.equal(archived.page, 1);
  assert.equal(toCustomerListQuery(archived).isArchived, true);

  assert.equal(toCustomerListQuery(reduce(archived, 'filterChanged', 'all')).isArchived, undefined);
});

test('sort change resets the page and preserves the selected filter', () => {
  const state = {
    ...initial,
    filter: 'active',
    page: 2,
  };

  const sorted = reduce(state, 'sortChanged', 'oldest');

  assert.equal(sorted.page, 1);
  assert.equal(sorted.filter, 'active');
  assert.equal(toCustomerListQuery(sorted).sortOrder, 'oldest');
});

test('page changes reject invalid numbers and preserve the query', () => {
  const state = {
    ...initial,
    filter: 'active',
  };

  for (const page of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(reduce(state, 'pageChanged', page), state);
  }

  const next = reduce(state, 'pageChanged', 2);

  assert.equal(next.page, 2);
  assert.equal(next.filter, 'active');
});

test('reset restores defaults and ignores an obsolete search commit', () => {
  const state = {
    ...initial,
    searchInput: 'Nova',
    search: 'Atlas',
    filter: 'active',
    page: 2,
  };

  const reset = customerListReducer(state, { type: 'reset' });

  assert.deepEqual(reset, initial);

  assert.equal(reduce(reset, 'searchCommitted', 'Nova'), reset);
});

test('debounce waits 300 ms and cancellation suppresses the previous timer', (t) => {
  t.mock.timers.enable({
    apis: ['setTimeout'],
  });

  const values = [];

  const cancel = scheduleSearchCommit('A', (value) => values.push(value));

  t.mock.timers.tick(150);

  cancel();

  scheduleSearchCommit('Atlas', (value) => values.push(value));

  t.mock.timers.tick(SEARCH_DEBOUNCE_MS - 1);

  assert.deepEqual(values, []);

  t.mock.timers.tick(1);

  assert.deepEqual(values, ['Atlas']);
});

test('cleanup prevents a pending debounce from committing after unmount or reset', (t) => {
  t.mock.timers.enable({
    apis: ['setTimeout'],
  });

  const values = [];

  const cancel = scheduleSearchCommit('Nova', (value) => values.push(value));

  cancel();

  t.mock.timers.tick(SEARCH_DEBOUNCE_MS);

  assert.deepEqual(values, []);
});

test('page recovery returns the last valid page, including an empty result', () => {
  assert.equal(getPageRecovery({ page: 2, totalPages: 2 }), null);

  assert.equal(getPageRecovery({ page: 3, totalPages: 2 }), 2);

  assert.equal(getPageRecovery({ page: 2, totalPages: 0 }), 1);

  assert.equal(getPageRecovery({ page: 1, totalPages: 0 }), null);
});

test('service-backed filter on page two returns the archived records on page one', async () => {
  const service = createMockCustomerService();

  const secondPage = reduce(initial, 'pageChanged', 2);

  const archived = reduce(secondPage, 'filterChanged', 'archived');

  const result = await service.getCustomers(actor, toCustomerListQuery(archived));

  assert.equal(result.page, 1);
  assert.equal(result.totalCount, 2);

  assert.ok(result.items.every((customer) => customer.isArchived));
});
