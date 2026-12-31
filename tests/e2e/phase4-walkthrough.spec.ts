import { expect, test, type Page } from '@playwright/test';

async function seedStation(page: Page, n: number) {
  const id = `station-${String(n).padStart(2, '0')}`;
  await page.addInitScript((stationId) => {
    localStorage.setItem('guideng-lianyungang-save-v1', JSON.stringify({
      currentId: stationId, collected: [], visited: [stationId], choices: {},
    }));
  }, id);
  await page.goto('/');
  await expect(page.getByRole('dialog', { name: /现场探索/ })).toBeVisible();
  await expect(page.locator('.explore-title')).toContainText(String(n).padStart(2, '0'));
}

test.setTimeout(300000);
test('phase4: all 12 stations open as scenes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (let n = 1; n <= 12; n += 1) {
    await seedStation(page, n);
    await expect(page.locator('.explore-hotspot-button').first()).toBeVisible({ timeout: 20000 });
  }
  expect(errors).toEqual([]);
});

test('phase4: mobile scene keeps controls in viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStation(page, 1);
  await expect(page.locator('.flow-subtitle')).toBeVisible();
  const box = await page.locator('.explore-overlay').boundingBox();
  expect(box?.width).toBeLessThanOrEqual(390);
});
