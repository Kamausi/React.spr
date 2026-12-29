// As much of a browser's page as host.js needs, for tests in Node: elements, texts, attributes, and events that go to the root.
'use strict';
const HTML = 'http://www.w3.org/1999/xhtml', VOID = new Set(['input', 'br', 'img', 'hr', 'meta', 'link', 'area', 'col', 'source', 'wbr']);
class Node {
  constructor(doc) { this.ownerDocument = doc; this.parentNode = null; this.kids = []; }
  get childNodes() { return this.kids; }
  get firstChild() { return this.kids[0] || null; }
  get lastChild() { return this.kids[this.kids.length - 1] || null; }
  get nextSibling() { const p = this.parentNode; return (p && p.kids[p.kids.indexOf(this) + 1]) || null; }
  get previousSibling() { const p = this.parentNode; return (p && p.kids[p.kids.indexOf(this) - 1]) || null; }
  remove() { const p = this.parentNode; if (!p) return; p.kids.splice(p.kids.indexOf(this), 1); this.parentNode = null; }
  insertBefore(x, next) {
    if (next === x || (next && next.parentNode !== this)) throw new Error('insertBefore: not a child of this element');
    if (x instanceof Fragment) { for (const k of [...x.kids]) this.insertBefore(k, next); return x; }
    const doc = this.ownerDocument; if (x.parentNode && !(x.parentNode instanceof Fragment)) { doc.moves++; doc.where.set(this, (doc.where.get(this) || 0) + 1); } else doc.added++;
    x.remove(); const i = next ? this.kids.indexOf(next) : this.kids.length; this.kids.splice(i, 0, x); x.parentNode = this; return x;
  }
  appendChild(x) { return this.insertBefore(x, null); }
  contains(x) { for (; x; x = x.parentNode) if (x === this) return true; return false; }
}
class Fragment extends Node { constructor(doc) { super(doc); this.nodeType = 11; } }      // (what's in one of these isn't on the page yet)
class Text extends Node {
  constructor(doc, s) { super(doc); this.nodeValue = String(s); this.nodeType = 3; }
  cloneNode() { return new Text(this.ownerDocument, this.nodeValue); }
  get textContent() { return this.nodeValue; }
  html() { return this.nodeValue.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
}
class Element extends Node {
  constructor(doc, ns, name) {
    super(doc); this.nodeType = 1; this.namespaceURI = ns; this.localName = name; this.attributes = new Map(); this.heard = [];
    if (name === 'input' || name === 'textarea' || name === 'select') { this.typed = ''; Object.defineProperty(this, 'value', { get() { return this.typed; }, set(v) { this.typed = String(v); } }); }
    if (name === 'input') this.checked = false;
    this.classList = { add: (c) => { const s = this.classes(); s.add(c); this.attributes.set('class', [...s].join(' ')); }, remove: (c) => { const s = this.classes(); s.delete(c); this.attributes.set('class', [...s].join(' ')); } };
  }
  classes() { return new Set((this.attributes.get('class') || '').split(' ').filter(Boolean)); }
  get type() { return this.attributes.get('type') || (this.localName === 'input' ? 'text' : ''); }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }
  removeAttribute(k) { this.attributes.delete(k); }
  cloneNode(deep) {
    const c = new Element(this.ownerDocument, this.namespaceURI, this.localName); c.attributes = new Map(this.attributes); if ('typed' in this) c.typed = this.typed; if ('checked' in this) c.checked = this.checked;
    if (deep) for (const k of this.kids) { const x = k.cloneNode(true); x.parentNode = c; c.kids.push(x); } return c;
  }
  get textContent() { return this.kids.map((k) => k.textContent).join(''); }
  set textContent(s) { for (const k of this.kids) k.parentNode = null; this.kids = []; if (s !== '') this.appendChild(new Text(this.ownerDocument, s)); }
  addEventListener(kind, f) { this.heard.push([kind, f]); }
  focus() { this.ownerDocument.activeElement = this; }
  // (attributes in the order of their names: it's no difference which one was set first)
  html() {
    const a = [...this.attributes].filter(([k, v]) => k !== 'class' || v !== '').sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([k, v]) => ` ${k}="${v}"`).join(''), own = ('typed' in this && this.typed ? ` :value="${this.typed}"` : '') + (this.checked ? ' :checked' : '');
    return VOID.has(this.localName) ? `<${this.localName}${a}${own}>` : `<${this.localName}${a}${own}>${this.inner()}</${this.localName}>`;
  }
  inner() { return this.kids.map((k) => k.html()).join(''); }
}
function page() {
  const doc = { moves: 0, added: 0, where: new Map(), title: '', activeElement: null, waiting: [] }, make = (n) => new Element(doc, HTML, n);
  Object.assign(doc, { createElement: make, createElementNS: (ns, n) => new Element(doc, ns, n), createTextNode: (s) => new Text(doc, s), createDocumentFragment: () => new Fragment(doc), head: make('head') });
  doc.defaultView = { requestIdleCallback: () => 0, requestAnimationFrame: (f) => doc.waiting.push(f) }; const root = make('div');
  // as a browser would: the event goes to whoever listens at the root
  const send = (target, kind, more = {}) => { const e = { target, stopped: false, preventDefault() { this.stopped = true; }, ...more }; for (const [k, f] of root.heard) if (k === kind) f(e); return e.stopped; };
  return { doc, root, send };
}
module.exports = { page, Element, Text };
