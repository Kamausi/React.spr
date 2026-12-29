// The same rows for everybody.
const A = ['pretty', 'large', 'big', 'small', 'tall', 'short', 'long', 'handsome', 'plain', 'quaint', 'clean', 'elegant', 'easy', 'angry', 'crazy', 'helpful', 'mushy', 'odd', 'unsightly', 'adorable', 'important', 'inexpensive', 'cheap', 'expensive', 'fancy'];
const C = ['red', 'yellow', 'blue', 'green', 'pink', 'brown', 'purple', 'brown', 'white', 'black', 'orange'], N = ['table', 'chair', 'house', 'bbq', 'desk', 'car', 'pony', 'cookie', 'sandwich', 'burger', 'pizza', 'mouse', 'keyboard'];
let seed = 1, next = 1;
const pick = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
export const rows = (n) => { const all = new Array(n); for (let i = 0; i < n; i++) all[i] = { id: next++, label: `${A[pick(A.length)]} ${C[pick(C.length)]} ${N[pick(N.length)]}` }; return all; };
export const BUTTONS = [['run', 'Create 1,000 rows'], ['runlots', 'Create 10,000 rows'], ['add', 'Append 1,000 rows'], ['update', 'Update every 10th row'], ['clear', 'Clear'], ['swaprows', 'Swap Rows']];
