import { expect, test } from '@playwright/test';

test('scene screenshots: desktop + mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: '举灯入巷' }).click();
  await expect(page.getByRole('dialog', { name: /现场探索/ })).toBeVisible();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'test-results/scene-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/scene-mobile.png' });
});
