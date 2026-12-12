// Dev helper: screenshot key screens. node scripts/dev/screens.mjs
import { chromium, devices } from '@playwright/test';
const url = 'file://' + new URL('../../web/dist/index.html', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const shots = [
  ['home', '', {}], ['chart', 'chart', {}], ['lesson-concept', 'cluster', {}],
  ['lesson-code', 'replicasets', {}, async (p) => { await p.click('[data-act=run]'); await p.waitForTimeout(400); await p.click('[data-act=hint]'); }],
  ['storm', 'incident-outage', {}], ['hold', 'hold', {}], ['orders', 'orders', {}],
  ['mobile-home', '', devices['Pixel 7']], ['mobile-lesson', 'nodes', devices['Pixel 7']],
  ['mobile-code', 'replicasets', devices['Pixel 7'], async (p) => { await p.click('.panes [data-pane=code]'); }],
  ['laptop-lesson', 'replicasets', { viewport: { width: 1280, height: 720 } }, async (p) => { await p.click('[data-act=run]'); }],
  ['laptop-home', '', { viewport: { width: 1280, height: 720 } }],
];
for (const [name, hash, opts, act] of shots) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await p.goto(url + (hash ? '#' + hash : ''), { waitUntil: 'domcontentloaded' });
  if (act) await act(p);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `/tmp/s-${name}.png` });
  console.log(name, errs.slice(0, 2).join(' | ') || 'ok');
  await ctx.close();
}
await b.close();
