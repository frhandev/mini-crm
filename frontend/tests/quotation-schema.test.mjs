import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  quotationFormSchema,
  quotationItemSchema,
  createEmptyQuotationItem,
  getQuotationFormDefaults,
} from '../src/features/quotations/quotation-schema.ts';

import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';

import { customerSeed } from '../src/features/customers/customer-seed.ts';

import { createMockQuotationService } from '../src/features/quotations/mock-quotation-service.ts';

import { quotationSeed } from '../src/features/quotations/quotation-seed.ts';

import { saveNewQuotation } from '../src/features/quotations/quotation-creation.ts';

const admin = {
  id: 'admin',
  name: 'Admin',
  email: 'admin@example.com',
  admin: true,
  active: true,
};

const customer = customerSeed.find((record) => !record.isArchived);

const item = {
  description: 'Website Development',
  quantity: 2,
  unitPrice: 5000,
};

test('QI-01: new form defaults support customer preselection', () => {
  assert.deepEqual(getQuotationFormDefaults(), {
    customerId: '',
    items: [],
  });

  assert.deepEqual(getQuotationFormDefaults(undefined, customer.id), {
    customerId: customer.id,
    items: [],
  });
});

test('QI-02: draft defaults copy items without mutating the original', () => {
  const quote = quotationSeed.find(
    (record) => record.status === 'Draft' && record.items.length > 0,
  );

  const defaults = getQuotationFormDefaults(quote, customer.id);

  assert.equal(defaults.customerId, quote.customerId);

  assert.deepEqual(defaults.items, quote.items);

  assert.notEqual(defaults.items, quote.items);

  assert.notEqual(defaults.items[0], quote.items[0]);

  const originalDescription = quote.items[0].description;

  defaults.items[0].description = 'Changed';

  assert.equal(quote.items[0].description, originalDescription);
});

test('QI-03: empty item factory returns independent objects', () => {
  const first = createEmptyQuotationItem();
  const second = createEmptyQuotationItem();

  assert.deepEqual(first, {
    description: '',
    quantity: 1,
    unitPrice: 0,
  });

  assert.notEqual(first, second);

  first.description = 'Changed';

  assert.equal(second.description, '');
});

test('QI-04: form accepts empty drafts and rejects missing customers', () => {
  const valid = quotationFormSchema.safeParse({
    customerId: customer.id,
    items: [],
  });

  assert.equal(valid.success, true);

  const invalid = quotationFormSchema.safeParse({
    customerId: '',
    items: [],
  });

  assert.equal(invalid.success, false);

  assert.deepEqual(invalid.error.issues[0].path, ['customerId']);
});

test('QI-05: schema trims descriptions and removes UI-only fields', () => {
  const result = quotationFormSchema.parse({
    customerId: customer.id,
    reference: 'CLIENT-REFERENCE',
    items: [
      {
        ...item,
        description: '  Website Development  ',
        id: 'react-field-id',
        key: 123,
      },
    ],
  });

  assert.deepEqual(result, {
    customerId: customer.id,
    items: [item],
  });
});

test('QI-06: invalid quantities and unit prices are rejected', () => {
  for (const quantity of [0, -1, NaN, Infinity, '', '2', undefined]) {
    assert.equal(
      quotationItemSchema.safeParse({
        ...item,
        quantity,
      }).success,
      false,
    );
  }

  for (const unitPrice of [-1, NaN, Infinity, '', '0', undefined]) {
    assert.equal(
      quotationItemSchema.safeParse({
        ...item,
        unitPrice,
      }).success,
      false,
    );
  }

  assert.equal(
    quotationItemSchema.safeParse({
      ...item,
      quantity: 0.5,
      unitPrice: 0,
    }).success,
    true,
  );
});

test('QI-07: validation errors identify the correct item and field', () => {
  const result = quotationFormSchema.safeParse({
    customerId: customer.id,

    items: [
      item,

      {
        ...item,
        description: '   ',
      },

      {
        ...item,
        quantity: 0,
        unitPrice: -1,
      },
    ],
  });

  assert.equal(result.success, false);

  const paths = result.error.issues.map((issue) => issue.path.join('.'));

  assert.deepEqual(
    paths.sort(),
    ['items.1.description', 'items.2.quantity', 'items.2.unitPrice'].sort(),
  );
});

test('QI-08: validated multiple items are accepted by the shared creation workflow', async () => {
  const customers = createMockCustomerService();

  const service = createMockQuotationService(customers, []);

  const values = quotationFormSchema.parse({
    customerId: customer.id,

    items: [
      item,

      {
        description: '  Hosting  ',
        quantity: 1,
        unitPrice: 1200,
      },
    ],
  });

  const preview = await saveNewQuotation(
    service,
    admin,
    'success',
    values.customerId,
    values.items,
  );

  assert.deepEqual(preview, {
    status: 'preview',
  });

  assert.equal((await service.getQuotations(admin)).totalCount, 0);

  const result = await saveNewQuotation(service, admin, 'normal', values.customerId, values.items);

  assert.equal(result.status, 'created');

  assert.equal(result.quotation.status, 'Draft');

  assert.deepEqual(result.quotation.items, values.items);

  assert.equal(result.quotation.totalAmount, 11200);

  assert.deepEqual(await service.getQuotationById(admin, result.quotation.id), result.quotation);
});
