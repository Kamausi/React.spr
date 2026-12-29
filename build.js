#!/usr/bin/env node
// Makes one HTML file of an app:  node build.js app.spr [page.html]
// The app has `fn start() -> App`, where App is a struct of its own with a `ui: react.UI` in it (or just `fn start() -> react.UI`),
// and `fn view(a: inout App)`, which describes the page. Needs Sprout's compiler: in a folder next to this one, or wherever SPROUT says.
'use strict';
const fs = require('fs'), path = require('path');
function compiler() {
  const tried = [process.env.SPROUT, path.join(__dirname, '..', 'Sprout'), path.join(__dirname, '..', 'sprout'), path.join(__dirname, 'node_modules', 'sprout')].filter(Boolean);
  for (const d of tried) if (fs.existsSync(path.join(d, 'src', 'load.js'))) return require(path.join(path.resolve(d), 'src', 'load.js'));
  throw new Error(`Sprout isn't here. Get it next to this folder:\n  git clone https://github.com/Kamausi/Sprout ${path.join(__dirname, '..', 'Sprout')}\nor say where it is: SPROUT=/some/folder node build.js ...`);
}
const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');

// The app with the few functions that the page calls written under it, so that line numbers stay right.
function whole(src, name = 'app.spr') {
  const start = /^fn start\(\)\s*->\s*([\w.]+)/m.exec(src); if (!start) throw new Error(`${name} needs a function \`fn start() -> App\` that makes what the app has to begin with`);
  const type = start[1], own = type !== 'react.UI', view = /^fn view\(\s*(\w+)\s*:\s*(inout\s+)?([\w.]+)\s*\)/m.exec(src);
  if (!view || view[3] !== type) throw new Error(`${name} needs a function that describes the page: \`fn view(${own ? `a: inout ${type}` : 'ui: react.UI'})\``);
  let field = '';
  if (own) {
    const body = new RegExp(`^struct ${type.replace(/^.*\./, '')}\\s*\\{([^}]*)\\}`, 'm').exec(src), f = body && /(\w+)\s*:\s*react\.UI\b/.exec(body[1].replace(/#.*/g, ''));
    if (!f) throw new Error(`${name}: ${type} needs a field for the page: \`ui: react.UI\``); field = '.' + f[1];
  }
  const io = view[2] ? 'inout ' : '', call = `view(${view[2] ? '&' : ''}a)`;
  return `${src}
fn react_ui_(a: ${type}) -> react.UI { a${field} }
fn react_turn_(a: ${io}${type}) -> int { react.begin(a${field}, 0); ${call}; react.finish(a${field}); react.after(a${field}) }
fn react_event_(a: ${io}${type}, kind: int, path: [int], typed: str, numbers: [float]) -> int {
  if !react.event(a${field}, kind, path, typed, numbers) { return 0 }
  ${call}; react.finish(a${field}); react.after(a${field})
}
fn react_time_(a: ${type}, dt: float) { react.tick(a${field}, dt) }
fn react_clean_(a: ${type}) { react.clean(a${field}) }
`;
}
// The page's own code without its notes and indentation.
const hostText = () => read('host.js').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//')).map((l) => l.replace(/ {2,}\/\/ .*$/, '')).join('\n');
function build(src, { name = 'app.spr', title = 'React.spr', S = compiler(), modules = {}, readFile, page = read('page.html') } = {}) {
  const all = { react: read('react.spr'), ...modules }, code = whole(src, name), w = S.webModule(code, { modules: all, name, readFile });
  if (w.errors && w.errors.length) throw new Error(w.errors.map((e) => S.report(code, e, name, all)).join('\n\n'));
  const lost = (w.skipped || []).filter((s) => /^(?:start|view|react_\w+_)$/.test(s.name));
  if (lost.length) throw new Error(lost.map((s) => `${name}: ${s.name} (line ${s.line}) can't be made into WebAssembly: ${s.reason}`).join('\n'));
  const program = w.text.replace('export default function open(', 'function openApp('), safe = (s) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'), plain = (s) => s.replace(/[&<"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '"': '&quot;' })[c]);
  return page.replace('/*TITLE*/', () => plain(title)).replace('/*PROGRAM*/', () => safe(program)).replace('/*HOST*/', () => safe(hostText()));
}
module.exports = { build, page: build, whole, compiler, hostText };      // (`page` is what `sprout dev` and `sprout build` ask for: see sprout.json)

if (require.main === module) {
  const [file, out] = process.argv.slice(2);
  if (!file) { console.error('node build.js app.spr [page.html]'); process.exit(1); }
  try {
    const dir = path.dirname(path.resolve(file)), base = path.basename(file).replace(/\.spr?$/, ''), modules = {};
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.spr') && f !== path.basename(file) && f !== 'react.spr') modules[f.slice(0, -4)] = fs.readFileSync(path.join(dir, f), 'utf8');
    const readFile = (f) => { try { return new Uint8Array(fs.readFileSync(path.resolve(dir, f))); } catch { return null; } };
    const to = out || base + '.html', html = build(fs.readFileSync(file, 'utf8'), { name: path.basename(file), title: base, modules, readFile });
    fs.writeFileSync(to, html); console.log(`built ${to} (${Math.round(Buffer.byteLength(html) / 1000)} KB)`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
