<!-- Svelte 5: runes -->
<script>
  import { rows, BUTTONS } from './data.js';
  let data = $state.raw([]), selected = $state.raw(0);
  const build = (n) => rows(n).map((r) => { let label = $state.raw(r.label); return { id: r.id, get label() { return label; }, set label(v) { label = v; } }; });
  const does = {
    run: () => { data = build(1000); selected = 0; }, runlots: () => { data = build(10000); selected = 0; }, add: () => { data = [...data, ...build(1000)]; }, clear: () => { data = []; selected = 0; },
    update: () => { for (let i = 0; i < data.length; i += 10) data[i].label += ' !!!'; },
    swaprows: () => { if (data.length > 998) { const d = data.slice(), x = d[1]; d[1] = d[998]; d[998] = x; data = d; } },
  };
  const remove = (id) => { const d = data.slice(); d.splice(d.findIndex((r) => r.id === id), 1); data = d; };
</script>
<div class="container">
  <div class="jumbotron"><h1>Rows</h1>{#each BUTTONS as [id, title]}<button type="button" class="btn" {id} onclick={does[id]}>{title}</button>{/each}</div>
  <table class="table"><tbody>{#each data as row (row.id)}<tr class={selected === row.id ? 'danger' : ''}><td class="col-md-1">{row.id}</td><td class="col-md-4"><a onclick={() => { selected = row.id; }}>{row.label}</a></td><td class="col-md-1"><a onclick={() => remove(row.id)}><span class="glyphicon glyphicon-remove" aria-hidden="true"></span></a></td><td class="col-md-6"></td></tr>{/each}</tbody></table>
</div>
