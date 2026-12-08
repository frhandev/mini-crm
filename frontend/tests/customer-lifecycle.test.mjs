import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';
import { customerSeed } from '../src/features/customers/customer-seed.ts';
import { saveCustomerForm } from '../src/features/customers/customer-form.ts';
import { archiveCustomerRecord } from '../src/features/customers/customer-archive.ts';

import {
  startCustomerDetailRequest,
  getCustomerQuotationHistory,
} from '../src/features/customers/customer-details.ts';

import { startCustomerListRequest } from '../src/features/customers/customer-list-loader.ts';

import {
  customerListReducer,
  initialCustomerListControls,
  toCustomerListQuery,
  getPageRecovery,
} from '../src/features/customers/customer-list-query.ts';

import { readCustomerDirectory } from '../src/features/customers/customer-directory.ts';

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

function readDetail(service, actor, id) {
  return new Promise((resolve) => startCustomerDetailRequest(service, actor, id, resolve));
}

async function readList(service, actor, controls) {
  const result = await new Promise((resolve) =>
    startCustomerListRequest(service, actor, toCustomerListQuery(controls), resolve),
  );

  assert.equal(result.status, 'success');

  return result.data;
}

function searchControls(term) {
  const draft = customerListReducer(initialCustomerListControls, {
    type: 'searchChanged',
    value: term,
  });

  return customerListReducer(draft, {
    type: 'searchCommitted',
    value: term,
  });
}

test('customer lifecycle keeps all readers consistent across create, edit, denied archive and admin archive', async () => {
  const service = createMockCustomerService();

  const initial = await readCustomerDirectory(service, admin);

  const initialActive = initial.filter((c) => !c.isArchived).length;

  const values = {
    name: 'Lifecycle Contact',
    companyName: 'Lifecycle Company',
    email: 'lifecycle@example.com',
    phone: '5551234567',
  };

  // 1. Create

  const created = await saveCustomerForm(service, sales, undefined, values);

  // 2. Search and read

  const controls = searchControls(values.email);

  assert.deepEqual((await readList(service, sales, controls)).items, [created]);

  assert.deepEqual(await readDetail(service, sales, created.id), {
    status: 'success',
    customer: created,
  });

  // 3. Edit

  const updated = await saveCustomerForm(service, sales, created.id, {
    ...values,
    companyName: 'Lifecycle Updated',
    email: 'lifecycle-updated@example.com',
  });

  assert.equal(updated.id, created.id);

  assert.equal(updated.createdAt, created.createdAt);

  assert.equal((await readList(service, sales, controls)).totalCount, 0);

  const updatedControls = searchControls(updated.email);

  assert.deepEqual((await readList(service, admin, updatedControls)).items, [updated]);

  assert.deepEqual(await readDetail(service, admin, created.id), {
    status: 'success',
    customer: updated,
  });

  // 4. Synthetic quotation history

  const quotes = [
    {
      id: 'Q1',
      reference: 'Q1',
      customerId: created.id,
      createdAt: '2026-04-01',
      status: 'Accepted',
      items: [],
    },
    {
      id: 'Q2',
      reference: 'Q2',
      customerId: initial[0].id,
      createdAt: '2026-04-02',
      status: 'Draft',
      items: [],
    },
  ];

  const history = getCustomerQuotationHistory(quotes, created.id);

  assert.deepEqual(history, [quotes[0]]);

  // 5. Denied archive

  await assert.rejects(archiveCustomerRecord(service, sales, updated), { status: 403 });

  assert.deepEqual(await service.getCustomerById(admin, created.id), updated);

  // 6. Admin archive

  const archived = await archiveCustomerRecord(service, admin, updated);

  assert.deepEqual(archived, {
    ...updated,
    isArchived: true,
  });

  assert.deepEqual(await readDetail(service, sales, created.id), {
    status: 'success',
    customer: archived,
  });

  // 7. Filter consistency

  const activeControls = customerListReducer(updatedControls, {
    type: 'filterChanged',
    value: 'active',
  });

  const archivedControls = customerListReducer(updatedControls, {
    type: 'filterChanged',
    value: 'archived',
  });

  assert.equal((await readList(service, sales, activeControls)).totalCount, 0);

  assert.deepEqual((await readList(service, sales, archivedControls)).items, [archived]);

  // 8. Final data integrity

  const directory = await readCustomerDirectory(service, sales);

  assert.equal(directory.length, initial.length + 1);

  assert.equal(directory.filter((c) => !c.isArchived).length, initialActive);

  assert.deepEqual(
    directory.find((c) => c.id === created.id),
    archived,
  );

  assert.deepEqual(getCustomerQuotationHistory(quotes, archived.id), history);
});

test('archiving the last record on a filtered page allows recovery to the previous valid page', async () => {
  const seed = customerSeed.filter((c) => !c.isArchived).slice(0, 7);

  assert.equal(seed.length, 7);

  const service = createMockCustomerService(seed);

  let controls = customerListReducer(initialCustomerListControls, {
    type: 'filterChanged',
    value: 'active',
  });

  controls = customerListReducer(controls, {
    type: 'pageChanged',
    value: 2,
  });

  const before = await readList(service, admin, controls);

  assert.equal(before.totalPages, 2);

  assert.equal(before.items.length, 1);

  await archiveCustomerRecord(service, admin, before.items[0]);

  const after = await readList(service, admin, controls);

  assert.equal(after.totalCount, 6);

  assert.deepEqual(after.items, []);

  const recoveryPage = getPageRecovery(after);

  assert.equal(recoveryPage, 1);

  controls = customerListReducer(controls, {
    type: 'pageChanged',
    value: recoveryPage,
  });

  const recovered = await readList(service, admin, controls);

  assert.equal(recovered.page, 1);

  assert.equal(recovered.items.length, 6);

  assert.equal(getPageRecovery(recovered), null);

  assert.equal((await readCustomerDirectory(service, admin)).length, 7);
});
