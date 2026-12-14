---
ng-advanced-table: minor
---

**Breaking:** The two table renderers are renamed to match their accessibility roles. The interactive keyboard grid (`role="grid"`) is now `NatGrid` with the selector `<nat-grid>`, and the semantic, non-grid table is now `NatTable` with the selector `<nat-table>`. Their template reference names follow: `#ref="natGrid"` for the grid and `#ref="natTable"` for the static table. The old `NatTableStatic` class, `<nat-table-static>` selector, and `natTableStatic` reference name are removed.

Because `<nat-table>` now selects the static renderer, existing `<nat-table>` markup keeps compiling but silently loses the grid keyboard model, cell tab stops, managed in-cell controls, and column resize and reorder. Migrate in this order, so step 2 does not catch what step 1 already renamed:

1. Rename the grid. Match whole names only, and leave `NatTableStatic`, `<nat-table-static>`, and every companion name (such as `NatTableService`, `<nat-table-surface>`, and `<nat-table-pagination>`) untouched until step 2:
   - Rename the exact identifier `NatTable` to `NatGrid` in imports and `imports` arrays.
   - Rename opening tags whose full name is `nat-table`, meaning `<nat-table` followed by whitespace, `>`, or `/>` and never by a hyphen, to `<nat-grid`. Rename `</nat-table>` to `</nat-grid>`.
   - Rename exact `nat-table` element selectors in your CSS, queries, and tests to `nat-grid`.
   - Rename `="natTable"` template references to `="natGrid"`.
2. Rename the static table, again matching whole names only:
   - Rename the exact identifier `NatTableStatic` to `NatTable`.
   - Rename opening tags whose full name is `nat-table-static` to `<nat-table`, and `</nat-table-static>` to `</nat-table>`.
   - Rename exact `nat-table-static` element selectors to `nat-table`.
   - Rename `="natTableStatic"` template references to `="natTable"`.

Everything else keeps its name: `NatTableService`, `NatTableSurface`, `NatTableCellTemplate` and the other `natTable*` directives, `natTableVirtualize` (still grid-only), the `nat-table-*` companion selectors, and the `--nat-table-*` CSS tokens.
