---
ng-advanced-table: patch
---

Render custom `cell` callbacks in `NatTable` with less work when the table opens or its data changes. Callbacks still run for every published row, so in-place edits, row and table state and outside signals stay current. Component cells keep their instances, and only cells with new content update the page. Applies by default, without `immutableRows`.
