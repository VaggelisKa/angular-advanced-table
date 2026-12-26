---
ng-advanced-table: patch
---

Keep the scroll position of a `NatGrid` or `NatTable`, and of the page around it, in Safari. Sorting a scrolled table moved it to the start or close to it, and in Safari 27 a scrolled page could end up below the table. In a `NatGrid`, replacing all columns, or the way they fill their cells, could do the same, and so could a data update that replaces tall custom cells.
