// Solid: signals, and the few places that show them.
import { createSignal, createSelector, batch, For } from 'solid-js';
import { render } from 'solid-js/web';
import { rows, BUTTONS } from './data.js';
const build = (n) => rows(n).map((r) => { const [label, setLabel] = createSignal(r.label); return { id: r.id, label, setLabel }; });
const Main = () => {
  const [data, setData] = createSignal([]), [selected, setSelected] = createSignal(null), isSelected = createSelector(selected);
  const does = {
    run: () => setData(build(1000)), runlots: () => setData(build(10000)), add: () => setData((d) => [...d, ...build(1000)]), clear: () => setData([]),
    update: () => batch(() => { for (let i = 0, d = data(); i < d.length; i += 10) d[i].setLabel((l) => l + ' !!!'); }),
    swaprows: () => { const d = data().slice(); if (d.length > 998) { const x = d[1]; d[1] = d[998]; d[998] = x; setData(d); } },
  };
  const remove = (id) => setData((d) => { const i = d.findIndex((x) => x.id === id); return [...d.slice(0, i), ...d.slice(i + 1)]; });
  return (
    <div class="container">
      <div class="jumbotron"><h1>Rows</h1><For each={BUTTONS}>{([id, title]) => <button type="button" class="btn" id={id} onClick={does[id]}>{title}</button>}</For></div>
      <table class="table"><tbody><For each={data()}>{(row) => {
        const id = row.id;
        return <tr class={isSelected(id) ? 'danger' : ''}><td class="col-md-1" textContent={id} /><td class="col-md-4"><a onClick={[setSelected, id]} textContent={row.label()} /></td><td class="col-md-1"><a onClick={[remove, id]}><span class="glyphicon glyphicon-remove" aria-hidden="true" /></a></td><td class="col-md-6" /></tr>;
      }}</For></tbody></table>
    </div>
  );
};
render(() => <Main />, document.getElementById('page'));
