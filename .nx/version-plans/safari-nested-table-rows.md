---
ng-advanced-table: patch
---

Show a table or list inside a cell completely in Safari, as other browsers do. Safari counted its lines as lines of the cell, so the default `cellMaxLines` of `2` cut it off below its header. Right after the page opened, some of these rows could still have their full height, so equal rows looked different.
