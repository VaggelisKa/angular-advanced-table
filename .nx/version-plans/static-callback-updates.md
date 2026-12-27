---
ng-advanced-table: patch
---

`NatTable` shares a visibility check across cells in a column and reuses each mounted cell’s injector. Publishing rows refreshes callbacks without an extra notification per row, including when you edit records in place. If you add a component column to a text table, changing a signal and the data together now calls the renderer only for the current rows.

When a callback reuses a component definition, the table picks up changes to its inputs and listeners even if only a signal the callback reads changes.

When a projected cell template takes over, changes to signals the callback read no longer run it until the template leaves.
