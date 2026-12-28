import { test, expect } from '@playwright/test';
import { login, uniqueName } from './helpers';

test('E2E-06 user management lifecycle', async ({ page }) => {
  await login(page, 'admin');

  const name = uniqueName('E2E Employee');
  const updatedName = `${name} Updated`;
  const email = `${crypto.randomUUID()}@example.com`;
  const password = `Test!Aa9-${crypto.randomUUID()}`;

  await page.goto('/users');

  await page.getByRole('button', { name: 'Yeni Kullanıcı' }).click();

  const dialog = page.getByRole('dialog');

  await dialog.getByLabel('Ad soyad').fill(name);
  await dialog.getByLabel('E-posta', { exact: true }).fill(email);
  await dialog.locator('select[name="role"]').selectOption('sales');
  await dialog.getByLabel('Parola', { exact: true }).fill(password);

  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/users' && response.request().method() === 'POST',
  );

  await dialog.getByRole('button', { name: 'Kaydet', exact: true }).click();

  const createResponse = await created;

  expect(createResponse.status()).toBe(201);

  const member = await createResponse.json();

  expect(member.admin).toBe(false);
  expect(member.active).toBe(true);
  expect(member.email).toBe(email);

  await expect(dialog).toHaveCount(0);

  await page.getByPlaceholder('Ad veya e-posta ara').fill(email);

  const row = page.getByRole('row').filter({ hasText: email });

  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Düzenle', exact: true }).click();

  await dialog.getByLabel('Ad soyad').fill(updatedName);

  const updated = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/users/${member.id}` &&
      response.request().method() === 'PUT',
  );

  await dialog.getByRole('button', { name: 'Kaydet', exact: true }).click();

  expect((await updated).status()).toBe(200);

  await expect(row).toContainText(updatedName);

  await row.getByRole('button', { name: 'Pasifleştir', exact: true }).click();

  const deactivated = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/users/${member.id}/deactivate` &&
      response.request().method() === 'PATCH',
  );

  await dialog.getByRole('button', { name: 'Pasifleştir', exact: true }).click();

  expect((await deactivated).status()).toBe(200);

  await expect(row.getByText('Pasif', { exact: true })).toBeVisible();

  const response = await page.request.get('/api/users');

  expect(response.status()).toBe(200);

  const members = await response.json();

  const persisted = members.find((item: { id: string }) => item.id === member.id);

  expect(persisted).toMatchObject({
    id: member.id,
    name: updatedName,
    email,
    admin: false,
    active: false,
  });

  expect(Object.keys(persisted).sort()).toEqual(['id', 'name', 'email', 'admin', 'active'].sort());
});

test('E2E-07 settings persistence and profile refresh', async ({ page }) => {
  await login(page, 'admin');

  const companyName = uniqueName('E2E Company');
  const contactEmail = 'e2e-settings@example.com';

  await page.goto('/settings');

  await page.getByLabel('Şirket adı', { exact: true }).fill(companyName);

  await page.getByLabel('İletişim e-postası', { exact: true }).fill(contactEmail);

  const saved = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/settings/company' &&
      response.request().method() === 'PUT',
  );

  await page.getByRole('button', { name: 'Kaydet', exact: true }).click();

  expect((await saved).status()).toBe(200);

  await page.reload();

  await expect(page.getByLabel('Şirket adı', { exact: true })).toHaveValue(companyName);

  await expect(page.getByLabel('İletişim e-postası', { exact: true })).toHaveValue(contactEmail);

  await expect(page.getByLabel('Uygulama dili', { exact: true })).toHaveValue('Türkçe');

  await expect(page.getByLabel('Para birimi', { exact: true })).toHaveValue('Türk lirası (TRY)');

  const settingsResponse = await page.request.get('/api/settings/company');

  expect(settingsResponse.status()).toBe(200);

  expect(await settingsResponse.json()).toMatchObject({
    companyName,
    contactEmail,
    language: 'tr-TR',
    currency: 'TRY',
  });

  const originalResponse = await page.request.get('/api/auth/me');

  expect(originalResponse.status()).toBe(200);

  const originalUser = await originalResponse.json();

  const updatedName = uniqueName('E2E Admin');

  await page.goto('/users');

  const row = page.getByRole('row').filter({
    hasText: originalUser.email,
  });

  await row.getByRole('button', { name: 'Düzenle', exact: true }).click();

  const dialog = page.getByRole('dialog');

  await dialog.getByLabel('Ad soyad').fill(updatedName);

  const refreshed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/auth/me' &&
      response.request().method() === 'GET' &&
      response.status() === 200,
  );

  await dialog.getByRole('button', { name: 'Kaydet', exact: true }).click();

  const refreshResponse = await refreshed;

  expect((await refreshResponse.json()).name).toBe(updatedName);

  await expect(dialog).toHaveCount(0);

  await page.goto('/profile');

  await expect(page.getByText(updatedName, { exact: true }).first()).toBeVisible();

  await page.reload();

  await expect(page.getByText(updatedName, { exact: true }).first()).toBeVisible();
});
