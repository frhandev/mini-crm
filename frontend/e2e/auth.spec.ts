import { test, expect } from '@playwright/test';

import { login } from './helpers';

test('E2E-01 guest protection and admin login', async ({ page }) => {
  await page.goto('/dashboard');

  await expect(page).toHaveURL(/\/login$/);

  await login(page, 'admin');

  await page.reload();

  await expect(page).toHaveURL(/\/dashboard$/);

  const response = await page.request.get('/api/auth/me');

  expect(response.status()).toBe(200);

  const user = await response.json();

  expect(user.admin).toBe(true);
});

test('E2E-02 sales role cannot access administration', async ({ page }) => {
  await login(page, 'sales');

  await page.goto('/users');

  await expect(page).toHaveURL(/\/403$/);

  const usersResponse = await page.request.get('/api/users');

  expect(usersResponse.status()).toBe(403);

  await page.goto('/settings');

  await expect(page).toHaveURL(/\/403$/);

  const settingsResponse = await page.request.get('/api/settings/company');

  expect(settingsResponse.status()).toBe(403);

  const session = await page.request.get('/api/auth/me');

  expect(session.status()).toBe(200);
});

test('E2E-03 admin account screens are accessible', async ({ page }) => {
  await login(page, 'admin');

  await page.goto('/users');

  await expect(
    page.getByRole('button', {
      name: 'Yeni Kullanıcı',
    }),
  ).toBeVisible();

  await expect(
    page.getByRole('row').filter({
      hasText: 'selin@example.com',
    }),
  ).toBeVisible();

  await page.goto('/settings');

  await expect(
    page.getByLabel('Şirket adı', {
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    page.getByLabel('Para birimi', {
      exact: true,
    }),
  ).toHaveValue('Türk lirası (TRY)');
});

test('E2E-08 logout and session invalidation', async ({ page, browser }) => {
  await login(page, 'admin');

  const secondContext = await browser.newContext({
    baseURL: 'https://localhost:7192',
  });

  try {
    const secondPage = await secondContext.newPage();

    await login(secondPage, 'admin');

    const beforeLogout = await secondPage.request.get('/api/auth/me');

    expect(beforeLogout.status()).toBe(200);

    const logoutResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/auth/logout' &&
        response.request().method() === 'POST',
    );

    await page.getByRole('button', { name: 'Çıkış yap', exact: true }).click();

    expect((await logoutResponse).status()).toBe(204);

    await expect(page).toHaveURL(/\/login$/);

    const firstSession = await page.request.get('/api/auth/me');

    expect(firstSession.status()).toBe(401);

    const secondSession = await secondPage.request.get('/api/auth/me');

    expect(secondSession.status()).toBe(401);

    await secondPage.reload();

    await expect(secondPage).toHaveURL(/\/login$/);

    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/login$/);

    await login(page, 'admin');

    await expect(page).toHaveURL(/\/dashboard$/);
  } finally {
    await secondContext.close();
  }
});
