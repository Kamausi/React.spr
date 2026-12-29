// Vue 3: the template is compiled beforehand, as its build tools do it; rows are only looked at again if v-memo says so.
import { createApp, shallowRef, triggerRef } from 'vue';
import { render } from './vue.template.js';
import { rows, BUTTONS } from './data.js';
createApp({
  render,
  setup() {
    const data = shallowRef([]), selected = shallowRef(0);
    const does = {
      run() { data.value = rows(1000); selected.value = 0; }, runlots() { data.value = rows(10000); selected.value = 0; }, add() { data.value = data.value.concat(rows(1000)); }, clear() { data.value = []; selected.value = 0; },
      update() { const d = data.value; for (let i = 0; i < d.length; i += 10) d[i].label += ' !!!'; triggerRef(data); },
      swaprows() { const d = data.value; if (d.length > 998) { const x = d[1]; d[1] = d[998]; d[998] = x; triggerRef(data); } },
    };
    const remove = (id) => { const d = data.value; d.splice(d.findIndex((r) => r.id === id), 1); triggerRef(data); };
    return { data, selected, does, remove, BUTTONS, select: (id) => { selected.value = id; } };
  },
}).mount('#page');
