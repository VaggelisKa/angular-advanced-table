---
ng-advanced-table: patch
---

Reduce the work of opening and updating `NatTable` rows with component cells. Rows reuse plain values already read during change detection and skip unnecessary style writes.
