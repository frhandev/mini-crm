import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiError } from '../src/lib/api-error.ts';

import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';

import { customerSeed } from '../src/features/customers/customer-seed.ts';

import { createMockQuotationService } from '../src/features/quotations/mock-quotation-service.ts';

import { readQuotationDirectory } from '../src/features/quotations/quotation-directory.ts';

import {
  getQuotationCustomerError,
  getQuotationCreationError,
  isValidQuotationItem,
  toCreateQuotationRequest,
  saveNewQuotation,
} from '../src/features/quotations/quotation-creation.ts';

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

const activeCustomer = customerSeed.find((customer) => !customer.isArchived);

const archivedCustomer = customerSeed.find((customer) => customer.isArchived);

const missingId = '00000000-0000-4000-8000-999999999999';

const item = {
  description: 'Website Development',
  quantity: 2,
  unitPrice: 5000,
};

function setup() {
  const customers = createMockCustomerService();

  const service = createMockQuotationService(customers, []);

  return { customers, service };
}

test('QC-01: customer selection rejects empty, unknown and archived customers', () => {
  assert.equal(getQuotationCustomerError(customerSeed, ''), 'Bir müşteri seçin.');

  assert.equal(getQuotationCustomerError(customerSeed, missingId), 'Müşteri bulunamadı.');

  assert.equal(
    getQuotationCustomerError(customerSeed, archivedCustomer.id),
    'Arşivlenen müşteriler için teklif oluşturulamaz.',
  );

  assert.equal(getQuotationCustomerError(customerSeed, activeCustomer.id), undefined);
});

test('QC-02: request mapping removes UI keys and creates defensive copies', () => {
  const original = [
    {
      ...item,
      key: 5,
      description: '  Website Development  ',
    },
  ];

  const request = toCreateQuotationRequest(activeCustomer.id, original);

  assert.deepEqual(request, {
    customerId: activeCustomer.id,
    items: [item],
  });

  assert.notEqual(request.items, original);

  assert.notEqual(request.items[0], original[0]);

  assert.equal(original[0].description, '  Website Development  ');
});

test('QC-03: design preview scenarios never create records', async () => {
  let calls = 0;

  const writer = {
    async createQuotation() {
      calls += 1;

      throw new Error('Preview must not call the service.');
    },
  };

  const scenarios = ['success', 'dirty', 'invalid', 'loading', 'error', 'empty'];

  for (const scenario of scenarios) {
    const result = await saveNewQuotation(writer, admin, scenario, activeCustomer.id, []);

    assert.deepEqual(result, {
      status: 'preview',
    });
  }

  assert.equal(calls, 0);
});

test('QC-04: both roles can create empty drafts with generated references', async () => {
  const { service } = setup();

  const first = await saveNewQuotation(service, admin, 'normal', activeCustomer.id, []);

  const second = await saveNewQuotation(service, sales, 'normal', activeCustomer.id, []);

  for (const result of [first, second]) {
    assert.equal(result.status, 'created');

    const quotation = result.quotation;

    assert.equal(quotation.status, 'Draft');

    assert.equal(quotation.customerId, activeCustomer.id);

    assert.equal(quotation.totalAmount, 0);

    assert.deepEqual(quotation.items, []);

    assert.match(quotation.reference, /^QUO-\d{4}-\d{4,}$/);

    assert.ok(quotation.id);
  }

  assert.notEqual(first.quotation.id, second.quotation.id);

  assert.notEqual(first.quotation.reference, second.quotation.reference);
});

test('QC-05: saved quotation appears in details, list, history and directory', async () => {
  const { service } = setup();

  const result = await saveNewQuotation(service, sales, 'normal', activeCustomer.id, [item]);

  assert.equal(result.status, 'created');

  const quotation = result.quotation;

  assert.equal(quotation.totalAmount, 10000);

  assert.deepEqual(await service.getQuotationById(admin, quotation.id), quotation);

  const list = await service.getQuotations(admin);

  assert.deepEqual(list.items, [quotation]);

  const history = await readQuotationDirectory(service, sales, activeCustomer.id);

  assert.deepEqual(history, [quotation]);

  assert.deepEqual(await readQuotationDirectory(service, admin), [quotation]);
});

test('QC-06: live customer validation rejects archived and missing customers', async () => {
  const { customers, service } = setup();

  assert.equal(getQuotationCustomerError(customerSeed, activeCustomer.id), undefined);

  await customers.archiveCustomer(admin, activeCustomer.id);

  await assert.rejects(saveNewQuotation(service, sales, 'normal', activeCustomer.id, []), {
    status: 409,
  });

  await assert.rejects(saveNewQuotation(service, sales, 'normal', missingId, []), { status: 404 });

  const result = await service.getQuotations(admin);

  assert.equal(result.totalCount, 0);
});

test('QC-07: invalid items and unauthenticated actors cannot create quotations', async () => {
  const { service } = setup();

  const invalidItems = [
    { ...item, description: '   ' },
    { ...item, quantity: 0 },
    { ...item, quantity: -1 },
    { ...item, quantity: NaN },
    { ...item, unitPrice: -1 },
    { ...item, unitPrice: NaN },
    { ...item, unitPrice: Infinity },
  ];

  assert.equal(isValidQuotationItem(item), true);

  assert.equal(
    isValidQuotationItem({
      ...item,
      unitPrice: 0,
    }),
    true,
  );

  for (const invalidItem of invalidItems) {
    assert.equal(isValidQuotationItem(invalidItem), false);

    await assert.rejects(
      saveNewQuotation(service, sales, 'normal', activeCustomer.id, [invalidItem]),
      { status: 400 },
    );
  }

  await assert.rejects(saveNewQuotation(service, null, 'normal', activeCustomer.id, []), {
    status: 401,
  });

  assert.equal((await service.getQuotations(admin)).totalCount, 0);
});

test('QC-08: creation errors use safe Turkish messages', () => {
  const cases = [
    [400, 'Teklif bilgilerini kontrol edin.'],
    [401, 'Oturum açmanız gerekiyor.'],
    [403, 'Bu işlem için yetkiniz bulunmuyor.'],
    [404, 'Müşteri bulunamadı.'],
    [409, 'Arşivlenen müşteriler için teklif oluşturulamaz.'],
    [500, 'Teklif kaydedilemedi. Lütfen tekrar deneyin.'],
  ];

  for (const [status, message] of cases) {
    assert.equal(getQuotationCreationError(new ApiError(status, 'private details')), message);
  }

  assert.equal(
    getQuotationCreationError(new Error('private details')),
    'Teklif kaydedilemedi. Lütfen tekrar deneyin.',
  );
});
