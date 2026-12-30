---
ng-advanced-table: patch
---

Moving the focus in a large table is faster. In a `NatGrid` with 500 rows, an arrow key takes about half the time in Chromium and a fifth in WebKit. The styles for the focused cell no longer make the browser look through the whole table, and text cells no longer make it lay out the table again. The look stays the same, except in these cases:

- In a table inside a cell, a cell shows cut-off content in full only while a control in that cell has the focus. Before, every cell of the inner table did while the focus was anywhere in it.
- An empty, loading or failed table inside a cell no longer changes the layout of the scroll box around the outer table.
- A text cell of a `NatGrid` that has keyboard focus no longer has `position: relative`. This only matters for an app that styles `::before` or `::after` of such a cell with `position: absolute`. Cells with components or templates keep it.
- In Chromium, the border of the table keeps the focus colour while a web component in a cell has a modal dialog open, as it already did for a plain dialog.
