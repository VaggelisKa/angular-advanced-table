---
ng-advanced-table: patch
---

Speed up `NatTable` and `NatGrid` in Chromium when their cells hold components that measure themselves. Chromium lays out a table inside a flex box twice, each time such a component asks for its size. The scroll box around the table is now a flex box only while it shows a loading, empty or error message. A `NatGrid` with `natTableVirtualize` stays as it was.
