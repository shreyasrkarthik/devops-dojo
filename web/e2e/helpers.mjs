import { expect } from '@playwright/test';
export const url = (hash = '') => 'file://' + new URL('../dist/index.html', import.meta.url).pathname + (hash ? `#${hash}` : '');

export async function open(page, hash) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|net::ERR/.test(m.text())) errors.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto(url(hash), { waitUntil: 'domcontentloaded' });
  return errors;
}

/** Replace the content of the currently shown editor file like a user would. */
export async function typeInto(page, text) {
  const ed = page.locator('#ed .cm-content');
  await ed.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await page.evaluate((t) => {
    // insertText is how paste behaves; CodeMirror receives a normal input transaction
    document.execCommand('insertText', false, t);
  }, text);
}

export async function fillSolution(page, lesson) {
  for (const [name, text] of Object.entries(lesson.solution)) {
    await page.locator(`.files button[data-file="${name}"]`).click();
    await typeInto(page, text);
    await expect.poll(() => page.evaluate(() => document.querySelector('#ed .cm-content').innerText.length)).toBeGreaterThan(0);
  }
}
