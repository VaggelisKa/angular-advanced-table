Install the table, render `NatGrid` inside `NatTableSurface`, and give every table an `accessibleName` or `caption`.

## Install

```bash
pnpm add ng-advanced-table @angular/aria @angular/cdk
# or: npm install ng-advanced-table @angular/aria @angular/cdk
# or: yarn add ng-advanced-table @angular/aria @angular/cdk
```

Keep `@angular/core` and `@angular/common` (plus `@angular/forms` and `@angular/platform-browser`, which `@angular/cdk` peers on) in your Angular app dependencies, all on the same Angular 22 release, 22.2 or newer. This installs the stable release. See [Release channels](#release-channels) for the nightly channel.

Install `@angular/aria` and `@angular/cdk` at the same exact version, for example both `22.2.1`. `@angular/aria` pins `@angular/cdk` to its own exact version, so mismatched versions produce peer-dependency conflicts.

Versioning is not SemVer. The library is still experimental, so breaking changes usually ship in minor releases, for example `3.0.x` to `3.1.0`. A major release is kept for a sweeping change, such as the renderer rename in 3.0.0. Patch releases carry fixes, refactors, and docs. Depend on a tilde range such as `~3.0.0`, or pin an exact version, rather than a caret range. Read the [`CHANGELOG`](https://github.com/VaggelisKa/angular-advanced-table/blob/main/libs/ng-advanced-table/CHANGELOG.md) before moving to a new minor or major.

The library works in zoneless applications and renders on the server. Browser-only APIs wait until the table runs in the browser, so SSR with client hydration needs no extra configuration.

## Agent skill

If you use an AI assistant, install the table skill so generated code follows the table API, state model, accessibility rules, and styling contract:

```bash
npx skills add VaggelisKa/angular-advanced-table --skill nat-best-practises
```

Ask for the table contract before generating code:

```text
Use /nat-best-practises to build an Angular table for invoices with columns for number, customer, status, and total. Start with the row type, row id, columns, and accessibility checks.
```

Review that contract before generating code.

## First table

```ts
import { Component } from '@angular/core';

import { NatGrid } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

interface PositionRow {
  id: string;
  symbol: string;
  company: string;
}

@Component({
  selector: 'app-positions-table',
  imports: [NatGrid, NatTableSurface],
  template: `
    <nat-table-surface>
      <nat-grid [data]="rows" [columns]="columns" accessibleName="Open positions" />
    </nat-table-surface>
  `
})
export class PositionsTable {
  readonly rows: readonly PositionRow[] = [
    { id: 'pos-1', symbol: 'AAPL', company: 'Apple' },
    { id: 'pos-2', symbol: 'MSFT', company: 'Microsoft' }
  ];

  readonly columns = [
    {
      accessorKey: 'symbol',
      header: 'Symbol',
      meta: { label: 'Symbol', rowHeader: true }
    },
    {
      accessorKey: 'company',
      header: 'Company',
      meta: { label: 'Company' }
    }
  ];
}
```

Rows with a string or number `id` property get stable table identity automatically. Use `getRowId` when identity lives somewhere else.

The table above is visually headless. It inherits page colors and system defaults. For the stock look, `import 'ng-advanced-table/components/theme.css'` once. See [Theming](/docs/theming). You can also set `--nat-table-*` tokens yourself. The stock theme palette uses CSS `light-dark()` to follow the system color scheme, with a light/dark fallback for browsers without `light-dark()` support.

## Core-only table

For a core-only table, provide `NatTableService` on the wrapper that owns the table. Use `NatTableSurface` when you want the standard scoped controller and companion-control wiring. See [Composition](/docs/composition).

```ts
import { Component } from '@angular/core';
import { NatGrid, NatTableService } from 'ng-advanced-table';

interface PositionRow {
  id: string;
  symbol: string;
}

@Component({
  selector: 'app-core-only-table',
  imports: [NatGrid],
  providers: [NatTableService],
  template: ` <nat-grid [data]="rows" [columns]="columns" accessibleName="Core-only positions" /> `
})
export class CoreOnlyTable {
  readonly rows: readonly PositionRow[] = [];
  readonly columns = [
    {
      accessorKey: 'symbol',
      header: 'Symbol',
      meta: { label: 'Symbol', rowHeader: true }
    }
  ];
}
```

## Add companion controls

Import from `ng-advanced-table/components` when you want pagination, column visibility, horizontal scroll controls, toolbar behavior, header actions, selection checkbox columns, or export actions.

```ts
import { Component, signal } from '@angular/core';

import { NatGrid, type NatTableUserState } from 'ng-advanced-table';
import {
  NatTableColumnVisibility,
  NatTablePagination,
  NatTableScrollControl,
  NatTableSurface,
  withNatTableHeaderActions
} from 'ng-advanced-table/components';

interface PositionRow {
  id: string;
  symbol: string;
  desk: string;
  price: number;
}

@Component({
  selector: 'app-positions-table',
  imports: [NatGrid, NatTableColumnVisibility, NatTablePagination, NatTableScrollControl, NatTableSurface],
  template: `
    <nat-table-surface [enableSorting]="true" [enablePinning]="true" [initialState]="initialState">
      <nat-table-pagination [pageSizeOptions]="[25, 50, 100]" />

      <nat-grid [data]="rows()" [columns]="columns" accessibleName="Open positions" />

      <nat-table-scroll-control />
      <nat-table-column-visibility />
    </nat-table-surface>
  `
})
export class PositionsTable {
  readonly rows = signal<readonly PositionRow[]>([]);
  readonly initialState: Partial<NatTableUserState> = {
    pagination: { pageIndex: 0, pageSize: 25 }
  };

  readonly columns = withNatTableHeaderActions([
    {
      accessorKey: 'symbol',
      header: 'Symbol',
      meta: { label: 'Symbol', rowHeader: true }
    },
    {
      accessorKey: 'desk',
      header: 'Desk',
      meta: { label: 'Desk' }
    },
    {
      accessorKey: 'price',
      header: 'Price',
      meta: { label: 'Price', align: 'end' },
      cell: (context) => `$${context.getValue<number>().toFixed(2)}`
    }
  ]);
}
```

`NatTableSurface` provides the scoped table controller used by companion controls. Controls inside the same surface can read table state, patch state, bind `aria-controls`, and resolve locale labels without extra wiring.

## Authoring defaults

Start with these defaults unless the feature needs something else:

| Need                       | Default choice                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------- |
| Table identity             | `accessibleName` or visible `caption`                                              |
| Row identity               | String or number `row.id`; `getRowId` for custom, composite, or nested identifiers |
| Column labels              | `meta.label` on every column                                                       |
| Row header                 | `meta.rowHeader: true` on the primary identifying column                           |
| Numeric columns            | `meta.align: 'end'`                                                                |
| Initial page size or sort  | `[initialState]`                                                                   |
| Persisting one state slice | `[query]` or `[state]` with only that slice plus the matching `*Change` output     |
| Search and domain filters  | Consumer-owned controls that patch table state                                     |
| Loading, empty, and error  | `dataStatus` plus `natTableLoading`, `natTableEmpty`, or `natTableError` templates |

## Release channels

The package publishes on two npm dist-tags.

| Tag      | Install                        | What it is                                                                                                                           |
| -------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `latest` | `npm i ng-advanced-table`      | Scheduled stable releases after the `@next` soak gate or its backstop. Maintainers can also dispatch a release. This is the default. |
| `next`   | `npm i ng-advanced-table@next` | A snapshot of `main`, published on every green commit.                                                                               |

Nightly versions look like `2.13.0-next.7`. The base is the version the next stable release is currently headed for. It reflects the largest pending change, so a nightly carrying a new feature reads as `2.13.0-next.…` and one carrying only fixes as `2.12.2-next.…`. The counter starts when the current preview base is first requested, resets when a higher pending change moves the base forward, and stays above any already-published counter for that base. They are semver prereleases, so a range such as `^2.12.0` never resolves to one. Opting in is always explicit. Each nightly carries an npm provenance attestation, so you can trace a published version back to the exact commit and CI run it was built from.

Use `next` to try an unreleased fix or feature, or to check a change against your app before it ships. It is built from the same CI-verified commit as `main`, but its API is not frozen. Anything in a nightly can change or be removed before the next stable release. Pin the exact version rather than tracking the tag if you depend on one in CI.

### What is in a nightly

Nightlies have no changelog of their own. A snapshot is a single commit, and the same prose becomes a changelog entry when a stable release is cut. To see what a nightly contains ahead of that, the Nightly workflow run summarizes it. It lists the pending release notes and links a full comparison against the last stable tag. The [`CHANGELOG`](https://github.com/VaggelisKa/angular-advanced-table/blob/main/libs/ng-advanced-table/CHANGELOG.md) remains the record for released versions.

## Upgrading from TanStack v8

The table runs on TanStack Table v9. If your app was written against an earlier release built on v8, update `ng-advanced-table`, then preview the codemod's changes from your project root and apply them:

```bash
npx -p ng-advanced-table ng-advanced-table-migrate-v9 --dry-run src
npx -p ng-advanced-table ng-advanced-table-migrate-v9 src
```

See [TanStack v9 migration](/docs/tanstack-v9-migration) for every change and what the codemod leaves for you.

## Next steps

- [Composition](/docs/composition) for how the core table, the surface, and companion controls fit together.
- [Columns](/docs/columns) for column metadata, sizing, cell templates, and row activation.
- [State](/docs/state) for controlled and uncontrolled state.
- [Data lifecycle](/docs/data-lifecycle) for loading, empty, error, and Manual Data Handling.
- [Theming](/docs/theming) for the stock theme and `--nat-table-*` tokens.
- [Accessibility](/docs/accessibility) for names, labels, and announcements.
