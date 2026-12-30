---
ng-advanced-table: patch
---

Sort long lists faster. Turning a sort around, or changing data while a column is sorted, now starts from the order the rows already have. With 100,000 rows in a virtual `NatGrid`, turning a sort around takes about a third of the time, and an edit in the sorted column a little more than half. The order of the rows stays the same.
