# ng-advanced-table

Signals-first Angular data table built on [TanStack Table](https://tanstack.com/table). Core table APIs and the optional UI, virtualization, and i18n layers ship in one package through subpath entry points, the same shape as `@angular/cdk`.

## Install

For an Angular app that already declares `@angular/core` and `@angular/common`, add the table package plus the required Angular companion peers:

```bash
pnpm add ng-advanced-table @angular/aria @angular/cdk
```

Versioning is not SemVer. The library is still experimental, so there are no major releases yet. Breaking changes ship in minor releases. Patch releases carry fixes, refactors, and docs. Use a tilde range such as `~2.18.0` or an exact pin, and read the changelog before moving to a new minor.

If your workspace does not already declare Angular framework packages, install the full required peer set:

```bash
pnpm add ng-advanced-table @angular/core @angular/common @angular/aria @angular/cdk
```

`ng-advanced-table` installs `@tanstack/angular-table` as its table runtime. Import table authoring types, state slice types, and supported helpers such as `ColumnDef`, `NatTableUserState`, and `flexRenderComponent` from `ng-advanced-table`.

Resolved published ranges and dependency classifications:

| Package                   | Published range | Classification                                                             |
| ------------------------- | --------------- | -------------------------------------------------------------------------- |
| `@angular/core`           | `^22.2.0`       | Required peer; Angular framework singleton                                 |
| `@angular/common`         | `^22.2.0`       | Required peer; Angular framework APIs                                      |
| `@angular/aria`           | `^22.2.0`       | Required peer; grid, toolbar, and menu behaviors; pins `@angular/cdk`      |
| `@angular/cdk`            | `^22.2.0`       | Required peer; drag-drop, bidi, and overlay integrations                   |
| `@tanstack/angular-table` | `^9.3.2`        | Installed runtime dependency; table runtime and forwarded column contracts |
| `tslib`                   | `^2.8.1`        | Runtime dependency installed with `ng-advanced-table`                      |

Keep all Angular peers in app dependencies. Production entry points use `@angular/aria` and `@angular/cdk`. Install both at the same exact version. `@angular/aria` declares `@angular/cdk` as an exact-version peer. `@angular/cdk` 22.2 also peers on `@angular/forms` and `@angular/platform-browser`, which a standard Angular app already has. Keep them on the same Angular version.

## Entry points

| Import from                        | What you get                                                                                                                       |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `ng-advanced-table`                | Core table (`NatGrid`, `NatTableService`, state, accessibility, keybindings)                                                       |
| `ng-advanced-table/components`     | Companion UI: surface, pagination, column visibility, scroll controls, toolbar, header actions, selection column, export directive |
| `ng-advanced-table/render-metrics` | Optional render-metrics store, filter, panel, and synthetic metrics column                                                         |
| `ng-advanced-table/virtualization` | Opt-in fixed-height row virtualization for `NatGrid`                                                                               |
| `ng-advanced-table/locale`         | Built-in locale registry and `provide*Locales()` helpers                                                                           |

Each JavaScript entry point is built and tree-shaken independently. Importing `ng-advanced-table/components` never pulls in `ng-advanced-table/render-metrics`. The optional stock theme is marked as a side effect so production bundlers retain it. To use it, place `@import 'ng-advanced-table/components/theme.css';` at the top of `src/styles.css`.

```ts
import { NatGrid } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';
import { provideNatTableLocales } from 'ng-advanced-table/locale';
```

## Updating immutable rows in a static table

If a price change creates a new record and a new array, keep the same objects for untouched rows. With stable row IDs and plain `accessorKey` columns, `NatTable` can then skip checking those rows’ cells.

```html
<nat-table [columns]="columns" [data]="products()" accessibleName="Products" immutableRows />
```

Leave `immutableRows` off (the default) if you mutate records in place or if a getter can change without replacing its record. Replacing every object, even with an equal copy, checks every row. Custom renderers, tone callbacks and projected cell templates keep the table on its normal update path.

## Migrating from 1.x (separate packages to 2.0)

The standalone `ng-advanced-table-ui`, `ng-advanced-table-utils`, and `ng-advanced-table-locales` packages are no longer published. Install only `ng-advanced-table` and rewrite the import specifiers:

| 1.x package                 | 2.x entry point                    |
| --------------------------- | ---------------------------------- |
| `ng-advanced-table-ui`      | `ng-advanced-table/components`     |
| `ng-advanced-table-utils`   | `ng-advanced-table/render-metrics` |
| `ng-advanced-table-locales` | `ng-advanced-table/locale`         |

The core `ng-advanced-table` import and every exported symbol are unchanged. Only the package layout moved.

## Docs

Usage guides, examples, and API notes live in the [documentation site](https://angular-advanced-table.vercel.app/docs/quick-start).

## License

MIT
