import { expect, test, type Page } from '@playwright/test';

async function seedStation(page: Page, stationId: string) {
  await page.goto('/');
  await page.evaluate((id) => {
    localStorage.setItem('guideng-lianyungang-save-v1', JSON.stringify({
      currentId: id, collected: [], visited: [id], choices: {},
    }));
  }, stationId);
  await page.reload();
  await expect(page.getByRole('dialog', { name: /现场探索/ })).toBeVisible();
  for (let i = 0; i < 6; i += 1) {
    if (await page.locator('.flow-rule').isVisible().catch(() => false)) break;
    const subtitle = page.locator('.flow-subtitle');
    if (await subtitle.isVisible().catch(() => false)) await subtitle.click({ timeout: 2500 }).catch(() => {});
    await page.waitForTimeout(350);
  }
  await expect(page.locator('.flow-rule')).toBeVisible();
}

test.setTimeout(180000);
test('phase3: station 05 hotspots, pickup, combine, divination', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await seedStation(page, 'station-05');
  await expect(page.locator('.explore-hotspot-button').first()).toBeVisible({ timeout: 20000 });
  expect(await page.locator('.explore-hotspot-button').count()).toBeGreaterThanOrEqual(5);

  await page.getByRole('button', { name: /调查：祭案/ }).focus(); await page.keyboard.press('Enter');
  await expect(page.locator('.hotspot-card')).toContainText('酒盏');
  await page.getByRole('button', { name: '收起' }).click();

  await page.getByRole('button', { name: /拾取：酒壶/ }).focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('拾取了');
  await page.getByRole('button', { name: /拾取：空酒盏/ }).focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('拾取了');

  await page.getByRole('button', { name: /打开行囊/ }).click();
  await page.getByRole('button', { name: '组合物品' }).click();
  await page.getByRole('button', { name: '选择组合：酒壶' }).click();
  await page.getByRole('button', { name: '选择组合：空酒盏' }).click();
  await page.getByRole('button', { name: '合成', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('酒入盏');
  await page.getByRole('button', { name: /打开行囊/ }).click();

  await page.getByRole('button', { name: /解谜：三枚铜钱/ }).focus(); await page.keyboard.press('Enter');
  const toss = page.getByRole('button', { name: /掷铜钱/ });
  for (let i = 0; i < 6; i += 1) await toss.click();
  await expect(page.locator('.divination-result')).toContainText('困卦');
  expect(errors).toEqual([]);
});
