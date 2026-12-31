---
ng-advanced-table: patch
---

`nat-list` opens and updates faster. Text fields are written straight into the item instead of going through TanStack's `flexRender`. With 500 items of 12 fields, the list opens in about a third less time, and an edit of one item takes about 80% less.

Keep updating the list when a field throws, as `nat-grid` and `nat-table` do. An error in a column's `cell` callback or accessor, or in the constructor of a component that a callback returns, stopped the list for good. The item with the error and every item below it kept their old content, also after good data arrived. Now only the failing field is blank, everything else shows the new records, and the field comes back once it works again. The error is still thrown, but once the page is up to date, and a field that keeps failing reports it once for each `data` array. After the field has worked again, its next failure is reported too. If fields of several columns fail in the same update, one error is thrown and the others go to `ErrorHandler`. An error inside a projected template, or later in a component, still stops the update.

Two details differ in a `cell` callback that calls `inject()`. `ElementRef` is now the element of the field, and no longer a comment node inside it. A clean-up registered with `DestroyRef` runs when the field goes away, and no longer when a projected template takes its place.

A `cell` callback also runs less often. It runs again for a new `data` array, for a signal that it read, and when a projected template hands its field back. After other changes, such as resizing a column, the text stays, as in `nat-table`. So a record that changes in place needs a new array, as the docs already say.
