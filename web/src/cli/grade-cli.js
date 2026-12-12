// Offline grader: node tools/grade.mjs <lesson-dir|lesson-id> <path-to-files> [--verbose]
import fs from 'node:fs';
import path from 'node:path';
import { LESSONS } from '../content/generated.js';
import { grade } from '../engine/grade.js';

const [, , which, dir, ...flags] = process.argv;
if (!which || !dir) {
  console.log('usage: node tools/grade.mjs <lesson> <dir> [--verbose]\n\nlessons:\n' + LESSONS.map((l) => `  ${l.dir}`).join('\n'));
  process.exit(2);
}
const lesson = LESSONS.find((l) => l.dir === which || l.id === which || l.dir.startsWith(which + '-'));
if (!lesson) { console.error(`unknown lesson ${which}`); process.exit(2); }
if (lesson.type === 'quiz') { console.log('This lesson is a quiz — take it in the web app.'); process.exit(0); }
const files = {};
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!['.terraform', 'node_modules'].includes(e.name)) walk(p); }
    else if (!/\.lock\.hcl$|tfstate/.test(e.name)) files[path.relative(dir, p).split(path.sep).join('/')] = fs.readFileSync(p, 'utf8');
  }
};
walk(dir);
const r = await grade(lesson, files);
const tty = process.stdout.isTTY;
const c = (code, s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s);
console.log(c('1', `${lesson.title}`) + `  (${lesson.dir})\n`);
for (const x of r.results) {
  console.log(`${x.pass ? c('32', '✓') : c('31', '✗')} ${x.msg.replace(/`/g, '')}`);
  if (!x.pass && x.detail) console.log(c('31', '    ' + x.detail.split('\n').join('\n    ')));
  if (!x.pass && x.hint) console.log(c('2', '    hint: ' + x.hint.replace(/`/g, '')));
}
if (flags.includes('--verbose')) for (const [k, v] of Object.entries(r.outputs)) console.log(`\n${c('1', `── simulated ${k} ──`)}\n${v}`);
const n = r.results.filter((x) => !x.pass).length;
console.log(`\n${r.passed ? c('32', 'All checks pass.') : c('31', `${n} check(s) failing.`)}${r.passed && lesson.local ? ` Next: make apply L=${lesson.dir} && make verify L=${lesson.dir}` : ''}`);
process.exit(r.passed ? 0 : 1);
