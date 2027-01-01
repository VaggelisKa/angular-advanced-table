---
ng-advanced-table: patch
---

The cells of `NatGrid` and `NatTable` no longer keep the values of earlier columns when an error ended an update halfway and the next one brings columns that show more than text, such as a column with a `cellTone`. Before, they stayed wrong even after new data.
