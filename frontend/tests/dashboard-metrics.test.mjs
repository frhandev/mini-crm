import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildDashboardSummary,
  formatDashboardDate,
  getDashboardStatusRows,
  getMonthlyQuotationTrend,
} from '../src/features/dashboard/dashboard-metrics.ts';
import {
  MAX_UNIT_PRICE,
  quotationTotalAmount,
} from '../src/features/quotations/quotation-money.ts';
import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';
import { createMockQuotationService } from '../src/features/quotations/mock-quotation-service.ts';
import { readCustomerDirectory } from '../src/features/customers/customer-directory.ts';
import { readQuotationDirectory } from '../src/features/quotations/quotation-directory.ts';

const admin = { id: 'admin', name: 'Admin', email: 'admin@example.com', admin: true, active: true };
const sales = { ...admin, id: 'sales', admin: false };
const customer = (id, createdAt = '2026-01-01T10:00:00Z', isArchived = false) => ({
  id,
  name: 'Contact ' + id,
  companyName: 'Company ' + id,
  email: 'contact@example.com',
  phone: '+905550000000',
  createdAt,
  isArchived,
});
const item = (quantity = 1, unitPrice = 1) => ({ description: 'Service', quantity, unitPrice });
const quote = (id, createdAt, status = 'Draft', items = [item()], customerId = 'a') => ({
  id,
  reference: 'QUO-' + id,
  customerId,
  createdAt,
  status,
  items,
  totalAmount: quotationTotalAmount(items),
});
const at = (value) => new Date(value);
const moment = '2026-12-11T10:00:00Z';
const keys = (rows) => rows.map((row) => row.key);
const amounts = (rows) => rows.map((row) => row.amount);

async function readDashboard(customers, quotations, actor = admin) {
  const [customerRows, quoteRows] = await Promise.all([
    readCustomerDirectory(customers, actor),
    readQuotationDirectory(quotations, actor),
  ]);
  return buildDashboardSummary(customerRows, quoteRows);
}

test('DASH-01: all-time KPIs include archived customers and all quotation statuses', () => {
  const customers = [customer('a'), customer('b', moment, true)];
  const quotes = [
    quote('1', moment, 'Draft', [item(1, 0.1)]),
    quote('2', moment, 'Sent', [item(1, 0.2)]),
    quote('3', moment, 'Accepted', [item(1.005, 1)]),
    quote('4', moment, 'Rejected', [item(1, 2)], 'b'),
  ];
  const summary = buildDashboardSummary(customers, quotes);
  assert.equal(summary.customerCount, 2);
  assert.equal(summary.activeCustomerCount, 1);
  assert.equal(summary.quotationCount, 4);
  assert.equal(summary.draftCount, 1);
  assert.equal(summary.acceptedCount, 1);
  assert.equal(summary.totalMinor, 331n);
  assert.equal(summary.acceptedMinor, 101n);
  assert.deepEqual(
    summary.statusRows.map((row) => row.count),
    [1, 1, 1, 1],
  );
});

test('DASH-02: empty and customer-only snapshots have exact zero values and finite status rows', () => {
  for (const customers of [[], [customer('a')]]) {
    const summary = buildDashboardSummary(customers, []);
    assert.equal(summary.customerCount, customers.length);
    assert.equal(summary.quotationCount, 0);
    assert.equal(summary.totalMinor, 0n);
    assert.equal(summary.acceptedMinor, 0n);
    assert.equal(summary.draftCount, 0);
    assert.deepEqual(summary.recentQuotations, []);
    assert.equal(summary.recentCustomers.length, customers.length);
    for (const row of summary.statusRows) {
      assert.equal(row.count, 0);
      assert.equal(row.percentage, 0);
      assert.equal(row.offset, 0);
    }
  }
  const quotesOnly = buildDashboardSummary([], [quote('1', moment)]);
  assert.equal(quotesOnly.quotationCount, 1);
  assert.equal(quotesOnly.customerCount, 0);
});

test('DASH-03: status distribution uses stable ordering, exact counts and cumulative offsets', () => {
  const rows = getDashboardStatusRows([
    quote('1', moment, 'Sent'),
    quote('2', moment, 'Sent'),
    quote('3', moment, 'Rejected'),
    quote('4', moment, 'Accepted'),
  ]);
  assert.deepEqual(
    rows.map((row) => row.status),
    ['Draft', 'Sent', 'Accepted', 'Rejected'],
  );
  assert.deepEqual(
    rows.map((row) => row.count),
    [0, 2, 1, 1],
  );
  assert.deepEqual(
    rows.map((row) => row.percentage),
    [0, 50, 25, 25],
  );
  assert.deepEqual(
    rows.map((row) => row.offset),
    [0, 0, 50, 75],
  );
  assert.equal(
    rows.reduce((sum, row) => sum + row.percentage, 0),
    100,
  );
  const single = getDashboardStatusRows([quote('1', moment, 'Accepted')]);
  assert.equal(single[2].percentage, 100);
});

test('DASH-04: recent records sort by timestamp and ID without mutating input arrays', () => {
  const customers = [
    customer('z', '2026-11-01T00:00:00Z'),
    customer('b', moment),
    customer('a', moment, true),
    customer('m', '2026-10-01T00:00:00Z'),
    customer('invalid', 'invalid'),
  ];
  const quotes = [
    quote('z', '2026-10-01T00:00:00Z'),
    quote('c', moment),
    quote('b', moment),
    quote('a', moment),
    quote('m', '2026-11-01T00:00:00Z'),
    quote('n', '2026-09-01T00:00:00Z'),
    quote('invalid', 'invalid'),
  ];
  const originalCustomers = structuredClone(customers);
  const originalQuotes = structuredClone(quotes);
  const summary = buildDashboardSummary(Object.freeze(customers), Object.freeze(quotes));
  assert.deepEqual(
    summary.recentCustomers.map((row) => row.id),
    ['a', 'b', 'z'],
  );
  assert.deepEqual(
    summary.recentQuotations.map((row) => row.id),
    ['a', 'b', 'c', 'm', 'z'],
  );
  assert.deepEqual(customers, originalCustomers);
  assert.deepEqual(quotes, originalQuotes);
  assert.equal(summary.customerCount, 5);
  assert.equal(summary.quotationCount, 7);
});

test('DASH-05: the displayed date uses the injected clock and Istanbul local day', () => {
  assert.equal(formatDashboardDate(at('2026-12-31T20:59:59Z')), '31 Aralık 2026');
  assert.equal(formatDashboardDate(at('2026-12-31T21:00:00Z')), '1 Ocak 2027');
  assert.equal(formatDashboardDate(at(moment)), '11 Aralık 2026');
});

test('DASH-06: three and six calendar months include the current month and roll across years', () => {
  const now = at('2027-01-15T12:00:00Z');
  const three = getMonthlyQuotationTrend([], now, 3);
  const six = getMonthlyQuotationTrend([], now, 6);
  assert.deepEqual(keys(three), ['2026-11', '2026-12', '2027-01']);
  assert.deepEqual(keys(six), ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
  assert.deepEqual(six.slice(-3), three);
  assert.deepEqual(amounts(six), [0n, 0n, 0n, 0n, 0n, 0n]);
  assert.equal(three[2].label, 'Oca 27');
  assert.deepEqual(keys(getMonthlyQuotationTrend([], at('2027-02-01T00:00:00Z'), 3)), [
    '2026-12',
    '2027-01',
    '2027-02',
  ]);
});

test('DASH-07: month grouping distinguishes years and includes every status by creation date', () => {
  const rows = getMonthlyQuotationTrend(
    [
      quote('old', '2025-12-15T10:00:00Z', 'Accepted', [item(1, 999)]),
      quote('a', '2026-12-01T10:00:00Z', 'Draft', [item(1, 1)]),
      quote('b', '2026-12-02T10:00:00Z', 'Rejected', [item(1, 2)]),
      quote('c', '2026-11-01T10:00:00Z', 'Sent', [item(1, 3)]),
      quote('d', '2026-11-02T10:00:00Z', 'Accepted', [item(1, 4)]),
    ],
    at(moment),
    3,
  );
  assert.deepEqual(keys(rows), ['2026-10', '2026-11', '2026-12']);
  assert.deepEqual(amounts(rows), [0n, 700n, 300n]);
  assert.deepEqual(
    rows.map((row) => row.count),
    [0, 2, 2],
  );
});

test('DASH-08: Istanbul month boundaries, inclusive cutoff, future and invalid dates are handled', () => {
  const rows = getMonthlyQuotationTrend(
    [
      quote('before', '2026-11-30T20:59:59Z', 'Draft', [item(1, 1)]),
      quote('boundary', '2026-11-30T21:00:00Z', 'Draft', [item(1, 2)]),
      quote('cutoff', moment, 'Draft', [item(1, 3)]),
      quote('future', '2026-12-11T10:00:00.001Z', 'Draft', [item(1, 99)]),
      quote('invalid', 'invalid', 'Draft', [item(1, 99)]),
      quote('outside', '2026-09-30T20:59:59Z', 'Draft', [item(1, 99)]),
    ],
    at(moment),
    3,
  );
  assert.deepEqual(amounts(rows), [0n, 100n, 500n]);
  assert.deepEqual(
    rows.map((row) => row.count),
    [0, 1, 2],
  );
});

test('DASH-09: monetary summaries retain half-up rounding, large portfolio sums and invalid placeholders', () => {
  const records = [
    quote('1', moment, 'Accepted', [item(1, MAX_UNIT_PRICE)]),
    quote('2', moment, 'Accepted', [item(1, MAX_UNIT_PRICE)]),
    quote('3', moment, 'Draft', [item(1.005, 1), item(1.005, 1)]),
  ];
  const summary = buildDashboardSummary([], records);
  assert.equal(summary.totalMinor, 200000000200n);
  assert.equal(summary.acceptedMinor, 199999999998n);
  assert.equal(getMonthlyQuotationTrend(records, at(moment), 3).at(-1).amount, summary.totalMinor);
  const bad = quote('bad', moment, 'Draft', [item(0, 1)]);
  assert.equal(buildDashboardSummary([], [...records, bad]).totalMinor, null);
  assert.equal(buildDashboardSummary([], [...records, bad]).acceptedMinor, summary.acceptedMinor);
  assert.equal(getMonthlyQuotationTrend([...records, bad], at(moment), 3).at(-1).amount, null);
});

test('DASH-10: invalid periods and invalid clock values are rejected explicitly', () => {
  assert.throws(() => getMonthlyQuotationTrend([], at(moment), 0), RangeError);
  assert.throws(() => getMonthlyQuotationTrend([], at(moment), 12), RangeError);
  assert.throws(() => getMonthlyQuotationTrend([], at('invalid'), 3), RangeError);
});

test('DASH-11: refreshed shared directories reflect customer and quotation mutations for both roles', async () => {
  const customers = createMockCustomerService([]);
  const quotations = createMockQuotationService(customers, []);
  const a = await customers.createCustomer(admin, customer('a'));
  const b = await customers.createCustomer(sales, customer('b'));
  const first = await quotations.createQuotation(sales, { customerId: a.id, items: [item(1, 10)] });
  const second = await quotations.createQuotation(admin, { customerId: b.id, items: [] });
  let summary = await readDashboard(customers, quotations);
  assert.equal(summary.customerCount, 2);
  assert.equal(summary.draftCount, 2);
  assert.equal(summary.totalMinor, 1000n);
  await customers.updateCustomer(sales, b.id, { ...b, companyName: 'Updated company' });
  await customers.archiveCustomer(admin, a.id);
  await quotations.updateQuotation(sales, first.id, { customerId: b.id, items: [item(1.005, 1)] });
  await quotations.changeQuotationStatus(admin, first.id, { status: 'Sent' });
  await quotations.changeQuotationStatus(sales, first.id, { status: 'Accepted' });
  await quotations.updateQuotation(admin, second.id, { customerId: b.id, items: [item(1, 2)] });
  await quotations.changeQuotationStatus(sales, second.id, { status: 'Sent' });
  await quotations.changeQuotationStatus(admin, second.id, { status: 'Rejected' });
  summary = await readDashboard(customers, quotations, sales);
  assert.equal(summary.customerCount, 2);
  assert.equal(summary.activeCustomerCount, 1);
  assert.equal(summary.quotationCount, 2);
  assert.equal(summary.draftCount, 0);
  assert.equal(summary.acceptedCount, 1);
  assert.equal(summary.totalMinor, 301n);
  assert.equal(summary.acceptedMinor, 101n);
  assert.deepEqual(
    summary.statusRows.map((row) => row.count),
    [0, 0, 1, 1],
  );
  assert.equal(
    summary.recentCustomers.find((row) => row.id === b.id).companyName,
    'Updated company',
  );
  assert.equal(summary.recentCustomers.find((row) => row.id === a.id).isArchived, true);
  assert.equal(summary.recentQuotations.find((row) => row.id === first.id).customerId, b.id);
  assert.deepEqual(await readDashboard(customers, quotations, admin), summary);
});

test('DASH-12: both directory readers paginate beyond 100 records without truncating metrics', async () => {
  const id = (group, index) =>
    `00000000-0000-4000-8000-${String(group * 1000 + index).padStart(12, '0')}`;
  const customerRows = Array.from({ length: 105 }, (_, index) =>
    customer(id(1, index), moment, index % 5 === 0),
  );
  const quoteRows = Array.from({ length: 106 }, (_, index) =>
    quote(
      id(2, index),
      moment,
      'Accepted',
      [item(1, 0.01)],
      customerRows[index % customerRows.length].id,
    ),
  );
  const customers = createMockCustomerService(customerRows);
  const quotations = createMockQuotationService(customers, quoteRows);
  const summary = await readDashboard(customers, quotations);
  assert.equal(summary.customerCount, 105);
  assert.equal(summary.activeCustomerCount, 84);
  assert.equal(summary.quotationCount, 106);
  assert.equal(summary.acceptedCount, 106);
  assert.equal(summary.totalMinor, 106n);
  assert.equal(summary.acceptedMinor, 106n);
  assert.equal(summary.recentCustomers.length, 3);
  assert.equal(summary.recentQuotations.length, 5);
  await assert.rejects(readDashboard(customers, quotations, null), { status: 401 });
});
