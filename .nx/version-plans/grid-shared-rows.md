---
ng-advanced-table: patch
---

Open, sort, update and scroll `NatGrid` faster. It now draws its rows with the same code as `NatTable`: a row compares its values first and is skipped when nothing changed, instead of asking every cell. A cell still keeps its element and its focus when its value, its content or the order of rows and columns changes.

Three details of a body cell are now as in `NatTable`:

- It has an inline `width` or `--nat-table-cell-max-lines` only if its `<col>` or the styles don't set that already.
- A `cell` callback that returns text can't inject `GRID_CELL`. Components and templates in a cell still can.
- A class that an app adds to the element by hand goes away when the column's own classes change, for example when it is pinned.

Also fixes cells of `NatGrid` and `NatTable` that could stop reacting to signals after the callback of another cell threw an error.
