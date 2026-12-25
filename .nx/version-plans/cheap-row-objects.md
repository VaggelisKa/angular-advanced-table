---
ng-advanced-table: patch
---

Speed up data changes on large datasets in `NatGrid`, `NatTable`, and `NatList`. A new `data` array still builds a fresh row for every record, so records changed in place are read again, but each row now creates its value and filter caches only when they are used. Without client pagination, the `rowsById` lookup is also built only when it is read. Unfiltered tables no longer reset filter results on every row.
