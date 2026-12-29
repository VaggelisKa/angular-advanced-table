---
ng-advanced-table: patch
---

Make the table styles smaller. They no longer copy each `--nat-table-*` variable into an internal `--sys-nat-table-*` one. The default look and the way your variables apply stay the same. One case differs: when an element inside a `nat-table-surface` resets a variable to `initial`, or gives it an invalid value, it now gets the built-in default instead of the value the surface has.
