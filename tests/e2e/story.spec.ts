import { expect, test, type Page } from '@playwright/test';

// 第一期换骨架：场景即主界面，无文字页。副本流：入场字幕 → 规矩 → 探索 → 过场。
async function skipIntro(page: Page) {
  for (let i = 0; i < 6; i += 1) {
    if (await page.locator('.flow-rule').isVisible().catch(() => false)) return;
    const subtitle = page.locator('.flow-subtitle');
    if (await subtitle.isVisible().catch(() => false)) await subtitle.click({ timeout: 2500 }).catch(() => {});
    await page.waitForTimeout(350);
  }
  await expect(page.locator('.flow-rule')).toBeVisible();
}

async function exploreTwo(page: Page) {
  const buttons = page.locator('.explore-hotspot-button');
  await expect(buttons.first()).toBeVisible({ timeout: 20000 });
  await buttons.nth(0).focus(); await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const close = page.getByRole('button', { name: '收起' });
  if (await close.isVisible().catch(() => false)) await close.click();
  await buttons.nth(3).focus(); await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  if (await close.isVisible().catch(() => false)) await close.click();
}

test('start goes straight into the scene, no text page', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: '举灯入巷' }).click();
  await expect(page.getByRole('dialog', { name: /现场探索/ })).toBeVisible();
  await expect(page.locator('.flow-subtitle')).toBeVisible();
  await skipIntro(page);
  await expect(page.locator('.flow-rule')).toContainText('不要应');
  await exploreTwo(page);
  await page.getByRole('button', { name: /继续前行/ }).click();
  // Outro subtitle, then station 02 intro.
  await page.locator('.flow-subtitle').click({ timeout: 2500 }).catch(() => {});
  await expect(page.locator('.explore-title')).toContainText('02');
  expect(errors).toEqual([]);
});

test('finale offers action endings and can restart', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('guideng-lianyungang-save-v1', JSON.stringify({
      currentId: 'station-12', collected: [], visited: ['station-12'], choices: {},
      exploredHotspots: ['s12-lamps', 's12-lantern-brass'],
    }));
  });
  await page.reload();
  await expect(page.getByRole('dialog', { name: /现场探索/ })).toBeVisible();
  await skipIntro(page);
  await page.getByRole('button', { name: '点灯，送母亲回家' }).click();
  await expect(page.locator('.ending-subtitle')).toContainText('你划开那个名字');
  await expect(page.getByRole('button', { name: /重新走一遍/ })).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: /重新走一遍/ }).click();
  await expect(page.getByRole('button', { name: '举灯入巷' })).toBeVisible();
});
