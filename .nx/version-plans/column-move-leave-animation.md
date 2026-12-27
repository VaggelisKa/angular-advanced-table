---
ng-advanced-table: patch
---

Keep cells in the table when their column moves and their content uses `animate.leave`. In `NatTable` and `NatGrid`, the moved cells played their leave animation and then disappeared until the column was hidden and shown again. `NatTable` also draws a cell again after its old content threw an error in `ngOnDestroy`.
