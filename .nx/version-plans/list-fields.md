---
ng-advanced-table: patch
---

`nat-list` opens and updates faster. Text fields are written straight into the item instead of going through TanStack's `flexRender`. With 500 items of 12 fields, the list opens in about a third less time, and an edit of one item takes about 80% less.

A field that throws an error no longer stops the list. When a `cell` callback, an accessor or the component of a field throws, that field stays blank and all other fields show the new data. The error still reaches your `ErrorHandler`, after the page is up to date. When several fields fail in one update, it gets the first error. The field comes back with the next good data. This is how `nat-table` and `nat-grid` already work. Before, the list kept its old content for good, also after good data arrived.
