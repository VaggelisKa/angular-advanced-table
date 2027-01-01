---
ng-advanced-table: patch
---

Open a table with 1,000 or more records sooner in Chrome, Edge and other Chromium browsers. The table writes its record count in the text for screen readers, and the first number that `Intl` formats on a page takes about 10 ms. Numbers below 1,000 already skipped `Intl`. Now larger whole numbers do too, with the separators that `Intl` writes in Chromium, for the locales `en`, `en-US`, `en-GB`, `da`, `da-DK`, `fi`, `fi-FI`, `nb`, `nb-NO`, `no`, `no-NO`, `sv`, `sv-SE` and `sv-FI`. The text stays the same. If a later Chromium changes a separator, these numbers follow with an update of the library. Safari, Firefox, servers without a `window`, all other locales, and apps that replace the `Intl.NumberFormat` constructor still go through `Intl`.
