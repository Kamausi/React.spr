// By hand: what a careful programmer would write for this one page, without any library.
import { rows, BUTTONS } from './data.js';
const page = document.getElementById('page');
page.innerHTML = `<div class="container"><div class="jumbotron"><h1>Rows</h1>${BUTTONS.map(([id, title]) => `<button type="button" class="btn" id="${id}">${title}</button>`).join('')}</div><table class="table"><tbody></tbody></table></div>`;
const body = page.querySelector('tbody'), t = document.createElement('template');
t.innerHTML = '<tr><td class="col-md-1"> </td><td class="col-md-4"><a> </a></td><td class="col-md-1"><a><span class="glyphicon glyphicon-remove" aria-hidden="true"></span></a></td><td class="col-md-6"></td></tr>';
const one = t.content.firstChild; let chosen = null;
const add = (all) => { for (const r of all) { const tr = one.cloneNode(true), a = tr.firstChild; a.firstChild.nodeValue = r.id; a.nextSibling.firstChild.firstChild.nodeValue = r.label; body.appendChild(tr); } };
const clear = () => { body.textContent = ''; chosen = null; };
const does = {
  run() { clear(); add(rows(1000)); }, runlots() { clear(); add(rows(10000)); }, add() { add(rows(1000)); }, clear,
  update() { const all = body.childNodes; for (let i = 0; i < all.length; i += 10) all[i].firstChild.nextSibling.firstChild.firstChild.nodeValue += ' !!!'; },
  swaprows() { const all = body.childNodes; if (all.length > 998) { const a = all[1], b = all[998], after = b.nextSibling; body.insertBefore(b, a); body.insertBefore(a, after); } },
};
for (const [id] of BUTTONS) document.getElementById(id).onclick = does[id];
body.onclick = (e) => { const a = e.target.closest('a'); if (!a) return; const tr = a.parentNode.parentNode; if (a.parentNode.className === 'col-md-4') { if (chosen) chosen.className = ''; (chosen = tr).className = 'danger'; } else { if (chosen === tr) chosen = null; tr.remove(); } };
