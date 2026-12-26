---
ng-advanced-table: patch
---

Keep the scroll position of a `NatGrid`, and of the page around it, in two more cases in Safari. Replacing all columns, or the way they fill their cells, moved a scrolled grid. In Safari 27, sorting near the last rows could take the user along with a row to the other end of the table.
