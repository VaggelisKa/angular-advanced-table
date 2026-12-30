---
ng-advanced-table: patch
---

Open tables with many rows of text faster. For a page of 500 rows and 12 columns, `NatGrid` takes about 20% less time and `NatTable` about 10%, and both need about half the memory. Rows with only text now copy their cells from a set that Angular draws once for each arrangement of the columns. Angular still draws the rows that show components or templates, and those that a server rendered.

A `NatTable` now keeps the text cells of a row when its columns move, when one is added or removed, and when another cell of the row stops showing text. A `NatGrid` already did. So a class or style that your app put on such a cell stays there as well.
