// Dev helper: screenshot every page on phone, laptop and tablet. node scripts/dev/screens.mjs [filter]
import { chromium, devices } from '@playwright/test';
const url = 'file://' + new URL('../../web/dist/index.html', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const DEV = { phone: devices['Pixel 7'], laptop: { viewport: { width: 1366, height: 768 } }, tablet: devices['iPad Mini'] };
const pages = [
  ['home', ''], ['board', 'board'], ['puzzle', 'puzzle'], ['cabinet', 'cabinet'], ['scoresheet', 'scoresheet'],
  ['concept', 'cluster'], ['code', 'replicasets', async (p, d) => { if (await p.locator('.panes').isVisible()) await p.click('.panes [data-pane=code]'); await p.click('[data-act=run]'); }],
  ['trouble', 'incident-outage'], ['helm', 'templating', async (p, d) => { if (await p.locator('.panes').isVisible()) await p.click('.panes [data-pane=code]'); await p.click('[data-act=run]'); await p.click('[data-otab=helm]'); }],
];
const only = process.argv[2];
const report = [];
for (const [dev, opts] of Object.entries(DEV)) for (const [name, hash, act] of pages) {
  if (only && !`${dev}-${name}`.includes(only)) continue;
  const ctx = await b.newContext({ ...opts, colorScheme: process.env.THEME || 'light' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await p.goto(url + (hash ? '#' + hash : ''), { waitUntil: 'domcontentloaded' });
  if (act) await act(p, dev);
  await p.waitForTimeout(1800);
  const m = await p.evaluate(() => {
    const W = window.innerWidth;
    const over = document.documentElement.scrollWidth - W;
    const offenders = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('.cm-editor,.term,pre,.otabs,.files,table,.w-labels,canvas,#drawer'); }).slice(0, 4).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`);
    const small = [...document.querySelectorAll('button, a.btn, #nav a, .panes button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 36) && getComputedStyle(e).visibility !== 'hidden'; }).length;
    return { over, offenders, small };
  });
  await p.screenshot({ path: `/tmp/s-${dev}-${name}${process.env.THEME ? '-' + process.env.THEME : ''}.png` });
  report.push(`${dev.padEnd(6)} ${name.padEnd(8)} overflow=${m.over}px small-targets=${m.small} ${m.offenders.join(' ')} ${errs.slice(0, 1).join('')}`);
  await ctx.close();
}
console.log(report.join('\n'));
await b.close();
