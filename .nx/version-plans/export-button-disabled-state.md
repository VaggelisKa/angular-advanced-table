---
ng-advanced-table: patch
---

Keep the `[disabled]` value that the app sets on a `natTableExport` button while an export runs. When the export ended, the button went back to the state it had at the start, so a button that the app had disabled could be pressed.
