---
ng-advanced-table: minor
---

**Breaking:** The two table renderers are renamed to match their accessibility roles. The interactive keyboard grid (`role="grid"`) is now `NatGrid` with the selector `<nat-grid>`, and the semantic, non-grid table is now `NatTable` with the selector `<nat-table>`. Their template reference names follow: `#ref="natGrid"` for the grid and `#ref="natTable"` for the static table. The old `NatTableStatic` class, `<nat-table-static>` selector, and `natTableStatic` reference name are removed.

Because `<nat-table>` now selects the static renderer, existing `<nat-table>` markup keeps compiling but silently loses the grid keyboard model, cell tab stops, managed in-cell controls, and column resize and reorder. Migrate in this order, so step 2 does not catch what step 1 already renamed:

1. Rename the grid: replace `NatTable` with `NatGrid` in imports and `imports` arrays, `<nat-table` with `<nat-grid`, `</nat-table>` with `</nat-grid>`, `nat-table` element selectors in your CSS, queries, and tests with `nat-grid`, and `="natTable"` template references with `="natGrid"`.
2. Rename the static table: replace `NatTableStatic` with `NatTable`, `<nat-table-static` with `<nat-table`, `</nat-table-static>` with `</nat-table>`, `nat-table-static` element selectors with `nat-table`, and `="natTableStatic"` template references with `="natTable"`.

Everything else keeps its name: `NatTableService`, `NatTableSurface`, `NatTableCellTemplate` and the other `natTable*` directives, `natTableVirtualize` (still grid-only), the `nat-table-*` companion selectors, and the `--nat-table-*` CSS tokens.
