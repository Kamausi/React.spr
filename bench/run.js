#!/usr/bin/env node
// Times the usual kinds of work with a table of rows in several libraries, in Chromium:  node bench/run.js [rounds] [kind,kind] [library,library]
//   UI=folder: where node_modules with react, react-dom, preact, solid-js, babel-preset-solid, @babel/core, svelte, vue and esbuild is
// What's timed: from the click until the library is done with the page (its own work and the browser's for making and changing
// elements), and until the browser has laid the page out as well. Painting isn't in it: it's the same for all of them.
'use strict';
const path = require('path'), fs = require('fs'), zlib = require('zlib'), { chromium } = require('playwright');
const UI = process.env.UI || path.join(__dirname, '..'), need = (m) => require(require.resolve(m, { paths: [path.resolve(UI)] })), at = (f) => path.join(__dirname, f), { build: page } = require('../build.js');
const NAMES = { sprout: 'React.spr', react: 'React', preact: 'Preact', vue: 'Vue', svelte: 'Svelte', solid: 'Solid', plain: 'by hand' };
const KINDS = {
  make: ['make 1,000 rows', [], '#run'], replace: ['replace 1,000 rows', ['#run'], '#run'], tenth: ['change every 10th of 1,000', ['#run'], '#update'], choose: ['mark one of 1,000', ['#run'], 'tr:nth-child(5) td:nth-child(2) a'],
  swap: ['swap two of 1,000', ['#run'], '#swaprows'], remove: ['remove one of 1,000', ['#run'], 'tr:nth-child(5) td:nth-child(3) a'], many: ['make 10,000 rows', [], '#runlots'], append: ['1,000 more after 10,000', ['#runlots'], '#add'], clear: ['clear 1,000 rows', ['#run'], '#clear'],
};
const esbuild = () => need('esbuild'), shell = (js) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Rows</title></head><body><div id="page"></div><script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`;
const bundle = async (entry, plugins = [], jsx = {}) => (await esbuild().build({ entryPoints: [at(entry)], bundle: true, minify: true, format: 'esm', write: false, nodePaths: [path.join(path.resolve(UI), 'node_modules')], define: { 'process.env.NODE_ENV': '"production"', __VUE_OPTIONS_API__: 'false', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false' }, conditions: ['browser', 'production'], plugins, ...jsx })).outputFiles[0].text;
const plugin = (name, filter, f) => ({ name, setup(b) { b.onLoad({ filter }, async (a) => ({ contents: await f(fs.readFileSync(a.path, 'utf8'), a.path), loader: 'js' })); } });
const MAKE = {
  sprout: () => page(fs.readFileSync(at('rows.spr'), 'utf8'), { name: 'rows.spr', page: `<!DOCTYPE html><html><head><meta charset="utf-8"><title>/*TITLE*/</title></head><body><div id="page"></div><script type="module">/*PROGRAM*/\n/*HOST*/\nconst program = await openApp(), page = reactHost(document.getElementById('page'), program, program.fns.start(), (m) => console.error(m)); window.page = page; page.turn();</script></body></html>` }),
  react: async () => shell(await bundle('react.jsx', [], { jsx: 'automatic' })),
  preact: async () => shell(await bundle('preact.jsx', [], { jsx: 'automatic', jsxImportSource: 'preact' })),
  solid: async () => shell(await bundle('solid.jsx', [plugin('solid', /\.jsx$/, async (s, f) => (await need('@babel/core').transformAsync(s, { presets: [[require.resolve('babel-preset-solid', { paths: [path.resolve(UI)] })]], filename: f, babelrc: false, configFile: false })).code)])),
  svelte: async () => { const c = await import('file://' + path.join(path.resolve(UI), 'node_modules/svelte/src/compiler/index.js')); return shell(await bundle('svelte.js', [plugin('svelte', /\.svelte$/, (s, f) => c.compile(s, { filename: f, generate: 'client', dev: false }).js.code)])); },
  vue: async () => shell(await bundle('vue.js', [{ name: 'vue', setup(b) { b.onResolve({ filter: /vue\.template\.js$/ }, () => ({ path: at('vue.template.html'), namespace: 'tpl' })); b.onLoad({ filter: /.*/, namespace: 'tpl' }, () => ({ contents: need('@vue/compiler-dom').compile(fs.readFileSync(at('vue.template.html'), 'utf8').trim(), { mode: 'module', prefixIdentifiers: true, hoistStatic: true, cacheHandlers: true }).code, loader: 'js', resolveDir: __dirname })); } }])),
  plain: async () => shell(await bundle('plain.js')),
};
// Opens a page in such a way that its clock shows steps of 0.005 ms, and not only of 0.1.
const open = async (p, html) => { const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }; await p.route('http://localhost/**', (r) => r.fulfill({ contentType: 'text/html', headers, body: html })); await p.goto('http://localhost/'); await p.waitForSelector('#swaprows'); };
module.exports = { MAKE, NAMES, KINDS, open };

if (require.main === module) (async () => {
  const [rounds = '3', kinds = '', libs = ''] = process.argv.slice(2), K = kinds ? kinds.split(',') : Object.keys(KINDS), L = libs ? libs.split(',') : Object.keys(NAMES), T = {}, size = {};
  const b = await chromium.launch(), pages = {};
  for (const l of L) {
    const html = await MAKE[l](); size[l] = [Buffer.byteLength(html), zlib.gzipSync(html, { level: 9 }).length];
    const p = pages[l] = await (await b.newContext({ viewport: { width: 1200, height: 800 } })).newPage();      // (a process of its own, so that nobody has to clear away what another one has left behind)
    p.on('pageerror', (e) => console.log(l, 'ERROR', e.message)); p.on('console', (m) => console.log(l, 'says', m.text())); await open(p, html);
  }
  const want = {};
  for (let r = 0; r < +rounds; r++) for (const k of K) for (const l of r % 2 ? [...L].reverse() : L) {
    const p = pages[l]; await p.bringToFront();
    const [, before, what] = KINDS[k], n = k === 'many' || k === 'append' ? 3 : 8;
    const res = await p.evaluate(async ([before, what, n]) => {
      const ch = new MessageChannel(), wait = () => new Promise((r) => { ch.port1.onmessage = r; ch.port2.postMessage(0); }), rest = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))), all = [];
      for (let i = 0; i < n; i++) {
        document.querySelector('#clear').click(); await wait(); for (const b of before) { document.querySelector(b).click(); await wait(); } await rest(); await rest();
        const x = document.querySelector(what), t0 = performance.now(); x.click(); for (let j = 0; j < 30; j++) await 0; const t1 = performance.now(); document.body.offsetHeight; const t2 = performance.now(); all.push([t1 - t0, t2 - t0]);
      }
      const tb = document.querySelector('tbody'), rows = [...tb.children];
      return { all, says: [rows.length, rows.filter((r) => r.className === 'danger').length, rows.filter((r) => r.textContent.endsWith('!!!')).length, rows.slice(0, 7).map((r) => Number(r.firstChild.textContent) - Number(rows[0].firstChild.textContent)).join(' '), rows[0] ? rows[0].outerHTML.replace(/ class=""/g, '').replace(/<!--.*?-->/g, '').replace(/>[^<]+</g, '><').replace(/<(\w+) ([^>]+)>/g, (m, t, a) => `<${t} ${a.match(/[\w-]+="[^"]*"/g).sort().join(' ')}>`) : ''].join(' | ') };
    }, [before, what, n]);
    (T[k + ' ' + l] ||= []).push(...res.all); if (want[k] === undefined) want[k] = res.says; else if (want[k] !== res.says) console.log(`${k}: ${l} shows something else:\n  ${res.says}\n  ${want[k]}`);
  }
  await b.close();
  const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1], f2 = (x) => (x < 9.95 ? x.toFixed(2) : x.toFixed(1));
  for (const [i, title] of [[0, 'the library and its changes to the page'], [1, 'until the page is laid out']]) {
    console.log(`\nMilliseconds, middle of ${+rounds * 8}: ${title}\n\n| | ${L.map((l) => NAMES[l]).join(' | ')} |\n|---|${L.map(() => '---:|').join('')}`); const mean = L.map(() => 0);
    for (const k of K) { const xs = L.map((l) => mid(T[k + ' ' + l].map((t) => t[i]))), low = Math.min(...xs.filter((x, j) => L[j] !== 'plain')); xs.forEach((x, j) => { mean[j] += Math.log(x) / K.length; }); console.log(`| ${KINDS[k][0]} | ${xs.map((x, j) => (f2(x) === f2(low) && L[j] !== 'plain' ? `**${f2(x)}**` : f2(x))).join(' | ')} |`); }
    console.log(`| all of them (geometric mean) | ${mean.map((m) => f2(Math.exp(m))).join(' | ')} |`);
  }
  console.log(`\nThe page, KB / zipped: ${L.map((l) => `${NAMES[l]} ${(size[l][0] / 1000).toFixed(0)} / ${(size[l][1] / 1000).toFixed(0)}`).join(', ')}`)
})();
