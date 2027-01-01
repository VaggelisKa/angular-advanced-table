---
ng-advanced-table: patch
---

Scroll a `NatGrid` with `natTableVirtualize` a little faster in Chromium: about 8% less work per frame when its cells hold web components that measure themselves. Chromium lays out a table inside a flex box twice, so there the scroll box around the table is now a flex box only while it shows a loading, empty or error message, as in a grid that draws every row. Other browsers keep the flex box.
