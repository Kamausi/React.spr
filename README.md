# React.spr

Web pages with buttons, forms and lists, written in [Sprout](https://github.com/Kamausi/Sprout), after the example of
React. You describe the page as it should be now; React.spr finds out what's different and changes only that. A page is
one HTML file with everything in it, and the program in it runs as WebAssembly.

**This is an early version.** It works and it's tested, but it's still growing. On the usual benchmark it's more than three times as
fast as React ([how fast it is](#how-fast-it-is)).

```nim
import react

struct App { ui: react.UI, count: int }

fn start() -> App { App { ui: react.ui(), count: 0 } }

fn view(a: inout App) {
  react.put(a.ui, "h1", "Hello")
  if react.button(a.ui, "Clicked " + str(a.count) + " times") { a.count += 1 }
}
```

There are no hooks, no `setState` and no callbacks: `react.button` says yes in the turn in which somebody clicked it, and
what you change then is on the page right after.

## Try it

You need [Node](https://nodejs.org), and Sprout itself:

```
git clone https://github.com/Kamausi/Sprout
export PATH="$PATH:$PWD/Sprout/bin"
```

Then a page takes four lines:

```
sprout new shop react      # a folder with a first page in it
cd shop
sprout dev                 # shows the page, and anew whenever you save
sprout build               # makes app.html: one file, no server, nothing from the net
```

A larger page is in [examples/todo.spr](examples/todo.spr): in a copy of this repository, `sprout dev examples/todo.spr` shows it.

## What there is

| | |
|---|---|
| `react.open(ui, "div.card")` ... `react.close(ui)` | an element with whatever is described in between; its name can have classes, an id and attributes, as in a style sheet |
| `react.put(ui, "h1", "Hello")`, `react.text(ui, s)`, `react.empty(ui, "hr")` | an element with only text in it; just text; an element with nothing in it. Text is never read as HTML |
| `react.set(ui, "href", s)`, `react.flag(ui, "disabled", yes)`, `react.class_if(ui, "chosen", yes)`, `react.style(ui, css)` | attributes of the element that's open |
| `react.button(ui, label)`, `react.link(ui, label, url)`, `react.input(ui, now, hint)`, `react.check(ui, label, now)` | things to use. They give back what happened: a click, or what's in the field now |
| `react.clicked(ui)`, `react.double_clicked(ui)`, `react.submitted(ui)`, `react.focused(ui)`, `react.left(ui)`, `react.typed(ui, now)`, `react.entered(ui)` | what happened to the element that's open |
| `react.key(ui, id)` | what the next element is called: the rows of a list keep what's in them when they move |
| `if react.row(ui, "li", id, name, price) { ...; react.close(ui) }` | a row of a long list, with a key. It says whether there's anything new to show in it: what's in it depends only on that text and that number. If they're as they were, the row stays as it is and is closed already |
| `if react.changed(ui, name, count) { ... }` | the same for any other element that's open |
| `react.state(ui, "open", 0)`, `react.get(ui, s)`, `react.let_be(ui, s, v)` | a number that an element keeps for as long as it's on the page |
| `react.fresh(ui)`, `react.frame(ui)`, `react.stop(ui)` | is it new; another turn with the next picture; the browser isn't to do what it would do by itself |

## How fast it is

The usual benchmark for such libraries: a table with 1,000 or 10,000 rows. Milliseconds from the click until the library is done
with the page, its own work and the browser's for making and changing elements; the middle one of 24 times, in Chromium on
a server with four cores (Intel Xeon, 2.1 GHz) and no graphics card (`bench/run.js`):

| | React.spr | React 19.3 | Preact 11.3 | Vue 3.5 | Svelte 5.63 | Solid 1.9 | by hand |
|---|---:|---:|---:|---:|---:|---:|---:|
| make 1,000 rows | 3.23 | 7.46 | 10.2 | 5.05 | 3.94 | **3.15** | 2.48 |
| replace 1,000 rows | **5.91** | 13.0 | 15.6 | 8.90 | 7.02 | 6.03 | 4.60 |
| change every 10th of 1,000 | 0.54 | 1.10 | 1.07 | 0.72 | 0.43 | **0.40** | 0.27 |
| mark one of 1,000 | 0.24 | 0.57 | 0.54 | 0.35 | 0.50 | **0.16** | 0.05 |
| swap two of 1,000 | **0.32** | 6.50 | 0.56 | 0.47 | 0.51 | 0.38 | 0.12 |
| remove one of 1,000 | **0.31** | 0.82 | 0.49 | 1.56 | 0.45 | 0.37 | 0.08 |
| make 10,000 rows | 33.5 | 253 | 116 | 50.3 | 36.7 | **29.0** | 23.5 |
| 1,000 more after 10,000 | **4.75** | 13.0 | 13.1 | 7.49 | 7.66 | 4.84 | 2.23 |
| clear 1,000 rows | **2.55** | 5.06 | 3.93 | 3.18 | 2.88 | 2.68 | 2.43 |
| all of them (geometric mean) | 1.67 | 5.60 | 3.75 | 2.78 | 2.17 | **1.58** | 0.83 |

React.spr is first at five of the nine. Solid is first at the other four, and 6% ahead on average; "by hand" is JavaScript written
for this one table, with no library at all. Until the page is laid out as well, everybody is much closer together, because then
most of the time is the browser's own: 8.50 on average for React.spr, 15.8 for React, 11.9 for Preact, 10.1 for Vue, 9.65 for Svelte,
8.17 for Solid, 7.35 by hand. Differences below 10% mean nothing here: the next run may turn them round.

Everybody gets the way that its own documentation recommends for long lists: `memo` in React and Preact, `v-memo` in Vue, `<For>` in
Solid, a keyed `{#each}` in Svelte, `react.row` here.

What it costs: the page is 119 KB, 39 KB zipped, because all of React.spr is in it. React's is 226 and 70 KB, Vue's 60 and 24, Svelte's
73 and 28, Preact's 19 and 8, Solid's 17 and 7.

## Tests

```
node tests/turns.js             # random pages one after the other, against a small stand-in for a browser
node tests/page.js              # forms, focus, drawings, dangerous addresses and long texts, in Chromium (needs Playwright)
UI=folder node bench/run.js     # the usual benchmark with a table of rows, in Chromium, against React, Preact, Vue, Svelte, Solid and by hand
```

`folder` is where `npm install react react-dom preact vue svelte solid-js @babel/core babel-preset-solid esbuild` was run.

## Licence

MIT. React.spr is written from scratch and has no code of React in it. React belongs to Meta; this project has nothing to do
with them.
