---
ng-advanced-table: patch
---

Open a table with 1,000 or more records sooner. The table writes its record count in the text for screen readers, and the first number that `Intl` formats on a page takes about 15 ms in Chromium. Numbers below 1,000 already skipped `Intl`. Now larger whole numbers do too, with the separators that `Intl` writes, for the locales `en`, `en-US`, `en-GB`, `da`, `da-DK`, `fi`, `fi-FI`, `nb`, `nb-NO`, `no`, `no-NO`, `sv`, `sv-SE` and `sv-FI`. All other locales still use `Intl`. The text stays the same, except on a server whose `Intl` has no data for the locale: there, the count now has the separator of the locale, as in the browser.
