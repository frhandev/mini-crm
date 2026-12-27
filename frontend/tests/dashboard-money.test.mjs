import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  persistedQuotationTotalMinorUnits,
  sumPersistedQuotationTotalsMinorUnits,
} from '../src/features/dashboard/dashboard-money.ts';

import {
  buildDashboardSummary,
  getMonthlyQuotationTrend,
} from '../src/features/dashboard/dashboard-metrics.ts';

const moment = '2026-12-15T12:00:00Z';

function quote(id, totalAmount, status = 'Draft') {
  return {
    id,
    reference: 'QUO-' + id,
    customerId: 'customer-1',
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

test('DASH-MONEY-01: persisted total is authoritative', () => {
  const record = quote('1', 123.45);

  assert.equal(persistedQuotationTotalMinorUnits(record), 12345n);
});

test('DASH-MONEY-02: zero is a valid persisted amount', () => {
  assert.equal(persistedQuotationTotalMinorUnits(quote('1', 0)), 0n);
});

test('DASH-MONEY-03: portfolio sums retain exact minor units', () => {
  const records = [quote('1', 0.1), quote('2', 0.2), quote('3', 1.01)];

  assert.equal(sumPersistedQuotationTotalsMinorUnits(records), 131n);
});

test('DASH-MONEY-04: portfolio may exceed individual quotation limit', () => {
  const records = [quote('1', 999999999.99), quote('2', 999999999.99)];

  assert.equal(sumPersistedQuotationTotalsMinorUnits(records), 199999999998n);
});

test('DASH-MONEY-05: invalid persisted totals are rejected', () => {
  const invalidAmounts = [undefined, null, NaN, Infinity, -1, 1.001, '10.00', 1000000000];

  for (const amount of invalidAmounts) {
    assert.equal(persistedQuotationTotalMinorUnits(quote('1', amount)), null);
  }
});

test('DASH-MONEY-06: missing persisted amount never falls back to items', () => {
  const record = quote('1', undefined);

  assert.equal(persistedQuotationTotalMinorUnits(record), null);

  assert.equal(sumPersistedQuotationTotalsMinorUnits([quote('2', 100), record]), null);
});

test('DASH-MONEY-07: empty portfolio has an exact zero total', () => {
  assert.equal(sumPersistedQuotationTotalsMinorUnits([]), 0n);
});

test('DASH-MONEY-08: dashboard KPIs use persisted totals', () => {
  const records = [
    quote('1', 100, 'Draft'),
    quote('2', 200, 'Accepted'),
    quote('3', 300, 'Rejected'),
    quote('4', 400, 'Sent'),
  ];

  const summary = buildDashboardSummary([], records);

  assert.equal(summary.quotationCount, 4);
  assert.equal(summary.acceptedCount, 1);
  assert.equal(summary.totalMinor, 100000n);
  assert.equal(summary.acceptedMinor, 20000n);
});

test('DASH-MONEY-09: monthly trend uses persisted totals', () => {
  const records = [quote('1', 123.45), quote('2', 200.55, 'Accepted')];

  const trend = getMonthlyQuotationTrend(records, new Date(moment), 3);

  assert.equal(trend.at(-1).count, 2);
  assert.equal(trend.at(-1).amount, 32400n);
});

test('DASH-MONEY-10: invalid totals do not corrupt accepted KPI', () => {
  const records = [quote('1', undefined, 'Draft'), quote('2', 150, 'Accepted')];

  const summary = buildDashboardSummary([], records);

  assert.equal(summary.totalMinor, null);
  assert.equal(summary.acceptedMinor, 15000n);
  assert.equal(summary.quotationCount, 2);
});

test('DASH-MONEY-11: invalid monthly amount is not displayed as zero', () => {
  const records = [quote('1', 100), quote('2', undefined)];

  const trend = getMonthlyQuotationTrend(records, new Date(moment), 3);

  assert.equal(trend.at(-1).count, 2);
  assert.equal(trend.at(-1).amount, null);
});

test('DASH-MONEY-12: financial summaries do not mutate input records', () => {
  const records = [quote('1', 100), quote('2', 200, 'Accepted')];

  const original = structuredClone(records);

  buildDashboardSummary([], records);

  getMonthlyQuotationTrend(records, new Date(moment), 6);

  assert.deepEqual(records, original);
});
