---
ng-advanced-table: patch
---

Fill the whole region with `columnSizingMode="fill"` when a column reaches its `maxSize`. The width that column could not take was lost, which left a gap at the end of the table. The other columns now share it. A gap remains only when every column is at its maximum.
