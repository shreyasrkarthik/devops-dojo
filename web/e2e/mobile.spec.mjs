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

test('mobile: lesson panes switch, run works, Pilot opens after a run', async ({ page }) => {
  const errors = await open(page, 'services');
  await expect(page.locator('.learn')).toBeVisible();
  await page.locator('.panes [data-pane=code]').click();
  await expect(page.locator('#ed')).toBeVisible();
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('.out')).toBeVisible();
  await expect(page.locator('.checks li').first()).toBeVisible();
  await expect(page.locator('#pilot')).not.toHaveClass(/min/);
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
