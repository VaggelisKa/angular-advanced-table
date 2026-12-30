---
ng-advanced-table: patch
---

Go to the next page about twice as fast in `NatTable` and in a `NatGrid` without virtual scrolling. When new records replace others, their rows take over the elements of the rows that left. This only happens to rows of plain text. A row gets a new element, as before, if it or its new record is selected, if it has the focus or the active cell, or if your app animates it or changed an attribute, class, style or node in it. If your rows play a CSS animation, every new record still gets a new row that plays it. Records that stay keep their own elements. If your app adds listeners to rows or cells by hand, keeps a reference to a row element, watches rows with a `ResizeObserver` or `IntersectionObserver`, waits for new ones with a `MutationObserver` or styles them with `@starting-style`, note that the element of a record that left can now show another one. Its `data-row-id` says which.
