import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',

  fullyParallel: false,

  workers: 1,

  retries: 0,

  forbidOnly: true,

  timeout: 30_000,

  expect: {
    timeout: 10_000,
  },

  reporter: [['list'], ['html', { open: 'never' }]],

  use: {
    baseURL: 'https://localhost:7192',

    trace: 'retain-on-failure',

    screenshot: 'only-on-failure',

    video: 'off',
  },

  projects: [
    {
      name: 'chromium',

      use: {
        ...devices['Desktop Chrome'],
      },
    },
  ],
});
