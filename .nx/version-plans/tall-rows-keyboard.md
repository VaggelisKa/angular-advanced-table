---
ng-advanced-table: patch
---

Keyboard focus stays visible in a virtual `NatGrid` whose rows are drawn taller than `rowHeight`. Ctrl+End (Cmd+End on a Mac) focused the last row but left it below the visible part of the grid, and Page Up and Page Down could do the same. With `remoteRowCount`, fetched rows that are taller than their placeholders no longer push the focused row out of view either.
