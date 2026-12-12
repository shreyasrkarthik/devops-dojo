import { test, expect } from '@playwright/test';
import { open, typeInto, fillSolution } from './helpers.mjs';
import { LESSONS } from '../src/content/generated.js';

const byId = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

test('home renders the course with no errors', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('.field h1')).toContainText('Ship Go and Java services');
  await expect(page.locator('.modcard')).toHaveCount(11);
  await expect(page.locator('#side .mod li')).toHaveCount(LESSONS.length);
  await expect(page.locator('#stats')).toContainText(`0/${LESSONS.length}`);
  expect(errors).toEqual([]);
});

test('starter fails, solution passes, progress survives reload', async ({ page }) => {
  const errors = await open(page, 'first-pod');
  await expect(page.locator('.learn h1')).toHaveText('Your first Pod');
  await page.getByRole('button', { name: '▶ Run checks' }).click();
  await expect(page.locator('.checks li.fail').first()).toBeVisible();
  await page.locator('[data-otab=kubectl]').click();
  await expect(page.locator('.term')).toContainText('$ kubectl apply');
  await page.locator('[data-otab=checks]').click();

  await fillSolution(page, byId['first-pod']);
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(page.locator('.win')).toContainText('Passed');
  await expect(page.locator('#stats')).toContainText('20 XP');
  await expect(page.locator('#side a[href="#first-pod"]')).toHaveAttribute('data-st', 'passed');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.meta .t-done')).toHaveText('Completed');
  await expect(page.locator('#ed .cm-content')).toContainText('containerPort: 8080');
  await expect(page.locator('#stats')).toContainText(`1/${LESSONS.length}`);
  expect(errors).toEqual([]);
});

test('YAML syntax errors are reported with file and line', async ({ page }) => {
  await open(page, 'first-pod');
  await typeInto(page, 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: x\n   labels: oops\n');
  await page.getByRole('button', { name: '▶ Run checks' }).click();
  await expect(page.locator('.checks li.fail').first()).toContainText('pod.yaml:');
});

test('revealing the solution halves the XP', async ({ page }) => {
  await open(page, 'probes');
  await page.getByRole('button', { name: 'Show solution' }).click();
  await page.locator('#modal [data-x=yes]').click();
  await page.getByRole('button', { name: '▶ Run checks' }).click();
  await expect(page.locator('.win')).toContainText('half');
  await expect(page.locator('#stats')).toContainText('13 XP');
});

test('quiz: wrong answers explain, right answers pass', async ({ page }) => {
  const l = byId['welcome'];
  await open(page, 'welcome');
  for (let i = 0; i < l.quiz.length; i++) await page.locator(`input[name=q${i}][value="${(l.quiz[i].answer + 1) % l.quiz[i].options.length}"]`).check();
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.locator('.q.wrong')).toHaveCount(l.quiz.length);
  await expect(page.locator('.why').first()).toBeVisible();
  for (let i = 0; i < l.quiz.length; i++) await page.locator(`input[name=q${i}][value="${l.quiz[i].answer}"]`).check();
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.locator('#qnote')).toContainText('All correct');
  await expect(page.locator('#side a[href="#welcome"]')).toHaveAttribute('data-st', 'passed');
});

test('helm and terraform lessons show their tool output', async ({ page }) => {
  await open(page, 'values-per-env');
  await page.getByRole('button', { name: '▶ Run checks' }).click();
  await page.locator('[data-otab=helm]').click();
  await expect(page.locator('.term')).toContainText('# Source: orders-api/templates/deployment.yaml');
  await page.goto(page.url().replace(/#.*/, '#terraform-variables'));
  await page.getByRole('button', { name: '▶ Run checks' }).click();
  await page.locator('[data-otab=terraform]').click();
  await expect(page.locator('.term')).toContainText('$ terraform plan');
});

test('export dialog contains progress JSON and import restores it', async ({ page }) => {
  await open(page, 'welcome');
  const l = byId['welcome'];
  for (let i = 0; i < l.quiz.length; i++) await page.locator(`input[name=q${i}][value="${l.quiz[i].answer}"]`).check();
  await page.getByRole('button', { name: 'Check answers' }).click();
  await page.getByRole('button', { name: 'Export / import progress' }).click();
  const json = await page.locator('#pjson').inputValue();
  expect(JSON.parse(json).lessons.welcome.status).toBe('passed');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#stats')).toContainText(`0/${LESSONS.length}`);
  await page.getByRole('button', { name: 'Export / import progress' }).click();
  await page.locator('#pjson').fill(json);
  await page.locator('[data-x=import]').click();
  await expect(page.locator('#pmsg')).toHaveText('Imported.');
  await expect(page.locator('#stats')).toContainText(`1/${LESSONS.length}`);
});

// Every code lesson, end to end in a real browser: type the reference solution, run, pass.
for (const l of LESSONS.filter((x) => x.type !== 'quiz')) {
  test(`lesson ${l.dir}: reference solution passes in the browser`, async ({ page }) => {
    const errors = await open(page, l.id);
    await expect(page.locator('.learn h1')).toHaveText(l.title);
    await fillSolution(page, l);
    await page.getByRole('button', { name: '▶ Run checks' }).click();
    await expect(page.locator('.win')).toContainText('Passed', { timeout: 15_000 });
    expect(errors).toEqual([]);
  });
}
