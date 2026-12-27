---
ng-advanced-table: patch
---

`NatTable` shares a visibility check across cells in a column and reuses each mounted cell’s injector. Publishing rows refreshes the callbacks without an extra notification per row. Each callback still sees the current record, including edits made in place.
