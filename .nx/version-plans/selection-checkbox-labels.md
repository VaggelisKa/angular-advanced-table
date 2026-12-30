---
ng-advanced-table: patch
---

Tables with the selection column from `withNatTableSelectionColumn` update faster. Each checkbox now looks up only its own label when the table updates, instead of the labels of all table controls. The labels stay the same.
