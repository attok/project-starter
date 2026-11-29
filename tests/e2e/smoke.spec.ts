import { test, expect } from '@playwright/test';

// TC-smoke-1: aplikasi bisa dibuka (dipakai juga untuk smoke test staging/production)
test('home page loads', async ({ page }) => {
  const res = await page.goto('/');
  expect(res?.status()).toBeLessThan(400);
});
