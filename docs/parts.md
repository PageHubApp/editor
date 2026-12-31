# Names and parts lists

The editor works out what an element is, and which list it belongs to, by reading the page. There is no
description per component, so hand-made markup gets the same names and lists as anything from the Add panel.

Code: `packages/editor/src/features/parts/`.

## Names

`nodeName(h)` is the one name used in Layers, the toolbar, the breadcrumb and the inspector:

1. `data-edit-name`, the name a person typed. It always wins.
2. `partName(h)`: its place in a list ("Pricing", "Pricing content", "Slide 2"), what the list is ("Tabs",
   "Accordion", "Options"), or what the tag, role or layout says ("Header", "Popup", "Column").
3. The element's label from the Add panel, then its tag.

Only the general words ("Tabs", "Slides"…) are fixed, in `partNames.ts`.

## Lists

`listAt(root)` in `structure.ts` finds a list from the shape of the markup:

- Items that repeat: `<details>`, `<li>`, table rows, links, buttons, form fields, matching boxes in a grid.
- A button and what it opens are one item, joined by id (`data-tab-target`, `commandfor`, `popovertarget`,
  `aria-controls`, `data-show-target`).
- Two lists with the same names in the same order are one: a menu bar and its phone copy.
- Boxes that hold different things are not a list.

`listFor(h)` picks the list the sidebar shows for a selected element. Results are cached until the file changes.

## The sidebar

`PartsPanel` sits on top of the Component tab. Clicking an item selects it and shows it on the canvas
(`showOnCanvas.ts`), without writing anything. Its commands (`partsCommands.ts`) are each one undo step:

| Command | Does |
|---|---|
| `parts.add {root}` | Copies the last item with new ids and a new name. A tab gets its button and content together |
| `parts.move {root, index, to}` | Moves every piece of an item. The first tab stays the one that opens |
| `parts.remove {root, index}` | Removes every piece of an item |
| `parts.rename {root, index, name}` | Changes the visible text, in every copy |

A popup, menu, dropdown or cookie notice also gets a button that opens it on the canvas only.

## Making new markup work

Join a control to its content by id and keep the items alike. Check with `test/parts-structure.test.tsx`;
`SHOW=1` on `test/parts-names.test.tsx` prints the names of everything in the Add panel.
