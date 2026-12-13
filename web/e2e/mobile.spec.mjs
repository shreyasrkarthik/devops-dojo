import { test, expect } from '@playwright/test';
import { open } from './helpers.mjs';

const noOverflow = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

test('mobile: bottom nav sits at the bottom; home has no overflow', async ({ page }) => {
  await open(page);
  const box = await page.locator('#nav').boundingBox();
  const vh = page.viewportSize().height;
  expect(box.y + box.height).toBeGreaterThan(vh - 4);
  await noOverflow(page);
});

test('mobile: lesson panes switch, run works, Your Second signals a hint without covering results', async ({ page }) => {
  const errors = await open(page, 'services');
  await expect(page.locator('.learn')).toBeVisible();
  await page.locator('.panes [data-pane=code]').click();
  await expect(page.locator('#ed')).toBeVisible();
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('.out')).toBeVisible();
  await expect(page.locator('.checks li').first()).toBeVisible();
  await expect(page.locator('#pilot')).toHaveClass(/min/);
  await expect(page.locator('#pilot')).toHaveClass(/hint/);
  await page.locator('#pilot .pface').click();
  await expect(page.locator('#pilot .pmsg')).toBeVisible();
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test('mobile: lesson drawer opens and closes', async ({ page }) => {
  await open(page, 'nodes');
  await page.locator('[data-act=drawer]').first().click();
  await expect(page.locator('#drawer')).toBeInViewport();
  await page.locator('#drawer a[href="#cluster"]').click();
  await expect(page.locator('.learn h1')).toContainText('cluster');
});

test('mobile: the 3D board shows all 12 openings inside the view and does not jump the page', async ({ page }) => {
  await open(page, 'board');
  await expect(page.locator('.w-label')).toHaveCount(12, { timeout: 20000 });
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const box = await page.locator('#board3d').boundingBox();
  for (const l of await page.locator('.w-label').all()) {
    const b = await l.boundingBox();
    expect(b.y).toBeGreaterThanOrEqual(box.y - 1);
    expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height + 1);
    expect(b.x).toBeGreaterThanOrEqual(box.x - 1);
    expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1);
  }
});
