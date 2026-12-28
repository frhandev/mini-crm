import { expect, type Page } from '@playwright/test';
import process from 'node:process';

type Account = 'admin' | 'sales';

const emails: Record<Account, string> = {
  admin: 'selin@example.com',
  sales: 'mert@example.com',
};

function passwordFor(account: Account): string {
  const password =
    account === 'admin' ? process.env.E2E_ADMIN_PASSWORD : process.env.E2E_SALES_PASSWORD;

  if (!password) {
    throw new Error(`Missing E2E password for ${account}`);
  }

  return password;
}

export async function login(page: Page, account: Account = 'admin'): Promise<void> {
  await page.goto('/login');

  await page.getByLabel('E-posta', { exact: true }).fill(emails[account]);

  await page.getByLabel('Parola', { exact: true }).fill(passwordFor(account));

  const loginResponsePromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/auth/login' &&
      response.request().method() === 'POST',
  );

  await page
    .getByRole('button', {
      name: 'Giriş yap',
      exact: true,
    })
    .click();

  const loginResponse = await loginResponsePromise;

  console.log(`[E2E Auth] ${account}: HTTP ${loginResponse.status()}`);

  expect(loginResponse.status(), `Login failed for ${account}`).toBe(200);

  await expect(page).toHaveURL(/\/dashboard$/);

  const response = await page.request.get('/api/auth/me');

  expect(response.status()).toBe(200);

  const user = await response.json();

  expect(user.email).toBe(emails[account]);
  expect(user.active).toBe(true);
  expect(user.admin).toBe(account === 'admin');
}

export function uniqueName(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
