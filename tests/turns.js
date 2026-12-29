// Random pages, one after the other, in a small stand-in for a browser's page:  node tests/turns.js [pages] [seed]
// After every turn the page must be what was described; whoever has a key must still be the same element; no more elements may move
// than have to; the library must know exactly what's there; and what an element keeps stays with it. Events must reach whoever
// asked for them, also when the program describes another page while it answers. What hasn't changed must be skipped (`row`,
// `changed`), and nothing else. As WebAssembly, and as JavaScript, where broken promises are named (JS=0 or WEB=0 leaves one out).
// TABLE=1: children in another order are looked up in a table right away, as otherwise only in long lists.  TIDY=1: the lists are
// cleaned up in every turn, otherwise only now and then between two of them.  LONG=1: long lists.  QUICK=1: stops at the first mistake, and doesn't look for a smaller page that shows it
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), { compiler, whole } = require('../build.js'), { page } = require('./dom.js'), S = compiler(), read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const N = +(process.argv[2] ?? 1500), SEED = +(process.argv[3] ?? 1), reactHost = vm.runInThisContext(`${read('host.js')}\nreactHost`);
const NAMES = [['div', 'div', {}], ['p', 'p', {}], ['span.big', 'span', { class: 'big' }], ['li', 'li', {}], ['b#one.big.red', 'b', { id: 'one', class: 'big red' }], ['input[type=text]', 'input', { type: 'text' }], ['td[data-x="a b"][hidden]', 'td', { 'data-x': 'a b', hidden: '' }]];
const TEXTS = ['', 'a', 'bc', 'hello', 'x & <y>', '4', '15', 'p', 'div'], ATTRS = ['title', 'href', '.on', '.off', 'style', 'value', 'checked', 'data-n'], KINDS = [1, 6], EVENT = { 1: 'click', 6: 'keydown' };
const PROGRAM = `import react
struct App { ui: react.UI, plan: [int], next: [int], heard: [int], kept: [int], skipped: [int] }
fn start() -> App { App { ui: react.ui(), plan: [], next: [], heard: [], kept: [], skipped: [] } }
fn say(a: inout App, plan: [int]) { a.plan = plan }
fn later(a: inout App, plan: [int]) { a.next = plan }
fn quiet(a: inout App) { a.heard = []; a.kept = []; a.skipped = [] }
fn rows(a: App) -> int { len(a.ui.words) }
fn table(a: App) -> [int] { let t: [int] = []; for x in a.ui.node { push(t, x.bits); push(t, x.next); push(t, x.down) }; t }
fn around(a: App) -> [int] { a.ui.up }
fn notes(a: App) -> [int] { let all: [int] = []; for x in a.ui.node { var k = 0; var m = x.marks; while m != 0 { k += 1; if let y = a.ui.mark[m] { m = y.next } else { m = 0 } }; push(all, k) }; all }
fn view(a: inout App) {
  let names = [${NAMES.map((n) => JSON.stringify(n[0])).join(', ')}]; let texts = [${TEXTS.map((t) => JSON.stringify(t)).join(', ')}]; let attrs = [${ATTRS.map((t) => JSON.stringify(t)).join(', ')}]
  let ui = a.ui; push(a.kept, 0 - 1); push(a.skipped, 0 - 1); if len(a.next) > 0 && react.asks(ui, 1) { a.plan = a.next; a.next = [] }
  let p = a.plan; var i = 0
  while i < len(p) {
    let what = p[i] or 0; let x = p[i + 1] or 0; let y = p[i + 2] or 0; let z = p[i + 3] or 0
    if what == 1 { if y != 0 { react.key(ui, y) }; react.open(ui, names[x] or "div"); i += 3 }
    else if what == 2 { react.close(ui); i += 1 }
    else if what == 3 { react.text(ui, texts[x] or ""); i += 2 }
    else if what == 4 { react.set(ui, attrs[x] or "", texts[y] or ""); i += 3 }
    else if what == 5 { if react.asks(ui, x) { push(a.heard, y) }; i += 3 }
    else if what == 11 { react.key(ui, x); i += 2 }      # (a key, and nothing that it could be for)
    else if what == 6 {      # x: what it starts with. Below 100 it counts clicks, below 200 all that's answered, and from 200 on it goes on by itself up to the next number that ends in 2 or 7
      let s = react.state(ui, "title", x); let v = react.get(ui, s); let answers = (ui.now[2] or 0) != 0; push(a.kept, y); push(a.kept, v); i += 3
      if x < 100 { if react.asks(ui, 1) { react.let_be(ui, s, v + 1) } } else if x < 200 { if answers { react.let_be(ui, s, v + 1) } } else if !answers && v % 5 < 2 { react.let_be(ui, s, v + 1) }
    }
    else if what == 7 { if y != 0 { react.key(ui, y) }; react.put(ui, names[x] or "div", texts[z] or ""); i += 4 }
    else if what == 8 { if y != 0 { react.key(ui, y) }; react.empty(ui, names[x] or "div"); i += 3 }
    else if what == 9 { if react.row(ui, names[x] or "div", y, texts[z] or "", p[i + 4] or 0) { i += 7 } else { push(a.skipped, p[i + 6] or 0); i += 7 + (p[i + 5] or 0) + 1 } }
    else { if react.changed(ui, texts[x] or "", y) { i += 5 } else { push(a.skipped, p[i + 4] or 0); i += 5 + z } }
  }
}
`;
const LONG = process.env.LONG === '1'; let seed = SEED; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, often = (p) => rnd(100) < p, pick = (a) => a[rnd(a.length)];
let ids = 0, keeping = true; const keep = () => 10 * rnd(5) + (often(70) ? 0 : often(50) ? 100 : 200);
const bare = (name) => ({ name, key: 0, way: 1, words: 0, attrs: [], asks: [], keeps: -1, kids: [], id: ++ids });
const element = (deep, keyed) => {
  const t = { name: rnd(NAMES.length), key: keyed ? 1 + rnd(LONG ? 400 : 14) : 0, way: often(35) ? 1 + rnd(3) : 0, words: rnd(TEXTS.length), attrs: [], asks: [], keeps: keeping && often(12) ? keep() : -1, kids: [], id: ++ids };
  for (let a = 0; a < ATTRS.length; a++) if (often(14) && (t.name === 5 || a < 5 || a > 6)) t.attrs.push([a, rnd(TEXTS.length)]); if (often(30)) t.attrs.reverse();
  for (const k of KINDS) if (often(15)) t.asks.push(k); if (t.name !== 5) t.kids = kids(deep - 1);
  if (often(30) && t.name !== 5) Object.assign(t, { name: rnd(3), way: 1, attrs: [], asks: [], keeps: -1, kids: often(65) ? [{ text: rnd(TEXTS.length) }] : often(50) ? [bare(rnd(2))] : [] }); return t;      // (many small ones, because those have a short way of their own)
};
const kids = (deep) => { const all = [], long = LONG && deep > 2 && often(60), keyed = long || often(50), rows = keyed && often(50), alike = keyed && often(12), n = deep <= 0 ? 0 : long ? 30 + rnd(60) : rnd(often(20) ? 14 : 6); for (let i = 0; i < n; i++) all.push(!rows && often(long ? 4 : 30) ? { text: rnd(TEXTS.length) } : i && all[i - 1].kids && often(alike ? 95 : 45) ? twin(all[i - 1], keyed, alike) : element(long ? 2 : deep, rows || (keyed && often(94)))); return keyed && often(85) ? once(all) : all; };
// one like t, as rows of a list are, but not quite, or just like it
const twin = (t, keyed, alike = often(15)) => { const just = alike, go = (x) => {
  if (!x.kids) { if (!just && often(40)) x.text = rnd(TEXTS.length); return; } x.id = ++ids; if (just) { x.asks = []; x.keeps = -1; x.kids.forEach(go); return; } if (x.keeps >= 0) { if (often(50)) x.keeps = keep(); } else if (keeping && often(3)) x.keeps = keep();
  for (const a of x.attrs) if (often(25)) a[1] = rnd(TEXTS.length); if (often(8) && x.attrs.length) x.attrs.splice(rnd(x.attrs.length), 1); if (often(15)) x.words = rnd(TEXTS.length); if (often(8)) x.kids.splice(rnd(x.kids.length + 1), rnd(3)); if (often(6) && x.name !== 5) x.kids.splice(rnd(x.kids.length + 1), 0, often(50) ? { text: rnd(TEXTS.length) } : element(0, false)); x.kids.forEach(go);
}; const x = copy(t); go(x); x.key = keyed && (alike || often(94)) ? 1 + rnd(LONG ? 400 : 14) : 0; if (alike) x.way = 2; return x; };
const once = (all) => { const had = new Set(); return all.filter((t) => !t.key || (!had.has(t.key) && had.add(t.key))); };
const copy = (t) => (t.text !== undefined ? { ...t } : { ...t, attrs: t.attrs.map((a) => [...a]), asks: [...t.asks], kids: t.kids.map(copy) });
const all = (list, to = []) => { to.push(list); for (const t of list) if (t.kids && t.name !== 5) all(t.kids, to); return to; };
// another order: all mixed up, backwards, two change places, one goes elsewhere, or a few that stand together do, up to three times
const reorder = (l) => {
  switch (rnd(8)) {
    case 0: for (let k = l.length - 1; k > 0; k--) { const j = rnd(k + 1); [l[k], l[j]] = [l[j], l[k]]; } break;
    case 1: l.reverse(); break;
    case 2: { const j = rnd(l.length), k = rnd(l.length); [l[k], l[j]] = [l[j], l[k]]; break; }
    case 3: l.splice(rnd(l.length), 0, ...l.splice(rnd(l.length), 1)); break;
    case 4: { const parts = []; while (l.length) parts.push(l.splice(0, 1 + rnd(often(50) ? 3 : 9))); while (parts.length) l.push(...parts.splice(rnd(parts.length), 1)[0]); break; }      // (short and long pieces, mixed up)
    default: for (let n = 1 + rnd(3); n > 0; n--) { const run = l.splice(rnd(l.length), 1 + rnd(Math.max(1, l.length >> 1))); l.splice(rnd(l.length + 1), 0, ...run); }
  }
};
const change = (list) => {      // the next page: a few changes to this one
  if (often(3)) return kids(4); const next = list.map(copy), usable = (t, a) => t.name === 5 || a < 5 || a > 6;
  for (let n = often(10) ? 0 : 1 + rnd(often(20) ? 9 : 4); n > 0; n--) {
    const lists = all(next), l = often(40) ? lists.reduce((a, b) => (b.length > a.length ? b : a)) : pick(lists), i = rnd(l.length + 1), t = l[i], keyed = l.some((x) => x.key), every = lists.flat().filter((x) => x.kids), one = every.length ? pick(every) : null;
    switch (rnd(20)) {
      case 0: l.splice(i, 1 + rnd(3)); break;
      case 1: case 2: { const more = often(70) ? 1 : 1 + rnd(5); for (let k = 0; k < more; k++) { const x = often(30) ? { text: rnd(TEXTS.length) } : often(40) && l[i] && l[i].kids ? twin(l[i], keyed) : element(2, keyed); if (!x.key || !l.some((y) => y.key === x.key) || often(5)) l.splice(i, 0, x); } break; }
      case 3: case 4: case 5: { const some = lists.filter((x) => x.length > 1); if (some.length) reorder(often(50) ? some.reduce((a, b) => (b.length > a.length ? b : a)) : pick(some)); break; }
      case 6: for (const x of lists) if (x.length > 1 && often(70)) { reorder(x); if (often(30)) x.splice(rnd(x.length), 1 + rnd(2)); } break;      // (also in lists inside each other)
      case 7: case 8: if (one) { if (often(50) && one.attrs.length) one.attrs.splice(rnd(one.attrs.length), 1); else { const a = rnd(ATTRS.length); if (usable(one, a)) { const had = one.attrs.find((x) => x[0] === a); if (had) had[1] = rnd(TEXTS.length); else one.attrs.splice(rnd(one.attrs.length + 1), 0, [a, rnd(TEXTS.length)]); } } } break;
      case 9: if (often(40)) l.length = 0; break;
      case 10: if (one) one.asks = KINDS.filter(() => often(40)); break;
      case 11: { const left = l.filter(() => often(50)); l.splice(0, l.length, ...left); break; }
      case 12: case 13: {      // what has a short way of its own: another name, an attribute more or none, one child more or less, an element where a text says its name
        const few = every.filter((x) => x.name !== 5 && x.kids.length < 3 && x.kids.every((k) => k.text !== undefined || !k.kids.length)); if (!few.length) break; const x = pick(few), only = x.kids.length === 1 && x.kids[0];
        switch (rnd(5)) { case 0: x.name = rnd(5); break; case 1: x.attrs = x.attrs.length ? [] : [[rnd(5), rnd(TEXTS.length)]]; if (often(60)) Object.assign(x, { way: 1, asks: [], keeps: -1 }); break; case 2: if (only) x.kids.push(often(50) ? { text: rnd(TEXTS.length) } : element(0, false)); else x.kids.length = Math.min(x.kids.length, 1); break;
          case 3: if (only) x.kids = only.text !== undefined ? (only.text > 6 ? [bare(8 - only.text)] : [{ text: 7 + rnd(2) }]) : [{ text: only.name === 1 ? 7 : 8 }]; if (often(70)) Object.assign(x, { way: 1, attrs: [], asks: [], keeps: -1 }); break; default: x.way = 1; x.asks = []; x.keeps = -1; } break;
      }
      case 14: if (one) { if (often(50)) one.attrs.reverse(); else one.attrs.push(...one.attrs.splice(0, 1)); } break;      // the same attributes, in another order
      case 15: if (one) one.way = rnd(4); break; case 16: if (one && keeping) one.keeps = one.keeps < 0 ? keep() : -1; break; case 17: if (one) one.words = rnd(TEXTS.length); break; case 18: if (one && one.name !== 5) one.name = rnd(5); break;
      default: for (const x of l) if (x.text !== undefined && often(50)) x.text = rnd(TEXTS.length);
    }
  }
  while (all(next).flat().length < 12) { const l = pick(all(next).filter((x, i) => !i || often(30))); l.splice(rnd(l.length + 1), 0, ...kids(3)); if (l.some((x) => x.key) && often(85)) l.splice(0, l.length, ...once(l)); }
  return next;
};
// the same page, but what's in some elements changes without `row` or `changed` being asked
const unasked = (list) => { const next = list.map(copy), go = (t) => { if (!t.kids) { if (often(60)) t.text = rnd(TEXTS.length); return; } if (guard(t) && often(70)) { t.way = 0; if (t.attrs.length && often(50)) t.attrs.length = 0; } t.kids.forEach(go); }; next.forEach(go); return next; };
// way 1: the short way where there is one (`put`, `empty`); 2: `row`, or `changed` for one without a key; 3: `changed` after some of its attributes
const short = (t) => t.way === 1 && !t.attrs.length && !t.asks.length && t.keeps < 0 && (!t.kids.length || (t.kids.length === 1 && t.kids[0].text !== undefined));
const guard = (t) => (t.text === undefined && !short(t) ? (t.way === 2 && t.key ? 'row' : t.way >= 2 ? 'changed' : '') : ''), sum = (l) => l.reduce((h, x) => (Math.imul(h, 31) + x) | 0, 7);
const planOf = (list, to = []) => {
  for (const t of list) {
    if (t.text !== undefined) { to.push(3, t.text); continue; } if (short(t)) { if (t.kids.length) to.push(7, t.name, t.key, t.kids[0].text); else to.push(8, t.name, t.key); continue; }
    const g = guard(t), all = [], add = (what) => { const p = []; what(p); all.push(p); }; const early = t.id % 2;
    if (early) for (const k of t.asks) add((p) => p.push(5, k, t.id)); if (t.keeps >= 0) add((p) => p.push(6, t.keeps, t.id)); for (const [a, v] of t.attrs) add((p) => p.push(4, a, v)); const most = all.length; add((p) => planOf(t.kids, p)); if (!early) for (const k of t.asks) add((p) => p.push(5, k, t.id));
    const at = g === 'changed' && t.way === 3 ? t.id % (most + 1) : 0, head = all.slice(0, at).flat(), rest = all.slice(at).flat(); t.before = at; t.told = g && `${t.words}, ${sum(rest)}`;
    if (g === 'row') to.push(9, t.name, t.key, t.words, sum(rest), rest.length, t.id); else { to.push(1, t.name, t.key); for (const x of head) to.push(x); if (g) to.push(10, t.words, sum(rest), rest.length, t.id); }
    for (const x of rest) to.push(x); to.push(2);
  }
  return to;
};
const said = (tree) => { const p = planOf(tree); if (p.length % 7 === 0) p.push(11, 3); return p; };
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

// How often the page had to do what (COUNT=1 shows it): a step that hardly ever comes isn't tested
const STEPS = ['', 'FIND', 'SAY', 'ATTR', 'UNATTR', 'INTO', 'OPEN', 'TEXT', 'CLOSE', 'NAME', 'LIKE', 'CUT', 'ASIDE', 'TAKE', 'MOVE', 'DROP', 'CLEAR', 'LISTEN', 'KEEP', 'KEPT'], MORE = [0, 3, 1, 1, 1, 2, 0, 0, 0, 1, 1, 1, 1, 1, 1, 3, 1, 1, 2, 0], steps = STEPS.map(() => 0);
const count = (l) => { if (process.env.COUNT !== '1' || !l.length) return; const t = Array.from(l.view(), Number); for (let i = 0; i < t.length; i += 1 + MORE[t[i]] + (t[i] === 11 ? t[i + 1] : 0)) steps[t[i]]++; };

// One page's life: turn by turn, with everything checked after each. Every step gives back what's wrong, or nothing.
//   On the stand-in's elements: `keeps` is what the library should keep for it, `stirred` that this has just changed, for it or something in it.
class Life {
  constructor([, fns, lists]) {
    this.fns = fns; this.app = fns.start(); this.errors = []; Object.assign(this, page()); this.tree = []; this.html = []; this.most = this.moved = this.kept = this.off = 0; this.states = false;
    this.host = reactHost(this.root, { memory: { used: 0 }, collect: () => 0, fns: { ...fns, react_ui_: (a) => { const ui = lists(fns.react_ui_(a)); return { get todo() { count(ui.todo); return ui.todo; }, get say() { return ui.say; } }; } } }, this.app, (m) => this.errors.push(m));
  }
  // which: the program changes its mind while it answers a click on that element, before it has described anything
  turn(tree, which) {
    const { fns, app, doc, root } = this, last = this.tree, before = this.html, plan = said(tree);
    try {
      if (which === undefined || !plan.length) { fns.say(app, plan); fns.quiet(app); doc.moves = doc.added = 0; doc.where.clear(); this.host.turn(); }
      else { fns.later(app, plan); doc.moves = doc.added = 0; doc.where.clear(); this.host.turn(); if (doc.moves + doc.added) return 'something moved though nothing had changed'; fns.quiet(app); const bad = this.answered(tree, which); if (bad) return bad; }
    } catch (e) { return `it stopped: ${e.message}`; }
    const got = root.kids.map(gotOf).join(' '), want = tree.map(wantOf).join(' '); if (want !== got) return `the page isn't what was described\n  ${got}\n  ${want}`;
    if (this.errors.length) return this.errors[0]; const shape = (x) => x.kids.map((k) => ({ x: k, kids: shape(k) })), html = shape(root);
    if (JSON.stringify(plan) === JSON.stringify(said(last)) && doc.moves + doc.added) return 'something moved though nothing changed';
    // whoever has a key, or stands where it stood, is still the same; and how many had to move
    let bad = '', twice = false; const again = new Map(), names = (l) => JSON.stringify(l.map((w) => [w.name, w.key, w.text !== undefined])), same = (was, now, old, cur, me) => {
      let least = 0; const ranks = [], used = new Set(), met = (i, j) => { again.set(now[i].id, was[j]); return same(was[j].kids, now[i].kids, old[j].kids, cur[i].kids, cur[i].x); };
      const count = (l) => l.reduce((m, w) => m.set(w.key, (m.get(w.key) || 0) + 1), new Map()), A = count(was), B = count(now);      // (with the same key twice, either may be it)
      now.forEach((t, i) => {
        if (t.text !== undefined || !t.key) return; const j = was.findIndex((w, q) => w.key === t.key && w.name === t.name && !used.has(q)); if (j < 0) return; used.add(j); if (A.get(t.key) > 1 || B.get(t.key) > 1) { twice = true; return; } this.kept++;
        if (old[j].x !== cur[i].x) bad = `key ${t.key} got another element`; else { ranks.push(j); least += met(i, j); }
      });
      if (was.length && names(was) === names(now)) now.forEach((t, i) => { if (old[i].x !== cur[i].x) bad = `number ${i} got another element though none was added, taken away or moved`; else if (!t.key && t.kids) least += met(i, i); });
      const rows = (l) => l.every((t) => t.key) && new Set(l.map((t) => t.key)).size === l.length, much = doc.where.get(me) || 0, least_ = ranks.length - longest(ranks); if (rows(was) && rows(now) && much > least_) bad ||= `${much} moved in a list of ${now.length} where ${least_} would do`;
      return least + least_;
    };
    same(last, tree, before, html, root); if (bad) return bad; this.moved += doc.moves;
    this.tree = tree; this.html = html; bad = this.shown(again, which === undefined || !plan.length ? 0 : 1); if (bad) return bad;
    // the library's own rows say the same as the page
    const T = numbers(fns.table(app)), U = numbers(fns.around(app)), M = numbers(fns.notes(app)), E = this.host.el(); let live = 0; const look = (n, x, t) => {
      live++; if (t.attrs && M[n] > t.attrs.length + 2) bad = `row ${n} has ${M[n]} notes, for ${t.attrs.length} attributes`; if (T[3 * n] & 4 && E[n] !== x) bad = `row ${n} stands for another element`; if (!!(T[3 * n] & 2) !== (x.nodeType === 3)) bad = `row ${n} is of another kind`;
      let c = T[3 * n + 2], j = 0; for (const k of x.kids) { if (!c) { bad = `row ${n} has too few in it`; return; } if (U[c] !== n) bad = `row ${c} is in the wrong place`; look(c, k, t.kids[j++]); c = T[3 * c + 1]; } if (c) bad = `row ${n} has too many in it`;
    };
    look(1, root, { kids: tree }); this.most = Math.max(this.most, live); if (bad) return bad;
    if ((plan.length + doc.moves) % 5 === 0) { this.host.clean(); if (Number(fns.rows(app)) !== live + 1) return `after cleaning up there are ${fns.rows(app)} rows for ${live} elements`; } else if (Number(fns.rows(app)) > 5 * this.most + 50000) return `${fns.rows(app)} rows for at most ${this.most} elements`; return '';
  }
  // What was skipped, and what the elements keep. again: what each element that was met again was described as before; from: which run was
  // the first that described the page. There are more if numbers go on by themselves: then each run must skip whatever hasn't changed since the one before it
  shown(again, from) {
    const S = runs(this.app.skipped).slice(from).map((l) => new Set(l)), K = runs(this.app.kept).slice(from), want = (t) => JSON.stringify([t.told, t.before, planOf([t])]); let bad = '', most = 0, kept = [];
    const go = (list, nodes) => list.forEach((t, i) => {
      if (t.text !== undefined) return; const x = nodes[i].x, g = guard(t), was = again.get(t.id), off = S[0].has(t.id); x.grown = 0;
      if (g && !off && was && was.id === t.id && want(was) === want(t) && !x.stirred) bad ||= `${g} described number ${t.id} again though nothing had changed`;
      if (g && off && was && was.told !== t.told) bad ||= `${g} skipped number ${t.id} though it was told something else`; if (off && x.stirred === true) bad ||= `${g} skipped number ${t.id} though something it keeps had changed`; if (off) this.off++; x.stirred = false;
      if (t.keeps >= 0 && (!off || ahead(t))) {
        this.states = true; x.keeps ??= t.keeps; kept.push(t.id); if (x.unsure) { x.keeps = K[0][kept.length]; x.unsure = false; } kept.push(x.keeps); let more = 0; if (t.keeps >= 200) while (x.keeps % 5 < 2) { x.keeps++; more++; }
        for (let y = ahead(t) ? x.parentNode : x; y; y = y.parentNode) y.grown = Math.max(y.grown || 0, more); most = Math.max(most, more);      // (what grew before `changed` was asked is in what's described after it)
      }
      if (!off) go(t.kids, nodes[i].kids);
    });
    const said = (k) => (K[k].join() !== kept.join() ? `the elements keep ${K[k].join() || 'nothing'}, and should ${kept.join() || 'nothing'}` : ''); this.root.grown = 0; go(this.tree, this.html); bad ||= said(0); if (bad) return bad;
    if (S.length !== most + 1) return `it took ${S.length} runs to describe the page, and should take ${most + 1}`; if (!most) return '';
    kept = []; const last = (list, nodes) => list.forEach((t, i) => {
      if (t.text !== undefined) return; const x = nodes[i].x, off = S[most].has(t.id); if (guard(t) && off !== (x.grown < most)) bad ||= `the last run ${off ? 'skipped' : 'described'} number ${t.id}, in which ${x.grown < most ? 'nothing' : 'something'} had changed`;
      if (t.keeps >= 0 && (!off || ahead(t))) kept.push(t.id, x.keeps); if (!off) last(t.kids, nodes[i].kids);
    });
    last(this.tree, this.html); return bad || said(most);
  }
  path(which) { const every = []; (function go(x) { every.push(x); x.kids.forEach(go); })(this.root); const x = every[which % every.length], on = new Set(); for (let y = x; y; y = y.parentNode) on.add(y); return [x, on, every]; }
  stir(x) { x.keeps++; for (let y = x; y; y = y.parentNode) y.stirred = true; }
  // While a click is answered, the program describes the next page already. Whoever isn't expected is looked up: with a key it's found
  // wherever it is in the same element (or only if the click was in it, as long as nobody keeps anything: it makes no difference then); without
  // one it's the next of its name. Only of two with the same key nobody can say which one it is; what they keep is read afterwards.
  answered(tree, which) {
    const { fns, app } = this, [x, on, every] = this.path(which), heard = [], kept = [], off = [], unsure = new Set(), stirred = [], { states } = this; let wild = false;
    const go = (list, was, nodes, sure) => { let at = 0; for (const t of list) {
      if (t.text !== undefined) { if (was[at] && was[at].text !== undefined) at++; continue; }
      const is = (o) => o && o.text === undefined && o.key === t.key && o.name === t.name, hit = nodes.findIndex((o) => on.has(o.x)); if (t.key && was.filter((o) => o.key === t.key).length > 1) sure = false; if (!sure) unsure.add(t.id);
      if (guard(t) === 'row' && !is(was[hit])) { if (was[at] && was[at].key === t.key) at++; off.push(t.id); continue; }
      let j = is(was[at]) ? at : t.key ? was.findIndex(is) : was.findIndex((o, i) => i >= at && is(o)); if (t.key && j !== at && j !== at + 1 && j !== hit && !states) j = -1; if (j >= 0) at = j + 1;
      const y = j < 0 ? null : nodes[j].x, me = y && on.has(y), skip = y && !me && guard(t); if (me && t.asks.includes(1) && t.id % 2) heard.push(t.id); if (skip) off.push(t.id);
      if (t.keeps >= 0 && (!skip || ahead(t))) { if (!sure) wild = true; else if (y) y.keeps ??= t.keeps; kept.push(t.id, y ? (y.unsure ? -2 : y.keeps) : t.keeps); if (sure && y && (t.keeps < 100 ? me : t.keeps < 200)) stirred.push(y); }
      if (!skip) go(t.kids, y ? was[j].kids : [], y ? nodes[j].kids : [], sure); if (me && t.asks.includes(1) && !(t.id % 2)) heard.push(t.id);
    } };
    go(tree, this.tree, this.html, true); this.send(x, 'click', {}); const known = (l) => l.filter((id) => !unsure.has(id)).join(), pairs = (l) => l.map((v, i) => (i % 2 ? '' : unsure.has(v) ? '' : `${v}:${l[i + 1]}`)).filter(Boolean), said = numbers(app.heard), K = pairs(runs(app.kept)[0] || []), O = runs(app.skipped)[0] || [], W = pairs(kept);
    if (known(said) !== known(heard)) return `while the page changed, a click was heard by ${known(said) || 'nobody'}, and should be by ${known(heard) || 'nobody'}`; if (known(O) !== known(off)) return `while the page changed, ${known(O) || 'nothing'} was skipped, and should ${known(off) || 'nothing'}`;
    if (K.length !== W.length || K.some((k, i) => k !== W[i] && !W[i].endsWith(':-2'))) return `while the page changed, the elements kept ${K.join() || 'nothing'}, and should ${W.join() || 'nothing'}`;
    for (const y of every) if (unsure.size && (wild || on.has(y)) && !stirred.includes(y)) { y.unsure = true; for (let q = y; q; q = q.parentNode) q.stirred ||= 'maybe'; } for (const y of stirred) this.stir(y); return '';
  }
  // Where an event goes: often to an element that's likely to tell something, or right around the last one.
  near(last) { const [x, , every] = this.path(last); return Math.max(0, every.indexOf(x.parentNode)); }
  telling() { const [, , every] = this.path(0), all = []; const go = (list, nodes) => list.forEach((t, i) => { if (t.text !== undefined) return; if (t.key || t.asks.includes(1) || t.keeps >= 0) all.push(nodes[i].x); go(t.kids, nodes[i].kids); }); go(this.tree, this.html); return all.length ? every.indexOf(pick(all)) : 0; }
  // an event reaches whoever asked, from the outside to the inside, in the order of the program
  event(which, kind) {
    const { fns, app, doc, root, tree } = this, [x, on] = this.path(which), heard = [], kept = [], off = [], stirred = [], each = [], again = new Map();
    const go = (list, nodes) => list.forEach((t, j) => {
      if (t.text !== undefined) return; const y = nodes[j].x, hit = on.has(y), skip = guard(t) && !hit, asks = hit && t.asks.includes(kind); again.set(t.id, t);
      if (asks && t.id % 2) heard.push(t.id); if (skip) off.push(t.id); if (t.keeps >= 0 && (!skip || ahead(t))) { kept.push(t.id, y.keeps); if (t.keeps >= 100 && t.keeps < 200) each.push(y); else if (t.keeps < 100 && hit && kind === 1) stirred.push(y); } if (!skip) go(t.kids, nodes[j].kids); if (asks && !(t.id % 2)) heard.push(t.id);
    });
    go(tree, this.html); fns.quiet(app); doc.moves = doc.added = 0; const was = root.kids.map(gotOf).join(' '); try { this.send(x, EVENT[kind], { key: 'a' }); } catch (e) { return `an event stopped it: ${e.message}`; }
    const says = numbers(app.heard).join(), K = runs(app.kept), O = runs(app.skipped); if (says !== heard.join()) return `${EVENT[kind]} was heard by ${says || 'nobody'}, and should be by ${heard.join() || 'nobody'}`;
    if (doc.moves + doc.added) return 'an event moved something'; if (root.kids.map(gotOf).join(' ') !== was) return 'an event changed the page';
    if (K.length) stirred.push(...each); if (K.length !== (heard.length || stirred.length ? 2 : K.length && 1)) return `an event made it describe the page ${K.length} times`; if (!K.length) return '';
    if (K[0].join() !== kept.join()) return `while an event was answered, the elements kept ${K[0].join() || 'nothing'}, and should ${kept.join() || 'nothing'}`; if (O[0].join() !== off.join()) return `while an event was answered, ${O[0].join() || 'nothing'} was skipped, and should ${off.join() || 'nothing'}`;
    for (const y of stirred) this.stir(y); return K.length > 1 ? this.shown(new Map([...again, ...(function all(l, to = []) { for (const t of l) if (t.kids) { to.push([t.id, t]); all(t.kids, to); } return to; })(tree)]), 1) : '';
  }
}
// what the program noted each time it described the page
const runs = (l) => { const all = []; for (const x of numbers(l)) if (x === -1) all.push([]); else all.at(-1).push(x); return all; };
// is what it keeps asked for before `changed`?
const ahead = (t) => t.before > (t.id % 2 ? t.asks.length : 0);
const numbers = (l) => [...(l.read ? l.read() : l)].map(Number);
// What a page went through: { tree, which } for every page that was described, { on, kind } for every event. Gives what goes wrong first.
const play = (side, steps) => { const l = new Life(side); for (const s of steps) { const bad = s.tree ? l.turn(s.tree, s.which) : l.event(s.on, s.kind); if (bad) return bad; } return ''; };
// The smallest history that still goes wrong.
const smaller = (side, steps) => {
  steps = steps.map((s) => (s.tree ? { ...s, tree: s.tree.map(copy) } : s)); const until = Date.now() + 25000, still = () => Date.now() < until && !!play(side, steps); if (!play(side, steps)) return null;
  for (let size = steps.length >> 1; size > 0; size >>= 1) for (let i = steps.length - size; i >= 0; i -= size) { const had = steps.splice(i, size); if (!still()) steps.splice(i, 0, ...had); }
  for (let again = true; again;) {
    again = false; const keep = () => (still() ? (again = true) : false);
    for (let i = steps.length - 1; i >= 0; i--) { const had = steps.splice(i, 1); if (!keep()) steps.splice(i, 0, ...had); }
    for (const s of steps) {
      if (!s.tree) { for (let on = 0; on < s.on && on < 12; on++) { const had = s.on; s.on = on; if (keep()) break; s.on = had; } continue; } if (s.which !== undefined) { const had = s.which; s.which = undefined; if (!keep()) s.which = had; }
      const tries = (list) => { for (let i = list.length - 1; i >= 0; i--) {
        const t = list[i]; list.splice(i, 1); if (keep()) continue; list.splice(i, 0, t); if (!t.kids) continue;
        if (t.kids.length) { list.splice(i, 1, ...t.kids); if (keep()) continue; list.splice(i, t.kids.length, t); }
        for (const [k, none] of [['attrs', []], ['asks', []], ['keeps', -1], ['way', 0], ['words', 0], ['key', 0], ['name', 0]]) { const had = t[k]; if (JSON.stringify(had) === JSON.stringify(none) || (k === 'name' && had === 5)) continue; t[k] = none; if (!keep()) t[k] = had; }
        for (let a = t.attrs.length - 1; a >= 0; a--) { const [had] = t.attrs.splice(a, 1); if (!keep()) t.attrs.splice(a, 0, had); } tries(t.kids);
      } }; tries(s.tree);
    }
  }
  return steps;
};

(async () => {
  let lib = read('react.spr'); const put = (name, from, to) => { if (process.env[name] !== '1') return; if (!lib.includes(from)) throw new Error(`${name}=1 needs "${from}" in react.spr`); lib = lib.replace(from, to); };
  put('TABLE', 'steps: len(u.node)', 'steps: 1'); put('TIDY', 'at(u, DROPPED) != 0 && len(u.node) > 5 * at(u, TIDY) + 40000', 'true');
  const src = whole(PROGRAM), modules = { react: lib }, sides = [], errors = S.compile(src, { modules, wasm: false }).errors; if (errors.length) { console.log(errors.map((e) => S.report(src, e, 'app.spr', modules)).join('\n')); process.exit(1); }
  if (process.env.WEB !== '0') { const o = await S.open(src, { modules }); if (o.skipped && o.skipped.length) { console.log(o.skipped); process.exit(1); } sides.push(['WebAssembly', o.fns, (ui) => ui]); }
  if (process.env.JS !== '0') sides.push(['JavaScript', (await S.load(src, { wasm: false, modules })).fns, (ui) => ({ get todo() { return { length: ui.todo.length, view: () => BigInt64Array.from(ui.todo, BigInt) }; }, get say() { return { read: () => ui.say }; } })]);
  let turns = 0, events = 0, bad = 0, moved = 0, kept = 0, off = 0;
  for (const side of sides) for (let g = 0; g < N / 20 && bad < 3; g++) {
    if (process.env.ONE && +process.env.ONE !== g) continue; seed = SEED + g * 7919 + 1; for (let i = 0; i < 4; i++) rnd(2); keeping = g % 3 > 0; const life = new Life(side), steps = []; let tree = kids(4), wrong = '';
    const show = (next, which) => { if (wrong) return; tree = next; steps.push({ tree, which }); turns++; wrong = life.turn(tree, which); }, happen = (on, kind) => { if (wrong) return; steps.push({ on, kind }); events++; wrong = life.event(on, kind); };
    // one that keeps something is clicked, goes, and comes back while the program answers a click on what it was in
    const comeback = () => {
      const all = [], go = (list, nodes, around) => list.forEach((t, i) => { if (!t.kids) return; if (t.key && t.keeps >= 0 && t.keeps < 100) all.push([t, nodes[i].x, around]); go(t.kids, nodes[i].kids, nodes[i].x); }); go(life.tree, life.html, life.root); if (!all.length) return;
      const [t, x, around] = pick(all), without = life.tree.map(copy), at = (y) => life.path(0)[2].indexOf(y), drop = (list) => { const i = list.findIndex((o) => o.id === t.id); if (i >= 0) { list.splice(i, 1); return list; } for (const o of list) { const l = o.kids && drop(o.kids); if (l) return l; } return null; };
      const list = drop(without); happen(at(x), 1); show(without); if (wrong || at(around) < 0) return; const next = without.map(copy), same = (a, b) => { if (a === list) return b; for (let i = 0; i < a.length; i++) { const l = a[i].kids && same(a[i].kids, b[i].kids); if (l) return l; } return null; }, l = same(without, next); l.splice(rnd(l.length + 1), 0, copy(t)); show(next, at(around));
    };
    show(tree);
    for (let i = 0; i < 19 && !wrong; i++) {
      const what = rnd(100); if (what < 8) comeback(); else if (what < 16) { const had = tree; show(unasked(tree)); show(had.map(copy)); } else show(change(tree), often(25) ? (often(70) ? life.telling() : rnd(9999)) : undefined);
      for (let e = 0, last = 0; e < 2 && !wrong; e++) { last = e && often(50) ? life.near(last) : often(40) ? life.telling() : rnd(9999); happen(last, pick(KINDS)); }
    }
    if (wrong) {
      bad++; console.log(`WRONG (${side[0]}, ONE=${g}): ${wrong.slice(0, 600)}`); if (process.env.QUICK === '1') process.exit(1); const few = smaller(side, steps);
      if (few) console.log(few.map((x) => (x.tree ? `  ${x.which !== undefined ? `while a click on ${x.which} is answered: ` : ''}${x.tree.map(wantOf).join(' ')}   keys ${keysOf(x.tree)}   ${JSON.stringify(planOf(x.tree))}` : `  ${EVENT[x.kind]} on ${x.on}`)).join('\n') + `\n  ${play(side, few)}`);
    }
    moved += life.moved; kept += life.kept; off += life.off;
  }
  console.log(`turns: ${turns} pages, ${events} events, ${kept} elements with a key met again, ${moved} moved, ${off} skipped, ${bad} wrong`); if (process.env.COUNT === '1') console.log(steps.map((n, i) => `${STEPS[i]} ${n}`).slice(1).join(', ')); process.exit(bad ? 1 : 0);
})();
