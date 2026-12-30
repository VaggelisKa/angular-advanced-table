---
ng-advanced-table: patch
---

Go to the next page about twice as fast in `NatTable` and in a `NatGrid` without virtual scrolling. When new records replace others, their rows take over the elements of the rows that left. This only happens to rows that show nothing but text, and not to a selected row, the row with the focus or active cell, or a row that your app gave a class, `style`, `title`, `hidden` or `inert`. Records that stay keep their own elements, as before. If your app keeps a reference to a row element, adds classes or listeners to single cells by hand, or animates new rows with CSS, note that the element of a record that left can now show another one. Its `data-row-id` says which.
