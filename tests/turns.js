// Random pages, one after the other, in a small stand-in for a browser's page:  node tests/turns.js [pages] [seed]
// After every turn the page must be what was described; whoever has a key must still be the same element; no more elements may move
// than have to; and the library must know exactly what's there. Events must reach whoever asked for them. As WebAssembly, and as
// JavaScript, where broken promises are named (JS=0 or WEB=0 leaves one out).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), { compiler, whole } = require('../build.js'), { page } = require('./dom.js'), S = compiler(), read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const N = +(process.argv[2] ?? 1500), SEED = +(process.argv[3] ?? 1), reactHost = vm.runInThisContext(`${read('host.js')}\nreactHost`);
const NAMES = [['div', 'div', {}], ['p', 'p', {}], ['span.big', 'span', { class: 'big' }], ['li', 'li', {}], ['b#one.big.red', 'b', { id: 'one', class: 'big red' }], ['input[type=text]', 'input', { type: 'text' }], ['td[data-x="a b"][hidden]', 'td', { 'data-x': 'a b', hidden: '' }]];
const TEXTS = ['', 'a', 'bc', 'hello', 'x & <y>', '4', '15'], ATTRS = ['title', 'href', '.on', '.off', 'style', 'value', 'checked', 'data-n'], KINDS = [1, 6], EVENT = { 1: 'click', 6: 'keydown' };
const PROGRAM = `import react
struct App { ui: react.UI, plan: [int], heard: [int], kept: [int] }
fn start() -> App { App { ui: react.ui(), plan: [], heard: [], kept: [] } }
fn say(a: inout App, plan: [int]) { a.plan = plan }
fn quiet(a: inout App) { a.heard = []; a.kept = [] }
fn rows(a: App) -> int { len(a.ui.words) }
fn table(a: App) -> [int] { a.ui.node }
fn view(a: inout App) {
  let names = [${NAMES.map((n) => JSON.stringify(n[0])).join(', ')}]; let texts = [${TEXTS.map((t) => JSON.stringify(t)).join(', ')}]; let attrs = [${ATTRS.map((t) => JSON.stringify(t)).join(', ')}]
  let ui = a.ui; let p = a.plan; var i = 0
  a.kept = []
  while i < len(p) {
    let what = p[i] or 0; let x = p[i + 1] or 0; let y = p[i + 2] or 0
    if what == 1 { if y != 0 { react.key(ui, y) }; react.open(ui, names[x] or "div"); i += 3 }
    else if what == 2 { react.close(ui); i += 1 }
    else if what == 3 { react.text(ui, texts[x] or ""); i += 2 }
    else if what == 4 { react.set(ui, attrs[x] or "", texts[y] or ""); i += 3 }
    else if what == 5 { if react.asks(ui, x) { push(a.heard, y) }; i += 3 }
    else { let s = react.state(ui, "n", x); push(a.kept, react.get(ui, s)); if react.asks(ui, 1) { react.let_be(ui, s, react.get(ui, s) + 1) }; i += 2 }
  }
}
`;
let seed = SEED; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, often = (p) => rnd(100) < p, pick = (a) => a[rnd(a.length)];
let ids = 0;
const element = (deep, keyed) => {
  const t = { name: rnd(NAMES.length), key: keyed ? 1 + rnd(14) : 0, attrs: [], asks: [], keeps: often(12) ? 10 * rnd(5) : -1, kids: [], id: ++ids };
  for (let a = 0; a < ATTRS.length; a++) if (often(14) && (t.name === 5 || a < 5 || a > 6)) t.attrs.push([a, rnd(TEXTS.length)]); if (often(30)) t.attrs.reverse();
  for (const k of KINDS) if (often(15)) t.asks.push(k); if (t.name !== 5) t.kids = kids(deep - 1); return t;
};
const kids = (deep) => { const all = [], keyed = often(50), n = deep <= 0 ? 0 : rnd(often(20) ? 14 : 6); for (let i = 0; i < n; i++) all.push(often(30) ? { text: rnd(TEXTS.length) } : element(deep, keyed && often(94))); return keyed && often(85) ? once(all) : all; };
const once = (all) => { const had = new Set(); return all.filter((t) => !t.key || (!had.has(t.key) && had.add(t.key))); };
const copy = (t) => (t.text !== undefined ? { ...t } : { ...t, attrs: t.attrs.map((a) => [...a]), asks: [...t.asks], kids: t.kids.map(copy) });
const all = (list, to = []) => { to.push(list); for (const t of list) if (t.kids) all(t.kids, to); return to; };
const change = (list) => {      // the next page: a few changes to this one
  if (often(3)) return kids(4); const next = list.map(copy);
  for (let n = rnd(often(20) ? 9 : 4); n > 0; n--) {
    const l = pick(all(next)), i = rnd(l.length + 1), t = l[i], keyed = l.some((x) => x.key);
    switch (rnd(12)) {
      case 0: l.splice(i, 1 + rnd(3)); break;
      case 1: case 2: { const more = often(70) ? 1 : 1 + rnd(5); for (let k = 0; k < more; k++) { const x = often(30) ? { text: rnd(TEXTS.length) } : element(2, keyed); if (!x.key || !l.some((y) => y.key === x.key) || often(5)) l.splice(i, 0, x); } break; }
      case 3: for (let k = l.length - 1; k > 0; k--) { const j = rnd(k + 1); [l[k], l[j]] = [l[j], l[k]]; } break;
      case 4: l.reverse(); break;
      case 5: if (l.length > 1) { const j = rnd(l.length), k = rnd(l.length); [l[k], l[j]] = [l[j], l[k]]; } break;
      case 6: if (l.length > 1) l.splice(rnd(l.length), 0, ...l.splice(rnd(l.length), 1)); break;
      case 7: case 8: if (t && t.kids) { if (often(50) && t.attrs.length) t.attrs.splice(rnd(t.attrs.length), 1); else { const a = rnd(ATTRS.length); if (t.name === 5 || a < 5 || a > 6) { const had = t.attrs.find((x) => x[0] === a); if (had) had[1] = rnd(TEXTS.length); else t.attrs.splice(rnd(t.attrs.length + 1), 0, [a, rnd(TEXTS.length)]); } } } break;
      case 9: l.length = 0; break;
      case 10: if (t && t.kids) t.asks = KINDS.filter(() => often(40)); break;
      default: for (const x of l) if (x.text !== undefined && often(50)) x.text = rnd(TEXTS.length);
    }
  }
  return next;
};
const planOf = (list, to = []) => {
  for (const t of list) {
    if (t.text !== undefined) { to.push(3, t.text); continue; }
    to.push(1, t.name, t.key); const early = t.id % 2; if (early) for (const k of t.asks) to.push(5, k, t.id); if (t.keeps >= 0) to.push(6, t.keeps); for (const [a, v] of t.attrs) to.push(4, a, v); planOf(t.kids, to); if (!early) for (const k of t.asks) to.push(5, k, t.id); to.push(2);
  }
  return to;
};
const wantOf = (t) => {
  if (t.text !== undefined) return JSON.stringify(TEXTS[t.text]);
  const [, tag, fixed] = NAMES[t.name], a = { ...fixed }, cls = (a.class || '').split(' ').filter(Boolean); const own = []; delete a.class;
  for (const [n, v] of t.attrs) { const k = ATTRS[n], s = TEXTS[v]; if (k === 'value') { if (s) own.push(`:value="${s}"`); } else if (k === 'checked') { if (s) own.push(':checked'); } else if (k[0] === '.') { if (!cls.includes(k.slice(1))) cls.push(k.slice(1)); } else a[k] = s; }
  if (cls.length) a.class = cls.sort().join(' ');
  return `<${tag}${Object.keys(a).sort().map((k) => ` ${k}=${JSON.stringify(a[k])}`).join('')}${own.sort().map((x) => ' ' + x).join('')}>[${t.kids.map(wantOf).join(' ')}]`;
};
const gotOf = (x) => {
  if (x.nodeType === 3) return JSON.stringify(x.nodeValue); const a = Object.fromEntries(x.attributes); if (a.class) a.class = a.class.split(' ').sort().join(' '); else delete a.class;
  const own = [...(x.typed ? [`:value="${x.typed}"`] : []), ...(x.checked ? [':checked'] : [])].sort();
  return `<${x.localName}${Object.keys(a).sort().map((k) => ` ${k}=${JSON.stringify(a[k])}`).join('')}${own.map((o) => ' ' + o).join('')}>[${x.kids.map(gotOf).join(' ')}]`;
};
const keysOf = (l) => JSON.stringify(l.map(function f(t) { return t.kids ? [t.key, ...t.kids.map(f)] : 't'; }));
// how many can stay where they are: the longest row of them that's still in order
const longest = (r) => { const ends = []; for (const x of r) { let i = 0; while (i < ends.length && ends[i] < x) i++; ends[i] = x; } return ends.length; };

// One page's life: turn by turn, with everything checked after each. Every step gives back what's wrong, or nothing.
class Life {
  constructor([, fns, lists]) {
    this.fns = fns; this.app = fns.start(); this.errors = []; Object.assign(this, page()); this.tree = []; this.html = []; this.most = this.moved = this.kept = 0;
    this.host = reactHost(this.root, { ...fns, react_ui_: (a) => lists(fns.react_ui_(a)) }, this.app, (m) => this.errors.push(m));
  }
  turn(tree) {
    const { fns, app, doc, root } = this, last = this.tree, before = this.html, plan = planOf(tree); fns.say(app, plan); doc.moves = doc.added = 0;
    try { this.host.turn(); } catch (e) { return `it stopped: ${e.message}`; }
    const got = root.kids.map(gotOf).join(' '), want = tree.map(wantOf).join(' '); if (want !== got) return `the page isn't what was described\n  ${got}\n  ${want}`;
    if (this.errors.length) return this.errors[0]; const shape = (x) => x.kids.map((k) => ({ x: k, kids: shape(k) })), html = shape(root);
    if (JSON.stringify(plan) === JSON.stringify(planOf(last)) && doc.moves + doc.added) return 'something moved though nothing changed';
    // whoever has a key, or stands where it stood, is still the same; and how many had to move
    let bad = ''; const names = (l) => JSON.stringify(l.map((w) => [w.name, w.key, w.text !== undefined])), same = (was, now, old, cur) => {
      let least = 0; const ranks = [], used = new Set();
      now.forEach((t, i) => {
        if (t.text !== undefined || !t.key) return; const j = was.findIndex((w, q) => w.key === t.key && w.name === t.name && !used.has(q)); if (j < 0) return; used.add(j); this.kept++;
        if (old[j].x !== cur[i].x) bad = `key ${t.key} got another element`; else { ranks.push(j); least += same(was[j].kids, t.kids, old[j].kids, cur[i].kids); }
      });
      if (was.length && names(was) === names(now)) now.forEach((t, i) => { if (old[i].x !== cur[i].x) bad = `number ${i} got another element though none was added, taken away or moved`; else if (!t.key && t.kids) least += same(was[i].kids, t.kids, old[i].kids, cur[i].kids); });
      return least + ranks.length - longest(ranks);
    };
    const least = same(last, tree, before, html), plain = (t) => !t.kids || (t.kids.every((k) => k.text === undefined && (k.key || t.kids.length < 2)) && t.kids.every(plain)); if (bad) return bad;
    if (doc.moves > least && plain({ kids: tree }) && plain({ kids: last })) return `${doc.moves} elements moved, ${least} would do`; this.moved += doc.moves; this.tree = tree; this.html = html;
    // the library's own rows say the same as the page
    const T = numbers(fns.table(app)); let live = 0; const look = (n, x) => {
      live++; if (T[8 * n + 6] & 2 && this.host.el[n] !== x) bad = `row ${n} stands for another element`; if (!!(T[8 * n + 6] & 1) !== (x.nodeType === 3)) bad = `row ${n} is of another kind`;
      let c = T[8 * n + 2]; for (const k of x.kids) { if (!c) { bad = `row ${n} has too few in it`; return; } if (T[8 * c + 1] !== n) bad = `row ${c} is in the wrong place`; look(c, k); c = T[8 * c + 3]; } if (c) bad = `row ${n} has too many in it`;
    };
    look(1, root); this.most = Math.max(this.most, live); if (!bad && Number(fns.rows(app)) > 3 * this.most + 600) bad = `${fns.rows(app)} rows for at most ${this.most} elements`; return bad;
  }
  // an event reaches whoever asked, from the outside to the inside, in the order of the program
  event(which, kind) {
    const { fns, app, doc, root, tree } = this, every = []; (function go(x) { every.push(x); x.kids.forEach(go); })(root); const x = every[which % every.length], on = new Set(); for (let y = x; y; y = y.parentNode) on.add(y);
    const heard = [], go = (list, nodes) => list.forEach((t, j) => { if (t.text !== undefined) return; const hit = on.has(nodes[j].x) && t.asks.includes(kind); if (hit && t.id % 2) heard.push(t.id); go(t.kids, nodes[j].kids); if (hit && !(t.id % 2)) heard.push(t.id); }); go(tree, this.html);
    fns.quiet(app); doc.moves = doc.added = 0; const was = root.kids.map(gotOf).join(' '); try { this.send(x, EVENT[kind], { key: 'a' }); } catch (e) { return `an event stopped it: ${e.message}`; }
    const says = numbers(app.heard).join(); if (says !== heard.join()) return `${EVENT[kind]} was heard by ${says || 'nobody'}, and should be by ${heard.join() || 'nobody'}`;
    return doc.moves + doc.added ? 'an event moved something' : root.kids.map(gotOf).join(' ') !== was ? 'an event changed the page' : '';
  }
}
const numbers = (l) => [...(l.read ? l.read() : l)].map(Number);
// The smallest two pages, one after the other, that still go wrong.
const smaller = (side, from, to) => {
  const wrong = (a, b) => { const l = new Life(side); return l.turn(a) || l.turn(b); }; if (!wrong(from, to)) return null; const pages = [from.map(copy), to.map(copy)];
  for (let again = true; again;) {
    again = false; for (const p of [0, 1]) {
      const tries = (list) => { for (let i = list.length - 1; i >= 0; i--) {
        const t = list[i], still = () => (wrong(...pages) ? (again = true) : false); list.splice(i, 1); if (still()) continue; list.splice(i, 0, t); if (!t.kids) continue;
        if (t.kids.length) { list.splice(i, 1, ...t.kids); if (still()) continue; list.splice(i, t.kids.length, t); }
        for (const [k, none] of [['attrs', []], ['asks', []], ['keeps', -1], ['key', 0], ['name', 0]]) { const had = t[k]; if (JSON.stringify(had) === JSON.stringify(none) || (k === 'name' && had === 5)) continue; t[k] = none; if (!still()) t[k] = had; }
        for (let a = t.attrs.length - 1; a >= 0; a--) { const [had] = t.attrs.splice(a, 1); if (!still()) t.attrs.splice(a, 0, had); } tries(t.kids);
      } }; tries(pages[p]);
    }
  }
  return pages;
};

(async () => {
  const src = whole(PROGRAM), modules = { react: read('react.spr') }, sides = [], errors = S.compile(src, { modules, wasm: false }).errors; if (errors.length) { console.log(errors.map((e) => S.report(src, e, 'app.spr', modules)).join('\n')); process.exit(1); }
  if (process.env.WEB !== '0') { const o = await S.open(src, { modules }); if (o.skipped && o.skipped.length) { console.log(o.skipped); process.exit(1); } sides.push(['WebAssembly', o.fns, (ui) => ui]); }
  if (process.env.JS !== '0') sides.push(['JavaScript', (await S.load(src, { wasm: false, modules })).fns, (ui) => ({ get todo() { return { length: ui.todo.length, view: () => BigInt64Array.from(ui.todo, BigInt) }; }, get say() { return { read: () => ui.say }; } })]);
  let turns = 0, events = 0, bad = 0, moved = 0, kept = 0;
  for (const side of sides) for (let g = 0; g < N / 20 && bad < 3; g++) {
    if (process.env.ONE && +process.env.ONE !== g) continue; seed = SEED + g * 7919 + 1; for (let i = 0; i < 4; i++) rnd(2); const life = new Life(side); let tree = kids(4), wrong = '';
    for (let i = 0; i < 20 && !wrong; i++) {
      const last = life.tree; if (i) tree = change(tree); wrong = life.turn(tree); turns++;
      for (let e = 0; e < 2 && !wrong; e++) { wrong = life.event(rnd(9999), pick(KINDS)); events++; }
      if (!wrong) continue; bad++; console.log(`WRONG (${side[0]}, ONE=${g}): ${wrong.slice(0, 600)}`); const p = smaller(side, last, tree); if (p) { const l = new Life(side); l.turn(p[0]); console.log(`from: ${p[0].map(wantOf).join(' ')}  keys ${keysOf(p[0])}\nto:   ${p[1].map(wantOf).join(' ')}  keys ${keysOf(p[1])}\n${l.turn(p[1])}\n${JSON.stringify(p.map((x) => planOf(x)))}`); }
    }
    moved += life.moved; kept += life.kept;
  }
  console.log(`turns: ${turns} pages, ${events} events, ${kept} elements with a key met again, ${moved} moved, ${bad} wrong`); process.exit(bad ? 1 : 0);
})();
