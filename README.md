# React.spr

Web pages with buttons, forms and lists, written in [Sprout](https://github.com/Kamausi/Sprout), after the example of
React. You describe the page as it should be now; React.spr finds out what's different and changes only that. A page is
one HTML file with everything in it, and the program in it runs as WebAssembly.

**This is an early version.** It works and it's tested, but it's still growing. How fast it is next to React and the others is
being measured right now.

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

You need [Node](https://nodejs.org) and Sprout's compiler, in a folder next to this one:

```
git clone https://github.com/Kamausi/Sprout
git clone https://github.com/Kamausi/React.spr
cd React.spr
node build.js examples/todo.spr todo.html
```

Then open `todo.html`. It needs no server and nothing from the net.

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
