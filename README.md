# Angular Advanced Table

Monorepo for `ng-advanced-table`, a signals-first, accessible data table for Angular, and its documentation site.

## What is ng-advanced-table?

`ng-advanced-table` is an Angular table built on [TanStack Table](https://tanstack.com/table/latest/docs/framework/angular/angular-table). One npm package, several entry points, matching the Angular CDK pattern:

- Core table, state, keyboard and accessibility, resizing, and reordering (`ng-advanced-table`)
- Optional companion UI (`ng-advanced-table/components`)
- Optional render metrics (`ng-advanced-table/render-metrics`)
- Opt-in virtualization that draws only the rows and columns near the view (`ng-advanced-table/virtualization`)
- i18n and locale providers (`ng-advanced-table/locale`)

The library targets WCAG AA, themes with CSS custom properties, and keeps data fetching, search UI, and viewport detection in the consuming app.

Install and API details are in [`libs/ng-advanced-table/README.md`](libs/ng-advanced-table/README.md). Usage guides and live demos are in the [documentation site](https://angular-advanced-table.vercel.app/docs/quick-start).

## Project structure

```
.
├── AGENTS.md                 # Contributor rules that no check enforces
├── CONTEXT.md                # Project terminology
├── apps/
│   └── showcase/             # Documentation site, gallery, and live examples
│       ├── public/docs/      # Markdown source for Documentation Topics
│       └── src/app/docs/     # Angular components that render docs and demos
├── libs/
│   └── ng-advanced-table/    # Published library (one package, several entry points)
│       ├── src/              # Core table, state, services, a11y, hotkeys
│       ├── components/       # Companion UI
│       ├── render-metrics/   # Metrics store, filter, and panel
│       ├── virtualization/   # Only the rows and columns of NatGrid near the view
│       ├── locale/           # Locale data and provide*Locales() helpers
│       └── testing/          # Internal test-only type mirror (never published)
├── e2e/                      # Playwright end-to-end and a11y specs
├── docs/
│   ├── adr/                  # Architecture decision records
│   └── specs/                # Design specs
├── tools/                    # Build-time generators
├── package.json              # Root scripts (pnpm and Nx)
└── pnpm-workspace.yaml       # Dependency catalogs and workspace config
```

Lint enforces the import rules between entry points (`eslint.config.base.mjs`) and between element layers (the `lint-suite` boundaries preset).

## Common commands

Run these from the repository root:

| Command                   | Description                                                        |
| ------------------------- | ------------------------------------------------------------------ |
| `pnpm install`            | Install dependencies (pnpm via Corepack)                           |
| `pnpm start`              | Serve the documentation site                                       |
| `pnpm run build:packages` | Build the `ng-advanced-table` library                              |
| `pnpm run build:showcase` | Build the documentation site (runs doc generators)                 |
| `pnpm test`               | Run unit tests (library and showcase)                              |
| `pnpm run e2e`            | Run Playwright e2e and a11y tests                                  |
| `pnpm run lint`           | Lint the workspace                                                 |
| `pnpm run format:check`   | Check Prettier formatting (required before merge)                  |
| `pnpm run verify`         | Full verification (MCP security, builds, prerender, release, pack) |

After `pnpm run build:packages`, run `pnpm run test:quick-start` to compile the documented first table and stock theme in a new Angular CLI app against the packed library. `pnpm run test:app-download` builds one with a sortable table and checks what the table adds to the app's first download.

## Working on the project

- Library source lives under `libs/ng-advanced-table/`. Keep files in the entry point they belong to.
- Consumer docs live under `apps/showcase/public/docs/`. The showcase build runs `generate-docs`. Do not edit generated files.
- Live demos live in `apps/showcase/src/app/docs/demos/` and `apps/showcase/src/app/gallery/`.
- Unit tests are co-located `*.spec.ts` files. E2E specs live in `e2e/<feature>/` and include `.a11y.e2e.ts` for keyboard coverage.
- Changes that touch library behavior, public API, docs, or tests need a file in `.nx/version-plans/`. See `AGENTS.md`.

## Guidelines

Read `AGENTS.md` first. It holds the rules that lint, tests, and the build do not enforce, such as version plans, library scope, and iOS 17+ and Safari 17+ support.

`CONTEXT.md` defines the terms used in this repository.

Licensed under [MIT](LICENSE).
