---
ng-advanced-table: patch
---

Go to the next page about twice as fast in `NatTable` and in a `NatGrid` without virtual scrolling. When new records replace others, their rows take over the elements of the rows that left. This only happens to rows of plain text. A row gets a new element, as before, if it is selected, has the focus or the active cell, plays a CSS animation when it comes in, or if anything but the table changed an attribute, a class, a style or a node in it. Records that stay keep their own elements. If your app adds listeners to rows or cells by hand, or keeps a reference to a row element, note that the element of a record that left can now show another one. Its `data-row-id` says which.
