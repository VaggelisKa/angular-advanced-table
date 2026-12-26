---
ng-advanced-table: minor
---

Add `natTableFirstRows` to `ng-advanced-table/virtualization`. It shows the first rows of a large `NatTable` right away and draws the rest in short steps. On a slow device, a table of 500 rows and 12 columns shows its first rows about twice as fast, and a click to sort answers in about a third of the time. The last row then appears later than without it. Tables that do not use it work as before.
