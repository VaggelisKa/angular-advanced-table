---
ng-advanced-table: patch
---

Open and update `NatTable` faster when `cell` callbacks return text, such as a formatted number or date. These cells now render like plain text cells. A row changes to general cells while one of its callbacks returns a component or a template. Callbacks run as often as before, with one exception: when a signal that one of them reads changes for the first time, the other text callbacks of that row run once more. Production builds of `NatTable` also leave out code that only `NatGrid`, `NatList` and the dev-mode warnings need.
