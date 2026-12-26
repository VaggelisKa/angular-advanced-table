---
ng-advanced-table: patch
---

Keep the scroll position of a `NatGrid`, and of the page around it, when all of its columns are replaced in Safari 26 and older. It could jump to the start if a cell had focus or the styles around the grid changed at the same time. Replacing all rows while a cell has focus no longer jumps either.
