#!/usr/bin/env node
// Builds the whole web app into ONE self-contained file: web/dist/index.html
// (all artwork is inline SVG; works from file://, GitHub Pages, or as a Claude artifact).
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
console.log(`web/dist/index.html  ${(html.length / 1024).toFixed(0)} KiB`);
