---
ng-advanced-table: patch
---

Speed up opening and reordering rows in `NatTable` with custom cells. When a column sets the width of a component cell, only the content wrapper needs to clip its contents. Moving rows now checks for visible focus only in cells that have focus within them.
