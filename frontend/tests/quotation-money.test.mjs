import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_QUANTITY,
  MAX_UNIT_PRICE,
  quantityToMilliUnits,
  unitPriceToMinorUnits,
  lineTotalMinorUnits,
  quotationTotalMinorUnits,
  quotationTotalAmount,
  sumQuotationTotalsMinorUnits,
  formatMinorUnits,
} from '../src/features/quotations/quotation-money.ts';

const item = (quantity, unitPrice) => ({ description: 'Service', quantity, unitPrice });

test('QM-01: decimal inputs convert to exact scaled integers at the boundaries', () => {
  assert.equal(quantityToMilliUnits(0.001), 1n);
  assert.equal(quantityToMilliUnits(1.005), 1005n);
  assert.equal(quantityToMilliUnits(MAX_QUANTITY), 999999999n);
  assert.equal(unitPriceToMinorUnits(0), 0n);
  assert.equal(unitPriceToMinorUnits(0.29), 29n);
  assert.equal(unitPriceToMinorUnits(MAX_UNIT_PRICE), 99999999999n);
});

test('QM-02: invalid values, excessive precision and oversized inputs are rejected', () => {
  for (const value of [0, -1, NaN, Infinity, '1', null, undefined, 0.0001, 1.2345, 1e-7, 1000000]) {
    assert.equal(quantityToMilliUnits(value), null);
  }
  for (const value of [
    -1,
    NaN,
    Infinity,
    '1',
    null,
    undefined,
    0.001,
    1.005,
    0.1 + 0.2,
    1000000000,
  ]) {
    assert.equal(unitPriceToMinorUnits(value), null);
  }
});

test('QM-03: each line uses half-up rounding, including exact half-cent boundaries', () => {
  for (const [quantity, price, expected] of [
    [1.004, 1, 100n],
    [1.005, 1, 101n],
    [1.006, 1, 101n],
    [2.675, 1, 268n],
    [0.5, 0.01, 1n],
    [0.499, 0.01, 0n],
    [1.25, 0, 0n],
  ]) {
    assert.equal(lineTotalMinorUnits(item(quantity, price)), expected);
  }
});

test('QM-04: rounded line sums avoid binary floating-point drift', () => {
  assert.equal(quotationTotalAmount([item(1, 0.1), item(1, 0.2)]), 0.3);
  assert.equal(quotationTotalAmount([item(1.005, 1), item(1.005, 1)]), 2.02);
  assert.equal(quotationTotalAmount(Array.from({ length: 1000 }, () => item(1, 0.01))), 10);
  assert.equal(quotationTotalAmount([]), 0);
});

test('QM-05: line and quotation caps are enforced independently', () => {
  assert.equal(lineTotalMinorUnits(item(1, MAX_UNIT_PRICE)), 99999999999n);
  assert.equal(quotationTotalAmount([item(1, MAX_UNIT_PRICE)]), MAX_UNIT_PRICE);
  assert.equal(lineTotalMinorUnits(item(2, MAX_UNIT_PRICE)), null);
  assert.equal(quotationTotalMinorUnits([item(1, MAX_UNIT_PRICE), item(1, 0.01)]), null);
  assert.equal(quotationTotalAmount([item(0, 1)]), null);
  assert.equal(quotationTotalAmount(new Array(1)), null);
});

test('QM-06: portfolio sums remain exact and may exceed a single quotation cap', () => {
  const quote = { items: [item(1, MAX_UNIT_PRICE)] };
  assert.equal(sumQuotationTotalsMinorUnits([quote, quote]), 199999999998n);
  assert.equal(
    sumQuotationTotalsMinorUnits([{ items: [item(1, 0.1)] }, { items: [item(1, 0.2)] }]),
    30n,
  );
  assert.equal(sumQuotationTotalsMinorUnits([]), 0n);
  assert.equal(sumQuotationTotalsMinorUnits([{ items: [item(0, 1)] }]), null);
});

test('QM-07: TRY formatting preserves two digits and very large integer amounts', () => {
  assert.equal(formatMinorUnits(0n), '₺0,00');
  assert.equal(formatMinorUnits(123456n), '₺1.234,56');
  assert.equal(formatMinorUnits(900719925474099301n), '₺9.007.199.254.740.993,01');
  assert.equal(formatMinorUnits(null), '—');
});
