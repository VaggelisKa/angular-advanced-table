---
ng-advanced-table: minor
---

**Breaking:** three details of a body cell in `NatGrid` are now as in `NatTable`, because both draw their rows with the same code. `NatGrid` opens, sorts, updates and scrolls faster: a row compares its values first and is skipped when nothing changed, instead of asking every cell. A cell still keeps its element and its focus when its value, its content or the order of rows and columns changes. The TypeScript API stays the same.

Check these if you upgrade:

- Tests and styles that read a cell's inline `width` or `--nat-table-cell-max-lines`. A cell has them only if its `<col>` or the styles don't set that already.
- A `cell` callback that returns text and injects `GRID_CELL`. It is no longer provided there. Components and templates in a cell still get it.
- A class that you add to a cell's element by hand. It goes away when the column's own classes change, for example when it is pinned.

Also fixes cells of `NatGrid` and `NatTable` that could stop reacting to signals after the callback of another cell threw an error.
