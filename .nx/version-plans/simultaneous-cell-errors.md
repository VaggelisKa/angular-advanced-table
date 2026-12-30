---
ng-advanced-table: patch
---

When cells in several columns of `NatGrid` or `NatTable` fail in the same update, the first error is thrown as before and the first error of each other column now goes to `ErrorHandler`. Before, only the first error was ever reported. If the rows of one column fail with different errors, the others follow when their cells run again, one for each update.
