---
ng-advanced-table: patch
---

Passing a new column list to a table with selection checkboxes is faster, because the checkboxes of the rows now stay in place. With 500 rows it takes less than half the time. A focused checkbox also keeps the focus; before, the table created every checkbox again and the focus went to the page. A column with its own `selectRowAriaLabel` still gets new checkboxes.
