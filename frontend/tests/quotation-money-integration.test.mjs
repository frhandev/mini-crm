import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  quotationFormSchema,
  quotationItemSchema,
} from '../src/features/quotations/quotation-schema.ts';
import { createMockQuotationService } from '../src/features/quotations/mock-quotation-service.ts';
import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';
import { customerSeed } from '../src/features/customers/customer-seed.ts';
import { quotationSeed } from '../src/features/quotations/quotation-seed.ts';
import { readQuotationDirectory } from '../src/features/quotations/quotation-directory.ts';
import {
  isValidQuotationItem,
  saveNewQuotation,
} from '../src/features/quotations/quotation-creation.ts';
import {
  MAX_UNIT_PRICE,
  quotationTotalAmount,
  sumQuotationTotalsMinorUnits,
} from '../src/features/quotations/quotation-money.ts';
import { total } from '../src/preview/calculations.ts';

const admin = { id: 'admin', name: 'Admin', email: 'admin@example.com', admin: true, active: true };
const sales = { ...admin, id: 'sales', admin: false };
const customer = customerSeed.find((record) => !record.isArchived);
const item = (quantity, unitPrice) => ({ description: 'Service', quantity, unitPrice });
const input = (items) => ({ customerId: customer.id, items });
const setup = (seed = []) => createMockQuotationService(createMockCustomerService(), seed);

function issuePaths(result) {
  assert.equal(result.success, false);
  return result.error.issues.map((issue) => issue.path.join('.')).sort();
}

test('QM-08: schema and previous creation helper agree on precision validation', () => {
  const result = quotationFormSchema.safeParse(input([item(1.2345, 1), item(1, 1.005)]));
  assert.deepEqual(issuePaths(result), ['items.0.quantity', 'items.1.unitPrice']);
  for (const value of [item(1.2345, 1), item(1, 1.005), item(2, MAX_UNIT_PRICE)]) {
    assert.equal(isValidQuotationItem(value), false);
    assert.equal(quotationItemSchema.safeParse(value).success, false);
  }
  assert.equal(isValidQuotationItem(item(1.005, 1)), true);
  assert.equal(quotationFormSchema.safeParse(input([item(1.005, 1)])).success, true);
});

test('QM-09: schema distinguishes line overflow from aggregate overflow', () => {
  assert.deepEqual(issuePaths(quotationFormSchema.safeParse(input([item(2, MAX_UNIT_PRICE)]))), [
    'items.0.unitPrice',
  ]);
  assert.deepEqual(
    issuePaths(quotationFormSchema.safeParse(input([item(1, MAX_UNIT_PRICE), item(1, 0.01)]))),
    ['items'],
  );
  assert.equal(quotationFormSchema.safeParse(input([])).success, true);
});

test('QM-10: service ignores client totals and all quotation readers agree with the shared calculation', async () => {
  const service = setup();
  const values = quotationFormSchema.parse(input([item(1.005, 1), item(1.005, 1)]));
  const result = await saveNewQuotation(service, sales, 'normal', values.customerId, values.items);
  assert.equal(result.status, 'created');
  const q = result.quotation;
  assert.equal(q.totalAmount, 2.02);
  assert.equal(q.totalAmount, quotationTotalAmount(q.items));
  assert.equal(q.totalAmount, total(q.items));
  assert.deepEqual(await service.getQuotationById(admin, q.id), q);
  assert.deepEqual((await service.getQuotations(admin)).items, [q]);
  assert.deepEqual(await readQuotationDirectory(service, sales, customer.id), [q]);
  const second = await service.createQuotation(admin, {
    ...input([item(1, 0.1)]),
    totalAmount: 999,
  });
  assert.equal(second.totalAmount, 0.1);
  assert.equal(sumQuotationTotalsMinorUnits(await readQuotationDirectory(service, admin)), 212n);
});

test('QM-11: direct service calls reject invalid precision and overflow atomically', async () => {
  const service = setup();
  const original = await service.createQuotation(admin, input([item(1, 1)]));
  for (const items of [
    [item(1.2345, 1)],
    [item(1, 1.005)],
    [item(2, MAX_UNIT_PRICE)],
    [item(1, MAX_UNIT_PRICE), item(1, 0.01)],
  ]) {
    await assert.rejects(service.createQuotation(admin, input(items)), { status: 400 });
    await assert.rejects(service.updateQuotation(sales, original.id, input(items)), {
      status: 400,
    });
    assert.deepEqual(await service.getQuotationById(admin, original.id), original);
  }
  assert.equal((await service.getQuotations(admin)).totalCount, 1);
});

test('QM-12: valid draft updates, status transitions and legacy seed totals remain consistent', async () => {
  const service = setup(quotationSeed);
  const existing = await readQuotationDirectory(service, admin);
  assert.equal(existing.length, 36);
  for (const q of existing) {
    assert.equal(
      q.totalAmount,
      q.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0),
    );
  }
  const draft = await service.createQuotation(admin, input([]));
  assert.equal(draft.totalAmount, 0);
  const updated = await service.updateQuotation(sales, draft.id, input([item(2.675, 1)]));
  assert.equal(updated.totalAmount, 2.68);
  const sent = await service.changeQuotationStatus(admin, draft.id, { status: 'Sent' });
  assert.equal(sent.totalAmount, 2.68);
  const accepted = await service.changeQuotationStatus(sales, draft.id, { status: 'Accepted' });
  assert.equal(accepted.totalAmount, 2.68);
});
