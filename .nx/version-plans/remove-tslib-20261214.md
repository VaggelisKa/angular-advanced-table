---
ng-advanced-table: patch
---

Drop `tslib` from the published dependencies. The ES2022 build never imported it, and Angular apps already install it through `@angular/core`. `@tanstack/angular-table` is now the only installed runtime dependency.
