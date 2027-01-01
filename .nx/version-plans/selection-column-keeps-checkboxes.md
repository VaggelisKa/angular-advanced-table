---
ng-advanced-table: patch
---

Passing a new column list to a table with selection checkboxes is faster, because the checkboxes of the rows and the select-all checkbox now stay in place. With 500 rows it takes about a third of the time. A focused checkbox also keeps the focus; before, the table created every checkbox again and the focus went to the page. With your own `selectRowAriaLabel` the checkboxes of the rows are still created again, and with your own `label` or `selectAllAriaLabel` the select-all checkbox is. If you copy only the `header` or `cell` function into a column of your own, it shows the labels that were set when you called `withNatTableSelectionColumn`, not ones that arrive later.
