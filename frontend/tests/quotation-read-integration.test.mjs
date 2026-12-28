import test from 'node:test';
import assert from 'node:assert/strict';

import { httpQuotations } from '../src/features/quotations/http-quotations.ts';

import { readQuotationDirectory } from '../src/features/quotations/quotation-directory.ts';

import { startQuotationDetailRequest } from '../src/features/quotations/quotation-details.ts';

import { startQuotationListRequest } from '../src/features/quotations/quotation-list-loader.ts';

const customerId = '11111111-1111-4111-8111-111111111111';

const id = '22222222-2222-4222-8222-222222222222';

const etag = '"33333333-3333-4333-8333-333333333333"';

const quotation = {
  id,
  customerId,
  reference: 'QUO-2026-0001',
  status: 'Draft',
  createdAt: '2026-12-26T12:00:00Z',
  items: [
    {
      description: 'Development',
      quantity: 2,
      unitPrice: 500,
    },
  ],
  totalAmount: 1000,
};

function pageResponse(items, page, totalPages) {
  return Response.json({
    items,
    page,
    pageSize: 100,
    totalCount: (totalPages - 1) * 100 + items.length,
    totalPages,
  });
}

test('list loader reads quotations through HTTP adapter', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    const parsed = new URL(url, 'https://localhost:7080');

    assert.equal(parsed.pathname, '/api/quotations');

    assert.equal(parsed.searchParams.get('status'), 'Draft');

    return pageResponse([quotation], 1, 1);
  });

  const result = await new Promise((resolve) => {
    startQuotationListRequest(httpQuotations, null, { status: 'Draft' }, resolve);
  });

  assert.equal(result.status, 'success');
  assert.deepEqual(result.data.items, [quotation]);
});

test('detail loader preserves the original ETag', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, `/api/quotations/${id}`);

    return Response.json(quotation, {
      headers: {
        ETag: etag,
      },
    });
  });

  const result = await new Promise((resolve) => {
    startQuotationDetailRequest(httpQuotations, null, id, resolve);
  });

  assert.equal(result.status, 'success');
  assert.equal(result.quotation.etag, etag);
  assert.equal(result.quotation.id, id);
});

test('detail loader handles missing quotations', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    return new Response(null, {
      status: 404,
    });
  });

  const result = await new Promise((resolve) => {
    startQuotationDetailRequest(httpQuotations, null, id, resolve);
  });

  assert.equal(result.status, 'missing');
});

test('list loader reports server failures', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    return new Response(null, {
      status: 500,
    });
  });

  const result = await new Promise((resolve) => {
    startQuotationListRequest(httpQuotations, null, {}, resolve);
  });

  assert.equal(result.status, 'error');
  assert.equal(typeof result.message, 'string');
});

test('customer directory reads every page with customer filter', async (t) => {
  const requestedPages = [];

  const firstPage = Array.from({ length: 100 }, (_, index) => ({
    ...quotation,
    id: `22222222-2222-4222-8222-${String(index + 1).padStart(12, '0')}`,
    reference: `QUO-2026-${String(index + 1).padStart(4, '0')}`,
  }));

  const secondQuotation = {
    ...quotation,
    id: '44444444-4444-4444-8444-444444444444',
    reference: 'QUO-2026-0101',
  };

  t.mock.method(globalThis, 'fetch', async (url) => {
    const parsed = new URL(url, 'https://localhost:7080');

    assert.equal(parsed.searchParams.get('customerId'), customerId);
    assert.equal(parsed.searchParams.get('pageSize'), '100');

    const page = Number(parsed.searchParams.get('page'));

    requestedPages.push(page);

    return Response.json({
      items: page === 1 ? firstPage : [secondQuotation],
      page,
      pageSize: 100,
      totalCount: 101,
      totalPages: 2,
    });
  });

  const result = await readQuotationDirectory(httpQuotations, null, customerId);

  assert.deepEqual(requestedPages, [1, 2]);
  assert.deepEqual(result, [...firstPage, secondQuotation]);
});

test('directory propagates failures without mock fallback', async (t) => {
  let calls = 0;

  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;

    return new Response(null, {
      status: 500,
    });
  });

  await assert.rejects(readQuotationDirectory(httpQuotations, null, customerId), { status: 500 });

  assert.equal(calls, 1);
});
