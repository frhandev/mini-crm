import assert from 'node:assert/strict';
import { test } from 'node:test';

import { httpCustomers } from '../src/features/customers/http-customers.ts';
import { httpQuotations } from '../src/features/quotations/http-quotations.ts';

import { readCustomerDirectory } from '../src/features/customers/customer-directory.ts';
import { readQuotationDirectory } from '../src/features/quotations/quotation-directory.ts';

import {
  buildDashboardSummary,
  getMonthlyQuotationTrend,
} from '../src/features/dashboard/dashboard-metrics.ts';

import { getReadFeedback } from '../src/lib/read-request.ts';

const moment = '2026-12-15T12:00:00Z';
const actor = null;

function uuid(index) {
  return `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

function customer(index, isArchived = false) {
  return {
    id: uuid(index),
    name: `Customer ${index}`,
    companyName: `Company ${index}`,
    email: `customer${index}@example.com`,
    phone: '05000000000',
    createdAt: moment,
    isArchived,
  };
}

function quotation(index, totalAmount = 100, status = 'Draft') {
  return {
    id: uuid(index + 10000),
    reference: `QUO-${index}`,
    customerId: uuid(1),
    createdAt: moment,
    status,
    items: [
      {
        description: 'Service',
        quantity: 1,
        unitPrice: 10,
      },
    ],
    totalAmount,
  };
}

function paginatedResponse(records, page, pageSize) {
  const start = (page - 1) * pageSize;

  return Response.json({
    items: records.slice(start, start + pageSize),
    page,
    pageSize,
    totalCount: records.length,
    totalPages: Math.ceil(records.length / pageSize),
  });
}

function installApi(t, data) {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const parsed = new URL(url, 'https://localhost:7080');

    assert.equal(options.method, 'GET');
    assert.equal(options.credentials, 'same-origin');
    assert.equal(options.cache, 'no-store');

    const page = Number(parsed.searchParams.get('page'));
    const pageSize = Number(parsed.searchParams.get('pageSize'));

    assert.ok(Number.isInteger(page) && page >= 1);
    assert.equal(pageSize, 100);

    calls.push({
      path: parsed.pathname,
      page,
    });

    if (parsed.pathname === '/api/customers') {
      assert.equal(parsed.searchParams.get('sortOrder'), 'oldest');
      assert.equal(parsed.searchParams.has('isArchived'), false);

      return paginatedResponse(data.customers, page, pageSize);
    }

    if (parsed.pathname === '/api/quotations') {
      assert.equal(parsed.searchParams.get('sortOrder'), 'newest');
      assert.equal(parsed.searchParams.has('customerId'), false);
      assert.equal(parsed.searchParams.has('status'), false);

      return paginatedResponse(data.quotations, page, pageSize);
    }

    assert.fail(`Unexpected request: ${parsed.pathname}`);
  });

  return calls;
}

async function readDashboard() {
  const [customers, quotations] = await Promise.all([
    readCustomerDirectory(httpCustomers, actor),
    readQuotationDirectory(httpQuotations, actor),
  ]);

  return {
    customers,
    quotations,
    summary: buildDashboardSummary(customers, quotations),
  };
}

test('DASH-HTTP-01: reads all customer pages through HTTP', async (t) => {
  const customers = Array.from({ length: 205 }, (_, index) => customer(index + 1));

  const calls = installApi(t, {
    customers,
    quotations: [],
  });

  const result = await readCustomerDirectory(httpCustomers, actor);

  assert.deepEqual(result, customers);
  assert.equal(new Set(result.map((record) => record.id)).size, 205);
  assert.deepEqual(
    calls.map((call) => call.page),
    [1, 2, 3],
  );
});

test('DASH-HTTP-02: reads all quotation pages through HTTP', async (t) => {
  const quotations = Array.from({ length: 205 }, (_, index) => quotation(index + 1));

  const calls = installApi(t, {
    customers: [],
    quotations,
  });

  const result = await readQuotationDirectory(httpQuotations, actor);

  assert.deepEqual(result, quotations);
  assert.equal(new Set(result.map((record) => record.id)).size, 205);
  assert.deepEqual(
    calls.map((call) => call.page),
    [1, 2, 3],
  );
});

test('DASH-HTTP-03: combines complete directories into dashboard KPIs', async (t) => {
  installApi(t, {
    customers: Array.from({ length: 205 }, (_, index) => customer(index + 1, index >= 200)),
    quotations: Array.from({ length: 205 }, (_, index) => quotation(index + 1, 100, 'Accepted')),
  });

  const { summary } = await readDashboard();

  assert.equal(summary.customerCount, 205);
  assert.equal(summary.activeCustomerCount, 200);
  assert.equal(summary.quotationCount, 205);
  assert.equal(summary.acceptedCount, 205);
  assert.equal(summary.totalMinor, 2050000n);
  assert.equal(summary.acceptedMinor, 2050000n);
});

test('DASH-HTTP-04: persisted API totals remain authoritative', async (t) => {
  installApi(t, {
    customers: [customer(1)],
    quotations: [quotation(1, 123.45), quotation(2, 200.55, 'Accepted')],
  });

  const { summary, quotations } = await readDashboard();

  assert.equal(summary.totalMinor, 32400n);
  assert.equal(summary.acceptedMinor, 20055n);

  const trend = getMonthlyQuotationTrend(quotations, new Date(moment), 3);

  assert.equal(trend.at(-1).count, 2);
  assert.equal(trend.at(-1).amount, 32400n);
});

test('DASH-HTTP-05: includes all quotation statuses', async (t) => {
  installApi(t, {
    customers: [customer(1)],
    quotations: [
      quotation(1, 100, 'Draft'),
      quotation(2, 200, 'Sent'),
      quotation(3, 300, 'Accepted'),
      quotation(4, 400, 'Rejected'),
    ],
  });

  const { summary } = await readDashboard();

  assert.equal(summary.quotationCount, 4);
  assert.equal(summary.draftCount, 1);
  assert.equal(summary.acceptedCount, 1);
  assert.equal(summary.totalMinor, 100000n);
  assert.equal(summary.acceptedMinor, 30000n);

  assert.deepEqual(
    summary.statusRows.map(({ status, count, percentage }) => ({
      status,
      count,
      percentage,
    })),
    [
      { status: 'Draft', count: 1, percentage: 25 },
      { status: 'Sent', count: 1, percentage: 25 },
      { status: 'Accepted', count: 1, percentage: 25 },
      { status: 'Rejected', count: 1, percentage: 25 },
    ],
  );
});

test('DASH-HTTP-06: empty API responses produce zero KPIs', async (t) => {
  const calls = installApi(t, {
    customers: [],
    quotations: [],
  });

  const { summary } = await readDashboard();

  assert.equal(summary.customerCount, 0);
  assert.equal(summary.activeCustomerCount, 0);
  assert.equal(summary.quotationCount, 0);
  assert.equal(summary.totalMinor, 0n);
  assert.equal(summary.acceptedMinor, 0n);
  assert.deepEqual(summary.recentCustomers, []);
  assert.deepEqual(summary.recentQuotations, []);
  assert.equal(calls.length, 2);
});

test('DASH-HTTP-07: later customer page failure rejects partial data', async (t) => {
  const pages = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    const parsed = new URL(url, 'https://localhost:7080');
    const page = Number(parsed.searchParams.get('page'));

    pages.push(page);

    if (page === 2) {
      return new Response(null, { status: 500 });
    }

    return paginatedResponse(
      Array.from({ length: 101 }, (_, index) => customer(index + 1)),
      page,
      100,
    );
  });

  await assert.rejects(readCustomerDirectory(httpCustomers, actor), {
    status: 500,
  });

  assert.deepEqual(pages, [1, 2]);
});

test('DASH-HTTP-08: later quotation page failure rejects partial data', async (t) => {
  const pages = [];

  t.mock.method(globalThis, 'fetch', async (url) => {
    const parsed = new URL(url, 'https://localhost:7080');
    const page = Number(parsed.searchParams.get('page'));

    pages.push(page);

    if (page === 2) {
      return new Response(null, { status: 500 });
    }

    return paginatedResponse(
      Array.from({ length: 101 }, (_, index) => quotation(index + 1)),
      page,
      100,
    );
  });

  await assert.rejects(readQuotationDirectory(httpQuotations, actor), {
    status: 500,
  });

  assert.deepEqual(pages, [1, 2]);
});

test('DASH-HTTP-09: authorization failures do not return mock data', async (t) => {
  let calls = 0;

  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;

    return new Response(null, { status: 403 });
  });

  await assert.rejects(readCustomerDirectory(httpCustomers, actor), {
    status: 403,
  });

  await assert.rejects(readQuotationDirectory(httpQuotations, actor), {
    status: 403,
  });

  assert.equal(calls, 2);
});

test('DASH-HTTP-10: network failures propagate without mock fallback', async (t) => {
  let calls = 0;

  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;

    throw new TypeError('Network unavailable');
  });

  await assert.rejects(readCustomerDirectory(httpCustomers, actor), /Network unavailable/);

  await assert.rejects(readQuotationDirectory(httpQuotations, actor), /Network unavailable/);

  assert.equal(calls, 2);
});

test('DASH-HTTP-11: fresh reads reflect updated server records', async (t) => {
  const data = {
    customers: [customer(1)],
    quotations: [quotation(1, 100)],
  };

  const calls = installApi(t, data);

  const before = await readDashboard();

  assert.equal(before.summary.customerCount, 1);
  assert.equal(before.summary.quotationCount, 1);
  assert.equal(before.summary.totalMinor, 10000n);
  assert.equal(before.summary.acceptedCount, 0);

  data.customers.push(customer(2));
  data.quotations[0] = quotation(1, 250, 'Accepted');
  data.quotations.push(quotation(2, 50));

  const after = await readDashboard();

  assert.equal(after.summary.customerCount, 2);
  assert.equal(after.summary.quotationCount, 2);
  assert.equal(after.summary.totalMinor, 30000n);
  assert.equal(after.summary.acceptedMinor, 25000n);
  assert.equal(after.summary.acceptedCount, 1);

  assert.equal(before.summary.totalMinor, 10000n);
  assert.equal(calls.length, 4);
});

test('DASH-HTTP-12: failed directory takes priority and can be retried', async (t) => {
  let unavailable = true;
  let customerRetries = 0;
  let quotationRetries = 0;

  t.mock.method(globalThis, 'fetch', async (url) => {
    const parsed = new URL(url, 'https://localhost:7080');

    if (parsed.pathname === '/api/customers') {
      return paginatedResponse([customer(1)], 1, 100);
    }

    if (parsed.pathname === '/api/quotations') {
      if (unavailable) {
        return new Response(null, { status: 500 });
      }

      return paginatedResponse([quotation(1, 100)], 1, 100);
    }

    assert.fail(`Unexpected request: ${parsed.pathname}`);
  });

  await assert.rejects(readDashboard(), { status: 500 });

  const feedback = getReadFeedback([
    {
      status: 'success',
      retry: () => {
        customerRetries += 1;
      },
    },
    {
      status: 'error',
      retry: () => {
        quotationRetries += 1;
      },
    },
  ]);

  assert.equal(feedback.status, 'error');

  feedback.retry();

  assert.equal(customerRetries, 0);
  assert.equal(quotationRetries, 1);

  unavailable = false;

  const { summary } = await readDashboard();

  assert.equal(summary.customerCount, 1);
  assert.equal(summary.quotationCount, 1);
  assert.equal(summary.totalMinor, 10000n);
});
