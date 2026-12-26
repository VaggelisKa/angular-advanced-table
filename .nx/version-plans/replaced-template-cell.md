---
ng-advanced-table: patch
---

Replace the `cell` callback of a `NatTable` column without an error when the app queries inside the template that the callback returned, for example with `viewChildren`. The table threw NG0600 and the row stayed broken.
