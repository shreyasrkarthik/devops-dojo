import { test, expect } from '@playwright/test';
import { open, typeInto, fillSolution } from './helpers.mjs';
import { LESSONS } from '../src/content/generated.js';
import { MODULES } from '../src/content/modules.js';

const byId = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
const answerAll = async (page, l, wrong = false) => {
  for (let i = 0; i < l.quiz.length; i++) await page.locator(`input[name=q${i}][value="${wrong ? (l.quiz[i].answer + 1) % l.quiz[i].options.length : l.quiz[i].answer}"]`).check();
  await page.getByRole('button', { name: 'Check answers' }).click();
};

const eloOf = (xp) => `${800 + xp} Elo`;

test('home renders the illustrated hero, openings and Elo; no errors', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('.hero h1')).toContainText('one move at a time');
  await expect(page.locator('.opening')).toHaveCount(MODULES.length);
  await expect(page.locator('.openings.master .opening')).toHaveCount(1);
  await expect(page.locator('#nav a')).toHaveCount(5);
  await expect(page.locator('.rn')).toHaveText('Novice');
  await expect(page.locator('.xpn')).toHaveText(eloOf(0));
  await expect(page.locator('.hero-art svg use')).toHaveCount(8); // eight pieces on the hero board
  await expect(page.locator('#logo svg')).toBeVisible();
  expect(errors).toEqual([]);
});

test('links from the old harbor version still land on the right pages', async ({ page }) => {
  await open(page, 'hold');
  await expect(page).toHaveURL(/#cabinet$/);
  await expect(page.locator('h1')).toContainText('Trophy cabinet');
  await page.goto(page.url().replace(/#.*/, '#orders'));
  await expect(page.locator('h1')).toContainText('Daily puzzle');
});

test('the board shows every opening on a knight\'s tour and tapping one opens its lessons', async ({ page }) => {
  const errors = await open(page, 'board');
  await expect(page.locator('.b-med')).toHaveCount(MODULES.length);
  await expect(page.locator('.b-med.cur')).toHaveAttribute('data-mod', 'basics');
  await page.locator('.b-med[data-mod="helm"]').click();
  await expect(page.locator('details.bmod[data-mod="helm"]')).toHaveAttribute('open', '');
  await expect(page.locator('.b-med[data-mod="helm"]')).toHaveClass(/sel/);
  await page.locator('.b-med[data-mod="terraform"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('details.bmod[data-mod="terraform"]')).toHaveAttribute('open', '');
  await page.locator('details.bmod[data-mod="helm"] summary').click();
  await page.locator('details.bmod[data-mod="helm"] a').first().click();
  await expect(page.locator('.learn h1')).toHaveText(byId['chart-anatomy'].title);
  expect(errors).toEqual([]);
});

test('light/dark: follows the device setting, the switch overrides it and is remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.locator('[data-act=theme]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe(darkBg);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('[data-act=theme]')).toHaveAttribute('aria-label', 'Switch to dark theme');
});

test('starter fails, solution passes, Elo + first prize, progress survives reload', async ({ page }) => {
  const errors = await open(page, 'first-pod');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('.checks li.fail').first()).toBeVisible();
  await expect(page.locator('#pilot')).not.toHaveClass(/min/);
  await page.locator('[data-otab=kubectl]').click();
  await expect(page.locator('.term')).toContainText('$ kubectl apply');
  await page.locator('[data-otab=checks]').click();
  await fillSolution(page, byId['first-pod']);
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(page.locator('.win')).toContainText('Checkmate');
  await expect(page.locator('.toast').first()).toContainText('+20 Elo');
  await expect(page.locator('.mbox.reward')).toContainText('Club prize', { timeout: 5000 });
  await page.locator('[data-x=open]').click();
  await expect(page.locator('#loot')).toBeVisible({ timeout: 10000 });
  const tempo = Number(await page.locator('#loot .lootline b').first().innerText().then((t) => t.match(/\d+/)[0]));
  expect(tempo).toBeGreaterThanOrEqual(10);
  await page.locator('#loot [data-close]').click();
  await expect(page.locator('.chip.tempo b')).toHaveText(String(tempo));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.meta .t-done')).toContainText('Solved');
  await expect(page.locator('#ed .cm-content')).toContainText('containerPort: 8080');
  await expect(page.locator('.xpn')).toHaveText(eloOf(20));
  expect(errors).toEqual([]);
});

test('YAML syntax errors are reported with file and line; Your Second points there', async ({ page }) => {
  await open(page, 'first-pod');
  await typeInto(page, 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: x\n   labels: oops\n');
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('.checks li.fail').first()).toContainText('pod.yaml:');
  await expect(page.locator('#pilot')).toContainText('Your Second');
  await page.locator('[data-act=hint]').click();
  await page.locator('[data-act=hint]').click();
  await expect(page.locator('.pmsg')).toContainText('pod.yaml line');
});

test('revealing the solution halves Elo; an Engine eval keeps full Elo', async ({ page }) => {
  await open(page, 'probes');
  await page.getByRole('button', { name: 'Solution' }).click();
  await page.locator('#modal [data-x=yes]').click();
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('.win')).toContainText('half');
  await page.locator('#modal [data-close]').click();
  await page.goto(page.url().replace(/#.*/, '#resources-qos'));
  await page.getByRole('button', { name: 'Solution' }).click();
  await expect(page.locator('#modal')).toContainText('Engine eval');
  await page.locator('#modal [data-x=spy]').click();
  await page.getByRole('button', { name: 'Run checks' }).click();
  await expect(page.locator('.win')).toContainText('+20 Elo');
  await expect(page.locator('.win')).not.toContainText('half');
});

test('study lesson: wrong answers explain, right answers pass', async ({ page }) => {
  const l = byId['cluster'];
  const errors = await open(page, 'cluster');
  await expect(page.locator('.learn svg.dg')).toBeVisible();
  await answerAll(page, l, true);
  await expect(page.locator('.q.wrong')).toHaveCount(l.quiz.length);
  await answerAll(page, l);
  await expect(page.locator('#qnote')).toContainText('All correct');
  await expect(page.locator('.toast').first()).toContainText(`+${l.xp} Elo`);
  expect(errors).toEqual([]);
});

test('daily puzzle: picking a game lists real lessons; playing them fills the game and wins the prize', async ({ page }) => {
  await open(page, 'puzzle');
  await page.locator('[data-order=light]').click();
  await expect(page.locator('#today-game')).toContainText('0 of');
  const moves = page.locator('#today-game .movelist li');
  expect(await moves.count()).toBeGreaterThanOrEqual(2);
  await expect(moves.first()).toContainText(byId['why-kubernetes'].title);
  await page.locator('[data-x=next-move]').click();
  await expect(page.locator('.learn h1')).toHaveText(byId['why-kubernetes'].title);
  await expect(page.locator('.daily-chip')).toContainText('Blitz · 0/');
  await answerAll(page, byId['why-kubernetes']);
  await expect(page.locator('.daily-chip')).toContainText('Blitz · 15/');
  await expect(page.locator('#qnote')).toContainText('Next move');
  await page.locator('#modal [data-close]').click({ timeout: 3000 }).catch(() => {});
  await page.goto(page.url().replace(/#.*/, '#puzzle'));
  await expect(page.locator('#today-game')).toContainText('Solved today');
  for (const id of ['containers', 'images']) { // 45 Elo: above the Blitz target on any date (30-40)
    await page.goto(page.url().replace(/#.*/, `#${id}`));
    await answerAll(page, byId[id]);
    await page.locator('#modal [data-close]').click({ timeout: 3000 }).catch(() => {});
  }
  await page.goto(page.url().replace(/#.*/, '#puzzle'));
  await expect(page.locator('#today-game h2')).toContainText('Won');
  await page.goto(page.url().replace(/#.*/, '#home'));
  await expect(page.locator('.cards3 .card').first()).toContainText('Won');
});

test('trophy cabinet: open a prize, buy kit, start a time bonus', async ({ page }) => {
  await open(page, 'why-kubernetes');
  await answerAll(page, byId['why-kubernetes']);
  await page.locator('#modal [data-close]').click();
  await page.goto(page.url().replace(/#.*/, '#cabinet'));
  await expect(page.locator('.ranks li')).toHaveCount(7);
  await page.locator('[data-open]').first().click();
  await expect(page.locator('#loot')).toBeVisible({ timeout: 10000 });
  await page.locator('#loot [data-close]').click();
  await page.evaluate(() => window.__dojo.store.patchGame({ pearls: 200 }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-buy=tailwind]').click();
  await page.locator('[data-use=tailwind]').click();
  await expect(page.locator('.chip.bonus')).toContainText('Time bonus');
  await expect(page.locator('.flag.got')).toHaveCount(1);
});

test('incident lessons show time trouble; the boss is the endgame', async ({ page }) => {
  const errors = await open(page, 'incident-outage');
  await expect(page.locator('.trouble-banner')).toContainText('Endgame');
  await expect(page.locator('.trouble-banner svg')).toBeVisible();
  await page.goto(page.url().replace(/#.*/, '#incident-oom'));
  await expect(page.locator('.trouble-banner')).toContainText('Time trouble');
  expect(errors).toEqual([]);
});

test('master game: predictions lock, reveal and survive a reload; explaining unlocks the model answers', async ({ page }) => {
  const l = byId['memory-500mb'];
  const errors = await open(page, l.id);
  await expect(page.locator('.steps button')).toHaveCount(5);
  await expect(page.locator('#ed .cm-content')).not.toContainText('apiVersion'); // a blank board
  await expect(page.locator('[data-act=predict-show]')).toBeDisabled();
  for (let i = 0; i < l.predict.length; i++) await page.locator(`input[name=pred${i}][value="0"]`).check();
  await expect(page.locator('.predict .why')).toHaveCount(0); // no spoilers yet
  await page.locator('[data-act=predict-show]').click();
  await expect(page.locator('.predict .why')).toHaveCount(l.predict.length);
  await expect(page.locator('.predict .q.right')).toHaveCount(l.predict.filter((q) => q.answer === 0).length);
  await expect(page.locator('[data-act=explain-show]')).toBeDisabled();
  await page.locator('[data-act=talk]').click();
  await expect(page.locator('#talk')).toContainText(/2:00|1:5/);
  await page.locator('#explain').fill('Budget first, then bound every queue.');
  await page.locator('[data-act=explain-show]').click();
  await expect(page.locator('.answers article')).toHaveCount(2);
  await page.locator('[data-rub="0"]').check();
  await page.locator('[data-rub="2"]').check();
  await expect(page.locator('#score')).toHaveText(`2/${l.explain.rubric.length}`);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#explain')).toHaveValue('Budget first, then bound every queue.');
  await expect(page.locator('#score')).toHaveText(`2/${l.explain.rubric.length}`);
  await expect(page.locator('.predict .why')).toHaveCount(l.predict.length);
  expect(errors).toEqual([]);
});

test('scoresheet lists solved lessons and saved notes', async ({ page }) => {
  await open(page, 'pods');
  await page.locator('details.logbook summary').click();
  await page.locator('#note').fill('Pods share one IP; containers talk over localhost.');
  await page.waitForTimeout(900);
  await answerAll(page, byId['pods']);
  await page.goto(page.url().replace(/#.*/, '#scoresheet'));
  await expect(page.locator('.logs')).toContainText('share one IP');
  await expect(page.locator('.moves li')).toHaveCount(1);
});

test('export dialog contains progress JSON and import restores it', async ({ page }) => {
  await open(page, 'why-kubernetes');
  await answerAll(page, byId['why-kubernetes']);
  await page.locator('#modal [data-close]').click();
  await page.goto(page.url().replace(/#.*/, '#cabinet'));
  await page.getByRole('button', { name: 'Export / import progress' }).click();
  const json = await page.locator('#pjson').inputValue();
  expect(JSON.parse(json).lessons['why-kubernetes'].status).toBe('passed');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.xpn')).toHaveText(eloOf(0));
  await page.getByRole('button', { name: 'Export / import progress' }).click();
  await page.locator('#pjson').fill(json);
  await page.locator('[data-x=import]').click();
  await expect(page.locator('#pmsg')).toHaveText('Imported.');
  await expect(page.locator('.xpn')).toHaveText(eloOf(byId['why-kubernetes'].xp));
});

for (const l of LESSONS.filter((x) => !x.quiz)) {
  test(`lesson ${l.dir}: reference solution passes in the browser`, async ({ page }) => {
    const errors = await open(page, l.id);
    await expect(page.locator('.learn h1')).toHaveText(l.title);
    await fillSolution(page, l);
    await page.getByRole('button', { name: 'Run checks' }).click();
    await expect(page.locator('.win')).toContainText('Checkmate', { timeout: 15_000 });
    expect(errors).toEqual([]);
  });
}
for (const l of LESSONS.filter((x) => x.quiz)) {
  test(`study ${l.dir}: all-correct answers pass`, async ({ page }) => {
    const errors = await open(page, l.id);
    await answerAll(page, l);
    await expect(page.locator('#qnote')).toContainText('All correct');
    expect(errors).toEqual([]);
  });
}
