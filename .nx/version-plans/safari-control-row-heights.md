---
ng-advanced-table: patch
---

Give rows with buttons, inputs or selects in a cell the same height in Safari. Safari counted the text inside those controls as lines of the cell, so it could ignore `cellMaxLines: 1` or cut off the bottom of the controls, and equal rows could get different heights. In Safari, cells with several of these controls side by side now only follow a `cellMaxLines` of `1`, and only in columns with a width.
