---
ng-advanced-table: patch
---

When several cells of `NatGrid` or `NatTable` fail in the same update, the first error is reported at once and the others when their cells fail again in later updates, one for each update. Before, only the first one was ever reported. The same error in several rows of one column is still reported once.
