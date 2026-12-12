import { test, expect } from '@playwright/test';
import { open } from './helpers.mjs';

test('mobile: panes switch between learn, code and output', async ({ page }) => {
  const errors = await open(page, 'services');
  await expect(page.locator('.panes')).toBeVisible();
  await expect(page.locator('.learn')).toBeVisible();
  await page.locator('.panes [data-pane=code]').click();
  await expect(page.locator('#ed')).toBeVisible();
  await page.getByRole('button', { name: '▶ Run checks' }).click();
  await expect(page.locator('.out')).toBeVisible();
  await expect(page.locator('.checks li').first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('mobile: home has no horizontal overflow and the menu opens', async ({ page }) => {
  await open(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.locator('#menu').click();
  await expect(page.locator('#side')).toBeInViewport();
});
