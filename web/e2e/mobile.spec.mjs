import { test, expect } from '@playwright/test';
import { open } from './helpers.mjs';
import { MODULES } from '../src/content/modules.js';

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

test('mobile: a master game fits the screen on every step', async ({ page }) => {
  const errors = await open(page, 'memory-500mb');
  await noOverflow(page);
  await page.locator('.steps [data-step="5"]').click();
  await expect(page.locator('#explain')).toBeInViewport({ timeout: 5000 });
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

test('mobile: the board fits the screen, shows every opening, and a tap jumps to its lessons', async ({ page }) => {
  await open(page, 'board');
  await expect(page.locator('.b-med')).toHaveCount(MODULES.length);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const vw = page.viewportSize().width;
  const box = await page.locator('.board-map svg').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vw + 1);
  for (const m of await page.locator('.b-med .b-disc').all()) {
    const b = await m.boundingBox();
    expect(b.width).toBeGreaterThanOrEqual(24); // medallions stay tappable
    expect(b.x).toBeGreaterThanOrEqual(box.x - 1);
    expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1);
  }
  await page.locator('.b-med[data-mod="batch"]').click();
  await expect(page.locator('details.bmod[data-mod="batch"]')).toHaveAttribute('open', '');
  await expect.poll(() => page.locator('details.bmod[data-mod="batch"]').evaluate((d) => d.getBoundingClientRect().top)).toBeLessThan(page.viewportSize().height);
});
