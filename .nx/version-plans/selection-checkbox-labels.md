---
ng-advanced-table: patch
---

Tables with selection checkboxes update faster. Each checkbox now looks up only its own label when the table updates, instead of the labels of all table controls. With 500 rows, clearing the selection of a row takes about a quarter less time, and an edit of one row about 14% less. The labels stay the same.
