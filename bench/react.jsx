// React, with hooks: rows are memo components, so that those that didn't change aren't worked out again.
import { memo, useReducer } from 'react';
import { createRoot } from 'react-dom/client';
import { rows, BUTTONS } from './data.js';

const reducer = (s, a) => {
  switch (a.type) {
    case 'run': return { data: rows(1000), selected: 0 };
    case 'runlots': return { data: rows(10000), selected: 0 };
    case 'add': return { data: s.data.concat(rows(1000)), selected: s.selected };
    case 'update': { const data = s.data.slice(0); for (let i = 0; i < data.length; i += 10) { const r = data[i]; data[i] = { id: r.id, label: r.label + ' !!!' }; } return { data, selected: s.selected }; }
    case 'clear': return { data: [], selected: 0 };
    case 'swaprows': { const d = s.data; return d.length > 998 ? { data: [d[0], d[998], ...d.slice(2, 998), d[1], d[999], ...d.slice(1000)], selected: s.selected } : s; }
    case 'remove': { const i = s.data.findIndex((d) => d.id === a.id); return { data: [...s.data.slice(0, i), ...s.data.slice(i + 1)], selected: s.selected }; }
    case 'select': return { data: s.data, selected: a.id };
  }
  return s;
};
const Row = memo(({ item, selected, dispatch }) => (
  <tr className={selected ? 'danger' : ''}>
    <td className="col-md-1">{item.id}</td>
    <td className="col-md-4"><a onClick={() => dispatch({ type: 'select', id: item.id })}>{item.label}</a></td>
    <td className="col-md-1"><a onClick={() => dispatch({ type: 'remove', id: item.id })}><span className="glyphicon glyphicon-remove" aria-hidden="true" /></a></td>
    <td className="col-md-6" />
  </tr>
), (p, n) => p.selected === n.selected && p.item === n.item);
const Button = memo(({ id, title, dispatch }) => <button type="button" className="btn" id={id} onClick={() => dispatch({ type: id })}>{title}</button>);
const Main = () => {
  const [{ data, selected }, dispatch] = useReducer(reducer, { data: [], selected: 0 });
  return (
    <div className="container">
      <div className="jumbotron"><h1>Rows</h1>{BUTTONS.map(([id, title]) => <Button key={id} id={id} title={title} dispatch={dispatch} />)}</div>
      <table className="table"><tbody>{data.map((item) => <Row key={item.id} item={item} selected={selected === item.id} dispatch={dispatch} />)}</tbody></table>
    </div>
  );
};
createRoot(document.getElementById('page')).render(<Main />);
