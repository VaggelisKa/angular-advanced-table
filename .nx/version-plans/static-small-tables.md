---
ng-advanced-table: patch
---

Open small tables faster. The default number formatter writes whole numbers below 1,000 without creating an `Intl.NumberFormat` when the locale id is `en`, `da`, `fi`, `nb`, `no` or `sv`, with or without a region. The text is unchanged. `NatTable` renders plain text headers directly.
