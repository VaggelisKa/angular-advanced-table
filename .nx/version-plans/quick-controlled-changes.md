---
ng-advanced-table: patch
---

Keep every change when a user makes several before the table renders again and the app controls that state through `[query]` or `[state]`. Before, each change started from the bound value, so in a zoneless app two quick clicks on row checkboxes selected only the second row. The same happened to column filters, visibility, pinning and widths, paging, and adding sort columns with shift-click. The app now gets one proposal with all of the changes, and it can still ignore or adjust it.
