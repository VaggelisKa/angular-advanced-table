---
ng-advanced-table: patch
---

Fix a page freeze when a bound `query` sets a page size that is not in the `pageSizeOptions` of `NatTablePagination`. The table now moves to the first page with the first option, as it already did for an uncontrolled page size. An `effect` that calls `patchState` on the controller no longer depends on the state that call reads internally.
