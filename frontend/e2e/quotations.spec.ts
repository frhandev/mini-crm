import { expect, test } from '@playwright/test';

import { login, uniqueName } from './helpers';

test('E2E-05 quotation lifecycle and monetary precision', async ({ page }) => {
  await login(page, 'admin');

  // 01 - Create an isolated customer through the real API.

  const companyName = uniqueName('E2E Quotation Company');

  const csrfResponse = await page.request.get('/api/auth/csrf');

  expect(csrfResponse.status()).toBe(200);

  const { token } = await csrfResponse.json();

  expect(typeof token).toBe('string');
  expect(token.length).toBeGreaterThan(0);

  const customerResponse = await page.request.post('/api/customers', {
    headers: {
      'X-CSRF-TOKEN': token,
    },
    data: {
      name: 'E2E Quotation Customer',
      companyName,
      email: 'quotation@example.com',
      phone: '05551234567',
    },
  });

  expect(customerResponse.status()).toBe(201);

  const customer = await customerResponse.json();

  expect(typeof customer.id).toBe('string');
  expect(customer.companyName).toBe(companyName);
  expect(customer.isArchived).toBe(false);

  // 02 - Open the quotation creation screen.

  await page.goto('/quotations/new');

  await expect(
    page.getByRole('heading', {
      name: 'Yeni Teklif',
      exact: true,
    }),
  ).toBeVisible();

  // 03 - Select the newly created customer.

  const customerSelect = page.locator('select[name="customerId"]');

  await expect(customerSelect).toBeVisible();

  const customerOption = customerSelect.locator('option[value="' + customer.id + '"]');

  await expect(customerOption).toHaveCount(1);

  await customerSelect.selectOption(customer.id);

  await expect(customerSelect).toHaveValue(customer.id);

  // 04 - Add quotation items.

  const descriptionField = page.getByLabel('Kalem 1', {
    exact: true,
  });

  if ((await descriptionField.count()) === 0) {
    await page
      .getByRole('button', {
        name: 'Kalem ekle',
        exact: true,
      })
      .click();
  }

  await descriptionField.fill('Software Development');

  await page.getByLabel('Miktar', { exact: true }).fill('2');

  await page.getByLabel('Birim fiyat (₺)', { exact: true }).fill('125.25');

  // 05 - Save the draft quotation.

  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/quotations' &&
      response.request().method() === 'POST',
  );

  await page
    .getByRole('button', {
      name: 'Taslağı kaydet',
      exact: true,
    })
    .click();

  const createdResponse = await created;

  expect(createdResponse.status()).toBe(201);

  const quotation = await createdResponse.json();

  expect(typeof quotation.id).toBe('string');
  expect(quotation.customerId).toBe(customer.id);
  expect(quotation.status).toBe('Draft');
  expect(quotation.totalAmount).toBe(250.5);

  expect(quotation.items).toHaveLength(1);
  expect(quotation.items[0].quantity).toBe(2);
  expect(quotation.items[0].unitPrice).toBe(125.25);

  const quotationPath = '/quotations/' + quotation.id;
  const quotationApiPath = '/api/quotations/' + quotation.id;

  await expect(page).toHaveURL(new RegExp(quotationPath + '$'));

  // 06 - Edit the draft quotation.

  await page
    .getByRole('button', {
      name: 'Taslağı düzenle',
      exact: true,
    })
    .click();

  await page.getByLabel('Miktar', { exact: true }).fill('3');

  const updated = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === quotationApiPath &&
      response.request().method() === 'PUT',
  );

  await page
    .getByRole('button', {
      name: 'Taslağı kaydet',
      exact: true,
    })
    .click();

  const updatedResponse = await updated;

  expect(updatedResponse.status()).toBe(200);

  const updatedQuotation = await updatedResponse.json();

  expect(updatedQuotation.id).toBe(quotation.id);
  expect(updatedQuotation.status).toBe('Draft');
  expect(updatedQuotation.totalAmount).toBe(375.75);
  expect(updatedQuotation.items[0].quantity).toBe(3);

  await expect(page).toHaveURL(new RegExp(quotationPath + '$'));

  // 07 - Transition from Draft to Sent.

  await page
    .getByRole('button', {
      name: 'Gönderildi işaretle',
      exact: true,
    })
    .click();

  const sentDialog = page.getByRole('dialog');

  await expect(sentDialog).toBeVisible();

  const sent = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === quotationApiPath + '/status' &&
      response.request().method() === 'PATCH',
  );

  await sentDialog
    .getByRole('button', {
      name: 'Durumu güncelle',
      exact: true,
    })
    .click();

  const sentResponse = await sent;

  expect(sentResponse.status()).toBe(200);

  const sentQuotation = await sentResponse.json();

  expect(sentQuotation.status).toBe('Sent');
  expect(sentQuotation.totalAmount).toBe(375.75);

  await expect(sentDialog).toHaveCount(0);

  await expect(
    page.getByRole('button', {
      name: 'Taslağı düzenle',
      exact: true,
    }),
  ).toHaveCount(0);

  // 08 - Transition from Sent to Accepted.

  await page
    .getByRole('button', {
      name: 'Kabul et',
      exact: true,
    })
    .click();

  const acceptedDialog = page.getByRole('dialog');

  await expect(acceptedDialog).toBeVisible();

  const accepted = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === quotationApiPath + '/status' &&
      response.request().method() === 'PATCH',
  );

  await acceptedDialog
    .getByRole('button', {
      name: 'Durumu güncelle',
      exact: true,
    })
    .click();

  const acceptedResponse = await accepted;

  expect(acceptedResponse.status()).toBe(200);

  const acceptedQuotation = await acceptedResponse.json();

  expect(acceptedQuotation.status).toBe('Accepted');
  expect(acceptedQuotation.totalAmount).toBe(375.75);

  await expect(acceptedDialog).toHaveCount(0);

  // 09 - Verify persistence after browser reload.

  await page.reload();

  await expect(
    page.getByRole('heading', {
      name: quotation.reference,
      exact: true,
    }),
  ).toBeVisible();

  const persistedResponse = await page.request.get(quotationApiPath);

  expect(persistedResponse.status()).toBe(200);

  const persistedQuotation = await persistedResponse.json();

  expect(persistedQuotation.id).toBe(quotation.id);
  expect(persistedQuotation.customerId).toBe(customer.id);
  expect(persistedQuotation.reference).toBe(quotation.reference);
  expect(persistedQuotation.status).toBe('Accepted');
  expect(persistedQuotation.totalAmount).toBe(375.75);

  expect(persistedQuotation.items).toHaveLength(1);
  expect(persistedQuotation.items[0].quantity).toBe(3);
  expect(persistedQuotation.items[0].unitPrice).toBe(125.25);
  expect(persistedQuotation.items[0].description).toBe('Software Development');
});
