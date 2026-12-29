---
ng-advanced-table: patch
---

Show a table or list inside a cell completely in Safari, as other browsers do. Safari counted its lines as lines of the cell, so the default `cellMaxLines` of `2` cut it off below its header. In Safari, `cellMaxLines` no longer applies to cells that contain a table or a `nat-list`.
