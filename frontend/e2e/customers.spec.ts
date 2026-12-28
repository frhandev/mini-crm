import { test, expect } from '@playwright/test';
import { login, uniqueName } from './helpers';

test('E2E-04 customer CRUD and safe text rendering', async ({ page }) => {
  await login(page, 'admin');

  const company = uniqueName('E2E Customer');
  const updatedCompany = `${company} Updated`;
  const markup = '<img src=x onerror=alert(1)>';

  let dialogTriggered = false;

  page.on('dialog', async (dialog) => {
    dialogTriggered = true;
    await dialog.dismiss();
  });

  await page.goto('/customers');

  await page.getByRole('button', { name: 'Yeni Müşteri' }).click();

  await page.getByLabel('Yetkili adı').fill(markup);
  await page.getByLabel('Şirket adı').fill(company);
  await page.getByLabel('E-posta', { exact: true }).fill('customer@example.com');
  await page.getByLabel('Telefon').fill('05551234567');

  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/customers' &&
      response.request().method() === 'POST',
  );

  await page.getByRole('button', { name: 'Kaydet', exact: true }).click();

  const createResponse = await created;
  expect(createResponse.status()).toBe(201);

  const customer = await createResponse.json();

  await page.goto('/customers');

  await page
    .getByRole('searchbox')
    .or(page.getByRole('textbox').filter({ visible: true }))
    .first()
    .fill(company);

  const row = page.getByRole('row').filter({ hasText: company });

  await expect(row).toBeVisible();

  await row.getByRole('button', { name: company, exact: true }).click();

  await expect(page.getByText(markup, { exact: true })).toBeVisible();

  await expect(page.locator('img[onerror]')).toHaveCount(0);

  expect(dialogTriggered).toBe(false);

  await page.getByRole('button', { name: /Düzenle/ }).click();

  await page.getByLabel('Şirket adı').fill(updatedCompany);

  const updated = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/customers/${customer.id}` &&
      response.request().method() === 'PUT',
  );

  await page.getByRole('button', { name: 'Kaydet', exact: true }).click();

  expect((await updated).status()).toBe(200);

  await page.goto(`/customers/${customer.id}`);

  await expect(page.getByRole('heading', { name: updatedCompany })).toBeVisible();

  await page
    .getByRole('button', {
      name: 'Müşteriyi arşivle',
      exact: true,
    })
    .click();

  const archived = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/customers/${customer.id}/archive` &&
      response.request().method() === 'PATCH',
  );

  await page
    .getByRole('dialog')
    .getByRole('button', {
      name: 'Arşivle',
      exact: true,
    })
    .click();

  expect((await archived).status()).toBe(204);

  const response = await page.request.get(`/api/customers/${customer.id}`);

  expect(response.status()).toBe(200);

  const persisted = await response.json();

  expect(persisted.companyName).toBe(updatedCompany);
  expect(persisted.isArchived).toBe(true);
  expect(dialogTriggered).toBe(false);
});
