---
ng-advanced-table: patch
---

Start and end a column resize faster in a large `NatGrid`. With 500 rows and 12 columns, pressing the resize handle takes about half the time, and letting go about a third less. The browser now gives the resize cursor to the rows in view only, instead of to every cell. In Safari, dragging the handle no longer selects text on the page around the table, and text that was selected before stays selected.
