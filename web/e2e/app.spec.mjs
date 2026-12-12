import { test, expect } from '@playwright/test';
import { open, typeInto, fillSolution } from './helpers.mjs';
import { LESSONS } from '../src/content/generated.js';

const byId = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
const answerAll = async (page, l, wrong = false) => {
  for (let i = 0; i < l.quiz.length; i++) await page.locator(`input[name=q${i}][value="${wrong ? (l.quiz[i].answer + 1) % l.quiz[i].options.length : l.quiz[i].answer}"]`).check();
  await page.getByRole('button', { name: 'Check answers' }).click();
};

test('Port (home) renders the harbor, 3D runs, no errors', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('.hero h1')).toContainText('Ship Go and Java services');
  await expect(page.locator('.port')).toHaveCount(12);
  await expect(page.locator('#nav a')).toHaveCount(5);
  await expect(page.locator('.rn')).toHaveText('Deckhand');
  await expect.poll(() => page.evaluate(() => window.__dojo.three?.frames || 0), { timeout: 15000 }).toBeGreaterThan(3);
  expect(errors).toEqual([]);
});

test('Chart renders all ports and the side list navigates', async ({ page }) => {
  const errors = await open(page, 'chart');
  await expect(page.locator('.w-label')).toHaveCount(12, { timeout: 15000 });
  await page.locator('.w-label[data-module="helm"]').click({ force: true }); // labels drift with the camera
  await expect(page.locator('details.cmod[data-mod="helm"]')).toHaveAttribute('open', '');
  await page.locator('details.cmod[data-mod="helm"] a').first().click();
  await expect(page.locator('.learn h1')).toHaveText(byId['chart-anatomy'].title, { timeout: 20000 }); // CI renders WebGL in software
  expect(errors).toEqual([]);
});

test('starter fails, solution passes, XP + welcome crate, progress survives reload', async ({ page }) => {
  const errors = await open(page, 'first-pod');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('.checks li.fail').first()).toBeVisible();
  await expect(page.locator('#pilot')).not.toHaveClass(/min/);
  await page.locator('[data-otab=kubectl]').click();
  await expect(page.locator('.term')).toContainText('$ kubectl apply');
  await page.locator('[data-otab=checks]').click();
  await fillSolution(page, byId['first-pod']);
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(page.locator('.win')).toContainText('Cargo delivered');
  await expect(page.locator('.toast').first()).toContainText('+20 XP');
  await expect(page.locator('.mbox.reward')).toContainText('Common crate', { timeout: 5000 });
  await page.locator('[data-x=open]').click();
  await expect(page.locator('#loot')).toBeVisible({ timeout: 10000 });
  const pearls = Number(await page.locator('#loot .lootline b').first().innerText().then((t) => t.match(/\d+/)[0]));
  expect(pearls).toBeGreaterThanOrEqual(10);
  await page.locator('#loot [data-close]').click();
  await expect(page.locator('.chip.pearls b')).toHaveText(String(pearls));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.meta .t-done')).toContainText('Completed');
  await expect(page.locator('#ed .cm-content')).toContainText('containerPort: 8080');
  await expect(page.locator('.xpn')).toHaveText('20 XP');
  expect(errors).toEqual([]);
});

test('YAML syntax errors are reported with file and line; the Pilot points there', async ({ page }) => {
  await open(page, 'first-pod');
  await typeInto(page, 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: x\n   labels: oops\n');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('.checks li.fail').first()).toContainText('pod.yaml:');
  await page.locator('[data-act=hint]').click();
  await page.locator('[data-act=hint]').click();
  await expect(page.locator('.pmsg')).toContainText('pod.yaml line');
});

test('revealing the solution halves XP; a Spyglass keeps full XP', async ({ page }) => {
  await open(page, 'probes');
  await page.getByRole('button', { name: 'Solution' }).click();
  await page.locator('#modal [data-x=yes]').click();
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('.win')).toContainText('half');
  await page.locator('#modal [data-close]').click();
  await page.goto(page.url().replace(/#.*/, '#resources-qos'));
  await page.getByRole('button', { name: 'Solution' }).click();
  await page.locator('#modal [data-x=spy]').click();
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('.win')).toContainText('+20 XP');
  await expect(page.locator('.win')).not.toContainText('half');
});

test('concept lesson: wrong answers explain, right answers pass', async ({ page }) => {
  const l = byId['cluster'];
  const errors = await open(page, 'cluster');
  await expect(page.locator('.learn svg.dg')).toBeVisible();
  await answerAll(page, l, true);
  await expect(page.locator('.q.wrong')).toHaveCount(l.quiz.length);
  await answerAll(page, l);
  await expect(page.locator('#qnote')).toContainText('All correct');
  await expect(page.locator('.toast').first()).toContainText(`+${l.xp} XP`);
  expect(errors).toEqual([]);
});

test('orders: accept one, earn the crate when the goal is met', async ({ page }) => {
  await open(page, 'orders');
  await page.locator('[data-order=light]').click();
  await expect(page.locator('.order.mine')).toBeVisible();
  for (const id of ['why-kubernetes', 'containers']) {
    await page.goto(page.url().replace(/#.*/, `#${id}`));
    await answerAll(page, byId[id]);
    await page.locator('#modal [data-close]').click({ timeout: 3000 }).catch(() => {});
  }
  await page.goto(page.url().replace(/#.*/, '#orders'));
  await expect(page.locator('.order.mine')).toContainText('crate earned');
});

test('hold: open a crate, buy gear, hoist a tailwind', async ({ page }) => {
  await open(page, 'why-kubernetes');
  await answerAll(page, byId['why-kubernetes']);
  await page.locator('#modal [data-close]').click();
  await page.goto(page.url().replace(/#.*/, '#hold'));
  await page.locator('[data-open]').first().click();
  await expect(page.locator('#loot')).toBeVisible({ timeout: 10000 });
  await page.locator('#loot [data-close]').click();
  await page.evaluate(() => window.__dojo.store.patchGame({ pearls: 200 }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-buy=tailwind]').click();
  await page.locator('[data-use=tailwind]').click();
  await expect(page.locator('.chip.tail')).toContainText('Tailwind');
  await expect(page.locator('.flag.got')).toHaveCount(1);
});

test('storm lessons show the storm', async ({ page }) => {
  const errors = await open(page, 'incident-outage');
  await expect(page.locator('.storm3d')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__dojo.three?.frames || 0), { timeout: 15000 }).toBeGreaterThan(3);
  expect(errors).toEqual([]);
});

test('logbook notes are saved and listed', async ({ page }) => {
  await open(page, 'pods');
  await page.locator('details.logbook summary').click();
  await page.locator('#note').fill('Pods share one IP; containers talk over localhost.');
  await page.waitForTimeout(900);
  await page.goto(page.url().replace(/#.*/, '#logbook'));
  await expect(page.locator('.logs')).toContainText('share one IP');
});

test('export dialog contains progress JSON and import restores it', async ({ page }) => {
  await open(page, 'why-kubernetes');
  await answerAll(page, byId['why-kubernetes']);
  await page.locator('#modal [data-close]').click();
  await page.goto(page.url().replace(/#.*/, '#hold'));
  await page.getByRole('button', { name: 'Export / import progress' }).click();
  const json = await page.locator('#pjson').inputValue();
  expect(JSON.parse(json).lessons['why-kubernetes'].status).toBe('passed');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.xpn')).toHaveText('0 XP');
  await page.getByRole('button', { name: 'Export / import progress' }).click();
  await page.locator('#pjson').fill(json);
  await page.locator('[data-x=import]').click();
  await expect(page.locator('#pmsg')).toHaveText('Imported.');
  await expect(page.locator('.xpn')).toHaveText(`${byId['why-kubernetes'].xp} XP`);
});

for (const l of LESSONS.filter((x) => !x.quiz)) {
  test(`lesson ${l.dir}: reference solution passes in the browser`, async ({ page }) => {
    const errors = await open(page, l.id);
    await expect(page.locator('.learn h1')).toHaveText(l.title);
    await fillSolution(page, l);
    await page.getByRole('button', { name: 'Run checks' }).click();
    await expect(page.locator('.win')).toContainText('Cargo delivered', { timeout: 15_000 });
    expect(errors).toEqual([]);
  });
}
for (const l of LESSONS.filter((x) => x.quiz)) {
  test(`concept ${l.dir}: all-correct answers pass`, async ({ page }) => {
    const errors = await open(page, l.id);
    await answerAll(page, l);
    await expect(page.locator('#qnote')).toContainText('All correct');
    expect(errors).toEqual([]);
  });
}
