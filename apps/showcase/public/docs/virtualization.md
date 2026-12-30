Use row virtualization when a client-side table contains thousands of rows and rendering every row would create unnecessary DOM and change-detection work. Prefer pagination when users work in pages, when the data is remote, or when they only need a smaller working set.

## When to use virtualization

Rendering cost grows with the number of cells in the DOM, not with row count alone. A sort reorders every row, so the browser lays out every cell again. On a fully rendered 1,000-row × 20-column table (20,000 cells) a single sort takes more than half a second in Chromium, while a virtualized table only redraws the rows and columns in view. Reach for virtualization or pagination once a table renders more than a few thousand cells.

Virtualization changes rendering only. Sorting, filtering, selection, pagination, export, column layout, and the TanStack row model continue to describe the complete logical dataset.

## Install

Virtualization ships in `ng-advanced-table/virtualization`. The row-windowing engine is the library's own and depends on no virtual-scroll library, so importing this entry point adds no new dependency. Applications do not wire a virtual-scroll viewport or scroll strategy themselves. Package install is in [Quick start](/docs/quick-start#install).

```ts
import { NatTableVirtualize } from 'ng-advanced-table/virtualization';
```

## Basic wiring

Import `NatTableVirtualize` from the virtualization entry point, give the table region a bounded height, and place the directive on the existing table.

```ts
import { NatGrid } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';
import { NatTableVirtualize } from 'ng-advanced-table/virtualization';
```

```html
<nat-table-surface class="orders-surface">
  <nat-grid [columns]="columns" [data]="rows" [natTableVirtualize]="{ rowHeight: 44 }" accessibleName="Orders" />
</nat-table-surface>
```

```css
.orders-surface {
  --nat-table-height: 30rem;
}
```

The viewport height and row-window size are separate concerns. `--nat-table-height` or `--nat-table-max-height` bounds the existing table region. The options object is typed as `NatTableVirtualizationOptions`. `rowHeight` describes the fixed body-row height. The optional `overscan` (default `5`) is the number of extra rows mounted beyond each visible edge. The window only remounts once fewer than half of those rows (minimum one) remain on the side being scrolled toward, so scrolling re-renders in batches instead of on every frame. Invalid option values are normalized to safe defaults at runtime, and development builds warn about them.

## Fixed row height contract

The first virtualization strategy requires every body row to have the configured height, sub-header rows included, since the engine sizes data rows and sub-header rows on one fixed-height grid. Keep cell renderers, sub-header content, padding, and wrapping within that height. Clamp long text with `meta.cellMaxLines`, and do not use this mode for detail rows or cells whose height grows with content.

Development builds warn when a mounted row differs from `rowHeight` or when the table region is not bounded.

Server rendering emits a small deterministic bootstrap window. After hydration, the windowing engine measures the real table region and replaces that bootstrap range with the viewport-specific range. The bootstrap rows hold the columns of the first 2,320 px, enough for a large screen, together with the last, the pinned and the row header columns.

## Wide tables

A row draws only the columns in the view and about 400 px on both sides of it. This needs no setting. Neighboring columns that are not drawn share one empty cell, so the columns keep their width and place. The header is always complete. A table that would draw more than three quarters of its columns draws all of them.

These cells are always there: the first and the last column, pinned columns, columns with `meta.rowHeader`, and the column that had focus last, with its neighbors.

Check these if a table has columns far outside the view:

- **Components in cells** are destroyed when their column scrolls far away and created again when it comes back. Keep a draft or an open state in your own state, keyed by row id. The column with focus stays, so an input keeps its text while someone types in it.
- **Code and tests that look for a cell** have to scroll its column into view first. Find cells by `data-column-id` or `aria-colindex`. A place in the row, as in `row.cells[5]` or `td:nth-child(6)`, can be another column.
- **Tab** skips controls in columns that are not drawn. This matters in Safari, where Tab goes from the control in one cell to the one in the next, and for cell content with a tab stop of its own. The arrow keys, Home and End reach every cell.
- **Very fast swipes** sideways can show empty columns for a moment, as very fast swipes up and down can show empty rows.
- **Row heights** follow the drawn cells. A cell that is taller than `rowHeight` changes the height of its row when its column comes and goes. The fixed height contract above avoids that.

## Composition

Virtualization is a body-row rendering strategy, not table state. It composes with the existing surface and controller:

- sticky headers remain inside the same scroll region
- pinned columns retain their normal sticky offsets
- sorting and filtering operate on the complete logical row model
- sub-header group rows render inside the window (see the next section)
- resizing and reordering continue to use the existing column state
- selection remains keyed by stable row id
- row activation and render metrics use the real mounted TanStack rows

Scrolling reuses row views instead of rebuilding them. A row that stays in the window keeps its DOM. A row entering the window takes over the `<tr>`, cells, and cell renderers of a row that left, with the new row's context. Write cell components and templates so everything they show derives from their inputs or context. Keep per-row UI state (an open menu, a draft value) in the row data or keyed by row id instead of in component fields. A component cell receives the new row through its inputs. It is not destroyed and created again. Pass the same input keys for every row, because an input that one row's `flexRenderComponent` call leaves out is set to `undefined` on the reused component rather than reset to its default. The focused row is never handed to another row, so keyboard focus stays on the row the reader is on.

Virtualized layout uses the existing authoritative `<colgroup>` path so column widths do not shift when a different row window mounts. Provide stable, unique string row ids, or use `getRowId` when identity lives somewhere other than `row.id`.

A nested `<nat-grid>` or `<nat-list>` rendered inside a virtualized table's cells is never windowed by the outer table. Each renderer resolves its own row-render strategy, and a nested renderer that does not opt in renders every one of its rows. Keyboard events, retained-row tracking, and focus recovery are scoped to the renderer that owns the focused cell, so navigation inside a nested grid cannot move the outer window or recover focus into a same-index nested row.

## Sub-header group rows

`subHeaderColumn` composes with virtualization. The windowing engine sizes data rows and sub-header rows on one composite fixed-height grid. Every sub-header row occupies one `rowHeight` slot. A group-opening row and its sub-header mount and scroll together as one block. Spacer heights account for the sub-header rows that sit above or below the mounted window. Keyboard navigation that lands on a group-opening row, Control/Command + Home, or arrow moves across a window boundary, reveals the sub-header above it. Absolute ARIA row positions include the sub-header rows the window skipped. The example below groups its ten thousand rows by region.

A sub-header template can hold a control, such as an input. While the control has focus, its sub-header stays mounted during scrolling, so what the reader typed and their focus are kept. After focus moves to a row or to another control on the page, the sub-header unmounts once it scrolls away, and it mounts again with a new control. Keep a value that has to survive that in your own state, keyed by the group.

The fixed-height contract extends to sub-header rows. Keep their content within the configured `rowHeight`. Development builds warn when a rendered sub-header row diverges from it.

During horizontal scrolling the group label stays pinned to the visible left edge of the table region and carries its own padding, so it does not shift while the full-width row scrolls beneath pinned columns. Sub-header rows draw the same row separator as data cells (the `--nat-table-cell-border-width` and `--nat-table-cell-border-color` tokens). Their background comes from `--nat-table-sub-header-background`, which is transparent without the stock theme and the sticky surface color with it. See [Theming](/docs/theming) for the full token list and [Sub-header rows](/docs/sub-header-rows) for general grouping behavior.

## Pagination and manual data

Virtualization consumes the final row model. With automatic pagination it virtualizes the current page and reports page-local ARIA row positions. This is valid for unusually large pages, but virtualizing a small page usually adds no value.

In manual mode the consuming app still owns fetching, sorting, filtering, and paging. The directive virtualizes only the rows supplied to the current table instance.

Sorting, filtering, page changes, and replacement of the supplied data reset the vertical window to the first logical row when focus is outside the body. Two changes deliberately do not reset it: replacing data with the same stable ID sequence, for example a polling refresh, and appending rows to the end of the current sequence, which is what cursor and "load more" fetching does. An append leaves every already-visible row exactly where it was, so the reader keeps their scroll position and mounted window. Anything that rewrites, reorders, or truncates the earlier part of the sequence still resets. Appending to a table sorted so that new rows land above the reader is a rewrite, not an append, and does reset. When keyboard focus is inside a row that survives a change, the window follows that stable row ID and restores the same column. If the row disappears, focus moves to the first surviving row in that column. If loading, empty, or error replaces the data rows, focus moves to the mounted state cell and returns to the first data row when the body recovers. Focus inside a sub-header follows its group in the same way for as long as the group exists. Core's live region continues to announce those state changes without moving focus when focus was outside the body.

## Reacting to the mounted window

`(virtualRangeChange)` emits `{ startIndex, endIndex, count }` whenever the mounted window moves, batched by the engine's overscan hysteresis rather than fired per frame. Both bounds are inclusive positions in the current row model, the sorted, filtered, and paginated rows, not positions in the source `data` array. An empty model reports `{ startIndex: 0, endIndex: -1, count: 0 }`.

The intended use is fetch-on-approach. Compare `endIndex` with the number of rows loaded so far and start the next page before the reader reaches the end. Appending the result keeps the scroll position, so incremental fetching does not interrupt reading.

```html
<nat-grid
  [columns]="columns"
  [data]="rows()"
  [natTableVirtualize]="{ rowHeight: 44 }"
  accessibleName="Orders"
  (virtualRangeChange)="onRangeChange($event)" />
```

The library owns no loading affordance or `dataStatus` transition for this. Fetching, retries, and any "loading more" UI stay with the consuming container.

## Remote windowing

Fetch-on-approach still materializes every row the reader has passed. Remote windowing goes further. The scroll extent, `aria-rowcount`, and the emitted range indexes span a dataset the table does not hold, hundreds of thousands of rows behind a window of a few hundred. `remoteRowCount` declares the server's total. `rowWindowOffset` (default `0`) places the one contiguous loaded window inside it. Every logical index outside that window renders as a fixed-height placeholder row. The reader can drag the scrollbar anywhere in the dataset. The app fetches the window they land on.

```html
<nat-grid
  [columns]="columns"
  [data]="loadedWindow()"
  [getRowId]="getRowId"
  [natTableVirtualize]="{ rowHeight: 44 }"
  [remoteRowCount]="250000"
  [rowWindowOffset]="windowOffset()"
  accessibleName="Orders"
  (virtualRangeChange)="fetchWindow($event)">
  <ng-template natTableRowPlaceholder let-logicalIndex let-column="column">
    <span class="skeleton" aria-hidden="true"></span>
  </ng-template>
</nat-grid>
```

Omitting `remoteRowCount` leaves every behavior on this page exactly as documented above. The loaded row model remains the full extent.

Window replacement does not reset the scroll. Under remote windowing, swapping the loaded window (`data` plus `rowWindowOffset`) is the normal fill after the reader deliberately scrolled somewhere, so it re-renders in place. Genuine model changes, sorting, filters, pagination, a body-state transition, or a changed `remoteRowCount`, still reset to the first logical row. Keep the previous window mounted until the fetched one arrives. Clearing `data` to an empty array mid-fetch just renders placeholders everywhere, but there is no reason to discard rows the reader may scroll back to.

Placeholder rows are real grid rows. Each carries its absolute `aria-rowindex`, `aria-busy="true"`, and one structurally correct cell per drawn column, so a screen reader is never told there is data in the gap. The built-in copy reads "Loading." It is position-free, because the grid already announces the row's position through `aria-rowindex`/`aria-rowcount` and restating it in text would read out a second number for the same row. It localizes through the `accessibilityText.placeholderRow` formatter in `ng-advanced-table/locale`, whose context still carries the position and total for overrides that want them. The optional `natTableRowPlaceholder` template renders inside every placeholder cell with the logical row index and the column. Without it the cells stay empty at the fixed row height. Placeholder cells are ordinary roving-tabstop grid cells. Arrow, page, and Control/Command + Home/End navigation move through them exactly as through data cells. A placeholder cell that holds focus when its window arrives hands focus to the fetched row's cell in the same column.

Remote windowing requires manual row-model modes. Client-side sorting, filtering, or pagination would transform the loaded window rather than the dataset, so use `mode="manual"` (or per-slice manual configuration) and resolve those on the server. Development builds warn otherwise. Sub-header group rows are disabled while `remoteRowCount` is set, for the same reason. Selection and export operate on the loaded window only. Select-all selects the loaded rows, `natTableExport` exports the loaded rows, and development builds warn on export. Fetching the rest of the dataset for export stays a consumer concern, like all data acquisition.

Browsers cap the scroll extent. The body spans `remoteRowCount × rowHeight` CSS pixels, and layout engines silently clamp element heights near 17.9 million pixels (Firefox; Chrome and Safari clamp around 33.5 million). Past the clamp, scroll position and logical index quietly diverge and the far rows become unreachable. Stay under 16,000,000px of extent, about 363,000 rows at a 44px row height. Development builds warn with the effective maximum for the configured `rowHeight`. Datasets beyond that ceiling need server-side filtering or pagination to narrow what one grid represents.

## First rows of a NatTable

`natTableVirtualize` is for `NatGrid`. `NatTable` always ends up with every row in the page, so a table with hundreds of rows can keep the screen empty for a while on a slow device. `natTableFirstRows` shows the first rows right away and draws the rest in short steps after that.

```ts
import { NatTable } from 'ng-advanced-table';
import { NatTableFirstRows } from 'ng-advanced-table/virtualization';
```

```html
<nat-table [columns]="columns" [data]="rows" [natTableFirstRows]="40" accessibleName="Orders" />
```

Set the number to a few more rows than fit on the screen. The attribute alone means 30, and `0` or `false` turns it off. A new number counts from the next change of the rows. Tables with up to twice that many rows render at once.

- **Opening a table and showing many new rows**, for example after a filter is cleared, starts with the first rows. When only a few rows are new, the rows that are drawn already stay, together with the rows above them. If one of them lands near the end, most rows then appear at once.
- **Sorting** starts with the rows from the top down to the ones in view, so it takes longer the further down the reader is. In a table with custom cells, the other rows stay on the page in their old order until their step, so focus and drafts survive. With custom cells and sub-headers, or with a sub-header template, all rows move at once.
- **New values** for many rows with custom cells show in the rows in view first. The other rows keep the old values until their step, also in `(rowActivate)`. Rows that hold only text update at once, and so does a table whose sub-headers change.
- **When the rows keep changing** before the last step, the table stops starting over, so that it always gets to the last row.
- **The last row appears later** than without the directive, because the browser lays out the table after every step. In our benchmark with text rows that took about 10 to 30 percent longer when opening, and up to about twice as long when sorting. Leave it out for small tables.
- **Column widths can shift** while rows are added if the browser sizes the columns by their content. Give the columns a `size` or use `columnSizingMode="fixed"` to avoid that.
- **Until the last step**, browser Find reaches only the rows that are there, and scrolling far down shows empty space for a moment. The scroll height is estimated from the first rows. `aria-rowcount` tells assistive technology how many rows there are.
- **Code that looks for a row further down**, such as a test or a scroll to a selected row, has to wait for it. `ApplicationRef.whenStable()` and `fixture.whenStable()` wait for the last step.
- **Printing, server rendering, and hydration** always include every row.

## Large tables on server-rendered pages

This is for a table that renders hundreds of rows on the server, without `natTableVirtualize`, and that people read before they use it.

A server-rendered table is visible before it reacts. Angular first has to load the code of the table and go through every cell, which is called hydration. That keeps a slow phone busy while the page loads. [Incremental hydration](https://angular.dev/guide/incremental-hydration) can put this work off until someone uses the table. It needs server rendering and `provideClientHydration()`.

Put the surface, its controls, and the table in one component, and wrap that component in a `@defer` block.

```ts
@Component({
  selector: 'app-orders-page',
  imports: [OrdersTable],
  template: `
    @defer (on immediate; hydrate on interaction) {
      <app-orders-table />
    } @placeholder {
      <p>Loading orders</p>
    }
  `
})
export class OrdersPage {}
```

The server still sends the table with its rows. The placeholder shows whenever the browser draws the table itself, for example when the reader comes from another page of the app.

The work does not go away. It moves to the first click or key press, so check these before you use it:

- **The first click or key press is slow.** It is not lost, but it waits until the code is loaded and every row is hydrated. In our test with 500 rows and 12 columns, the first sort took two to three times as long as the next one, more than a second on a slowed-down processor. A slow network adds to that.
- **The first drag of a column header does nothing** except start the table. The next one moves the column.
- **A `NatGrid` with `enableColumnResizing` can jump.** It sets its column widths when it hydrates, so columns and row heights can change under the first click. Leave the block out for these.
- **Fields in the block can lose letters.** What someone types into a search field or another input while the table hydrates can disappear. Leave the block out for tables with such fields.
- **New data does not show yet.** Until the table is hydrated, it keeps the rows from the server, also when a filter outside the block changes. Add a trigger for that, for example `@defer (on immediate; hydrate on interaction; hydrate when hasNewOrders())`.
- **Do not combine it with `natTableVirtualize`.** The server sends only the first ten rows of a virtualized table, and the others would be missing until the first click.

## Render metrics under virtualization

`emitRowRenderEvents` keeps working when a table is virtualized, with one change to what a render cycle means.

A cycle is one row-model rebuild, exactly as in a non-virtualized table. Every mounted row reports its timing against that cycle's token. Scrolling is not a new cycle. The rows that stay mounted across a window move did not re-render, so re-timing them would report afterRender latency as render cost. They stay silent. A row that mounts during a scroll does report, timed from the window recompute, which is its real mount cost, the number that decides whether scrolling janks.

The consequence when reading a metrics panel: under virtualization a cycle covers the mounted rows, not every logical row, so cycle row counts are window-sized. Events for the same row can recur within one cycle if it scrolls out of the window and back in.

## Accessibility and keyboard

The grid exposes the complete logical `aria-rowcount` and absolute `aria-rowindex` values even though most body rows are absent from the DOM. Spacer rows are hidden from Angular Aria, focus order, render metrics, and the accessibility tree. While a row leaves out columns, the table has the full `aria-colcount`, every cell has its absolute `aria-colindex`, and the empty cells in between are hidden from the accessibility tree.

Arrow navigation crossing a mounted-window boundary scrolls and mounts the next logical row before restoring the same column. Page Up and Page Down move by the body slots visible below the current caption/header overlay, counting sub-header rows when a group boundary crosses the page. Control/Command + End mounts and focuses the final logical cell, while Control/Command + Home focuses the first grid cell in the always-mounted header row. The last focused row, or the focused sub-header, remains mounted during pointer scrolling, while focus visits other cells inside the table, and after a click on an empty spot, so browser focus and the grid's roving-tabstop memory are not discarded.

`NatTableRowRenderStrategy` and `NatTableRowRenderStrategyRegistry` are the low-level geometry SPI that keeps core independent of a windowing engine. Core sorts and normalizes the supplied items, discards invalid or duplicate logical indices and non-monotonic extents, hides spacer rows, exposes logical ARIA positions, and falls back to the full-row renderer when global metrics are invalid. A custom adapter still owns range retention, cross-window keyboard movement, focus recovery across row-model and state changes, measurement, observers/listeners and cleanup, SSR-safe initialization, and misuse diagnostics. Those safeguards are included by `NatTableVirtualize`. Registering geometry alone does not provide them.

Virtualized grids still require keyboard-only and screen-reader testing. The library tests automated ARIA and Axe behavior. Applications should verify their custom cells with the assistive technologies they support.

## Limitations

- Variable-height and expanded body rows are not supported yet. The strategy contract is already extent-shaped (`items` carry a `start`/`end` per row plus a global `totalSize`), so a future measured-height strategy would reuse it unchanged. The fixed `rowHeight` scalar and its scroll-offset assumptions are what a second strategy would have to change.
- Sub-header rows must keep the same fixed `rowHeight` as the data rows. Development builds warn when a rendered sub-header row diverges from the configured height. Sub-header rows are disabled entirely while `remoteRowCount` is set.
- Browser Find, DOM selection, and copy-all cannot discover unmounted rows, or cells of columns far outside the view.
- Server-rendered HTML contains only the bootstrap window of ten rows, so a crawler or a no-JS client sees ten rows regardless of the dataset, and only the first columns of a wide table. Do not virtualize a table whose full content must be present without JavaScript.
- Export and consumer-owned global search operate on the complete logical dataset when the table holds it. Under remote windowing they operate on the loaded window only. Select-all and `natTableExport` cannot reach rows the table never received.
- Remote windowing holds one contiguous loaded window. Jumping replaces it. Disjoint windows are not accumulated or cached. Caching, eviction, retries, and request cancellation stay consumer-owned.
- The remote scroll extent must stay under roughly 16,000,000 CSS pixels (`remoteRowCount × rowHeight`), about 363,000 rows at a 44px row height, because layout engines silently clamp taller elements. Development builds warn with the effective maximum row count.
- Printing currently reflects the mounted window of rows and columns. Use export or temporarily render a non-virtual table for print workflows.
- Safari 17 is supported, but custom interactive cells still need application-level VoiceOver testing.
