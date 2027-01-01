---
ng-advanced-table: patch
---

Work with long selections faster. With all of 100,000 rows selected in a virtual `NatGrid`, sorting and changing a row take a little more than half of the time, and selecting or clearing one row about half. The table no longer sorts and joins the ids of all selected rows after each change to see whether the selection is a different one. It now also notices a change that only looked the same when the ids were joined with `|`: between the rows `a` and `b` and one row `a|b`, and between no row and one row whose id is empty.
