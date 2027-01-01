---
ng-advanced-table: patch
---

Sort long lists faster. Turning a sort around, or changing data while a column is sorted, now starts from the order the rows already have, also when several columns are sorted. With 100,000 rows in a virtual `NatGrid`, turning a sort around takes about a third of the time, and an edit in the sorted column a little more than half. Sorted by two columns, an edit takes about 70% of the time, and going back to that sort about half. New data that the last order does not fit is sorted from its own order, as a new table would. The order of the rows stays the same.
