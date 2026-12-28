---
ng-advanced-table: patch
---

Open and update `NatTable` rows with component cells with a little less work: a row reads each plain value once and creates fewer objects. If a component fails while its column goes away, the other removed columns can come back. Angular's exhaustive development check no longer reports an error for a value component next to an empty or object field.
