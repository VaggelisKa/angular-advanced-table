---
ng-advanced-table: patch
---

Open tables with many rows of text faster. For a page of 500 rows and 12 columns, `NatGrid` takes about 20% less time and `NatTable` about 10%, and both need about half the memory. Rows with only text now copy their cells from a set that Angular draws once for each arrangement of the columns. Angular still draws the rows that show components or templates, and those that a server rendered.

A `NatTable` of text now keeps its cells when a column moves across the row header, or when one value of a row stops being text. Tables that show components already did.

A cell without a value gets the same classes when its column is added later as in a table that opens with that column.
