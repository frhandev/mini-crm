import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { ApiError } from '../src/lib/api-error.ts';
import {
  getReadErrorMessage,
  isMissingReadError,
  startReadRequest,
  getReadFeedback,
} from '../src/lib/read-request.ts';
import { startCustomerListRequest } from '../src/features/customers/customer-list-loader.ts';
import { startQuotationListRequest } from '../src/features/quotations/quotation-list-loader.ts';
import { startCustomerDetailRequest } from '../src/features/customers/customer-details.ts';
import { startQuotationDetailRequest } from '../src/features/quotations/quotation-details.ts';
import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';
import { createMockQuotationService } from '../src/features/quotations/mock-quotation-service.ts';
import { readCustomerDirectory } from '../src/features/customers/customer-directory.ts';
import { readQuotationDirectory } from '../src/features/quotations/quotation-directory.ts';

const admin = { id: 'admin', name: 'Admin', email: 'admin@example.com', admin: true, active: true };
const sales = { ...admin, id: 'sales', admin: false };
const success = (data) => ({ status: 'success', data });
const failure = () => ({ status: 'error' });
const read = (load, onError = failure) =>
  new Promise((resolve) => startReadRequest(load, onError, resolve));
const list = (start, service, actor, query = {}) =>
  new Promise((resolve) => start(service, actor, query, resolve));
const detail = (start, service, actor, id) =>
  new Promise((resolve) => start(service, actor, id, resolve));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};

test('READ-01: shared error mapping never exposes raw service messages', () => {
  for (const status of [400, 401, 403, 404, 409, 500]) {
    const message = getReadErrorMessage(new ApiError(status, 'private detail'), 'fallback');
    assert.equal(
      message,
      status === 401
        ? 'Oturum açmanız gerekiyor.'
        : status === 403
          ? 'Bu işlem için yetkiniz bulunmuyor.'
          : 'fallback',
    );
  }
  for (const value of [null, 'private detail', new Error('private detail')]) {
    assert.equal(getReadErrorMessage(value, 'fallback'), 'fallback');
  }
});

test('READ-02: missing-detail classification preserves only the existing 400 and 404 policy', () => {
  for (const status of [400, 401, 403, 404, 409, 500]) {
    assert.equal(
      isMissingReadError(new ApiError(status, 'private')),
      status === 400 || status === 404,
    );
  }
  assert.equal(isMissingReadError(new Error('404')), false);
});

test('READ-03: successful synchronous and asynchronous reads publish exactly once including empty values', async () => {
  for (const load of [() => success([]), async () => success([])]) {
    const results = [];
    startReadRequest(load, failure, (result) => results.push(result));
    await setImmediate();
    assert.deepEqual(results, [success([])]);
  }
});

test('READ-04: synchronous throw and asynchronous rejection are mapped to safe results', async () => {
  const error = new Error('private');
  for (const load of [
    () => {
      throw error;
    },
    async () => {
      throw error;
    },
  ]) {
    assert.deepEqual(
      await read(load, (cause) => {
        assert.equal(cause, error);
        return failure();
      }),
      failure(),
    );
  }
});

test('READ-05: cancellation suppresses obsolete successes even after a newer read completes', async () => {
  const older = deferred();
  const newer = deferred();
  const results = [];
  const cancel = startReadRequest(
    () => older.promise,
    failure,
    (value) => results.push(value),
  );
  cancel();
  cancel();
  startReadRequest(
    () => newer.promise,
    failure,
    (value) => results.push(value),
  );
  newer.resolve(success('new'));
  await setImmediate();
  older.resolve(success('old'));
  await setImmediate();
  assert.deepEqual(results, [success('new')]);
});

test('READ-06: cancellation suppresses late failures and does not call the error mapper', async () => {
  const pending = deferred();
  const results = [];
  let errors = 0;
  const cancel = startReadRequest(
    () => pending.promise,
    () => {
      errors++;
      return failure();
    },
    (v) => results.push(v),
  );
  cancel();
  pending.reject(new Error('late'));
  await setImmediate();
  assert.equal(errors, 0);
  assert.deepEqual(results, []);
});

test('READ-07: failed reads can be retried explicitly without automatic repetition', async () => {
  let calls = 0;
  const load = async () => {
    if (++calls === 1) throw new Error('temporary');
    return success('restored');
  };
  assert.deepEqual(await read(load), failure());
  assert.equal(calls, 1);
  assert.deepEqual(await read(load), success('restored'));
  assert.equal(calls, 2);
});

test('READ-08: feedback treats idle, successful and missing states as ready for page-specific rendering', () => {
  const retry = () => assert.fail('unexpected retry');
  assert.deepEqual(getReadFeedback([]), { status: 'ready' });
  assert.deepEqual(
    getReadFeedback(['idle', 'success', 'missing'].map((status) => ({ status, retry }))),
    { status: 'ready' },
  );
  assert.deepEqual(
    getReadFeedback([
      { status: 'loading', retry },
      { status: 'success', retry },
    ]),
    { status: 'loading' },
  );
});

test('READ-09: errors take priority over loading and retry targets only failed sources', () => {
  const calls = [];
  const sources = ['success', 'error', 'loading', 'error', 'idle', 'missing'].map((status, i) => ({
    status,
    retry: () => calls.push(i),
  }));
  const result = getReadFeedback(sources);
  assert.equal(result.status, 'error');
  assert.deepEqual(calls, []);
  result.retry();
  assert.deepEqual(calls, [1, 3]);
});

test('READ-10: customer and quotation list adapters preserve data, pagination and empty successes for both roles', async () => {
  const customers = createMockCustomerService();
  const quotes = createMockQuotationService(customers);
  for (const actor of [admin, sales]) {
    for (const [start, service, method] of [
      [startCustomerListRequest, customers, 'getCustomers'],
      [startQuotationListRequest, quotes, 'getQuotations'],
    ]) {
      const query = { page: 2, pageSize: 3 };
      assert.deepEqual(
        await list(start, service, actor, query),
        success(await service[method](actor, query)),
      );
      const empty = await list(start, service, actor, { search: 'no-match-9999' });
      assert.equal(empty.status, 'success');
      assert.deepEqual(empty.data.items, []);
    }
  }
});

test('READ-11: both list adapters mask arbitrary 401/403 and unknown errors with safe Turkish messages', async () => {
  for (const [start, method, fallback] of [
    [startCustomerListRequest, 'getCustomers', 'Müşteriler yüklenemedi. Lütfen tekrar deneyin.'],
    [startQuotationListRequest, 'getQuotations', 'Teklifler yüklenemedi. Lütfen tekrar deneyin.'],
  ]) {
    for (const error of [
      new ApiError(401, 'private'),
      new ApiError(403, 'private'),
      new ApiError(400, 'private'),
      new Error('private'),
    ]) {
      const result = await list(
        start,
        {
          [method]: async () => {
            throw error;
          },
        },
        admin,
      );
      assert.deepEqual(result, { status: 'error', message: getReadErrorMessage(error, fallback) });
      assert.ok(!result.message.includes('private'));
    }
  }
});

test('READ-12: both detail adapters preserve valid results, missing IDs and authorization errors', async () => {
  for (const [start, method, field] of [
    [startCustomerDetailRequest, 'getCustomerById', 'customer'],
    [startQuotationDetailRequest, 'getQuotationById', 'quotation'],
  ]) {
    const value = { id: 'record' };
    let calls = 0;
    const service = {
      [method]: async (actor, id) => {
        calls++;
        assert.equal(actor, admin);
        assert.equal(id, 'record');
        return value;
      },
    };
    assert.deepEqual(await detail(start, service, admin, 'record'), {
      status: 'success',
      [field]: value,
    });
    assert.deepEqual(await detail(start, service, admin, undefined), { status: 'missing' });
    assert.equal(calls, 1);
    for (const status of [400, 401, 403, 404, 409, 500]) {
      const result = await detail(
        start,
        {
          [method]: async () => {
            throw new ApiError(status, 'private');
          },
        },
        admin,
        'record',
      );
      assert.deepEqual(result, { status: status === 400 || status === 404 ? 'missing' : 'error' });
    }
  }
});

test('READ-13: list and detail adapters suppress delayed results after cleanup', async () => {
  for (const [start, method, argument] of [
    [startCustomerListRequest, 'getCustomers', {}],
    [startQuotationListRequest, 'getQuotations', {}],
    [startCustomerDetailRequest, 'getCustomerById', 'record'],
    [startQuotationDetailRequest, 'getQuotationById', 'record'],
  ]) {
    for (const reject of [false, true]) {
      const pending = deferred();
      const results = [];
      const cancel = start({ [method]: () => pending.promise }, admin, argument, (result) =>
        results.push(result),
      );
      cancel();
      if (reject) pending.reject(new Error('late'));
      else pending.resolve({ items: [] });
      await setImmediate();
      assert.deepEqual(results, []);
    }
  }
});

test('READ-14: directory failures can be recovered without publishing partial data', async () => {
  const customers = createMockCustomerService();
  const quotes = createMockQuotationService(customers);
  for (const [reader, service, method] of [
    [readCustomerDirectory, customers, 'getCustomers'],
    [readQuotationDirectory, quotes, 'getQuotations'],
  ]) {
    const expected = await reader(service, admin);
    const first = expected.slice(0, 1);
    const second = expected.slice(1);
    let shouldFail = true;
    const pages = [];
    const failing = {
      [method]: async (_actor, query) => {
        pages.push(query.page);
        if (query.page === 2 && shouldFail) throw new Error('temporary');
        return {
          items: query.page === 1 ? first : second,
          page: query.page,
          pageSize: 100,
          totalCount: expected.length,
          totalPages: 2,
        };
      },
    };
    const load = async () => success(await reader(failing, admin));
    assert.deepEqual(await read(load), failure());
    shouldFail = false;
    assert.deepEqual(await read(load), success(expected));
    assert.deepEqual(pages, [1, 2, 1, 2]);
  }
});
