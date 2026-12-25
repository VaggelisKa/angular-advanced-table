---
ng-advanced-table: patch
---

Speed up data changes on large datasets in `NatGrid`, `NatTable`, and `NatList`. A new `data` array still builds a fresh row for every record, so records changed in place are read again, but each row now allocates its value and filter caches only when they are used. The `rowsById` lookup is also built on first use, and an unfiltered table no longer resets filter results on every row.
