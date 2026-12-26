---
ng-advanced-table: patch
---

Render `natTableCell` templates that bind their column id inside `@if` or `@for`, such as `@for (id of ids; track id) { <ng-template [natTableCell]="id"> }`. `NatGrid`, `NatTable` and `NatList` threw NG0950 because they read the id before Angular had set it.
