// The page's half of React.spr: does what the program says has to be done, and tells it what has happened.
// Its text is copied into every page, so it can use nothing from outside itself.
//   root: the element that the program describes; program: its functions (`fns`), and its memory; app: what its `start` gave
function reactHost(root, program, app, complain) {
  // (the numbers are those in react.spr)
  const EVENTS = ['', 'click', 'dblclick', 'input', 'change', 'submit', 'keydown', 'keyup', 'focusin', 'focusout', 'pointerdown', 'pointermove', 'pointerup', 'contextmenu', 'wheel'], INPUT = 3, SUBMIT = 5, KEYDOWN = 6, KEYUP = 7;
  const { fns } = program, doc = root.ownerDocument, win = doc.defaultView, SVG = 'http://www.w3.org/2000/svg', ui = fns.react_ui_(app);
  let el = [null, root]; const specs = new Map(), waiting = [], sheets = []; let busy = false, dead = false, asked = 0, before = 0, stats = { turns: 0, events: 0 };

  // "button.wide#go[type=button]" -> its tag, and what's set on it from the start
  const spec = (s) => {
    let r = specs.get(s); if (r) return r;
    const tag = /^[\w-]+/.exec(s), set = [], classes = []; if (!tag) throw new Error(`"${s}" isn't the name of an element`);
    let rest = s.slice(tag[0].length);
    while (rest) {
      const m = /^(?:\.([\w-]+)|#([\w-]+)|\[([\w:-]+)(?:=(?:"([^"]*)"|([^\]]*)))?\])/.exec(rest); if (!m) throw new Error(`"${s}": "${rest}" isn't a class, an id or an attribute`);
      if (m[1]) classes.push(m[1]); else if (m[2]) set.push(['id', m[2]]); else set.push([m[3], m[4] ?? m[5] ?? '']);
      rest = rest.slice(m[0].length);
    }
    if (classes.length) set.push(['class', classes.join(' ')]);
    r = { tag: tag[0], set, model: null }; specs.set(s, r); return r;
  };
  // An address that's a program ("javascript:..."), or an attribute that holds one, would run text as code.
  const unsafe = (k, v) => /^(?:on|srcdoc$)/i.test(k) || (/^(?:href|src|action|formaction|xlink:href|data)$/i.test(k) && /^(?:javascript|vbscript|data:text\/html)/i.test(v.replace(/[\u0000-\u0020]/g, '')));
  let later = [];
  const types = (x) => x.localName === 'input' || x.localName === 'textarea' || x.localName === 'select';      // (what's in one of these is no attribute)
  const set = (x, k, v) => {
    if (k === 'value' && types(x)) { if (x.localName === 'select') later.push([x, v]); else if (x.value !== v) x.value = v; }
    else if (k === 'checked') x.checked = v !== '';
    else if (k[0] === '.') x.classList.add(k.slice(1));
    else if (unsafe(k, v)) x.removeAttribute(k); else x.setAttribute(k, v);      // (a copy, or the one that was there before, may have another)
  };
  const unset = (x, k) => { if (k === 'value' && types(x)) x.value = ''; else if (k === 'checked') x.checked = false; else if (k[0] === '.') x.classList.remove(k.slice(1)); else x.removeAttribute(k); };
  // (every kind of element is made once, and copied from then on)
  const make = (s, around) => {
    const r = spec(s), svg = r.tag === 'svg' || (around.namespaceURI === SVG && around.localName !== 'foreignObject');
    if (!r.model || (r.model.namespaceURI === SVG) !== svg) { r.model = svg ? doc.createElementNS(SVG, r.tag) : doc.createElement(r.tag); for (const [k, v] of r.set) set(r.model, k, v); }
    return r.model.cloneNode(false);
  };
  // How to get from an element to each node in it, in the order in which they stand: 0 is the first child, 1 the next one.
  const pathsOf = (m) => { const all = [[]], go = (x, path) => { let to = [...path, 0]; for (let c = x.firstChild; c; c = c.nextSibling) { all.push(to); go(c, to); to = [...to, 1]; } }; go(m, []); return all; };

  // Does what `todo` says. Nothing here calls the program, so its lists stay where they are.
  //   cur: the element that's being made, and what's around it in `open`; top, next: where it goes when it's done
  //   model: what `cur` is a copy of, with the paths to what's in it
  const act = () => {
    const list = ui.todo, n = list.length; if (!n) return;
    const W = ui.say.read(), v = list.view(), I = new Int32Array(v.buffer, v.byteOffset, 2 * n), open = [], asides = new Map();      // (the texts first: reading a long one may move the program's memory)
    let i = 0, w = 0, top = null, next = null, cur = null, last = null, model = null, paths = null, now = null;
    const num = () => I[2 * i++], put = (x) => { if (cur) cur.appendChild(x); else top.insertBefore(x, next); };
    const which = () => { const k = I[2 * i++]; if (k > 0) return el[k]; if (!k) return cur; let x = cur; for (const step of (paths ||= pathsOf(model))[-k]) x = step ? x.nextSibling : x.firstChild; return x; };
    while (i < n) switch (num()) {
      case 1: { const id = num(), up = el[num()]; let k = num(); if (k < 8) { let c = up.firstChild; while (k-- > 0) c = c.nextSibling; el[id] = c; } else el[id] = up.childNodes[k]; break; }
      case 2: which().nodeValue = W[w++]; break;
      case 3: set(which(), W[w++], W[w++]); break;
      case 4: unset(which(), W[w++]); break;
      case 5: top = el[num()]; next = el[num()]; break;
      case 6: open.push(cur); cur = make(W[w++], cur || top.around || top); break;
      case 7: put(doc.createTextNode(W[w++])); break;
      case 8: last = cur; cur = open.pop(); if (last.parentNode !== cur || !cur) put(last); break;
      case 9: el[num()] = last; break;
      case 10: { const m = el[num()]; if (m !== model) { model = m; paths = null; } open.push(cur); cur = m.cloneNode(true); break; }
      case 11: for (let k = num(); k > 0; k--) { const many = num(); while (cur.childNodes.length > many) cur.lastChild.remove(); if (k > 1) { open.push(cur); cur = cur.lastChild; } } break;
      case 12: { const up = el[num()]; top = asides.get(up); if (!top) { asides.set(up, top = doc.createDocumentFragment()); top.around = up; } next = null; break; }
      case 13: { const f = asides.get(top); let k = num(); if (k === f.childNodes.length) top.insertBefore(f, next); else while (k-- > 0) top.insertBefore(f.firstChild, next); break; }
      case 14: { const x = el[num()]; if (top.moveBefore) top.moveBefore(x, next); else top.insertBefore(x, next); break; }
      case 15: { const p = el[num()]; let c = p.childNodes[num()]; for (let k = num(); k > 0; k--) { const a = c.nextSibling; c.remove(); c = a; } break; }
      case 16: el[num()].textContent = ''; break;
      case 17: { const kind = num(); root.addEventListener(EVENTS[kind], (e) => happened(kind, e)); break; }
      case 18: { const to = num(); (now ||= [null, root])[to] = el[num()]; break; }
      case 19: el = now || [null, root]; break;
      default: throw new Error('the page and React.spr are of different versions');
    }
    if (later.length) { const all = later; later = []; for (const [x, v] of all) if (x.value !== v) x.value = v; }
  };

  // Cleaning up waits until there's time for it, so that no click has to wait for that: the program's lists (when a turn has said so), and
  // what its calls have left behind in its memory, from 4 MB on.
  let due = false, resting = false, tidy = program.memory.used;
  const idle = win.requestIdleCallback ? (f) => win.requestIdleCallback(f) : (f) => win.setTimeout(() => f({ timeRemaining: () => 50 }), 50);
  const clean = () => { fns.react_clean_(app); act(); due = false; };
  const rest = (time) => {
    if (dead) return; if (busy || time.timeRemaining() < 5) { idle(rest); return; }
    resting = false; if (due) clean(); if (program.memory.used - tidy > 4e6) tidy = program.collect();
  };
  const tired = () => { if (!resting && (due || program.memory.used - tidy > 4e6)) { resting = true; idle(rest); } };

  // The program has stopped with a mistake. It had said only half of what the page should be, so nothing can go on from there.
  const over = (e) => { dead = true; complain(String(e && e.message || e)); throw e; };
  // One turn: the program describes the page, and what's different is done.
  const turn = () => {
    if (busy || dead) return; busy = true;
    try { let left = 50, more; do { stats.turns++; more = fns.react_turn_(app); act(); } while (more & 1 && --left > 0); due = (more & 4) > 0; tired(); if (more & 2 && !asked) asked = win.requestAnimationFrame(moving); }
    catch (e) { over(e); }
    finally { busy = false; }
    while (waiting.length) { const [kind, e] = waiting.shift(); happened(kind, e); }
  };
  const moving = (t) => { asked = 0; fns.react_time_(app, before ? Math.min(0.1, (t - before) / 1000) : 0); before = t; turn(); if (!asked) before = 0; };

  const happened = (kind, e) => {
    if (dead) return; if (busy) { waiting.push([kind, e]); return; }      // (an element that's taken away while it has the focus says so at once)
    const t = e.target, path = [];
    for (let x = t; x !== root; x = x.parentNode) { if (!x) return; let k = 0; for (let s = x.previousSibling; s; s = s.previousSibling) k++; path.push(k); }
    if (kind === SUBMIT) e.preventDefault();
    const typed = kind === INPUT ? (t.type === 'checkbox' || t.type === 'radio' ? (t.checked ? '1' : '') : String(t.value ?? '')) : kind === KEYDOWN || kind === KEYUP ? (e.isComposing ? '' : e.key) : '';
    stats.events++;
    let answer; busy = true; try { answer = fns.react_event_(app, kind, path.reverse(), typed, [e.clientX || 0, e.clientY || 0, e.button || 0]); } catch (x) { over(x); } finally { busy = false; }
    if (answer & 2) e.preventDefault(); if (answer & 1) turn();
  };
  return { turn, clean, app, stats, el: () => el };
}
