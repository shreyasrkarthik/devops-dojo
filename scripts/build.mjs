#!/usr/bin/env node
// Builds the web app: one self-contained web/dist/index.html (code + styles) plus the
// rendered images in web/dist/img/ (works from file://, GitHub Pages, or as a Claude artifact).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [path.join(root, 'scripts/gen-content.mjs')], { stdio: 'inherit' });

const out = await esbuild.build({
  entryPoints: [path.join(root, 'web/src/app/main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020', 'chrome100', 'safari15', 'firefox100'],
  write: false,
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const css = fs.readFileSync(path.join(root, 'web/src/app/styles.css'), 'utf8');
const tpl = fs.readFileSync(path.join(root, 'web/index.html'), 'utf8');
const html = tpl.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
fs.mkdirSync(path.join(root, 'web/dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'web/dist/index.html'), html);
// rendered images (made by scripts/render/render_all.sh)
const imgDir = path.join(root, 'web/dist/img');
fs.rmSync(imgDir, { recursive: true, force: true });
fs.mkdirSync(imgDir, { recursive: true });
let imgBytes = 0;
for (const f of fs.readdirSync(path.join(root, 'web/assets')).filter((n) => n.endsWith('.webp'))) {
  fs.copyFileSync(path.join(root, 'web/assets', f), path.join(imgDir, f));
  imgBytes += fs.statSync(path.join(imgDir, f)).size;
}
console.log(`web/dist/img/        ${(imgBytes / 1024).toFixed(0)} KiB`);
console.log(`web/dist/index.html  ${(html.length / 1024).toFixed(0)} KiB`);
