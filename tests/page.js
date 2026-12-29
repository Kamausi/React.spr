#!/usr/bin/env node
// What only a real browser can show: forms, lists to choose from, focus, drawings, dangerous addresses, very long texts, and
// the next picture.  node tests/page.js    (needs Playwright with Chromium)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { chromium } = require('playwright'), { build } = require('../build.js');
const PROGRAM = `import react
struct App { ui: react.UI, name: str, sent: str, mood: str, sure: bool, editing: bool, note: str, log: str, long: [str], running: bool, beat: int, digits: str, broken: bool }
fn start() -> App { App { ui: react.ui(), name: "abc", sent: "", mood: "fine", sure: false, editing: false, note: "", log: "", long: [], running: false, beat: 0, digits: "1", broken: false } }
fn view(a: inout App) {
  let ui = a.ui
  react.open(ui, "form#form"); if react.submitted(ui) { a.sent = "[" + a.name + "]"; a.name = "" }
  a.name = react.input(ui, a.name, "Name"); react.put(ui, "button", "Send"); react.close(ui); react.put(ui, "p#sent", a.sent)

  react.open(ui, "select#mood"); a.mood = react.typed(ui, a.mood)
  for m in ["good", "fine", "bad"] { react.open(ui, "option"); react.set(ui, "value", m); react.text(ui, "I feel " + m); react.close(ui) }
  react.set(ui, "value", a.mood); react.close(ui); react.put(ui, "p#says", a.mood)
  if react.button(ui, "Cheer up") { a.mood = "good" }

  a.sure = react.check(ui, "Sure", a.sure); react.put(ui, "p#sure", if a.sure { "yes" } else { "no" })

  react.open(ui, "div"); if react.left(ui) { a.log = a.log + "away " }
  if a.editing {
    react.open(ui, "input#note"); react.set(ui, "value", a.note); a.note = react.typed(ui, a.note); if react.left(ui) { a.log = a.log + "left " }; react.close(ui)
    if react.entered(ui) { a.editing = false; a.log = a.log + "entered " }
  } else if react.button(ui, "Edit") { a.editing = true }
  react.close(ui)
  react.put(ui, "p#log", a.log)

  react.open(ui, "svg#drawing[viewBox=\\"0 0 10 10\\"][width=100]"); react.empty(ui, "circle[cx=5][cy=5][r=4]"); react.open(ui, "foreignObject"); react.put(ui, "p#inside", "text"); react.close(ui); react.close(ui)

  react.link(ui, "fine", "https://example.com/a?b=1&c=2"); react.link(ui, "bad", " java\\nscript:document.title='hacked'"); react.open(ui, "b#marks"); react.set(ui, "onclick", "document.title='hacked'"); react.text(ui, "<i>1 < 2</i>"); react.close(ui)
  react.open(ui, "a#stays[href=\\"#elsewhere\\"]"); react.text(ui, "stay"); if react.clicked(ui) { react.stop(ui); a.log = a.log + "clicked " }; react.close(ui)

  if react.button(ui, "Grow") { if len(a.long) == 0 { for i in 0..40 { push(a.long, str(i)) } }; for i in 0..len(a.long) { try { a.long[i] = a.long[i] + more(i) } else { } } }
  react.open(ui, "div#long[hidden]"); for s in a.long { react.put(ui, "p", s) }; react.close(ui)

  react.open(ui, "div#digits")
  for r in 1..4 { if react.row(ui, "p", r, a.digits, 0) { react.open(ui, "input"); react.set(ui, "value", a.digits); let s = react.typed(ui, a.digits); react.close(ui); if only_digits(s) { a.digits = s }; react.close(ui) } }
  react.close(ui)

  if react.button(ui, "Run") { a.running = !a.running }
  if a.running { let dt = react.frame(ui); if dt > 0.0 { a.beat += 1 } }
  react.put(ui, "p#beat", str(a.beat))
  if react.button(ui, "Break") { a.broken = true }
  if a.broken { react.open(ui, "p") }
}
fn only_digits(s: str) -> bool { for i in 0..len(s) { let c = s[i] or ""; if c < "0" || c > "9" { return false } }; true }
fn more(i: int) -> str { var s = char(97 + i % 26); while len(s) < 8000 { s = s + s }; s }
`;
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'react-page-')), file = path.join(dir, 'page.html'); fs.writeFileSync(file, build(PROGRAM, { name: 'page.spr', title: 'a <title> & more' }));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 700, height: 600 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); await p.goto('file://' + file); await p.waitForSelector('#form');
  let bad = 0, all = 0; const same = (what, is, want) => { all++; if (JSON.stringify(is) !== JSON.stringify(want)) { bad++; console.log(`WRONG: ${what}\n  is    ${JSON.stringify(is).slice(0, 300)}\n  should be ${JSON.stringify(want).slice(0, 300)}`); } }, text = (s) => p.textContent(s), press = (s) => p.click(`button:text-is("${s}")`);
  same('the title is text', await p.title(), 'a <title> & more');
  // forms
  const name = '#form input'; same('what is in the field from the start', await p.inputValue(name), 'abc');
  await p.focus(name); await p.evaluate((s) => document.querySelector(s).setSelectionRange(1, 1), name); await p.keyboard.type('xy');
  same('typing in the middle leaves the cursor there', await p.evaluate((s) => [document.querySelector(s).value, document.querySelector(s).selectionStart], name), ['axybc', 3]);
  await press('Send'); same('a form that is sent', [await text('#sent'), await p.inputValue(name)], ['[axybc]', '']); await p.fill(name, 'again'); await p.press(name, 'Enter'); same('sent with Enter', [await text('#sent'), await p.inputValue(name)], ['[again]', '']); same('the page is still this one', p.url().endsWith('page.html'), true);
  // one of several
  same('chosen from the start, although the choices come later', await p.inputValue('#mood'), 'fine'); await p.selectOption('#mood', 'bad'); same('another choice', [await text('#says'), await p.inputValue('#mood')], ['bad', 'bad']); await press('Cheer up'); same('chosen by the program', [await text('#says'), await p.inputValue('#mood')], ['good', 'good']);
  // yes or no
  await p.click('label:text("Sure")'); same('ticked', [await text('#sure'), await p.isChecked('label input')], ['yes', true]); await p.click('label input'); same('and not any more', [await text('#sure'), await p.isChecked('label input')], ['no', false]);
  // a field that's taken away while it has the focus
  await press('Edit'); await p.click('#note'); await p.keyboard.type('hi'); await p.evaluate(() => { const go = Element.prototype.remove; Element.prototype.remove = function () { const x = document.activeElement; if (this.contains(x)) x.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); go.call(this); }; });      // (as some browsers do: nobody is to hear of it)
  await p.keyboard.press('Enter'); same('Enter in a field that goes', [await text('#log'), await p.locator('#note').count()], ['entered ', 0]);
  await press('Edit'); same('it still knows what was typed', await p.inputValue('#note'), 'hi'); await p.click('#note'); await p.click('#says'); same('leaving a field', await text('#log'), 'entered away left ');
  // drawings
  same('a drawing', await p.evaluate(() => { const s = document.querySelector('#drawing'), c = s.firstChild, w = document.querySelector('#inside'); return [s.namespaceURI, c.namespaceURI, c.getBoundingClientRect().width > 60, w.namespaceURI]; }), ['http://www.w3.org/2000/svg', 'http://www.w3.org/2000/svg', true, 'http://www.w3.org/1999/xhtml']);
  // what might be dangerous
  same('addresses', await p.evaluate(() => [...document.querySelectorAll('a')].slice(0, 2).map((x) => x.getAttribute('href'))), ['https://example.com/a?b=1&c=2', null]); await p.click('a:text-is("bad")'); await p.click('#marks'); same('nothing in a text is read as HTML, and no attribute runs', [await p.title(), await text('#marks'), await p.locator('#marks i').count()], ['a <title> & more', '<i>1 < 2</i>', 0]);
  await p.click('#stays'); same('what the browser would do is stopped', [p.url().includes('#elsewhere'), await text('#log')], [false, 'entered away left clicked ']);
  // a field that takes only digits, in rows that are skipped as long as nothing has changed: what was refused goes again
  const fields = () => p.evaluate(() => [...document.querySelectorAll('#digits input')].map((x) => x.value)); await p.click('#digits p:nth-child(2) input'); await p.keyboard.press('End'); await p.keyboard.type('2x3'); same('only digits, in all three fields', await fields(), ['123', '123', '123']); await p.keyboard.type('y'); same('and nothing else', await fields(), ['123', '123', '123']);
  // texts that get longer and longer: the program's memory grows, and moves, while they are read
  for (let i = 1; i <= 24; i++) { await press('Grow'); const l = await p.evaluate(() => [...document.querySelectorAll('#long p')].map((x) => x.textContent.length)), want = Array.from({ length: 40 }, (_, k) => String(k).length + 8192 * i); if (JSON.stringify(l) !== JSON.stringify(want)) { same(`long texts, ${i} times longer`, l, want); break; } }
  same('long texts', await p.evaluate(() => document.querySelector('#long p:nth-child(28)').textContent.replace(/(.)\1+/g, '$1+')), '27b+');
  // the next picture
  await press('Run'); await p.waitForFunction(() => +document.querySelector('#beat').textContent > 5, null, { polling: 50, timeout: 5000 }); await press('Run'); await p.waitForTimeout(100); const n = await text('#beat'); await p.waitForTimeout(150); same('it stands still again', await text('#beat'), n);
  same('no mistakes', errors, []);
  // a mistake in the program is said on the page
  await press('Break').catch(() => {}); same('a mistake is shown', [await p.isVisible('#oops'), errors.length], [true, 1]);
  await p.fill(name, 'more'); await p.click('label input'); same('and nothing goes on from there', [errors.length, await text('#sure')], [1, 'no']);
  await b.close(); fs.rmSync(dir, { recursive: true }); console.log(`page: ${all} checks, ${bad} wrong`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
