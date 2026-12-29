// The page's half of React.spr: does what the program says has to be done, and tells it what has happened.
// Its text is copied into every page, so it can use nothing from outside itself.
//   root: the element that the program describes; fns: the program's functions; app: what its `start` gave
function reactHost(root, fns, app, complain) {
  // (the numbers are those in react.spr)
  const EVENTS = ['', 'click', 'dblclick', 'input', 'change', 'submit', 'keydown', 'keyup', 'focusin', 'focusout', 'pointerdown', 'pointermove', 'pointerup', 'contextmenu', 'wheel'], INPUT = 3, SUBMIT = 5, KEYDOWN = 6, KEYUP = 7;
  const doc = root.ownerDocument, win = doc.defaultView, SVG = 'http://www.w3.org/2000/svg', ui = fns.react_ui_(app);
  const el = [null, root], specs = new Map(), waiting = [], sheets = []; let busy = false, asked = 0, before = 0, stats = { turns: 0, events: 0 };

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
    else if (!unsafe(k, v)) x.setAttribute(k, v);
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
  const act = () => {
    const list = ui.todo, n = list.length; if (!n) return;
    const v = list.view(), I = new Int32Array(v.buffer, v.byteOffset, 2 * n), W = ui.say.read(), open = [];
    let i = 0, w = 0, top = null, next = null, cur = null, last = null, mine = null, model = null, paths = null;
    const num = () => I[2 * i++], put = (x) => { if (cur) cur.appendChild(x); else top.insertBefore(x, next); last = x; };
    while (i < n) switch (num()) {
      case 1: { const id = num(), up = el[num()]; let k = num(); if (k < 8) { let c = up.firstChild; while (k-- > 0) c = c.nextSibling; el[id] = c; } else el[id] = up.childNodes[k]; break; }
      case 2: el[num()].nodeValue = W[w++]; break;
      case 3: set(el[num()], W[w++], W[w++]); break;
      case 4: unset(el[num()], W[w++]); break;
      case 5: top = el[num()]; next = el[num()]; cur = last = mine = null; break;
      case 6: open.push(cur); cur = make(W[w++], cur || top); break;
      case 7: set(cur, W[w++], W[w++]); break;
      case 8: put(doc.createTextNode(W[w++])); break;
      case 9: { const x = cur; cur = open.pop(); put(x); break; }
      case 10: {      // like the first of those before it
        if (last !== mine) { model = last; paths = null; }
        const x = model.cloneNode(true); let k = num(); if (k && !paths) paths = pathsOf(model);
        while (k-- > 0) { let y = x; for (const step of paths[num()]) y = step ? y.nextSibling : y.firstChild; if (num()) set(y, W[w++], W[w++]); else y.nodeValue = W[w++]; }
        put(x); mine = x; break;
      }
      case 11: { const x = el[num()]; if (top.moveBefore) top.moveBefore(x, next); else top.insertBefore(x, next); last = x; break; }
      case 12: { const p = el[num()]; let c = p.childNodes[num()]; for (let k = num(); k > 0; k--) { const a = c.nextSibling; c.remove(); c = a; } break; }
      case 13: el[num()].textContent = ''; break;
      case 14: el[num()] = undefined; break;
      case 15: { const kind = num(); root.addEventListener(EVENTS[kind], (e) => happened(kind, e)); break; }
      case 16: { const x = el[num()]; later.push([x, null]); break; }
      case 17: doc.title = W[w++]; break;
      case 18: { const k = num(); if (!sheets[k]) { sheets[k] = doc.createElement('style'); doc.head.appendChild(sheets[k]); } sheets[k].textContent = W[w++]; break; }
      default: throw new Error('the page and React.spr are of different versions');
    }
    if (later.length) { const all = later; later = []; for (const [x, v] of all) if (v === null) x.focus(); else if (x.value !== v) x.value = v; }
  };

  // One turn: the program describes the page, and what's different is done.
  const turn = () => {
    if (busy) return; busy = true;
    try { let left = 50, more; do { stats.turns++; more = fns.react_turn_(app); act(); } while (more & 1 && --left > 0); if (more & 2 && !asked) asked = win.requestAnimationFrame(moving); }
    catch (e) { complain(String(e && e.message || e)); throw e; }
    finally { busy = false; }
    while (waiting.length) { const [kind, e] = waiting.shift(); happened(kind, e); }
  };
  const moving = (t) => { asked = 0; fns.react_time_(app, before ? Math.min(0.1, (t - before) / 1000) : 0); before = t; turn(); if (!asked) before = 0; };

  const happened = (kind, e) => {
    if (busy) { waiting.push([kind, e]); return; }      // (an element that's taken away while it has the focus says so at once)
    const t = e.target, path = [];
    for (let x = t; x !== root; x = x.parentNode) { if (!x) return; let k = 0; for (let s = x.previousSibling; s; s = s.previousSibling) k++; path.push(k); }
    if (kind === SUBMIT) e.preventDefault();
    const typed = kind === INPUT ? (t.type === 'checkbox' || t.type === 'radio' ? (t.checked ? '1' : '') : String(t.value ?? '')) : kind === KEYDOWN || kind === KEYUP ? (e.isComposing ? '' : e.key) : '';
    stats.events++;
    let answer; busy = true; try { answer = fns.react_event_(app, kind, path.reverse(), typed, [e.clientX || 0, e.clientY || 0, e.button || 0]); } catch (x) { complain(String(x && x.message || x)); throw x; } finally { busy = false; }
    if (answer & 2) e.preventDefault(); if (answer & 1) turn();
  };
  return { turn, app, stats, el };
}
