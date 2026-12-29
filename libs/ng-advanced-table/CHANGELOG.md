## 3.5.0 (2026-12-29)

### 🚀 Features

- **Breaking:** `NatGrid` no longer writes a few attributes that only repeated what the row or the browser already says. The keyboard and focus are now handled once for the whole grid, instead of by several objects in every cell, so it opens, sorts and scrolls faster and with much less memory. Keys, tab stops, `ngGridCellWidget`, what screen readers get and the TypeScript API stay the same. ([#510](https://github.com/VaggelisKa/angular-advanced-table/pull/510))

  Check these if you upgrade:

  - Tests and styles that select on a removed attribute. Use the row or the cell's `data-column-id` instead. Gone from cells: an automatic `id`, `aria-rowindex` (the row has it), `rowspan`, `colspan`, `aria-rowspan` and `aria-colspan` of `1`, `data-active="false"` and `aria-disabled="false"`. A cell still gets an `id` if its content uses `ngGridCellWidget`. Gone from the table: `colwrap`, `rowwrap` and `aria-disabled="false"`.
  - Cell content that injects `GRID`, `GRID_ROW`, `Grid`, `GridRow` or `GridCell` from `@angular/aria/grid`. They are no longer provided. `GRID_CELL` still is.

  Focus is also lost less often. It now stays in the grid when the grid shows a loading or empty message and then rows again, or when the columns are replaced. It follows the focused row when a remote row window is reordered, and it moves to the cell when an editor closes and its row moves in Safari. Keys that are pressed very fast are no longer skipped.

- **Breaking:** three details of a body cell in `NatGrid` are now as in `NatTable`, because both draw their rows with the same code. `NatGrid` opens, sorts, updates and scrolls faster: a row compares its values first and is skipped when nothing changed, instead of asking every cell. A cell still keeps its element and its focus when its value, its content or the order of rows and columns changes. The TypeScript API stays the same. ([#512](https://github.com/VaggelisKa/angular-advanced-table/pull/512))

  Check these if you upgrade:

  - Tests and styles that read a cell's inline `width` or `--nat-table-cell-max-lines`. A cell has them only if its `<col>` or the styles don't set that already.
  - A `cell` callback that returns text and injects `GRID_CELL`. It is no longer provided there. Components and templates in a cell still get it.
  - A class that you add to a cell's element by hand. It goes away when the column's own classes change, for example when it is pinned.

  Also fixes cells of `NatGrid` and `NatTable` that could stop reacting to signals after the callback of another cell threw an error.

- **Breaking:** a `NatGrid` with `natTableVirtualize` draws only the columns in and near the view, as it already does with rows. Grids with many columns open and scroll faster. The first and the last column, pinned columns, columns with `meta.rowHeader` and the column with focus are always there, the header is complete, and a grid whose columns mostly fit in the view draws all of them. The TypeScript API stays the same. ([#518](https://github.com/VaggelisKa/angular-advanced-table/pull/518))

  Check these if a virtual grid has columns far outside the view:

  - Components in cells. They are destroyed when their column scrolls far away and created again when it comes back, so keep a draft or an open state outside the cell, keyed by row id.
  - Tests, code and CSS that look for a cell. Scroll its column into view first, and find it by `data-column-id` or `aria-colindex` instead of its place in the row. A row can have empty cells with a `colspan` and `aria-hidden="true"` in the place of other columns.
  - Tab, Find in the browser, copying, printing and pages without JavaScript. They only reach the columns that are drawn, as they already do with rows. The arrow keys, Home and End reach every cell.
  - `natTableRowPlaceholder`. It renders once per drawn column.
  - Cells taller than `rowHeight`, which it never supported. The height of their row now changes when their column comes and goes.


### 🩹 Fixes

- Move fewer rows when `NatTable` gets a new order. If several rows went up at once, every row above them was taken out of the page and put back, and web components in those rows started again. Now only the rows that change their place among the others are taken out, so the rest keep their focus, text selection and open popovers. An update that moves most of the rows works as before. ([#505](https://github.com/VaggelisKa/angular-advanced-table/pull/505))
- Move focus in `NatGrid` to the side that the arrow key points to when `direction` on `NatTableSurface` differs from the direction of the page. ArrowLeft went right and ArrowRight went left. ([#515](https://github.com/VaggelisKa/angular-advanced-table/pull/515))
- Let the header of a column group in `NatGrid` cover all its columns, as in `NatTable`. It was only as wide as the first one, so the other columns had no group header above them, and the arrow keys passed over that header row in the last columns. ([#513](https://github.com/VaggelisKa/angular-advanced-table/pull/513))
- Put the resize handle of a column group in `NatGrid` at the edge of the group. It was at the end of the visible part of the grid, over its full height, where it took the clicks meant for the cells below it. ([#516](https://github.com/VaggelisKa/angular-advanced-table/pull/516))
- Speed up `NatTable` and `NatGrid` in Chromium when their cells hold components that measure themselves. Chromium lays out a table inside a flex box twice, each time such a component asks for its size. The scroll box around the table is now a flex box only while it shows a loading, empty or error message. A `NatGrid` with `natTableVirtualize` stays as it was. ([#504](https://github.com/VaggelisKa/angular-advanced-table/pull/504))
- Give rows with buttons, inputs or selects in a cell the same height in Safari. Safari counted the text inside those controls as lines of the cell, so it could ignore `cellMaxLines: 1` or cut off the bottom of the controls, and equal rows could get different heights. In Safari, a `cellMaxLines` above `1` no longer applies to cells with several of these controls side by side. A limit of `1` is only reliable for cells with controls in columns with a width. ([#509](https://github.com/VaggelisKa/angular-advanced-table/pull/509))
- Show a table or list inside a cell completely in Safari, as other browsers do. Safari counted its lines as lines of the cell, so the default `cellMaxLines` of `2` cut it off below its header. In Safari, `cellMaxLines` no longer applies to cells that contain a table or a `nat-list`. ([#517](https://github.com/VaggelisKa/angular-advanced-table/pull/517))
- Move focus from the column menu button to its header cell in `NatGrid` when Escape is pressed again right after it closed the menu. That key press did nothing if it came before Angular had updated the button. It works the same for menu buttons with `ngMenuTrigger` in a cell, also in `NatList` with item navigation. ([#514](https://github.com/VaggelisKa/angular-advanced-table/pull/514))
- Keep the page responsive with `natTableFirstRows` when many rows with custom cells move or get new values. That used to show in one go, which could freeze the page for more than a second with slow components. Now new values start with the rows in view, a sort starts with the rows from the top down to the ones in view, and the other rows follow in a few more steps. Every row stays on the page meanwhile, so focus and drafts survive. The last row can be ready later than before. ([#506](https://github.com/VaggelisKa/angular-advanced-table/pull/506))
- When a column sets the width of a component cell in `NatTable`, let the content wrapper handle clipping without a second scroll container. Keep focus rings visible when controls open native dialogs or popovers. ([#500](https://github.com/VaggelisKa/angular-advanced-table/pull/500))
- Stop a thin line of scrolled text from showing above the sticky header in Safari. It showed in tables without rounded corners, depending on where the scroll area started on the page. In Safari, the default of `--nat-table-sticky-top` is now `-0.5px` instead of `0`. ([#519](https://github.com/VaggelisKa/angular-advanced-table/pull/519))

  In a table with a sticky header, Safari now places an absolutely positioned box in a cell from the table instead of the scroll area, unless something in the cell is positioned. In a table wider than its scroll area, this changes `right`, `bottom`, percentages and the width of a box without a set width. Give the box a positioned parent in the cell to avoid it.

- Fix the error "Cannot read properties of undefined (reading 'toLowerCase')" when the browser autofills an input in a NatGrid or NatList cell. ([#511](https://github.com/VaggelisKa/angular-advanced-table/pull/511))
- Open and update `NatTable` rows with component cells with a little less work: a row reads each plain value once and creates fewer objects. If a component fails while its column goes away, the other removed columns can come back. Angular's exhaustive development check no longer reports an error for a value component next to an empty or object field. ([#508](https://github.com/VaggelisKa/angular-advanced-table/pull/508))

## 3.4.1 (2026-12-27)

### 🩹 Fixes

- Shorten the doc comments in the published types. Editor hints now show only what a name and type do not already say. No runtime or API change. ([#495](https://github.com/VaggelisKa/angular-advanced-table/pull/495))
- Fix a jump in a virtualized `NatGrid`. Focusing a row, scrolling it away and then clicking an empty spot moved the grid back towards other rows and put focus on one of them. The scroll position now stays, and focus does too. ([#494](https://github.com/VaggelisKa/angular-advanced-table/pull/494))
- Ignore tables inside cells when a `NatGrid` with default column widths measures its own header. A nested table with the same column id as a pinned column made the next pinned column cover it. ([#489](https://github.com/VaggelisKa/angular-advanced-table/pull/489))
- Speed up `NatGrid` when a column has a `cell` callback, which was slower since 3.4.0. Each time such a column got another width, sort indicator or pinned position, every cell in it threw its content away and drew it again. This happened while a grid opened too, and when new values changed the width of a column. A component in such a cell now also keeps its state and focus. ([#492](https://github.com/VaggelisKa/angular-advanced-table/pull/492))
- Stop `NatTableSurface` from reporting the starting page as a change when the table is inside `@if` or `@switch` and `NatTablePagination` is outside it. When the control did not offer the default page size, `(paginationChange)` and `(queryChange)` fired on load, up to three times, although the table was still on its starting page. ([#487](https://github.com/VaggelisKa/angular-advanced-table/pull/487))
- Show the page size in use in the select of `NatTablePagination` and `NatTablePageSize` when a table loads. It showed the first option until the page size changed. ([#491](https://github.com/VaggelisKa/angular-advanced-table/pull/491))
- Keep the scroll position of a `NatGrid`, and of the page around it, in two more cases in Safari. Replacing all columns, or the way they fill their cells, moved a scrolled grid. In Safari 27, sorting near the last rows could take the user along with a row to the other end of the table. ([#485](https://github.com/VaggelisKa/angular-advanced-table/pull/485))
- Keep keyboard focus on a control inside a web component with an open shadow root when its cell moves. In `NatTable`, `NatGrid` and `NatList`, a sort, new data or a column move dropped the focus of such a control to the page, or moved it to the first control of the component. In `NatGrid` and in a `NatList` with `enableItemNavigation`, the arrow keys now also continue from the cell of that control instead of from the cell that was active before. ([#498](https://github.com/VaggelisKa/angular-advanced-table/pull/498))
- Show keyboard focus on a control inside a web component with an open shadow root. In a `NatTable` or `NatGrid` cell, such a control did not highlight its row, and the cell cut off a focus ring drawn outside the control. ([#499](https://github.com/VaggelisKa/angular-advanced-table/pull/499))
- Keep the content of a sub-header when its group gets another first row. In `NatGrid`, `NatTable` and `NatList`, an input in a `natTableSubHeader` template lost its text and focus when a sort, a filter or new data changed the first row of its group, because the sub-header was replaced along with that row. In a virtualized `NatGrid`, scrolling could also show the text typed for one group in the sub-header of another. A sub-header now stays for as long as its group is on screen. In a `NatList` without item navigation, an input in an item or a sub-header now also keeps focus when the item or the group moves. ([#486](https://github.com/VaggelisKa/angular-advanced-table/pull/486))
- Keep a focused sub-header mounted while a virtualized `NatGrid` scrolls. Typing in an input of a `natTableSubHeader` template and then scrolling its group out of the window moved the grid back to the top once, and the typed text was lost. The input now keeps its text and focus, a sort or new data scrolls to its group, and arrow, Page and Control/Command keys on a focused sub-header start from its place in the grid, also when it is out of view. `NatTableRowWindowHost` has a new `subHeaderItems` signal that identifies sub-headers across sorts. ([#490](https://github.com/VaggelisKa/angular-advanced-table/pull/490))
- **Breaking:** An input, select, textarea, radio button or other control that uses the arrow keys now gets the arrow keys, Home and End while it has focus, in every cell of `NatGrid` and of `NatList` with `enableItemNavigation`: body cells, header cells and sub-headers. Before, these keys moved to another cell, or did nothing, so the text cursor or the selected option could not be moved with the keyboard. This follows the W3C grid pattern and what the docs already said. ([#494](https://github.com/VaggelisKa/angular-advanced-table/pull/494))

  What users notice: to go from such a control to the next row or column, press Escape first and then an arrow key. Arrow keys on a cell, and on a button, link or checkbox in a cell, still move through the grid.

  Two smaller changes come with it. The column resize and reorder shortcuts no longer react to keys pressed in a control like this in a header. And a button with a role that uses the arrow keys, such as `role="combobox"`, no longer takes focus by itself when it is the only content of its cell. Press Enter to go into it, as with an input.

- Keep cells in the table when their column moves and their content uses `animate.leave`. In `NatTable` and `NatGrid`, the moved cells played their leave animation and then disappeared until the column was hidden and shown again. `NatTable` also draws a cell again after its old content threw an error in `ngOnDestroy`. ([#497](https://github.com/VaggelisKa/angular-advanced-table/pull/497))

## 3.4.0 (2026-12-26)

### 🚀 Features

- Open `NatTable` faster when some columns show custom content. A custom cell no longer slows down the plain cells in its row, and `natTableCell` templates render with less work than before. Custom cells now carry only the inline styles their column needs, like text cells. The docs recommend cell templates over `flexRenderComponent(...)` for components in large tables. In Safari, the scroll position stays when rows switch between text and other content. ([#467](https://github.com/VaggelisKa/angular-advanced-table/pull/467))
- Add `natTableFirstRows` to `ng-advanced-table/virtualization`. It shows the first rows of a large `NatTable` right away and draws the rest in short steps. On a slow device, a table of 500 rows and 12 columns shows its first rows about twice as fast, and a click to sort answers in about a third of the time. The last row then appears later than without it. Tables that do not use it work as before. ([#472](https://github.com/VaggelisKa/angular-advanced-table/pull/472))

### 🩹 Fixes

- Open and update `NatTable` faster with the default `columnSizingMode="fill"`, and with sized, pinned, or height-limited columns. Text cells now carry only the inline styles their column needs. In Safari, changing which columns are visible no longer scrolls the table or the page to the start or past the table. ([#465](https://github.com/VaggelisKa/angular-advanced-table/pull/465))
- Escape on a closed column menu button returns focus to the header cell, as it already did from the sort button. The same now works for any closed menu button inside a `NatGrid` cell or a `NatList` item. While the menu is open, Escape still closes it first. ([#464](https://github.com/VaggelisKa/angular-advanced-table/pull/464))
- Keep the `[disabled]` value that the app sets on a `natTableExport` button while an export runs. When the export ended, the button went back to the state it had at the start, so a button that the app had disabled could be pressed. ([#475](https://github.com/VaggelisKa/angular-advanced-table/pull/475))
- Fill the whole region with `columnSizingMode="fill"` when a column reaches its `maxSize`. The width that column could not take was lost, which left a gap at the end of the table. The other columns now share it. A gap remains only when every column that the user has not resized is at its maximum. Fill widths can shift by a few pixels, because leftover pixels no longer all go to the last column. ([#478](https://github.com/VaggelisKa/angular-advanced-table/pull/478))
- Open and update `NatTable` faster when `cell` callbacks return text, such as a formatted number or date. These cells now render like plain text cells. A row changes to general cells while one of its callbacks returns a component or a template. Callbacks run as often as before, with one exception: when a signal that one of them reads changes for the first time, the other text callbacks of that row run once more. Production builds of `NatTable` also leave out code that only `NatGrid`, `NatList` and the dev-mode warnings need. ([#468](https://github.com/VaggelisKa/angular-advanced-table/pull/468))
- Sort a column with the first click when the edge of a `NatGrid`, or a pinned column, partly covers it. Pressing the mouse on a partly covered cell or header scrolled it into view, so the button moved away before the click completed. This also affected buttons and links in cells. A mouse press or tap now leaves the scroll position alone. Keyboard focus still scrolls the cell into view. ([#458](https://github.com/VaggelisKa/angular-advanced-table/pull/458))
- Move to the last page when client-side rows no longer reach the current one, for example after the app deletes rows or sets a filter itself. The table said that no rows match on "Page 3 of 1" while rows existed. With a bound `[query]`, the table proposes the new page through `(queryChange)` once. Manual pagination, a table that is loading, and a table without any data keep their page. ([#474](https://github.com/VaggelisKa/angular-advanced-table/pull/474))

  A surface now also reports state that changes while its table mounts. For example, `(paginationChange)` fires when the first page is out of range, or when `NatTablePagination` replaces a page size it does not offer. These changes were applied without an event before.

- Move up with Page Up from the first row of a group in a virtualized `NatGrid` that is only one row tall. The key counted the group's sub-header as the page and stayed on the same row. ([#479](https://github.com/VaggelisKa/angular-advanced-table/pull/479))
- Keep keyboard focus in `NatTablePager` and `NatTablePagination` when the app accepts the first or last page later, for example after a fetch. The focused button became disabled and focus fell back to the page. It now moves to the other button, as it already did when the page changed at once. ([#476](https://github.com/VaggelisKa/angular-advanced-table/pull/476))
- Keep the body cells of a pinned column in place when `stickyHeader` is off, in both `NatGrid` and `NatTable`. Only the header stayed pinned, and the cells scrolled away under it. ([#459](https://github.com/VaggelisKa/angular-advanced-table/pull/459))
- Place the second and later pinned columns of a `NatTable` right next to the one before them when the columns have no fixed width. The table counted every column without a `size` as 150 px wide, which left a gap or covered other columns. ([#488](https://github.com/VaggelisKa/angular-advanced-table/pull/488))
- Announce a message to screen readers when it is already in the live region and another message was replaced before it rendered. The text on the page did not change, so nothing was read. ([#480](https://github.com/VaggelisKa/angular-advanced-table/pull/480))
- Replace the `cell` callback of a `NatTable` column without an error when the app queries inside the template that the callback returned, for example with `viewChildren`. The table threw NG0600 and the row stayed broken. ([#462](https://github.com/VaggelisKa/angular-advanced-table/pull/462))
- Use less memory in `NatTable` and open it faster. Each row now sets the inline styles of its cells itself, without a directive on every cell. A table with default settings and 6,000 cells needs about 1.3 MB less. Pinning a column in a `columnSizingMode="fixed"` table keeps the text cells instead of replacing them. Columns with `cellMaxLines: Infinity` no longer repeat their width as an inline style in that mode, so these tables gain the most. ([#470](https://github.com/VaggelisKa/angular-advanced-table/pull/470))
- Keep updating `NatGrid` and `NatTable` when a body cell throws. An error in a column's `cell` callback, accessor or `cellTone` stopped the update, so that row and every row below it kept their old text. Now only the failing cell stays blank, or loses its tone, and everything else shows the new records. The error is still thrown, once the page is up to date, and a cell that keeps failing reports the same error once per record. Apps that extend either component keep the types they had. ([#469](https://github.com/VaggelisKa/angular-advanced-table/pull/469))
- Stop `NatGrid` and `NatTable` from briefly becoming scrollable when the loading, empty, or error row appears. The row's enter animation moved the whole cell past the bottom of the table, so browsers with classic scrollbars flashed one and the columns shifted. The cell now stays in place and only its content moves. The `--nat-table-state-transition-*` tokens work as before. ([#473](https://github.com/VaggelisKa/angular-advanced-table/pull/473))
- Keep focus on the same row of a virtualized `NatGrid` when the user scrolls far away, back, and away again. Focus moved to a different row and the arrow keys continued from there, or, with remote windowing, focus left the grid. The same happened when a script moved focus out of the grid and back in one step. ([#477](https://github.com/VaggelisKa/angular-advanced-table/pull/477))
- Keep the scroll position of a `NatGrid` or `NatTable`, and of the page around it, in Safari. Sorting a scrolled table moved it to the start or close to it, and in Safari 27 a scrolled page could end up below the table. In a `NatGrid`, replacing all columns could do the same, and so could a data update that replaces tall custom cells. ([#466](https://github.com/VaggelisKa/angular-advanced-table/pull/466))

  If your app scrolls smoothly to the top when the page or the sort changes, start that after the table has rendered, for example in `afterNextRender`. In Safari, a smooth scroll that starts earlier can be stopped when the table puts the position back.

- Render `natTableCell` templates that bind their column id inside `@if` or `@for`, such as `@for (id of ids; track id) { <ng-template [natTableCell]="id"> }`. `NatGrid`, `NatTable` and `NatList` threw NG0950 because they read the id before Angular had set it. ([#460](https://github.com/VaggelisKa/angular-advanced-table/pull/460))
- Load the column menu only when a table shows one. A minimal sortable table now adds about 87 kB (gzip) to an app instead of 108 kB, because the menu and its overlay code moved to a separate chunk. Tables with a menu button fetch it when the browser is idle, so the first opening rarely waits. If that download fails, the error goes to Angular's `ErrorHandler` and the next press tries again. Some Safari versions only try again after a reload. Pressing `ArrowUp` on the menu button now focuses the last item instead of the first. ([#463](https://github.com/VaggelisKa/angular-advanced-table/pull/463))

  Tests that press the menu button need `await fixture.whenStable()` before they look for the menu.

  `NatGrid` now scrolls a header into view when a custom header control moves its column with the table's `meta.natTableMoveColumn`, as it does for the column menu.

## 3.3.0 (2026-12-25)

### 🚀 Features

- Speed up data changes on large datasets in `NatGrid`, `NatTable`, and `NatList`. A new `data` array still builds a fresh row for every record, so records changed in place are read again, but each row now creates its value and filter caches only when they are used. Without client pagination, the `rowsById` lookup is also built only when it is read. Unfiltered tables no longer reset filter results on every row. ([#447](https://github.com/VaggelisKa/angular-advanced-table/pull/447))

### 🩹 Fixes

- Draw a column once when `columnPinning` lists it in both `start` and `end`. It is pinned to the start, and state changes report it there only. ([#456](https://github.com/VaggelisKa/angular-advanced-table/pull/456))

  Keep the horizontal scroll position of `NatGrid` when a column change moves the focused cell. Pinning or reordering another column could scroll the grid to that cell. Unpinning the focused cell's own column still scrolls to it.

  Scroll a header that is moved with the keyboard, by dragging, or with "Move left" and "Move right" in its menu out from under pinned columns. It could stay partly or fully hidden behind them.

- Speed up data edits and row moves in `NatGrid`. Text cells render without a cell renderer, and an edit checks only the cells whose value or column changed. Cells with a custom renderer or a projected template still update with every data change. ([#446](https://github.com/VaggelisKa/angular-advanced-table/pull/446))
- Fix a page freeze when a bound `query` sets a page size that is not in the `pageSizeOptions` of `NatTablePagination`. The table now moves to the first page with the first option, as it already did for an uncontrolled page size. An `effect` that calls `patchState` on the controller no longer depends on the state that call reads internally. ([#451](https://github.com/VaggelisKa/angular-advanced-table/pull/451))
- Keep keyboard focus in `NatTable` when a column is reordered or pinned. A focused input in a cell or button in a header of a moved column no longer loses focus to the page, and the input keeps its text selection. ([#453](https://github.com/VaggelisKa/angular-advanced-table/pull/453))
- Render custom `cell` callbacks in `NatTable` with less work when the table opens or its data changes. Callbacks still run for every published row, so in-place edits, row and table state and outside signals stay current. Component cells keep their instances, and only cells with new content update the page. Applies by default, without `immutableRows`. ([#449](https://github.com/VaggelisKa/angular-advanced-table/pull/449))
- Open small tables faster. The default number formatter writes whole numbers below 1,000 without creating an `Intl.NumberFormat` when the locale id is `en`, `da`, `fi`, `nb`, `no` or `sv`, with or without a region. The text is unchanged. `NatTable` renders plain text headers directly. ([#445](https://github.com/VaggelisKa/angular-advanced-table/pull/445))
- Sort flat rows with the installed TanStack Table version's own comparators, so the order always matches TanStack. From TanStack Table 9.3.6, `NaN` and invalid dates sort after every other value in ascending order, and `NatTable`, `NatGrid` and `NatList` now do the same. ([#454](https://github.com/VaggelisKa/angular-advanced-table/pull/454))
- Fix jumping to the end of a large virtualized `NatGrid` in WebKit, the engine behind Safari. Ctrl+End, or setting the scroll position directly, could move focus to the last row but leave the grid scrolled near the top. The scroll height now stays the same while rows are swapped, so the scroll position is kept. ([#452](https://github.com/VaggelisKa/angular-advanced-table/pull/452))
- Build and test against `@angular/aria` and `@angular/cdk` 22.3.5, which open large `NatGrid` tables much faster. A grid of 1,000 rows and 8 columns opened in about 1.5 s instead of 9 s in our benchmark. Upgrade both packages in your app to get this. The published peer ranges are unchanged (`^22.2.0`). ([#448](https://github.com/VaggelisKa/angular-advanced-table/pull/448))

  Keep keyboard focus in `NatGrid`, and in `NatList` with `enableItemNavigation`, when the focused row or column moves. With `@angular/aria` 22.3.5, sorting, reordering or pinning would otherwise drop focus to the page.

## 3.2.0 (2026-12-25)

### 🚀 Features

- `NatTable` can reuse fixed text cells when their values match. Opt in to `immutableRows` to skip reading unchanged plain rows when replacing records. Leave it off for in-place changes or values that depend on external state. Skipped rows pick up changes to column size constraints. Both renderers share the base table styles. Only `NatGrid` loads styles for resizing, reordering, virtual rows and grid cell focus. ([#438](https://github.com/VaggelisKa/angular-advanced-table/pull/438))
- Bind a component's `value` input directly to a column accessor with `meta.staticValueComponent` on `NatTable`. Rows with unchanged primitive values can skip rendering. Pair it with `immutableRows` to also skip reading unchanged records. Projected templates and custom cell renderers still take precedence. Restore the original cells when an immutable record is republished after a replacement getter throws. ([#440](https://github.com/VaggelisKa/angular-advanced-table/pull/440))

### 🩹 Fixes

- Render plain text and numeric fields in `NatTable` without creating a cell renderer for every value. Fixed tables can size plain cells through their columns and clip long text once. Formatted and projected cells keep their custom rendering. ([#435](https://github.com/VaggelisKa/angular-advanced-table/pull/435))
- Speed up reordering keyed rows in `NatTable` and keep keyboard focus on controls that move with their row without scrolling the table or page. Respect an editor that blurs itself during an in-place refresh. Prevent viewport drift in WebKit even when no control has focus. Skip row ID lookups for replacement data while the table shows an error. ([#439](https://github.com/VaggelisKa/angular-advanced-table/pull/439))
- Remove a redundant Angular view from each fixed-layout `NatTable` row that contains only plain text. Read the selection setting once per table update and skip group lookups in ungrouped tables. Preserve the stacking order of neighboring rows so controls can overlap them. ([#441](https://github.com/VaggelisKa/angular-advanced-table/pull/441))
- Allow keyboard users to focus and scroll overflowing `nat-table` regions. Keep focus stable and update the tab order when resizing or changing inherited theme styles enables or disables scrolling. ([#436](https://github.com/VaggelisKa/angular-advanced-table/pull/436))
- Rebuild the package whenever any entry point changes. Nx could previously reuse an older build after an edit under `components`, `virtualization` or `render-metrics`. ([#443](https://github.com/VaggelisKa/angular-advanced-table/pull/443))
- Reuse unchanged `NatTable` column layouts when columns resize, move, hide or switch pinned edges. Keep accessible labels, row activation and layout in sync when column metadata reads signals. ([#437](https://github.com/VaggelisKa/angular-advanced-table/pull/437))

## 3.1.0 (2026-12-22)

### 🚀 Features

- **Breaking:** Raise the minimum supported version from Safari and iOS 16.5 to Safari and iOS 17. The stock theme keeps its fallback palette for Safari 17.0 to 17.4, which lack `light-dark()`. ([#434](https://github.com/VaggelisKa/angular-advanced-table/pull/434))

## 3.0.1 (2026-12-21)

### 🩹 Fixes

- Make hidden columns discoverable in the pagination demos with directional edge fades and scroll controls that appear only when needed. ([#430](https://github.com/VaggelisKa/angular-advanced-table/pull/430))
- Improve docs search for exact topics, Angular field examples and one-edit spelling mistakes. ([#428](https://github.com/VaggelisKa/angular-advanced-table/pull/428))
- Keep wide documentation tables independently scrollable on narrow screens. ([#425](https://github.com/VaggelisKa/angular-advanced-table/pull/425))
- Report the current row count in filter announcements, including after clearing a search. ([#424](https://github.com/VaggelisKa/angular-advanced-table/pull/424))
- Show the complete client and manual pagination example source alongside the running demo. ([#426](https://github.com/VaggelisKa/angular-advanced-table/pull/426))
- Make Quick start install commands individually copyable and show a working first table with its component source. Load the optional theme from global CSS so new Angular apps can build the example without TypeScript error TS2882. ([#427](https://github.com/VaggelisKa/angular-advanced-table/pull/427))
- Keep column menu icons at the full header foreground color and strengthen keyboard focus rings in the docs grids. ([#429](https://github.com/VaggelisKa/angular-advanced-table/pull/429))
- Make documentation sections shareable, identify each copy action, and let readers wrap long lines in guides and examples. Keep product and navigation labels readable on small screens. ([#431](https://github.com/VaggelisKa/angular-advanced-table/pull/431))

# 3.0.0 (2026-12-15)

### 🚀 Features

- `ng-template[natTableCell]` types its context per column. Declare the columns with the new `natTableColumns<Row>()([...])` helper and bind them through `[natTableCellOf]`: `value`, `column`, and `cell` get that column's value type (the row field for an `accessorKey`, nested keys included, or the `accessorFn` return type), and an id that matches no column fails to compile. The helper returns the array unchanged at runtime, names the row type once, and keeps ids literal, so `accessorFn` and `cell` callbacks need no parameter annotations. Ids follow TanStack's derivation (`id`, else the `accessorKey` with dots as underscores, else a string `header`). ([#414](https://github.com/VaggelisKa/angular-advanced-table/pull/414))

  Where a value cannot be inferred (annotated `ColumnDef<Row>[]` arrays, display columns) it stays `unknown`. `NatTableColumnId` and `NatTableColumnValue` are exported for typing your own helpers.

- **Breaking:** `NatTableService` is now the single owner of table state, and the surface (or a host that provides the service) is the only thing that drives it. Renderers no longer keep their own copy of uncontrolled state: `<nat-table>`, `<nat-list>`, and `<nat-table-static>` read `NatTableService.state` and commit changes back to it. The service seeds from `initialState` once, so swapping renderers under a host-provided service keeps sorting, filters, pagination, and the other slices instead of re-seeding them. ([#409](https://github.com/VaggelisKa/angular-advanced-table/pull/409))

  Consumer changes for code that injects `NatTableService` directly:

  - `patchState(config)` becomes `configure(config)`. The configuration options (`enableSorting`, `stickyHeader`, `locale`, and the others) are now read-only signals; set them through `configure()` instead of calling `.set()` on them, or link your own signals with the new `connect({ enableSorting: mySignal })`, which the service then reads directly. The config types (`NatTableSurfaceConfig`, `NatTableSurfaceSources`, `NatTableColumnResizeMode`, `NatTableColumnSizingMode`, `NatTableDirection`) are exported for typing wrappers.
  - `state` is now the resolved view state (controlled slices over the state the service owns). The controlled `[(query)]` and `[(state)]` slices are `controlledState`, and `surfaceInitialState` becomes `initialState`.
  - `stateChangeEvent` becomes `stateChanges`. `setState`, `updateState`, `notifyStateChange`, and `surfaceMode` are removed; write state through the active controller's `patchState()` or the surface `[(query)]`/`[(state)]` bindings.

  `NatTableSurface` splits its state binding in two:

  - The new `[(query)]` binding (`Partial<NatTableQueryState>`) holds `sorting`, `globalFilter`, `columnFilters`, and `pagination`: the slices that decide which rows come back.
  - `[(state)]` now holds only the view slices (`Partial<NatTableViewState>`): `columnVisibility`, `columnOrder`, `columnPinning`, `columnSizing`, and `rowSelection`. A query slice passed through `[state]` is ignored, so move `sorting`, filters, and pagination to `[query]`. `(stateChange)` emits only the view slices; the new `(queryChange)` emits the query slices.
  - Each binding is written back only when one of its own slices changed, and the write keeps your current value for every slice that did not change, so a query signal that drives a data request (for example an Angular `resource` with `params: () => this.query()`) does not refetch when the user resizes or hides a column, even after you changed the query yourself.
  - `initialState` and the per-slice outputs are unchanged. `NatTableQueryState` and `NatTableViewState` are exported; `NatTableUserState` is both combined.

  Other surface behaviour changes:

  - Swapping renderers inside a surface keeps uncontrolled state instead of re-seeding it from `initialState`, so no slice outputs fire for a swap.
  - Only the slices you set through `[(query)]` or `[(state)]` are controlled. The surface writing the committed slices back no longer turns every slice into a controlled one, and neither does a consumer spreading that value to change one slice (`{ ...query, sorting }`): slices carried over unchanged keep their status, and spreading a slice to `undefined` releases only that slice. Any other value controls every slice it has, so setting a slice back to the last written value takes control again. Two changes in the same tick both apply, controlled or not. A released slice keeps its last controlled value instead of the value the table owned before you took control.
  - A one-way `[query]` or `[state]` binding keeps the table on the bound value: a requested change is only emitted (`sortingChange`, `queryChange`, ...) and applies once you bind it, so ignoring the output rejects it, and requesting the same change again emits it again. `query` and `state` are now plain inputs paired with `queryChange` and `stateChange` outputs, so `[(query)]` and `[(state)]` work as before, but code that called `.set()` on the surface's `query` or `state` through a view query must bind a signal instead.
  - An untouched column order is no longer pinned to the columns seen at mount; reordering `[columns]` renders in the new definition order until the user reorders columns.
  - A change stores and reports only the slices it touched. Sorting in a single-select renderer no longer trims the selection a multiple-select renderer under the same service shows, or the selection bound through `[(state)]`.
  - Renderers mounted at the same time under one service share one state (sorting, selection, pagination) instead of each keeping its own. When one of them unmounts, `controller()` falls back to the renderer still mounted, so companion controls stay connected.


### 🩹 Fixes

- Correct consumer documentation and the `nat-best-practises` skill against what the library does: ([#419](https://github.com/VaggelisKa/angular-advanced-table/pull/419))

  - Samples no longer throw or misbehave: the empty-state template binds `let-filtered="filtered"`, the basic fetching table sits in a surface, export buttons outside a toolbar drop `natToolbarItem`, and render metrics wire the required `store` input with `emitRowRenderEvents`.
  - The header Move menu items need `enableColumnReorderActions: true`; a column's own `enableSorting`, `enablePinning`, or `enableResizing` wins over the surface enabler; headers are sticky by default; `dataStatus` has no empty value.
  - Theming lists the public tokens the component CSS reads, the keyboard topic lists the column-resize keys, and the skill covers the virtualization entry point, one-way `[query]` rejection, slice release, and custom pagers.

- Tighten consumer documentation. The published package README now lists `@tanstack/angular-table` as `^9.3.2` and points to the live docs site. ([#416](https://github.com/VaggelisKa/angular-advanced-table/pull/416))
- Stabilize two end-to-end checks. The toolbar caret handoff test now places the caret explicitly instead of pressing Home and End, which do not move the caret on macOS. Docs example previews now load after hydration and keep scrolling until the deferred preview renders. ([#420](https://github.com/VaggelisKa/angular-advanced-table/pull/420))
- Build, lint, and test the library with Nx 24. Source imports are reordered to match the newer `import-x/order` sorting; the published code and API are unchanged. ([#418](https://github.com/VaggelisKa/angular-advanced-table/pull/418))
- Build and test the library against Angular 22.3. The published `@angular/*` peer ranges are unchanged (`^22.2.0`). ([#412](https://github.com/VaggelisKa/angular-advanced-table/pull/412))

### ⚠️  Breaking Changes

- **Breaking:** The two table renderers are renamed to match their accessibility roles. The interactive keyboard grid (`role="grid"`) is now `NatGrid` with the selector `<nat-grid>`, and the semantic, non-grid table is now `NatTable` with the selector `<nat-table>`. Their template reference names follow: `#ref="natGrid"` for the grid and `#ref="natTable"` for the static table. The old `NatTableStatic` class, `<nat-table-static>` selector, and `natTableStatic` reference name are removed. ([#420](https://github.com/VaggelisKa/angular-advanced-table/pull/420))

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

## 2.18.0 (2026-12-02)

### 🚀 Features

- **Breaking:** Move to TanStack Table v9 (`@tanstack/angular-table` 9.3). Tables are built with one fixed feature set (filtering, global filter, sorting, pagination, visibility, ordering, pinning, sizing, resizing, row selection), and `ng-advanced-table` exports TanStack's types with that feature set applied, so `ColumnDef<Row>`, `Row<Row>`, `Column<Row>`, `CellContext<Row>`, `TableOptions<Row>`, `TableState`, the column definition variants, and the other forwarded types keep their v8 generic shape. `NatTableFeatures` is exported for TanStack types the library does not alias. ([#408](https://github.com/VaggelisKa/angular-advanced-table/pull/408))

  Consumer changes:

  - `columnPinning` state uses `start`/`end` instead of `left`/`right`, and needs both keys.
  - Column definitions use `sortFn` instead of `sortingFn`.
  - `table.getState().<slice>` becomes `table.atoms.<slice>.get()`; the whole state is `table.store.get()`.
  - `RowSelectionState` is typed `Record<string, true>`, and `getIsSomeRowsSelected()` is also `true` when every row is selected.
  - A cell renderer typed with a concrete value (`CellContext<Row, number>`) takes `CellContext<Row, unknown>` and narrows with `getValue<number>()`.
  - `ColumnMeta` and `TableMeta` augmentations take the feature set as their first type parameter.
  - `*flexRender` `props` must keep the same object until its inputs change.
  - The `datetime` sort function compares `Date` subclasses by `getTime()`, and two `undefined` values with `sortUndefined: 'first' | 'last'` now tie instead of being ordered.

  Pinned columns now stick with `inset-inline-start`/`inset-inline-end`, the pinned edge shadows mirror in right-to-left tables, and keyboard focus scrolls a cell out from under the pinned columns in both directions, so a start-pinned column stays in view in RTL.

  The package ships a codemod for these changes: `npx -p ng-advanced-table ng-advanced-table-migrate-v9 [--dry-run] src`. The new "TanStack v9 migration" docs topic lists every change and how the codemod handles it.

- Add projected cell templates. `<ng-template natTableCell="<column id>">` (`NatTableCellTemplate`, exported from `ng-advanced-table`) declares a column's cell content in the host template instead of the column definition's `cell`. It works in `<nat-table>`, `<nat-table-static>`, and as the field value in `<nat-list>`; a projected template wins over the column definition, and removing it falls back to the column definition. The template context (`NatTableCellTemplateContext`) carries the value, row, column, cell, row index, renderer, and table, typed through the new `NatTableRow`, `NatTableColumn`, and `NatTableCellRef` aliases; `[natTableCellOf]="columns"` types `row` with the consumer's row type. `ngGridCellWidget` controls inside a projected template register with the grid in `<nat-table>`. A template whose id matches no column warns once in development. ([#402](https://github.com/VaggelisKa/angular-advanced-table/pull/402))

  Add a projected list item template. `<ng-template natListItem>` (`NatListItemTemplate`) replaces the fields, labels, and field layout of every `<nat-list>` item with consumer markup, while the list keeps the item element, selection, item navigation, and row activation. The context (`NatListItemTemplateContext`) carries the row object, row, row index, selected flag, visible column ids, and table; `[natListItemOf]="columns"` types the row. With `enableRowActivation`, the element marked `natListItemLabel` (`NatListItemLabel`) names the item's activator button; without one the list warns once in development and names the button with the row's first visible value.

  Two behaviours change for every `<nat-list>` with `enableRowActivation`, whether or not it uses the new templates. Interactive controls inside rendered cell components and projected templates are now raised above the stretched activator (the rule used to match only the list's own markup), so they stay clickable; the raise sits in the `nat-list-guard` cascade layer, so any unlayered consumer rule for `position` or `z-index` wins. A click on field or item content that paints over the activator (a wrapper that forms its own layer) now emits `rowActivate`; clicks that start on an interactive control, a `label`, a `[tabindex]` element, or a field whose column sets `meta.rowActivation: false` still do not.

- Add styling hooks that replace common `::ng-deep` overrides on sub-headers, headers, and list items. ([#401](https://github.com/VaggelisKa/angular-advanced-table/pull/401))

  - Sub-header content now fills its row in `<nat-table>` (up to the visible region width) and `<nat-list>` instead of shrinking to its content, so a `natTableSubHeader` template can put a title at the start and a total at the end. New `--nat-table-sub-header-content-display`/`-gap`/`-align`/`-justify` and `--nat-list-sub-header-content-display`/`-gap`/`-align`/`-justify` tokens lay out the template's root nodes.
  - `--nat-list-sub-header-columns` sets the grid tracks of a list sub-header whose content display is `grid`; it defaults to `--nat-list-item-columns`, so the sub-header follows the item columns.
  - `--nat-table-group-last-row-border-width` and `--nat-list-group-last-item-border-width` style the last row or item of each group (the one before a sub-header). Both fall back to the regular divider, and the list token takes the 1-4 value `border-width` shorthand.
  - `--nat-list-item-align` sets `align-items` for the fields of one list item (`stretch` by default); `start` keeps fields content-sized for projected components that use `height: 100%`.
  - `--nat-table-header-background-hover` tints the header of a sortable column on hover; off by default. Header cells of sortable columns carry an `is-sortable` class.
  - A custom `sortIndicator` now inherits the `--nat-table-sort-icon-color-idle`/`-hover`/`-active`/`-disabled` tokens through its text color. With the stock `theme.css` this changes the color of custom indicators drawn with `currentColor`; without those tokens set nothing changes.
  - New `sortButtonFill` option on `withNatTableHeaderActions(...)` and `meta.headerActions` stretches the sort button's hit area over the whole header cell. The column menu and resize handle keep working, and the header can still be dragged to reorder.

## 2.17.0 (2026-10-16)

### 🚀 Features

- Add the opt-in `itemLayout="flow"` layout to `<nat-list>` (#386). Flow items render their fields as a wrapping row of proportional slots instead of fixed grid tracks: fields whose values fit stay on one line and align across items, a field whose value is wider than its slot widens to it and the fields after it shift or wrap to the next line in that item only, values wrap internally first, and values break mid-word only as a last resort when a word exceeds the entire item. Constrain oversized values in stacked fields and hidden-label flex content so they wrap within the item, including template/component content. Slot widths are CSS: the new `--nat-list-field-width-<column-id>` tokens (a percentage of the line, `100%` for a whole-line field, equal split by default) and the new `--nat-list-flow-column-gap` token. The fields of every item now sit in a `.list-item-fields` box that carries the grid or flow layout, while the item keeps its padding, border, and activator. The `grid` layout stays the default and is unchanged; `NatListItemLayout` and `NAT_LIST_ITEM_LAYOUT` are exported from the core entry point. ([#388](https://github.com/VaggelisKa/angular-advanced-table/pull/388), [#386](https://github.com/VaggelisKa/angular-advanced-table/issues/386))
- **Breaking:** Virtualized tables now reuse row views while scrolling instead of destroying the rows that leave the window and building new ones for the rows that enter. A row entering the window takes over the `<tr>`, cells, and cell renderers of a row that left, and a component cell receives the new row through its inputs instead of being created again, so cell components and templates must derive everything they show from their inputs or context and keep per-row UI state in the row data or keyed by row id. Pass the same component input keys for every row: an input a row leaves out becomes `undefined` on the reused component instead of its default. Rows that stay mounted, including the focused row, keep their DOM nodes and are never handed to another row. Scroll frames on a 10,000 × 20 virtualized table drop from about 33 ms to 17 ms (60 fps) in either direction, and from about 50–67 ms to 33 ms on 100,000 × 40 with selection and pinned columns. Non-virtualized tables are unchanged. ([#393](https://github.com/VaggelisKa/angular-advanced-table/pull/393))
- Shorten the built-in English and Nordic accessibility copy so screen readers repeat less on every header, control, and announcement. A word is dropped only where an ARIA attribute already carries it or an enclosing container has just announced it: menu and pin/move item labels no longer restate the column the menu is named for (`Open column actions for Service column` becomes `Service column actions`, `Pin left: Service column` becomes `Pin left`), the column-visibility chip drops its action hint in favour of `aria-pressed` while keeping the visible state word that SC 2.5.3 requires, the horizontal scroll control drops `table` from its group and button names, and the page-size option aria-label matches its visible text. Sort buttons keep both the `Sort by` affordance and the current sort state — VoiceOver on macOS and TalkBack ignore `aria-sort`, so the name is the only place those users get it — and shed the `Change sorting` suffix and `in ascending order` phrasing (`Sort by Service, sorted ascending, sort 1 of 2`). The grid and list keyboard instructions drop filler without dropping an instruction, and the grid copy still states that a cell whose only content is one arrow-safe control focuses that control directly, because Enter then activates it rather than stepping into the cell. The summary and live-region formatters drop leading filler (`Showing`, `are currently`, `across`, `in the … region`) while keeping the nouns that give a context-free announcement its meaning: `visible` still qualifies column and field counts, and column announcements still say `column`. The search announcement now agrees its verb with the row count (`1 row matches "alpha".`). Port the same concise copy to Danish, Swedish, Finnish, and Norwegian Bokmål, preserving localized count forms, Finnish case endings, visible state words, and standalone announcement context. Finnish subset summaries use a count ratio rather than requiring inflection of a formatted total; unfiltered counts use a label followed by the count so singular totals remain grammatical. ([#373](https://github.com/VaggelisKa/angular-advanced-table/pull/373))
- **Breaking:** Require Angular 22.2: the `@angular/core`, `@angular/common`, `@angular/cdk`, and `@angular/aria` peer ranges are now `^22.2.0`. `<nat-table-toolbar>` follows the reworked `@angular/aria` 22.2 toolbar, which drops widget values and the selection model, so `natToolbarItem` is now a bare marker attribute: drop any value (`natToolbarItem="export"` still compiles but is ignored, and `[natToolbarItem]` bindings no longer compile), and pointer or Enter/Space interaction on toolbar items is left to the browser. `@angular/cdk` 22.2 also adds `@angular/forms` to its own peers, so apps must provide it. ([#389](https://github.com/VaggelisKa/angular-advanced-table/pull/389))
- Add the `--nat-table-row-min-height` theme token so consumers can set a minimum body row height for `<nat-table>`. It defaults to `auto`, so rows stay content-sized unless the token is set, and taller content still grows a row past the floor. ([#382](https://github.com/VaggelisKa/angular-advanced-table/pull/382))

### 🩹 Fixes

- The built-in global search filter does less work per cell: plain (non-array) values skip the nested-value traversal and its allocations, the query is normalized once per search instead of once per cell, and a row's id is matched once per row instead of once per column. Results are unchanged. On 100,000 rows × 20 columns a search that matches nothing drops from about 1.08 s to 0.75 s, and a matching search from about 620 ms to 360 ms. ([#392](https://github.com/VaggelisKa/angular-advanced-table/pull/392))
- Keep focus scrolling inside the nested table that owns the focused cell. ([#376](https://github.com/VaggelisKa/angular-advanced-table/pull/376))
- Refocus the `ng-advanced-table/locale` specs on the locale mechanism instead of the dictionaries. The specs that pinned exact English and Nordic strings are removed; what remains checks that registering a dictionary under an id resolves that dictionary (exact, region-tagged, and case-folded ids), that unknown ids fall back to English, that partial overrides merge field by field through nested and reactive providers, and that every shipped dictionary defines the same keys as English and produces non-empty copy for every context. Fallback assertions compare against the English dictionary rather than literal strings, so copy edits no longer break mechanism tests. ([#378](https://github.com/VaggelisKa/angular-advanced-table/pull/378))
- Dropping a dragged column header no longer glitches. The headers now settle in their new order on the first frame after the drop, instead of flashing the old order and sliding the displaced header back from where the drag had shifted it. ([#394](https://github.com/VaggelisKa/angular-advanced-table/pull/394))
- Dragging a column resize handle no longer re-checks every rendered row and cell on each pointer move. The drag guide now updates only itself, so with the default `columnResizeMode: 'onEnd'` a 1,000-row × 20-column table spends about 9 ms per pointer move instead of about 60 ms. The guide looks and behaves the same, including staying on a pinned column's edge while the region scrolls. ([#391](https://github.com/VaggelisKa/angular-advanced-table/pull/391))

  The drag regression test uses stable test IDs and checks that moving the guide does not render body cells again. The pinned reorder/resize browser test waits for menu focus restoration before sending a header shortcut, avoiding a setup race.

- A table state change that leaves its rows in place, such as a sort or a selection toggle, no longer rebuilds every rendered cell. The table handed TanStack a new but equal column order and pinning on every state change, so every rendered row recreated its cells and re-rendered their content; it now keeps the previous arrays while the ids are unchanged. On a fully rendered 1,000-row × 20-column table a state change that leaves the rows in place drops from about 170 ms to 110 ms. Sorting a large fully rendered table stays slow, because the browser lays out every moved row again; the Virtualization documentation now says when that cost calls for virtualization or pagination. ([#395](https://github.com/VaggelisKa/angular-advanced-table/pull/395))
- Fix several styling paper cuts. The opt-in `components/theme.css` now works on browsers without `light-dark()` (Safari before 17.5, including the Safari 16.5 baseline). There it uses plain light values with a `prefers-color-scheme: dark` override, where before the surfaces rendered transparent. Newer browsers behave as before. Under `prefers-reduced-motion: reduce`, the table, header actions, companion controls, and the render-metrics filter now turn off their transitions and the column menu enter animation, so drag reorder, hover, and menu changes happen instantly. `end`-aligned columns, column menu items, and the sticky state-row and sub-header content now use logical properties, so they mirror under `direction="rtl"` and look the same in LTR. The header sort button now has a minimum target of 24 × 24 CSS px (WCAG 2.5.8). The Column Layout topic gains a Right-To-Left Layout section. ([#384](https://github.com/VaggelisKa/angular-advanced-table/pull/384))
- `<nat-table>`, `<nat-table-static>`, and `<nat-list>` used without a `NatTableService` now throw an error that names both fixes (wrap the renderer in `<nat-table-surface>`, or add `providers: [NatTableService]` on a host) instead of a raw `NG0201`. With no search control registered, the table still ignores `globalFilter` for rows, but emitted state now keeps your value, so a `[(state)]` binding no longer has its `globalFilter` reset to `''`. The State, Pagination, Filtering and Search, and Toolbar documentation and the `nat-best-practises` skill now spell out that `pagination` and `globalFilter` apply only while a matching control is mounted, and that toolbar positions must be static attributes. ([#385](https://github.com/VaggelisKa/angular-advanced-table/pull/385))
- Docs and comment fixes: the Composition topic now lists the `/virtualization` entry point, states which inputs belong on `NatTable` versus `NatTableSurface`, names the two companions that accept `[for]` (`NatTableToolbar`, `NatTableExport`) with a working detached-controls example, and adds a Scope section (footer, aggregation, TanStack grouping, tree data, and expandable rows are not rendered; infinite scroll goes through virtualization). Quick start now states the versioning policy (breaking changes ship in minor releases, so prefer a tilde range or exact pin), the exact-version `@angular/aria`/`@angular/cdk` pairing, zoneless and SSR support, and the stock theme's `light-dark()` fallback. `NatTableUserState` JSDoc now points at the surface outputs and multi-sort, and `NatTableSurface` drops a redundant, always-empty content slot without changing projection. ([#383](https://github.com/VaggelisKa/angular-advanced-table/pull/383))
- Clarify the stable release schedule and how nightly preview counters advance and reset. ([#381](https://github.com/VaggelisKa/angular-advanced-table/pull/381))
- Client-side sorting is faster and lighter on large datasets. The table no longer copies every row object on each sort (TanStack's default sorted row model does, which doubled row memory while a sort was active), and the built-in sorting functions (`alphanumeric`, `text`, `basic`, `datetime`, and their case-sensitive variants) now read and tokenize each row's value once per sort instead of on every comparison. The first sort column's keys are read up front, dates compare as times, and alphanumeric keys keep one value per chunk, which speeds up date and alphanumeric sorts the most. Row order is unchanged, including `sortUndefined`, `invertSorting`, multi-sort, and stable ties; custom `sortingFn`s run as before. On 100,000 rows a text sort drops from about 1.4 s to 0.34 s, and on 10,000 rows from about 290 ms to 110 ms. ([#390](https://github.com/VaggelisKa/angular-advanced-table/pull/390))
- Fix several accessibility paper cuts. When a previous or next button in `<nat-table-pager>` or `<nat-table-pagination>` disables itself on the first or last page, focus now moves to the other pager button instead of falling to the page body. Repeating the same live announcement, such as a keyboard resize that stays at the minimum width, is now read again: the table clears the live region and writes the message back after a short pause. The `natHotkeyA11y` shortcut suffix now comes from the new `accessibilityText.shortcutLabel` formatter, with Danish, Swedish, Finnish, and Norwegian copy; English output is unchanged. The row-selection docs now explain that select-all covers every filtered row across pages, and show how to turn `rowSelection` ids back into row objects. ([#387](https://github.com/VaggelisKa/angular-advanced-table/pull/387))

## 2.16.0 (2026-09-18)

### 🚀 Features

- Add last row/item bottom-border tokens and center pinned-covered cells on focus. `--nat-table-last-row-border-width`/`-color` drive the final body row's bottom edge in `<nat-table>`, and `--nat-list-last-item-border-width`/`-color` drive the final item's bottom edge in `<nat-list>`; both default to `0` (the stock `components/theme.css` restores the list card edge). When keyboard focus lands on a table cell, or a control inside one, that a sticky pinned zone or the region edge hides, the table now scrolls the region so the cell is centered in the unobscured span between the pinned zones; pinned cells and already-visible cells never move, and cross-window keyboard reveals in virtualized tables land centered the same way. ([#370](https://github.com/VaggelisKa/angular-advanced-table/pull/370))
- Ship built-in Danish, Swedish, Finnish, and Norwegian Bokmål dictionaries from `ng-advanced-table/locale`. Each language covers all three locale domains and is split by domain like the English copy. Registration is opt-in: `provideNatTableLocales()`, `provideNatTableControlsLocales()`, and `provideNatTableRenderMetricsLocales()` register English on their own, and an application passes the dictionaries it uses — `provideNatTableLocales({ da: NAT_DA_LOCALE_LABELS })` — so it bundles only the languages it ships. `[locale]` on `NatTableSurface` selects a registered id; an unregistered id falls back to English, and a missing table dictionary now warns once per id per application in development builds. The dictionaries are exported per language and domain (`NAT_DA_LOCALE_LABELS`, `NAT_DA_CONTROLS_LOCALE_LABELS`, `NAT_DA_RENDER_METRICS_LOCALE_LABELS`, and the `NAT_FI_*`/`NAT_NB_*`/`NAT_SV_*` equivalents) together with their locale ids. Locale ids now resolve by RFC 4647 lookup rather than exact match, so a registered `da` also serves `da-DK`; ids that share no subtag, such as `no` alongside `nb`, are still registered separately. Nynorsk is not covered. Each language supplies its own plural and agreement forms rather than the English `+s` rule. Keyboard instructions identify the focused button or link explicitly; control announcements use natural word order, and Finnish compound key names use standard spacing. ([#371](https://github.com/VaggelisKa/angular-advanced-table/pull/371))

## 2.15.0 (2026-09-11)

### 🚀 Features

- `natToolbarItem` on a wrapper host (an Angular component host, a Stencil or other custom element with an open shadow root) now forwards roving focus to its first focusable descendant without a `natToolbarItemFocusTarget` selector, searching the open shadow root before light DOM, skipping candidates that cannot currently take focus (`:disabled`, including a disabled `<fieldset>` ancestor, `inert` subtrees, `hidden` ancestors), suppressing that control's own tab stop so the toolbar keeps a single Tab stop, and working with or without `delegatesFocus`. Native interactive hosts (`<button>`, `<input>`, …) remain their own target. `natToolbarItemFocusTarget` stays as the explicit override; clearing it on a wrapper now falls back to the implicit target instead of focusing the shell. A dev-mode warning fires once per item when a bare `natToolbarItem` sits on a custom element with a closed shadow root. ([#360](https://github.com/VaggelisKa/angular-advanced-table/pull/360))
- Add `meta.rowActivation: false` so a column can exclude its body cells from row activation. Clicks and Enter/Space that start anywhere inside such a cell — including the padding around a small action button — no longer emit `rowActivate`, while the rest of the row still activates. `NatTable` and `NatStaticTable` stamp `data-nat-row-activation="false"` on those cells, `NatList` stamps it on the field, stacks the field above its plain-mode activator so pointer clicks on it never activate, and treats an item whose visible columns all opt out as non-activatable (no activator button, no composite Enter/Space or item-click emit), and the same attribute works on any element inside a cell template as a finer opt-out. `withNatTableSelectionColumn(...)` now generates its column with `rowActivation: false` (override with the new `rowActivation` option), so clicking beside the checkbox no longer activates the row and a list whose data columns all opt out is no longer kept activatable by the selection column. Documented alongside the WCAG 2.5.8 target-spacing reasoning in the columns, accessibility, and list-renderer topics. ([#362](https://github.com/VaggelisKa/angular-advanced-table/pull/362))

### 🩹 Fixes

- Tighten the stock `NatTableScrollControl` buttons: each side now draws as a 36 × 36 px square with a 24 px arrow and no inline padding (previously 44 px tall with 18 px side padding around a 1 rem arrow), so the focus ring no longer outlines an oversized pill. An invisible pseudo-element extends each button's pointer target to the new `--nat-table-scroll-button-target-size` token (44 px stock, the WCAG 2.5.5 AAA size; applied per axis so `min-inline-size` / `min-block-size` overrides are honored, and never smaller than the visual box), both in the component fallbacks and in the opt-in `theme.css`. ([#365](https://github.com/VaggelisKa/angular-advanced-table/pull/365))
- Cut the maintainer guidance in `AGENTS.md` down to release policy, security-sensitive tooling rules, the layering graphs, and the design invariants and niche facts that cannot be recovered from the code or from a failing lint, build, or coverage check. Removed the narrative explanations, file inventories, and implementation restatements that duplicated enforced tooling or the source itself. ([#361](https://github.com/VaggelisKa/angular-advanced-table/pull/361))

## 2.14.0 (2026-08-28)

### 🚀 Features

- Make `NatTableScrollControl` fully themeable through inherited public CSS tokens for button and icon sizing, range track and thumb styling across WebKit and Firefox, and accessible forced-colors behavior while preserving the existing range accent fallback. ([#350](https://github.com/VaggelisKa/angular-advanced-table/pull/350))
- Add the `NatTableStatic` renderer (`<nat-table-static>`): a semantic-table renderer on the shared table engine with no ARIA grid, grid keyboard model, cell tab stops, or managed in-cell controls. It implements `NatTableUiController`, renders surface-driven sorting, pinning, sub-headers, and data states, and imports neither `@angular/aria` nor the CDK drag machinery, so static-only consumers tree-shake them away. ([#352](https://github.com/VaggelisKa/angular-advanced-table/pull/352))
- Add `focusManagement` to `<nat-table-toolbar>` (`'roving'` default, `'none'` opt-out) with the exported `NatToolbarFocusManagement` type. `'none'` disables all toolbar focus management for sealed projected controls (e.g. closed-shadow-root custom elements): no host or item tabindex, no arrow-key roving, native Tab order throughout, and no empty-toolbar fallback `tabindex="0"`/`aria-disabled` on the container. The toolbar landmark role and accessible name are kept, and a dev-mode warning fires when `natToolbarItem`/`NatToolbarGroup` widgets register while the mode is `'none'`. ([#355](https://github.com/VaggelisKa/angular-advanced-table/pull/355))

### 🩹 Fixes

- Keep `columnPinning` and `columnOrder` entries for column ids the active renderer does not have. Shared surface state now survives table/list renderer swaps with differing column sets; only the TanStack-facing state filters unknown ids. ([#351](https://github.com/VaggelisKa/angular-advanced-table/pull/351))
- Make `NatTableScrollControl` keyboard-operable with documented native range slider semantics, synchronized horizontal scrolling, and exact modifier handling. ([#354](https://github.com/VaggelisKa/angular-advanced-table/pull/354))
- Stop clipping the focus ring of interactive controls inside table cells. Width-constrained header/data cells and the ellipsized data-cell content lift their `overflow: hidden` while the cell contains a `:focus-visible` descendant, so a focused button's outline paints fully; the ellipsis or line clamp returns when focus leaves. ([#359](https://github.com/VaggelisKa/angular-advanced-table/pull/359))
- Let `--nat-list-item-border-width` accept 1-4 value shorthand (e.g. `1px 0` for divider-only items). The list item previously fed the token into the `border` shorthand, which takes a single width, so a multi-value width silently invalidated the whole border; the item now uses the `border-width`/`border-style`/`border-color` longhands. ([#349](https://github.com/VaggelisKa/angular-advanced-table/pull/349))

## 2.13.0 (2026-08-21)

### 🚀 Features

- Keyboard accessibility overhaul across the table header, toolbar items, pagination, and pinned zones. ([#347](https://github.com/VaggelisKa/angular-advanced-table/pull/347))

  - Header cells now carry `natTableCell`, so sort and column-menu buttons are managed cell controls instead of ~22 stray tab stops; headers follow the body-cell model (arrows between cells, Enter into controls, Tab within the cell, Escape back), and sorting-only headers still sort with a single Enter.
  - The header column menu is keyboard-operable end to end: activation goes through the aria menu's `itemSelected` output (Enter/Space never fired the old `(click)` handlers), keyboard-opening focuses the first item, the phantom `ngGridCellWidget` tab stop is removed, and focus returns to the menu trigger after pinning or moving a column.
  - Fixed the Shift+Tab loop that made sorting-only headers impossible to leave backwards (delegation now fires on arrival only).
  - New `natToolbarItemFocusTarget`: a selector nominating the inner control of a wrapped toolbar item (design-system/Stencil components, open shadow roots included) as the focus target; suppression of its extra tab stop is fully reversible.
  - `NatTablePagination` renders labelled `role="group"` blocks instead of a toolbar, so the page-size select and both pager buttons are ordinary tab stops and disabled pagers use native `disabled`.
  - Pinned zones stay above and opaque under focused or hovered scrolled content (focused non-pinned cells keep their own stacking layer; row tints layer over the pinned background instead of replacing it).

- Add opt-in composite item navigation to `NatList` (`enableItemNavigation`): the APG layout-grid pattern shared with `NatTable` via `@angular/aria/grid` — one tab stop for the whole list, roving Up/Down focus between items rendered as `role="row"`/`role="gridcell"`, the cell-interaction Enter/Tab/Escape model for controls inside items, click/shortcut `rowActivate` matching table rows, `aria-selected` + `aria-multiselectable` selection semantics, and a new item-phrased `listKeyboardInstructions` locale entry (falling back to `keyboardInstructions`). The default plain `role="list"` rendering is unchanged. ([#345](https://github.com/VaggelisKa/angular-advanced-table/pull/345))
- Rename the list renderer's public theming tokens from `--nat-table-list-*` to `--nat-list-*` (breaking; internal `--sys-nat-table-list-*` bridges are unchanged), add list field layout tokens (`--nat-list-field-flex-direction`, `--nat-list-field-justify`, label font-size/color) plus a `.list-field-value--fill` behavior for sr-only-label fields, introduce configurable sub-header border/background/spacing tokens for both renderers, and add `subHeaderLayout` (`'colspan' | 'cells'`) to `NatTable` so sub-header rows can preserve pinned-column boundaries. ([#345](https://github.com/VaggelisKa/angular-advanced-table/pull/345))
- Add opt-in fixed-height row virtualization for `NatTable` through the `NatTableVirtualize` directive and `NatTableVirtualizationOptions`, shipped as a new `ng-advanced-table/virtualization` secondary entry point driven by a library-owned windowing engine with no virtual-scroll dependency. ([#327](https://github.com/VaggelisKa/angular-advanced-table/pull/327))

  The engine keeps one native table and scroll region, preserves the final sorted/filtered/paginated row model, renders accessibility-hidden native spacer rows instead of transform offsets (so sticky headers and pinned columns stay untouched), exposes absolute ARIA row positions, and bridges keyboard focus across unmounted ranges (Arrow, Page, and Control/Command + Home/End navigation). Windowing mounts the visible rows plus a configurable `overscan` (default `5`) on each side with half-overscan remount hysteresis, scroll events are observed passively outside the Angular zone and coalesced to animation frames, and window resize and orientation changes re-measure through the engine's own coalesced viewport listener. Malformed strategy geometry is normalized — invalid or duplicate logical indices and non-monotonic row extents are discarded before they can corrupt spacer geometry — unbounded regions are revalidated after async data and resizes, and arbitrary stable row IDs are compared structurally, so no ID content can erase a sequence boundary. Because `NatTableRowRenderStrategy` is a public SPI, every one of those rejections now warns once in development: discarded items leave a table that looks structurally correct, spacers and scrollbar included, with rows simply missing, and rejected global metrics silently mount every row. An unusable `rowHeight` falls back to a readable 40px rather than 1px, and the warning names the value received.

  Appending rows does not reset the vertical window. The row-model reset compares the row-id sequence position by position and treats an unchanged prefix as an append, so cursor and "load more" fetching keeps the reader's scroll position and mounted window; sorting, filtering, paging, reordering, truncation, and replaced data still reset. Replacing the data with identical row ids likewise keeps the scroll position. Accessible focus is preserved across body-state and row-model changes, focus recovery is isolated per table, grid-start and visual Page navigation land on the right cell, and the grid's roving-tabstop row stays mounted while focus visits other cells inside the table.

  `NatTableVirtualize` exposes a `(virtualRangeChange)` output emitting `{ startIndex, endIndex, count }` for the mounted window (inclusive bounds in the current row model, batched by the engine's overscan hysteresis) so applications can fetch on approach; appended data that leaves the window where it was emits nothing, so a fetch-on-approach handler is not re-entered by its own result. `NatTableVirtualRangeChange` is exported from `ng-advanced-table/virtualization`.

  Nesting is isolated in both directions. Row-render strategies resolve with `{ self: true }`, so a nested `<nat-table>` or `<nat-list>` inside a virtualized table cannot inherit the outer table's row window and render a partial row set. Keyboard events, retained-row tracking, and focus recovery are scoped to the renderer that owns the focused cell: navigation inside a nested grid cannot move the outer window or recover focus into a same-index nested row, and a virtualized table rendered inside another table's row does not read that outer row's index for a keydown on its own header cell, so Page Up, Page Down, and arrow keys stay with the header row instead of paging the nested body.

  Virtualization composes with sticky headers, pinned columns, column sizing, reordering, selection, pagination, state rows, and row activation. The engine is confined to the new entry point, so applications that never import `ng-advanced-table/virtualization` ship none of it — enforced at the artifact level by the package size budget's forbidden-import graph. Two size ceilings move with this work: `ng-advanced-table` from 70,000 to 71,500 gzipped bytes and `ng-advanced-table/virtualization` from 13,000 to 14,500, to cover the production unbounded-region check, the strategy-rejection diagnostics, and the rationale comments ng-packagr preserves in the FESM bundles.

  Core gains only the engine-neutral half of the contract, published from the `common` and `domain-logic` barrels so its hand-written `src/index.ts` is untouched by virtualization: `NatTableRowRenderStrategy`, `NatTableVirtualItem`, and `NatTableRowRenderStrategyRegistry`, together with `NAT_TABLE_ROW_WINDOW_HOST`/`NatTableRowWindowHost` — a narrow view of table state that lets an opt-in renderer drive row windows without core exporting `NatTableState`. The row-render strategy registry is an optional `NatTableState` dependency, provided only by `NatTable`; renderer shells that never virtualize, such as `NatList`, provide nothing and stay free of any virtualization import.

  Because virtualized bodies mount only a window of rows, `aria-rowcount` and body `aria-rowindex` are derived from the logical row model instead of the DOM. Row-render metrics keep working under virtualization with corrected cycle semantics: a render cycle is one row-model rebuild, and a moved row window restamps the timing clock without opening a new cycle, so rows that stay mounted across a scroll no longer re-report while rows that mount during a scroll report their real mount cost.

  Sub-header rows are supported on the same fixed-height grid: the windowing math runs on composite slots (data row `i` sits at slot `i + subHeaderRowOffsets[i]`), a group-opening row and its sub-header mount and scroll as one block, and development builds warn when a rendered sub-header row diverges from the configured `rowHeight`. Table sub-header cells now render the shared row separator (the `--nat-table-cell-border-width`/`--nat-table-cell-border-color` tokens) so grouped rows match the rest of the table; their background stays on the existing `--nat-table-sub-header-background` token, defaulting to transparent. The `--nat-table-space-sub-header` padding moved from the cell onto the sticky group label, so the label keeps its inset instead of shifting while it clamps to the visible left edge during horizontal scrolling.

  The unbounded-region check runs in production builds, not only in development: an unbounded region does not merely violate a contract, it makes the window converge on every row, and that is the failure most likely to appear only in production where a different app shell drops the height token. Row hover and focus tints also now change without the previous 120ms fade, so the center and pinned halves of a row can never be mid-transition against each other.

  Pinned-cell stacking is corrected alongside it: horizontally scrolled content stays below pinned body and header cells when an unpinned cell has keyboard focus, translucent pinned-row focus and hover colors composite over the opaque pinned surface, and center and pinned row hover surfaces stay visually synchronized as the pointer moves between rows. The stacking contract is documented and covered for both full-row and custom-virtualized rendering in real browsers.

  This first strategy virtualizes only the rows already supplied to the table. The feature is documented — including the low-level custom-adapter responsibility boundary — with a 10,000-row showcase example that groups its rows by region, and is locked with rendered and browser regressions.

- Add remote windowing to `NatTableVirtualize`: two new directive inputs, `remoteRowCount` and `rowWindowOffset` (default `0`), decouple the scroll extent from the rows the table holds. The scrollbar, `aria-rowcount`, and the `(virtualRangeChange)` indexes span the declared remote total; the consumer supplies one contiguous loaded window plus its start index, and every logical index outside that window renders as a fixed-height placeholder row. Omitting `remoteRowCount` leaves every existing virtualization behavior unchanged. ([#341](https://github.com/VaggelisKa/angular-advanced-table/pull/341))

  The built-in English `tableSummary` and `listSummary` copy changes for every table whose shown rows are fewer than the represented total: the "Showing X of Y rows" subset phrasing now fires whenever the counts differ, not only for filtered views, so an unfiltered remote window — or an unfiltered paginated page — can never describe itself with a row count that contradicts its own `aria-rowcount`. Views that show every represented row keep the previous plain phrasing.

  The remote extent reaches core through the existing engine-neutral `NatTableRowRenderStrategy` seam, which gains two optional fields: `logicalRowCount` (a `Signal<number | null>`, `null` meaning the loaded row model is the full extent) and `rowWindowOffset`. Core never imports the virtualization entry point; it clamps unusable values so the loaded window always fits inside the extent, maps mounted logical indexes onto loaded rows in `buildNatTableBodyRenderPlan`, and renders the rest as placeholder slots through a new discriminated body-plan row union. `NatTableState.stateTotalRowCount` and the summary/announcement totals report the remote total while it is active, `bodyState` stays on the rows branch for a non-empty remote extent even when the loaded window is momentarily empty, and the TanStack table `meta` gains `natTableRemoteRowCount` so companion controls can detect a windowed row model.

  Placeholder rows are real grid rows: absolute `aria-rowindex`, `aria-busy="true"`, one structurally correct fixed-height cell per visible column, and screen-reader copy from the new core-domain `accessibility.placeholderRow` locale formatter. The built-in copy is deliberately position-free ("Loading.") — the grid already announces the position through `aria-rowindex`/`aria-rowcount`, which count in grid coordinates, so restating it in text would read out a second, off-by-one number for the same row — while the formatter context (`NatTableAccessibilityRowPlaceholderContext`, exported from `ng-advanced-table/locale`) still carries the position and total for consumer overrides. A new `natTableRowPlaceholder` content template (directive `NatTableRowPlaceholderTemplate`, context `NatTableRowPlaceholderTemplateContext` with the logical index, the column, and the table) renders inside every placeholder cell; without it the cells stay empty at the fixed row height. Placeholder cells are ordinary roving-tabstop grid cells — arrow, page, and Control/Command + Home/End navigation move through and beyond them — and focus retention works by logical position where no row id exists: a focused placeholder whose window arrives hands focus to the fetched row's cell, and a focused loaded row removed by a window fill keeps focus on the same logical slot.

  Window replacement does not reset the scroll. Under remote windowing, swapping `data` and `rowWindowOffset` is the normal fill after the reader deliberately scrolled somewhere, so the row-id append test is bypassed; sorting, filter, and pagination changes, body-state transitions, and a changed `remoteRowCount` still reset to the first logical row.

  Development-mode diagnostics warn on non-integer or negative `remoteRowCount`/`rowWindowOffset`, a remote total smaller than the loaded rows, a window offset that pushes the loaded rows past the total, active client-side sorting/filtering/pagination (remote windowing requires the manual modes, because client transformations would operate on the loaded window rather than the dataset), a configured sub-header column (sub-header rows are disabled while `remoteRowCount` is set), and a scroll extent past the cross-engine element-height ceiling — `remoteRowCount × rowHeight` above 16,000,000 CSS pixels, chosen under Gecko's ≈17.9M-px app-unit limit and well under the ≈33.5M-px Blink/WebKit `LayoutUnit` limit shared by Safari 16.5 — naming the effective maximum row count at the configured row height. `natTableExport` additionally warns that export covers only the loaded window under remote windowing; select-all is likewise loaded-scope, and fetching, caching, eviction, and retry stay consumer-owned. One contiguous window is held at a time; jumping replaces it. The always-on (production) unbounded-region check now judges the logical extent rather than the loaded rows, so an unbounded region under a large remote total still warns even while the loaded window sits at or below the bootstrap row count — the configuration where the window would otherwise converge on the entire remote range with the diagnostic silent.

  Documented in the showcase virtualization topic with a new Remote windowing section, an updated Limitations list, and a live 250,000-row demo whose container fetches the window the reader lands on, plus Playwright pointer and keyboard-accessibility coverage under `e2e/virtualization/`. Virtualization coverage thresholds ratchet up (statements/lines 96 → 97, branches 90 → 91) to lock in the added coverage. Two size ceilings move with this work: `ng-advanced-table` from 71,500 to 74,300 gzipped bytes for the placeholder body-template branch, the plan-builder extent mapping, the new template directive, and the derived remote counts; and `ng-advanced-table/virtualization` from 14,500 to 19,300 for the remote input normalization and diagnostics, the logical-coordinate keyboard/focus handling with window-fill recovery, and the rationale comments ng-packagr preserves in the FESM bundles.


### 🩹 Fixes

- Publish a nightly snapshot of `main` to npm under the `next` dist-tag, with an npm provenance attestation. ([#332](https://github.com/VaggelisKa/angular-advanced-table/pull/332))

  Every green CI run on `main` now publishes `<next-stable>-next.<commits-since-last-tag>` under `next` (for example `2.13.0-next.7`), so consumers can try unreleased work with `npm i ng-advanced-table@next`. The base is the version the pending `.nx/version-plans/` entries already ask for — the highest bump any of them requests, so a tree carrying a `minor` plan previews as `2.13.0-next.…` rather than `2.12.2-next.…` — and falls back to a patch bump when nothing is pending. Nightlies are semver prereleases on a non-`latest` tag, so existing `^`/`~` ranges are unaffected. The nightly path deliberately bypasses `nx release` — it only stamps the built manifest — so pending version plans, the changelog, and release tags stay owned by the manual stable release.

  Nightlies get no changelog of their own, because a snapshot is a single commit whose prose already exists as a pending version plan and lands in `CHANGELOG.md` at the next stable cut. Each Nightly run instead summarizes those pending entries alongside the source commit and a comparison against the last stable tag, so `@next` consumers can see what they are getting. Quick Start documents both channels.

- Move Nx off the `23.1.0-beta.0` prerelease onto `23.1.1` stable. ([#337](https://github.com/VaggelisKa/angular-advanced-table/pull/337))

  `nx`, `@nx/js`, `@nx/eslint`, `@nx/angular`, and `@nx/playwright` were all pinned to a beta. That is the tooling that runs the release gate, the version-plan check, and the publish itself, so it is the least suitable place in the workspace to sit on a prerelease.

  The bump also clears a batch of advisories by moving parents rather than by adding overrides, since Nx exact-pins its transitive dependencies: `axios` 1.16.0 to 1.18.1, `brace-expansion` to 5.0.8, `tmp` to 0.2.7, `yaml` to 2.9.0, alongside newer `esbuild`, `postcss`, and `less` reaching the graph through `@nx/angular`.

  The override block still carries the same entries. The nested `nx@22.7.3` that `lint-suite` pulls in is unaffected by this bump and keeps its exact-pinned vulnerable versions, so those overrides stay load-bearing until `lint-suite` ships a release built on a newer Nx.

- Refresh the workspace dependency overrides so security patches can reach the tree again. ([#335](https://github.com/VaggelisKa/angular-advanced-table/pull/335))

  The overrides exist because Nx exact-pins its transitive dependencies — `nx@22.7.3` declares `axios: 1.16.0`, `brace-expansion: 5.0.5`, `tmp: 0.2.4`, `yaml: 2.8.0`, `form-data: 4.0.5` as exact versions rather than ranges, so an upstream patch release never reaches the graph on its own and only a workspace override lifts it. That nested Nx arrives through `lint-suite`, so it lags the root Nx version independently of what the root is on.

  Two properties of the old block had quietly inverted its purpose. The entries were exact pins, so `brace-expansion: '5.0.6'` — added to fix one advisory — became the reason the three later `brace-expansion` fixes could not land. The selectors were also keyed to a parent version (`nx@22.7.3>…`, `@nx/webpack@23.1.0-beta.0>…`), which stops applying the moment that parent bumps, with no install error to signal that the tree went back to resolving vulnerable versions on its own. Entries are now scoped by the major being replaced and expressed as ranges, so later patches flow in automatically and a parent bump cannot silently disable them. A new `axios@1` entry covers the same exact-pin class, which had no override at all.

  This is workspace tooling only: no library source, public API, or published dependency range changes.

- Bound public table-state comparisons and global-filter traversal so cyclic, deeply nested, or excessively broad consumer values terminate safely instead of exhausting the call stack or CPU. ([#340](https://github.com/VaggelisKa/angular-advanced-table/pull/340))

  Harden the showcase MCP endpoint with wire-byte validation, a 32-message JSON-RPC batch ceiling, and a 512 KiB aggregate response budget. Normal single requests and small batches remain unchanged, including parsed requests whose underlying Node stream has already been consumed by the hosting runtime.

- Document maintainer guidance learned from recent merged work: nightly snapshots must derive their prerelease base from the highest pending version-plan bump without consuming release plans, MCP request/response bounds must stay in place, virtualization remains an engine-owned optional entry-point behavior, remote windowing keeps one loaded window over logical coordinates, and consumer-controlled table value traversals must remain bounded and cycle-safe. ([#344](https://github.com/VaggelisKa/angular-advanced-table/pull/344))
- Cut stable releases on a weekly schedule instead of only on demand. ([#346](https://github.com/VaggelisKa/angular-advanced-table/pull/346))

  The Release workflow now runs every Friday at 09:00 UTC as well as on `workflow_dispatch`, so pending version plans ship on a predictable cadence rather than waiting for someone to press the button. Both triggers take the same release path — consume `.nx/version-plans/`, write the changelog and release commit, tag, and publish to `latest`.

  A preflight job gates the scheduled run, because nobody is watching it: it releases only when version plans are actually pending and the push CI run for the exact commit it would ship concluded `success`. Anything else — nothing pending, CI missing, still running, or red — skips the week with a run summary explaining which, and the release goes out by hand once the cause is cleared. A manual dispatch is unchanged in spirit: it skips the CI gate as a deliberate act, and fails loudly instead of silently no-opping when there is nothing pending.

  Both jobs check out `${{ github.sha }}` explicitly — already the `actions/checkout` default, but stated so the preflight verdict and the released tree provably name one commit — and the release job re-checks that `main` is still at that commit immediately before publishing. An npm publish is permanent while the release commit still has to fast-forward `main`, so a run that started before `main` moved now fails ahead of the registry write instead of leaving a published version with no commit, tag, or changelog behind it.

- Move the workspace onto Angular 22.1: framework and components to 22.1.1, the CLI packages (`@angular/build`, `@angular/cli`, `@angular/ssr`) to 22.1.3, and `ng-packagr` to 22.1.1. ([#336](https://github.com/VaggelisKa/angular-advanced-table/pull/336))

  This clears the only advisory in the graph that was reachable from shipped code: `@angular/platform-server` before 22.0.7 could escape a fallback raw-content serialization. Exposure here was already low, since the showcase builds with `outputMode: "static"` and so runs `platform-server` at prerender time rather than per request, and the package itself is a showcase dependency rather than a library peer or dependency.

  The published contract is unchanged. The `peers` catalog stays at `^22.0.2` because the library uses no 22.1 API, and raising a peer floor to match a local toolchain bump would narrow what consumers can install for no benefit. The library's own dependencies (`@tanstack/angular-table`, `tslib`) are untouched.

  The `@angular/build>piscina` override is dropped: `@angular/build` 22.1.3 pins `piscina` 5.2.0 itself, so the entry no longer does anything.

- Document that bounded structural table-state comparisons conservatively report a change when extremely deep or broad consumer values exhaust the comparison budget. ([#342](https://github.com/VaggelisKa/angular-advanced-table/pull/342))

## 2.12.1 (2026-08-10)

### 🩹 Fixes

- Fix sub-header grouping for columns that use deep accessor keys such as `account.status`. ([#324](https://github.com/VaggelisKa/angular-advanced-table/pull/324))

  TanStack normalizes dots in an `accessorKey` to underscores when it creates the runtime column id. The library's column-definition helper kept the unnormalized accessor key, so `subHeaderColumn="account_status"` was rejected as unknown and a configured sub-header order could not patch the column's sorting function.

  Column-definition ids now follow TanStack's normalization, keeping sub-header validation and custom group ordering aligned with the actual table column ids.

- Restore a visible focus indicator in forced-colors (Windows High Contrast) mode. ([#321](https://github.com/VaggelisKa/angular-advanced-table/pull/321))

  `[ngGridCell]:focus-visible` paints its focus ring with an inset `box-shadow` and explicitly sets `outline: none`. Forced-colors mode forces `box-shadow` to `none`, so a focused grid cell had **no visible focus indicator at all** in that mode — a WCAG 2.4.7 (Focus Visible) failure affecting every keyboard user of the table on Windows High Contrast.

  `.column-menu-item:focus-visible` in `ng-advanced-table/components` had the same defect: its two affordances are a `box-shadow` and a `color-mix` background, and forced colors removes the first and force-adjusts the second, leaving the focused item indistinguishable from its siblings.

  Both now add an `outline` under `@media (forced-colors: active)`. `outline` survives forced colors, and the system colour keyword `Highlight` is used deliberately rather than the `--nat-table-focus-ring-color` token: custom properties are not force-adjusted, so a themed ring can resolve to a colour that is invisible against the forced background. A negative `outline-offset` keeps the ring inset, matching the box-shadow it stands in for, so it does not overlap neighbouring cells.

  Safari does not implement `forced-colors` and ignores these blocks, leaving the existing box-shadow ring in place there.

  Covered by a new e2e assertion that reads the computed outline of a focused header under real forced-colors emulation; it fails against the previous CSS.

- Fix Nx cache inputs so root and library-level TypeScript configuration changes invalidate cached `test` results. ([#317](https://github.com/VaggelisKa/angular-advanced-table/pull/317))

  `sharedGlobals` was empty, so a content change to `tsconfig.base.json` or `tsconfig.paths.json` left `nx affected -t test` replaying cached results. Because `tsconfig.paths.json` is what resolves every `ng-advanced-table/*` specifier in specs, a broken path mapping could pass CI on a stale cache. `sharedGlobals` now carries `.browserslistrc`, `tsconfig.base.json`, and `tsconfig.paths.json`.

  The library `tsconfig.json` and `tsconfig.spec.json` live at `libs/ng-advanced-table/`, which is outside every entry-point `projectRoot` (`src`, `components`, `locale`, `render-metrics`), so editing them also invalidated nothing. A new `libEntryPointTsConfigs` named input is now listed in each entry point's `test` inputs.

  Entry-point cache isolation is unchanged: a `components` edit still does not invalidate the `locale` test cache. `pnpm-lock.yaml` is deliberately excluded — Nx already hashes resolved external dependencies through the project graph, and adding the lockfile would blanket-invalidate every task on unrelated dependency churn.

- Add a published-package size budget and an artifact-level entry-point layering check. ([#319](https://github.com/VaggelisKa/angular-advanced-table/pull/319))

  The showcase carried build budgets but the published package carried none, so nothing automatically checked that the four entry points stay separately tree-shakeable. That invariant was enforced only by lint on source and by review.

  `tools/check-package-size.mjs` (`pnpm run size:check`, wired into the CI release gate after the package build and into `pnpm run verify`) measures each entry point's FESM bundle and fails on either a gzipped size ceiling breach or a forbidden cross-entry import in the shipped bundle. The forbidden-import graph mirrors the AGENTS.md layering rules: core must not reach `components` or `render-metrics`, and `locale` must stay the leaf.

  The layering half matters because a deep relative import across an entry-point boundary inlines code rather than referencing it. Lint catches that in source; this catches it in the artifact that actually ships, where the symptom is a companion bundle that suddenly grows by the size of core.

  Ceilings are set roughly 10% above the current gzipped sizes (core 62.1 kB, components 31.6 kB, locale 7.3 kB, render-metrics 5.9 kB), so ordinary feature work passes while an inlining regression fails immediately.

- Refresh project-specific agent guidance after the merged NatList, sub-header row, shared demo UI, and forced-colors accessibility test work. ([#323](https://github.com/VaggelisKa/angular-advanced-table/pull/323))

  The guidance now names the new `src/list/` core renderer folder and `NatList` public export, records the list renderer's shared-state but renderer-specific accessibility constraints, captures the cross-file sub-header maintenance contract, points showcase demos at the shared demo primitives, and tells future e2e work to use the repository's verified media/transition helpers.

- Cover the core entry point's four weakest files and ratchet its coverage thresholds up. ([#320](https://github.com/VaggelisKa/angular-advanced-table/pull/320))

  Test-only change; no library behavior is modified.

  `NatTableHeaderMeasurementService` was the least-covered file in the library at 38.8% statements / 36% branches. The cause was environmental rather than neglect: jsdom ships no `ResizeObserver`, so the service's own `typeof ResizeObserver === 'undefined'` guard short-circuited every measurement path before it could run. The new spec installs a controllable fake observer, so header-width measurement, region viewport measurement, the unchanged-widths identity short-circuit, the zero-width guard, observer attachment, and teardown-on-destroy are now exercised — including the no-`ResizeObserver` path itself.

  `NatTableService` gains coverage for `patchState` (both the pass-through options that treat `undefined` as a real value and the defined-only scalars that do not), the structural-equality short-circuits for accessibility text and keybindings, the three manual-mode computeds under both string and per-concern configuration, companion registration counting including the floor at zero, and surface/global keybinding merging.

  `NatTableRowRenderEmitter` gains coverage for the per-token dedupe, the disabled and unstamped-cycle early exits, the 0.1 ms duration floor, and single-decimal rounding.

  `hasNatTableStateValueChanged` was at 68.5% branch coverage despite being the helper responsible for comparing non-JSON-safe consumer filter values. It now covers Date, RegExp, and Map values, Set matching that only succeeds under backtracking, cyclic references in both the equal and unequal case, null-prototype objects, enumerable symbol keys, and primitive/object mismatches. Two behaviors are now locked down by test rather than left implicit: Map comparison is order-sensitive, and Set comparison backtracks rather than matching greedily.

  Resulting core coverage, with thresholds ratcheted to match:

  | Metric     | Before | After | Threshold |
  | ---------- | ------ | ----- | --------- |
  | statements | 91.5%  | 94.8% | 94        |
  | branches   | 85.9%  | 89.9% | 89        |
  | functions  | 92.6%  | 94.7% | 94        |
  | lines      | 91.9%  | 95.6% | 95        |

  The existing `table.service` and `table-state-value-equality` specs are restructured into the Gherkin shape required by AGENTS.md; each pre-existing test stays a single test rather than being split to fit the shape.

- Add code coverage instrumentation and enforced thresholds to every `test` target. ([#318](https://github.com/VaggelisKa/angular-advanced-table/pull/318))

  The workspace had no coverage provider installed at all, so `--coverage` hard-failed and coverage could regress silently. `@vitest/coverage-v8` now sits in the `shared-dev` catalog, version-aligned with `vitest`.

  Coverage is always on for `test` (no CLI flag, no CI workflow change) and thresholds fail the target when breached. Each entry point scopes `coverageInclude` to its own root, which matters because all four entry points share one `tsconfig.spec.json` and companion specs load core at runtime — unscoped, the `components` report was polluted by core files and understated itself by roughly 12 points (79.2% → 91.0% statements once scoped). `coverageExclude` drops specs, `test-helpers/`, type-only `*.type.ts`, and barrels.

  Thresholds are set at the measured baseline, floored to whole numbers:

  | Project        | statements | branches | functions | lines |
  | -------------- | ---------- | -------- | --------- | ----- |
  | core           | 91         | 85       | 92        | 91    |
  | components     | 90         | 75       | 93        | 91    |
  | locale         | 80         | 73       | 85        | 79    |
  | render-metrics | 85         | 65       | 86        | 84    |
  | showcase       | 68         | 66       | 65        | 68    |

  Showcase thresholds carry extra slack because it is an unpublished demo app that gains example components continuously; the floor is there to catch real rot, not to gate each new demo.

  The `test` target now declares `{workspaceRoot}/coverage/{projectName}` as an output so reports survive a cache hit.

## 2.12.0 (2026-08-06)

### 🚀 Features

- Add sub-header (group) rows to `nat-table` and `nat-list`. ([#310](https://github.com/VaggelisKa/angular-advanced-table/pull/310))

  New inputs on both renderers: `subHeaderColumn` (a leaf column id whose value groups rows under rendered sub-header rows), `subHeaderOrder` (an optional explicit group value order; unlisted values sort after listed ones in natural ascending order), and `enableSubHeaders` (default `true`; `false` ignores the sub-header config on that renderer only, with no forced sort, group rows, or dev warnings). The grouping engine lives in the shared `NatTableState`, so both renderers get identical behavior.

  Sorting semantics:

  - The renderer always sorts by the sub-header column first via a forced ascending entry that only exists in the state handed to TanStack. `sortingChange`, `[(state)]`, `aria-sort`, sort indicators, and multi-sort priority badges never contain it — user sorting stays the visible primary sort and applies within groups.
  - `withNatTableHeaderActions(...)` derives sort state, priorities, and labels from the stripped user-visible sorting (`getVisibleSorting`/`getVisibleSortState`/`getVisibleSortPriority` in the components entry), and suppresses the sort button on the active sub-header column, whose toggles would be hidden no-ops. The new public `stripNatTableSubHeaderSorting` helper backs this.
  - An unset or unknown `subHeaderColumn` disables the feature entirely (dev-mode warning); `subHeaderOrder` without `subHeaderColumn` is ignored with a warning.

  Rendering:

  - The table renders a full-width `<tr class="sub-header-row"><td colspan>` before each group's first row; the label content is sticky-left so it stays visible under horizontal scroll with pinned columns. The list renders a plain `<li class="list-sub-header">` with no horizontal padding by default, aligning with list items. A group split by pagination repeats its sub-header at the page start.
  - Default content is the group value; `ng-template[natTableSubHeader]` (new `NatTableSubHeaderTemplate` directive) overrides it with a context of `value`/`$implicit`, `rowCountValue` (whole group across the filtered dataset, pre-pagination), the group's first `row`, and the `table`. New public types: `NatTableSubHeaderGroup`, `NatTableSubHeaderTemplateContext`.
  - Sub-header rows carry no selection state, row-activation handlers, or render-metrics events.
  - New public styling tokens: `--nat-table-sub-header-background`, `--nat-table-sub-header-color`, `--nat-table-space-sub-header`, `--nat-table-font-weight-sub-header`.

  Accessibility:

  - Each sub-header row renders a screen-reader announcement ("Active group, 3 rows."), backed by new locale keys `subHeaderRow` and `listSubHeaderRow` (list copy says items) with the usual grid-fallback merge behavior and a `NatTableAccessibilitySubHeaderContext` formatter context.

- Collapse `nat-table-surface` card padding around a projected list renderer. ([#310](https://github.com/VaggelisKa/angular-advanced-table/pull/310))

  A `<nat-list>` inside `<nat-table-surface>` draws its own item chrome, so the surface's card padding now collapses to `0` around it by default. The new public token `--nat-table-space-card-list` reopens it (it wins over the collapse at every viewport width, including the compact breakpoint).

  The opt-in stock theme (`ng-advanced-table/components/theme.css`) also stops baking surface padding: `--nat-table-space-card` and `--nat-table-space-card-compact` now default to `0` (previously `18px 22px` / `14px 16px`). Consumers who want the old inset set the tokens themselves.

- Add `NatList` (`nat-list`), a list renderer that shares the table engine. ([#307](https://github.com/VaggelisKa/angular-advanced-table/pull/307))

  `NatList` is provided by the same `NatTableState` as `nat-table`, so sorting, filtering, column order, column visibility, pagination, row selection, and the data lifecycle drive both renderers from one surface. It implements `NatTableUiController`, so surface-bound companion controls (pagination, column visibility, export, consumer search) resolve it unchanged, and swapping renderers inside one `nat-table-surface` preserves state.

  Rendering and styling:

  - Every item is a CSS grid of named field areas (`grid-area: <column-id>`), themed through `--nat-table-list-gap` and `--nat-table-list-item-areas` / `-columns` / `-gap` / `-padding` / `-background` / `-background-selected` / `-border-width` / `-border-color` / `-radius`, plus `--nat-table-list-field-gap` / `-align` and `--nat-table-list-label-font-weight` — every visual opinion in the item shell is a token read with a neutral fallback, matching the table's headless contract.
  - Fields render through the same `flexRender` pipeline as table cells (text, `flexRenderComponent`, `TemplateRef`). A column's `header` def renders as the field label when no static `meta.label` or string header exists, and a `meta.hiddenHeaderLabel` label renders screen-reader-only.
  - Loading, empty, and error items share one base shape with per-state modifier classes, a `data-state` attribute, indicators, and `--nat-table-list-state-*` tokens. They also accept the table's `natTableLoading` / `natTableEmpty` / `natTableError` templates, which is what gives the `[error]` input its payload.

  Interaction and accessibility:

  - `enableRowSelection` and `selectionMode` bridge the shared selection state; selected items expose `data-selected` rather than `aria-selected`, which is invalid on `role="listitem"`.
  - `enableRowActivation` (opt-in) plus a `rowActivate` output emit on click and Enter/Space. The affordance is a real per-item activator `<button>` stretched over the item (WCAG 4.1.2: a focusable `<li>` exposes no interactive role), named from the item's first visible field via an index-keyed `aria-labelledby` (row ids are consumer input and may contain characters invalid in an id list); every control in `ROW_ACTIVATE_INTERACTIVE_SELECTOR` stacks above it, so nested controls (e.g. a selection checkbox) stay operable without triggering activation. Trade-off: field text cannot be mouse-selected while activation is on. Opt-in because it adds a tab stop per item.
  - New locale entries `listSummary`, `listColumnVisibilityChange`, `listPageSizeChange`, and `listPageChange` announce items and fields instead of rows and columns, each falling back to its grid counterpart when only that one is overridden.
  - `NatTableA11yService` keeps registering the renderer-shared effects (state-change announcements, dev-mode accessible-name check) in its constructor, so a renderer that merely provides the service is never silently inert. The grid-only trio (column-resize announcements, the `aria-multiselectable` writer that queries a rendered `<table>`, resize/reorder keybinding validation) moves behind `registerGridEffects()`, and a non-grid renderer selects its announcement copy with `setRenderer('list')` — the dev-mode accessible-name warning then names the real element.
  - The optional stock theme (`ng-advanced-table/components/theme.css`) now themes the list renderer too: item background/padding/gap, selected background, and the list body-state colors derive from the palette tokens.


### 🩹 Fixes

- Document current repository guidance for future coding agents after version-plan, detached cell-control, and pinned-edge styling review feedback. ([#306](https://github.com/VaggelisKa/angular-advanced-table/pull/306))

## 2.11.0 (2026-07-20)

### 🚀 Features

- Render the opt-in pinned-column divider shadow as a single soft, seamless fade off each pinned edge instead of stacked zero-blur bands, and add a shared, direction-agnostic `--nat-table-pinned-edge-shadow-size` token that scales the fade for both pinned zones while the library mirrors its direction per zone and keeps the one-pixel divider. ([#304](https://github.com/VaggelisKa/angular-advanced-table/pull/304), [#305](https://github.com/VaggelisKa/angular-advanced-table/pull/305))

## 2.10.1 (2026-07-20)

### 🩹 Fixes

- Document current repository guidance for future coding agents after RTL reorder and cell-control performance fixes. ([#301](https://github.com/VaggelisKa/angular-advanced-table/pull/301))
- Clarify the per-column `meta.reorderable: true` documentation and internal cell-control wiring notes. ([#303](https://github.com/VaggelisKa/angular-advanced-table/pull/303))
- Prepare interactive controls added while a table cell is detached when that cell is later reinserted. ([#302](https://github.com/VaggelisKa/angular-advanced-table/pull/302))

## 2.10.0 (2026-07-15)

### 🚀 Features

- Add an opt-in, shared divider-shadow color for the outer edges of left- and right-pinned column zones while preserving the existing one-pixel divider as the default, and keep stock-theme pinned headers aligned with the regular header background. ([#299](https://github.com/VaggelisKa/angular-advanced-table/pull/299))

### 🩹 Fixes

- Avoid rescanning every table cell after unrelated renders while continuing to prepare controls added or enabled dynamically. ([#300](https://github.com/VaggelisKa/angular-advanced-table/pull/300))

## 2.9.0 (2026-07-13)

### 🚀 Features

- Allow the core, companion-control, and render-metrics intl and locale-map providers to consume signal-backed configurations. Reactive provider values now merge through nested injector scopes and update generated copy, accessible names, and formatters without remounting the table or provider scope, while existing static and dependency-injection factory forms continue to work. ([#286](https://github.com/VaggelisKa/angular-advanced-table/pull/286))

### 🩹 Fixes

- Fix pointer column reordering in right-to-left tables by resolving drop geometry in visual RTL order. ([#296](https://github.com/VaggelisKa/angular-advanced-table/pull/296))
- Honor per-column `meta.reorderable: true` for drag/drop reordering while the surface `enableReordering` flag is off, matching keyboard and menu movement. ([#295](https://github.com/VaggelisKa/angular-advanced-table/pull/295))
- Document current repository guidance for future coding agents and keep the MCP security test independent of ignored generated discovery output. ([#282](https://github.com/VaggelisKa/angular-advanced-table/pull/282))
- Make colgroup order match visible pinned column order so resize targets the selected column. ([#287](https://github.com/VaggelisKa/angular-advanced-table/pull/287), [#273](https://github.com/VaggelisKa/angular-advanced-table/issues/273))
- Clarify the documented per-column reordering contract and root verification command coverage. ([#292](https://github.com/VaggelisKa/angular-advanced-table/pull/292))
- Fix column resizing constraints for non-pinned columns and keep resize guides aligned while resizing pinned columns. ([#293](https://github.com/VaggelisKa/angular-advanced-table/pull/293), [#289](https://github.com/VaggelisKa/angular-advanced-table/issues/289))

## 2.8.0 (2026-07-10)

### 🚀 Features

- Unify the four header controls (sorting, pinning, reordering, resizing) under a single "surface enabler + per-column override" model. Each control is enabled on `<nat-table-surface>`; sorting, pinning, and resizing resolve as `column.<flag> ?? surface.<enabler>`, while reordering resolves as `column.meta.reorderable ?? surface.enableReordering`: ([#284](https://github.com/VaggelisKa/angular-advanced-table/pull/284))

  - Surface enabler on: every column has the control; opt a column out with `enableSorting: false` / `enablePinning: false` / `enableResizing: false` / `meta: { reorderable: false }`.
  - Surface enabler off (the default): opt a column in with `enableSorting: true` / `enablePinning: true` / `enableResizing: true` / `meta: { reorderable: true }` (keyboard/menu movement only for reordering until #291 is fixed).

  `<nat-table-surface>` exposes four enabler inputs, all defaulting to `false`: `enableSorting`, `enablePinning`, `enableReordering`, `enableColumnResizing`.

  Behavior change (opt-in required): sorting and pinning are no longer on by default.

  - Sorting was previously on by default. Tables that relied on the built-in header sort UI must now set `[enableSorting]="true"` on the surface (or `enableSorting: true` on specific columns). Programmatic sorting via `setSorting` and sort state is unaffected; `enableSortActions` still hides only the sort UI while keeping programmatic sorting.
  - Pinning was previously always available. Tables that expose the pin menu must now set `[enablePinning]="true"` (or `enablePinning: true` per column). The new `enablePinning` surface input replaces the previously hardcoded table-level pinning.

  Non-breaking additions in the same model:

  - Resizing keeps its per-column behaviour: `enableResizing: true` still makes a column resizable. The re-introduced `enableColumnResizing` surface input additionally enables resizing for every column at once (opt one out with `enableResizing: false`).
  - Reordering keeps table-wide enablement under `[enableReordering]="true"` and gains a per-column opt-out via `meta: { reorderable: false }`. Setting `false` removes that column's drag, keyboard, and header-menu move affordances, but a neighboring reorderable column can still move past it. A column can also opt in while the surface enabler is off with `meta: { reorderable: true }`; drag/drop currently still requires the surface enabler, tracked in [#291](https://github.com/VaggelisKa/angular-advanced-table/issues/291).

  Note on sorting/pinning opt-in while the surface is off: because TanStack gates `getCanSort`/`getCanPin` with AND semantics, the surface-off plus per-column opt-in path is handled in the library's own header-actions gating (the sort button and pin menu), while table-level sorting/pinning stay enabled so the operations still work. A column with `enableSorting: true` / `enablePinning: true` is sortable/pinnable even when the surface enabler is off.


### 🩹 Fixes

- Remove high- and moderate-severity development-tool vulnerabilities, block Less lifecycle scripts, and restore pnpm's 24-hour package release cooldown. ([#285](https://github.com/VaggelisKa/angular-advanced-table/pull/285))
- Prevent global filtering from throwing when a cell contains an invalid Date value. ([#285](https://github.com/VaggelisKa/angular-advanced-table/pull/285))

## 2.7.2 (2026-07-10)

### 🩹 Fixes

- Repair the 2.7.1 package changelog so it lists the shipped toolbar keyboard behavior and `enableSortActions` public API alongside the stock theme CSS retention fix. ([#283](https://github.com/VaggelisKa/angular-advanced-table/pull/283))
- Remove the default hover translate/lift effect (`translateY(-1px)`) from table header sort buttons and menu buttons in `withNatTableHeaderActions`. Header cells no longer shift vertically on hover by default. ([#281](https://github.com/VaggelisKa/angular-advanced-table/pull/281))

## 2.7.1 (2026-07-09)

### 🚀 Features

- Add `enableSortActions` to `withNatTableHeaderActions(...)` and per-column `meta.headerActions` so responsive tables can hide the built-in sort button and indicator while keeping programmatic sorting and `aria-sort` state intact. ([#278](https://github.com/VaggelisKa/angular-advanced-table/pull/278))

### 🩹 Fixes

- Let single-line text inputs inside `<nat-table-toolbar>` hand Left/Right arrow navigation back to the toolbar once the caret reaches the matching value edge, and restore the documented vertical overscroll fallback to `auto`. ([#272](https://github.com/VaggelisKa/angular-advanced-table/pull/272))
- Mark the opt-in stock theme stylesheet as side-effectful so production bundlers retain `ng-advanced-table/components/theme.css` imports. ([#277](https://github.com/VaggelisKa/angular-advanced-table/pull/277))

## 2.7.0 (2026-07-09)

### 🚀 Features

- Allow locale provider helpers to accept DI-backed factory callbacks, so `provideNatTableIntl(...)`, `provideNatTableControlsIntl(...)`, and `provideNatTableRenderMetricsIntl(...)` can build translated copy from injectable runtime services while preserving parent merge semantics. ([#259](https://github.com/VaggelisKa/angular-advanced-table/pull/259))

### 🩹 Fixes

- Document the current opt-in stock theme ownership model and its explicit browser-support exception from the core table Safari 16.5 baseline. ([#276](https://github.com/VaggelisKa/angular-advanced-table/pull/276))

## 2.6.0 (2026-07-08)

### 🚀 Features

- Expose separate CSS custom properties for header and data cell horizontal padding. Previously `--nat-table-space-cell-x` applied uniformly to both header and data cells, forcing a trade-off: increasing horizontal padding for data readability also opened visible gaps between header columns. Two new tokens now decouple the two: `--nat-table-space-header-cell-x` controls header cell inline padding and `--nat-table-space-data-cell-x` controls data cell inline padding. Both fall back to the existing `--nat-table-space-cell-x` shared base, so there is no visual change unless a consumer opts in. (#262) ([#269](https://github.com/VaggelisKa/angular-advanced-table/pull/269))

## 2.5.0 (2026-07-08)

### 🚀 Features

- Make the core table visually headless by default and ship the stock look as an opt-in theme. `NatTableSurface` no longer bakes the opinionated dark-teal palette and card chrome (background, border, radius, shadow, backdrop-filter) into its `--sys-nat-table-*` bridge defaults, so an unthemed table now inherits page/system colors and renders structurally. Import `ng-advanced-table/components/theme.css` once to restore the previous stock appearance, or set `--nat-table-*` tokens on a wrapper as before. The public `--nat-table-*` token contract and all token names are unchanged. Behavioral note: consumers who relied on the built-in default appearance without providing any tokens will now see an unstyled table until they import the opt-in theme or supply their own tokens. (#245) ([#257](https://github.com/VaggelisKa/angular-advanced-table/pull/257))
- Lay out empty/loading/error state content in a centered flex column so projected rich content (custom elements, block/flex layouts) no longer collapses to zero size. Add a `--nat-table-state-min-height` token to reserve vertical space for state rows (defaults to `--nat-table-min-height`, else `0`). ([#264](https://github.com/VaggelisKa/angular-advanced-table/pull/264), [#255](https://github.com/VaggelisKa/angular-advanced-table/issues/255))

## 2.4.0 (2026-07-08)

### 🚀 Features

- Expose `--nat-table-font-weight-header` so consumers can theme table header text weight without targeting internal table classes. ([#260](https://github.com/VaggelisKa/angular-advanced-table/pull/260))
- Add an `enableReordering` table-surface flag, disabled by default, that opts tables into column drag/drop, keyboard reordering, move-column metadata, reorder instructions, and grab affordances. ([#252](https://github.com/VaggelisKa/angular-advanced-table/pull/252))

### 🩹 Fixes

- Let consumer `--nat-table-*` theme tokens set on wrapper ancestors flow through `NatTableSurface`: the surface now provides its stock theme via internal `--sys-nat-table-*` bridge variables instead of declaring public tokens on its host, so the documented wrapper theming contract works. Behavioral note: wrapper-scoped tokens that were previously silently masked when a surface was present will now apply. Also anchor header resize handles to their own header cells in non-sticky, unpinned tables so each handle stays on the column it resizes. ([#253](https://github.com/VaggelisKa/angular-advanced-table/pull/253), [#254](https://github.com/VaggelisKa/angular-advanced-table/issues/254))
- Clarify the `withNatTableHeaderActions(...)` composition pattern for custom sort indicators in public docs, API comments, and the packaged agent skill. ([#251](https://github.com/VaggelisKa/angular-advanced-table/pull/251))

## 2.3.0 (2026-07-06)

### 🚀 Features

- Correct maintainer and package documentation for the current flat core capability folder layout and generated-discovery guidance, and expose the documented consumer `flexRenderComponent` helper through `ng-advanced-table`. ([#241](https://github.com/VaggelisKa/angular-advanced-table/pull/241))

## 2.2.0 (2026-07-03)

### 🚀 Features

- Center empty/error/loading state content within the visible scroll viewport instead of the full table width. Add `--nat-table-min-height` token for setting a minimum region height. State rows now fill the full region height and vertically center their content. ([#232](https://github.com/VaggelisKa/angular-advanced-table/pull/232))

### 🩹 Fixes

- Publish an Agent Skills discovery index and archive for the `nat-best-practises` skill at the `.well-known/agent-skills` endpoint. ([#235](https://github.com/VaggelisKa/angular-advanced-table/pull/235))
- Add the root `nat-best-practises` agent skill and Quick Start guidance that presents agent-assisted setup as the recommended path before manual setup. Addresses #161. ([#234](https://github.com/VaggelisKa/angular-advanced-table/pull/234))

## 2.1.0 (2026-07-03)

### 🚀 Features

- Replace page size selection button chips with an HTML select dropdown in the bundled pagination controls. ([#188](https://github.com/VaggelisKa/angular-advanced-table/pull/188), [#196](https://github.com/VaggelisKa/angular-advanced-table/issues/196))
- Mark object type properties as `readonly` across the library public contracts, companion entry points, locale dictionaries, render-metrics contracts, internal testing contract mirror, showcase examples, and e2e type helpers. Keep only compiler-proven mutable helper shapes writable where code assigns to marker or recursive column properties. ([#185](https://github.com/VaggelisKa/angular-advanced-table/pull/185), [#198](https://github.com/VaggelisKa/angular-advanced-table/pull/198), [#190](https://github.com/VaggelisKa/angular-advanced-table/issues/190))
- Rename two companion subpath entry points for clarity (breaking import change): `ng-advanced-table/ui` → `ng-advanced-table/components` and `ng-advanced-table/utils` → `ng-advanced-table/render-metrics`. `/utils` was a misnomer — it only ever exported the render-metrics store, filter, panel, and column builder. The `.` (core) and `/locale` entry points are unchanged. Consumers update their import specifiers accordingly. ([#185](https://github.com/VaggelisKa/angular-advanced-table/pull/185), [#198](https://github.com/VaggelisKa/angular-advanced-table/pull/198), [#190](https://github.com/VaggelisKa/angular-advanced-table/issues/190))
- Replace the separate built-in English locale alias constants with the single `NAT_EN_LOCALE_ID` export. Update core, companion UI, render-metrics, and locale internals to use the shared locale id directly. ([#203](https://github.com/VaggelisKa/angular-advanced-table/pull/203))
- Unify the bundled table, companion control, and render-metrics CSS theme contract around the shared `--nat-table-*` semantic palette. ([#219](https://github.com/VaggelisKa/angular-advanced-table/pull/219))

  Document the published theming API with a distinct light/dark consumer theme example, remove the legacy shorthand CSS variable fallbacks, add table stacking tokens, and deduplicate pagination control styles so page-size and pager controls share one CSS source.

- Update render metrics health thresholds to 12ms (watch) and 16.66ms (slow) to align with 60fps frame budgets. ([#225](https://github.com/VaggelisKa/angular-advanced-table/pull/225))
- Forward the TanStack Angular Table export surface through `ng-advanced-table` so consumer docs import table authoring contracts and helpers from the package itself. Clarify install guidance by documenting Angular Aria and CDK as required peers while keeping TanStack Table out of consumer install steps. ([#221](https://github.com/VaggelisKa/angular-advanced-table/pull/221))
- Ship `@tanstack/angular-table` as a runtime dependency while keeping Angular framework, Aria, and CDK packages as required peers. Document the resolved published ranges plus required Angular peer install requirements. ([#220](https://github.com/VaggelisKa/angular-advanced-table/pull/220))
- Extract NatTableState as a per-table-instance state owner, consolidating TanStack wiring, internal state signals, column width resolution, resize/reorder state, and a11y announcements out of the NatTable component. The component becomes a thin template consumer + DOM-coupled lifecycle manager. Also merges the duplicate `table.util.ts` into `table-utils.ts`. ([#204](https://github.com/VaggelisKa/angular-advanced-table/pull/204))

  Renames the public API type `NatTableState` → `NatTableUserState` to disambiguate from the new internal `NatTableState` class. The `NatTableUiState` alias continues to work as before.

- refactor: convert host directives to injectable services ([#204](https://github.com/VaggelisKa/angular-advanced-table/pull/204))

  Replace `NatTableA11yDirective`, `NatTableResizeDirective`, `NatTableReorderDirective`, and `NatTableHeaderObservationDirective` with injectable services (`NatTableA11yService`, `NatTableResizeService`, `NatTableReorderService`, `NatTableHeaderMeasurementService`).

  The directives were not using any directive-specific features (host bindings, host listeners, ElementRef). They all accessed the DOM through a manually-wired `tableRegionRef` signal, making them effectively services wrapped in `@Directive`. Converting them to `@Injectable` services:

  - Removes the `hostDirectives` array and the 4-way `tableRegionRef` fan-out effect
  - Consolidates `tableRegionRef` on `NatTableState` as a single shared signal
  - Merges the a11y directive's snapshot/diffing/announce logic into the existing `NatTableA11yService`
  - Makes all services injectable from anywhere in the DI subtree
  - Moves the component closer to a pure presentational shell

  **Breaking:** The public API no longer exports `NatTableA11yDirective`, `NatTableResizeDirective`, `NatTableReorderDirective`, or `NatTableHeaderObservationDirective`. These were internal implementation details and should not have been consumed directly.

### 🩹 Fixes

- Fix vanishing page sizer on reload by ensuring initial library-seeded state synchronizes correctly back to consumer signals. ([#225](https://github.com/VaggelisKa/angular-advanced-table/pull/225))
- Move locale parameter interpolation from plain describe wrappers into the parameterized test titles so unit test output reports the active locale id. ([#193](https://github.com/VaggelisKa/angular-advanced-table/pull/193))
- Update the package test script to cover the current core, components, render-metrics, and locale Nx projects after the companion entry-point rename. ([#206](https://github.com/VaggelisKa/angular-advanced-table/pull/206))
- fix(core): allow nullable `patchState` fields to be cleared back to `undefined` ([#225](https://github.com/VaggelisKa/angular-advanced-table/pull/225))

  Remove the `!== undefined` guard from `manualPageCount`, `locale`, and `direction` in `NatTableService.patchState()` so that transitioning these optional inputs from a concrete value back to `undefined` propagates correctly instead of silently retaining the stale value.

- Hide the bottom separator on the final rendered table body row so the last row does not double up against the table region border. ([9117009](https://github.com/VaggelisKa/angular-advanced-table/commit/9117009))

  Honor the table border-width design tokens so consumers can remove the outer table boundary or dividers without retaining a transparent one-pixel gap.

- Adopt module-boundary enforcement and an internal element-layer structure (#185). Each subpath entry point is now a tagged Nx project (`type:core`/`ui`/`utils`/`locale`) guarded by `@nx/enforce-module-boundaries`, and source within each entry point is organized into `common`/`utils`/`domain-logic`/`ui`/`feature` element folders enforced by `eslint-plugin-boundaries`. Internal refactor and tooling only — no public API, `exports`, or runtime behavior change; the published bundles are unchanged. ([#185](https://github.com/VaggelisKa/angular-advanced-table/pull/185), [#198](https://github.com/VaggelisKa/angular-advanced-table/pull/198), [#190](https://github.com/VaggelisKa/angular-advanced-table/issues/190))
- Refactor large spec files, unify input synchronization in `NatTableSurface`, and ensure `patchState` merges state/initialState instead of replacing them. ([#225](https://github.com/VaggelisKa/angular-advanced-table/pull/225))
- Migrate the remaining unit specs to the formal Gherkin Given/When/Then structure while preserving existing assertions and source test counts. ([#193](https://github.com/VaggelisKa/angular-advanced-table/pull/193))
- Define Documentation Topic, Documentation Group, Table Capability, Manual Data Handling, Example Gallery, Topic Example, Docs Block, Topic Layout, and Usage Boundary as the canonical language for the topic-first documentation structure. ([#190](https://github.com/VaggelisKa/angular-advanced-table/pull/190))

  Move feature guidance into topic pages with curated local TOCs, embedded live examples, preview/code tabs, and manually curated snippets. Keep Quick start directly under Docs, group Composition with the Core principles topics, keep only broad scenarios in the gallery, and record the decision to defer generated API reference.

- Document the core table border-width theme tokens so consumers can remove the table boundary or dividers intentionally. ([#194](https://github.com/VaggelisKa/angular-advanced-table/pull/194))
- Correct maintainer and consumer documentation for current stylelint scripts, package install examples, locale domain wording, controller imports, and render-metrics tone thresholds. ([#230](https://github.com/VaggelisKa/angular-advanced-table/pull/230))
- Reorganize the core `ng-advanced-table` entry into flat capability folders directly under `src/` — `hotkey-a11y/`, `cell-interaction/`, `reorder/`, `resize/`, and the `table/` component shell. Only nested element folders such as `common/` and `utils/` are boundary-typed by their deepest folder; wrapper roots such as `resize/`, `reorder/`, and `table/` stay unmatched. The shared `common`/`utils`/`ui`/`domain-logic` layers and the per-instance state hub (`src/domain-logic/table.state.ts` plus the TanStack table instance) stay core. Internal refactor and file layout only — no public API, `exports`, or runtime behavior change; the published bundles are unchanged. ([#224](https://github.com/VaggelisKa/angular-advanced-table/pull/224))
- refactor(core,components): break NatTableState ↔ NatTableA11yService circular import ([#225](https://github.com/VaggelisKa/angular-advanced-table/pull/225))

  Move column reorder announcements from `NatTableState.applyVisibleZoneReorder` to the
  interaction-site callers (`NatTableReorderService` for drag-drop/keyboard and
  `NatTableHeaderActions` for header-action menus). `applyVisibleZoneReorder` and
  `moveColumnByDelta` now return a `NatTableColumnReorderResult | null` so callers can
  announce the move themselves. This eliminates the static import cycle between
  `table.state.ts` and `table-a11y.service.ts`.

# 2.0.0 (2026-06-26)

### 🚀 Features

- Add built-in row id resolution for rows that expose a string or number `id` property. Consumers can still pass `getRowId` for custom, composite, or nested row identity, and rows without a usable `id` fall back to namespaced positional ids. ([#189](https://github.com/VaggelisKa/angular-advanced-table/pull/189))

  Companion export data and render-metrics events now receive those stable row ids by default when rows expose `id`.

- Constrain column resizing in `fill` mode to "fit": a pointer, touch, or keyboard resize can grow a column only into the space the other columns leave, so a filled table never becomes wider than its visible region. A column stops growing once the table is full (to widen one, shrink another), it never reaches a `maxSize` larger than the remaining space, and an already-overflowing table can still be shrunk. The fit limit drives the drag guide, the keyboard `End` jump, and the committed and announced width. In `fixed` sizing mode the table is authoritative and scrolls past the viewport instead, so the fit cap does not apply there. ([#124](https://github.com/VaggelisKa/angular-advanced-table/pull/124))
- Rework keyboard and fill-layout column resizing. ([#124](https://github.com/VaggelisKa/angular-advanced-table/pull/124))

  Fill layout now resizes pixel-exact. When at least one column opts into resizing, fill mode renders authoritative widths (a colgroup under `table-layout: fixed`) that sum to the visible region: resized columns keep their exact width and the remaining columns flex — each at or above its `minSize` — to keep the table filled. Resizing a column (pointer or keyboard) reflows the others to absorb the change, so the table never overflows or leaves a gap and a column can only grow into the space the others can yield. Previously fill used `table-layout: auto`, which treated widths as hints, so a resize redistributed space unpredictably and a single keyboard step could jump a column far past one increment. The resize base is also clamped to the column's own `minSize`/`maxSize`, so a fill-stretched measurement can no longer seed an out-of-range base.

  Keyboard resizing moves entirely onto the column header — the resize handle is now a mouse-only drag affordance (`aria-hidden`, no longer a tab stop), removing one tab stop per resizable column. Focus a header and press `Alt`+Left/Right Arrow to step the width or `Alt`+Home/End to jump to its min/max bound (RTL-aware, fit-clamped, announced through the existing live region). The previous `role="separator"` window-splitter control and its `Shift` big-step are removed.

  BREAKING: the `columnResizeHandleLabel` and `columnResizeHandleValueText` accessibility-text formatters and the `NatTableAccessibilityColumnResizeHandleContext` type are removed from the public API of `ng-advanced-table` and `ng-advanced-table/locale` (the separator they labelled no longer exists). The `resizeKeyboardInstructions` locale default now describes the `Alt`+Arrow / `Alt`+Home/End header gesture. The per-column `enableResizing` opt-in and `fill` vs `fixed` sizing modes are documented in the README.

- Fix render-metrics package boundaries, panel locale fallback, bounded/defaulted store retention, readonly exposed metrics, and Safari-safe style fallbacks. Render-metrics controls now accept an explicit structural table controller instead of importing the core table service. ([#178](https://github.com/VaggelisKa/angular-advanced-table/pull/178))
- Add the `NatTableHotkeyA11y` directive to provide screen reader readouts for configured keyboard shortcuts, automatically updating `aria-keyshortcuts` and appending to `aria-label` without losing base text. ([ede3b37](https://github.com/VaggelisKa/angular-advanced-table/commit/ede3b37))
- Replace the keyboard shortcut for column reordering with the platform primary modifier plus Shift and Left/Right Arrow: Ctrl on Windows/Linux and Command on macOS. Add composable Move left and Move right actions to the built-in header actions menu so drag/drop reordering has a non-drag pointer alternative without requiring pin actions, keep reordered headers scrolled into view, update the built-in English instructions and examples for screen-reader and sighted keyboard users, and expose stable table region/header/menu/live-region test IDs for browser coverage. ([#135](https://github.com/VaggelisKa/angular-advanced-table/pull/135))
- Make column resizing per-column instead of a table-wide switch, matching how sorting, filtering, and pinning are configured. The `enableColumnResizing` input is removed from `<nat-table-surface>`; a column is now resizable only when its `ColumnDef` opts in with `enableResizing: true` (mirroring `enablePinning`). The resize handle, keyboard resizing, and the appended resize keyboard instructions activate per resizable column rather than for the whole table. Consumers that set `enableColumnResizing` on the surface must move the opt-in onto each resizable column definition. ([#124](https://github.com/VaggelisKa/angular-advanced-table/pull/124))
- Remove the deprecated table action bar component and use the table toolbar for bundled UI control rows, including pagination. ([#123](https://github.com/VaggelisKa/angular-advanced-table/pull/123))
- Remove the `<nat-table-search>` component (class `NatTableSearch`) and its internal `createIdGenerator` helper from `ng-advanced-table/ui`. Global search builds on the public `NatTableService` registration API, so it belongs in consumer code rather than the library. The showcase ships a reference `app-table-search` implementation that consumers can copy and own. ([#112](https://github.com/VaggelisKa/angular-advanced-table/pull/112))
- Require Angular 22. Each package's `@angular/*` peer dependencies are bumped to `^22.0.0` (`@angular/core` and `@angular/common`, plus `@angular/cdk` and `@angular/aria` for the table and UI packages) as part of upgrading the workspace to Angular 22, TypeScript 6.0, ng-packagr 22, and Nx 23.1. Consumers must be on Angular 22 or later. ([#141](https://github.com/VaggelisKa/angular-advanced-table/pull/141), [#116](https://github.com/VaggelisKa/angular-advanced-table/issues/116))

  Applying the Angular 22 schematic migrations and follow-up cleanup moved the workspace fully onto Angular 22 defaults: explicit `ChangeDetectionStrategy.OnPush` was removed from every component and the migration's `Eager` opt-out was dropped, so all components rely on the framework default (`OnPush`). Example docs were updated to match, and stale `@angular/aria` preview wording was removed now that Angular Aria is stable in v22.

- Add row selection to `<nat-table>`: new `enableRowSelection` and `selectionMode` inputs, a `rowSelection` state slice with controlled/uncontrolled support and single-mode normalization, `aria-selected` on body rows, grid-level `aria-multiselectable` in multiple mode, and a polite live announcement for selection changes. Selection state flows through `NatTableService`, and `<nat-table-surface>` exposes it via a new `rowSelectionChange` output alongside the other slice outputs. `ng-advanced-table/ui` gains `withNatTableSelectionColumn(...)` plus the `NatTableSelectionCheckbox` component with locale-resolved labels, `ng-advanced-table/locale` gains the `selectionChange` announcement formatter and the UI `selection` label section, and `ng-advanced-table/utils` picks up the `rowSelection` field in its render-metrics state contract. ([#128](https://github.com/VaggelisKa/angular-advanced-table/pull/128))
- Add the `NatTableExport` Table Action directive to `ng-advanced-table/ui`, with automatic client-side CSV export, `exportFileName`, per-instance `exportHandler`, app-level `provideNatTableExport(...)` configuration, and an exported directive instance with `trigger(...)` for bridging custom activation events. Export handlers receive the resolved table, all client-held rows, visible exportable leaf columns, the normalized file name, `getData()` for lazily resolving a normalized export data snapshot, and `exportCsv()` for delegating to the built-in CSV handler. ([#143](https://github.com/VaggelisKa/angular-advanced-table/pull/143))

  Extend `NatTableColumnMeta` with `meta.export` options so shared column definitions can opt columns in or out, override exported headers, and map raw cell values for export. The core, UI, and utils public metadata contracts stay aligned.

- Add column metadata for body-cell height and line clamping. Core table body cells now clamp content to two lines by default, with per-column overrides for fixed height, custom line count, or disabling the clamp with `Infinity`. ([#114](https://github.com/VaggelisKa/angular-advanced-table/pull/114))
- Add a `columnSizingMode` input (`'fill'` default, or `'fixed'`) to the table surface and a matching layout mode in the table. `'fill'` keeps the existing behavior where columns stretch to fill the container. `'fixed'` makes column widths authoritative via `table-layout: fixed` and a generated `<colgroup>`, sizing the table to the exact sum of its columns so the region scrolls horizontally — which makes pointer and keyboard resizing pixel-exact (the dragged edge tracks the cursor) and the drag guide land exactly where the column edge will. ([#124](https://github.com/VaggelisKa/angular-advanced-table/pull/124))

  Also fixes column-resize correctness in both modes:

  - Resized widths are clamped to each column's `minSize`/`maxSize` everywhere they are read and committed, so a drag past a bound can no longer store or render an out-of-range width.
  - Pointer and touch resizing now announce the final width through the live region when the drag ends, matching the keyboard path, reading the committed width even under a controlled `columnSizing` binding.
  - The drag guide is clamped to the column bounds (no overshoot past min/max) and mapped to the correct screen direction in RTL.
  - `columnResizeDirection` is forwarded to TanStack from the resolved text direction so pointer-drag resizing is mirrored correctly in RTL.

- Add interactive column resizing: an `enableColumnResizing` input renders a pointer/touch resize handle on each resizable header (`columnResizeMode` `'onEnd'` or `'onChange'`), with keyboard resizing on the focused column header (Alt+Left / Alt+Right to step the width and Alt+Home / Alt+End for the min/max bound, RTL-aware). The new `columnSizing` state slice flows through `state`/`initialState`/`stateChange` plus a granular `columnSizingChange` output, resized widths drive both header and body cells, and every user-facing string (resize keyboard instructions, live width announcement) resolves through `ng-advanced-table/locale`. The companion UI and utils state contracts gain the matching `columnSizing` field. ([#124](https://github.com/VaggelisKa/angular-advanced-table/pull/124))
- Add support for configurable keyboard shortcuts (keybindings). All standard keyboard interactions (row activation, cell control navigation, column reordering) can now be overridden globally via the `NAT_TABLE_KEYBINDINGS` injection token or locally via `keybindings` inputs on the table and surface components. ([347e06e](https://github.com/VaggelisKa/angular-advanced-table/commit/347e06e))
- Add Alt+Arrow keyboard resizing from a focused column header. When a resizable column's header is focused, Alt+Left / Alt+Right resize that column by one step — RTL-aware, fit/min/max clamped, and announced live — without tabbing to the separate resize handle, mirroring the separator's arrow behavior. Alt+Shift+Arrow still reorders the column. A shared resize-step routine now backs both the separator handle and the header shortcut. The English `resizeKeyboardInstructions` copy documents the new header shortcut. ([#124](https://github.com/VaggelisKa/angular-advanced-table/pull/124))

### 🩹 Fixes

- Strengthen column-resize test coverage in the core table package. Add an explicit LTR ArrowLeft regression test asserting the first keystroke shrinks the column (region 140 → 132) instead of reversing direction, guarding the reported first-keystroke direction bug. Rework the pointer-drag announcement test to dispatch a real `mousemove`/`mouseup` with movement deltas rather than a no-op down/up sequence, so it exercises an actual resize and can catch a frozen-width regression instead of passing on a zero-delta gesture. ([#124](https://github.com/VaggelisKa/angular-advanced-table/pull/124))
- Remove the TypeScript 6 and Angular compiler diagnostic shims from the workspace configuration. Package, showcase, and spec tsconfigs no longer rely on `baseUrl`, `ignoreDeprecations`, `nullishCoalescingNotNullable` suppression, or `optionalChainNotNullable` suppression, and test path mappings now use explicit relative targets. ([#141](https://github.com/VaggelisKa/angular-advanced-table/pull/141), [#116](https://github.com/VaggelisKa/angular-advanced-table/issues/116))
- Document that agents must run the workspace Prettier format check before merging or asking the user to merge a PR. ([#169](https://github.com/VaggelisKa/angular-advanced-table/pull/169))
- Document local agent guidance for removed action-bar usage, companion-control accessible names, and hidden header label coverage. ([#126](https://github.com/VaggelisKa/angular-advanced-table/pull/126))
- Document local agent guidance for pnpm catalog workflows, companion-owned table export behavior, and table keybinding accessibility contract updates. ([#154](https://github.com/VaggelisKa/angular-advanced-table/pull/154))
- Document agent guidance for render-metrics controller wiring and non-JSON-safe UI table-state comparisons. ([#164](https://github.com/VaggelisKa/angular-advanced-table/pull/164))
- Document local agent guidance for keeping pure table helpers in the table utilities module. ([#138](https://github.com/VaggelisKa/angular-advanced-table/pull/138))
- Replace standard component `id` attributes with `data-testid` attributes in `hotkey-a11y.directive.spec.ts` test host component templates, updating the queries accordingly to use stable data-testid selectors. ([5ec08a9](https://github.com/VaggelisKa/angular-advanced-table/commit/5ec08a9))
- Source `ng-advanced-table`'s `tslib` dependency from the shared pnpm catalog so it matches the companion packages. This raises the published `tslib` floor from `^2.3.0` to `^2.8.1`. ([#146](https://github.com/VaggelisKa/angular-advanced-table/pull/146))
- Refactor the `NatTableHotkeyA11y` directive mutation observer spec to wait deterministically for the DOM changes via a `MutationObserver` promise helper instead of using a hardcoded `setTimeout(50)` delay. ([86f376a](https://github.com/VaggelisKa/angular-advanced-table/commit/86f376a))
- Correct the docs for the current UI package surface by removing stale `NatTableSearch` references, clarifying consumer-owned search controls and controller resolution, and documenting the exported table state template directives. ([#148](https://github.com/VaggelisKa/angular-advanced-table/pull/148))
- Document the current keyboard shortcut configuration hierarchy after the table-level keybindings input was removed. ([#157](https://github.com/VaggelisKa/angular-advanced-table/pull/157))
- Document the workspace lint, Stylelint, and Prettier validation commands now that the repository uses lint-suite-backed tooling and Nx-inferred lint targets. ([#163](https://github.com/VaggelisKa/angular-advanced-table/pull/163))
- Document the package-manifest Nx project configuration pattern and the strip-nx packaging step for published library manifests. ([#181](https://github.com/VaggelisKa/angular-advanced-table/pull/181))
- Document the package layering rule and remove the stale core-library path mapping to the companion UI package so the core table package stays independent from companion packages. ([#121](https://github.com/VaggelisKa/angular-advanced-table/pull/121))
- Fix column resizing so a column without an explicit `minSize` can no longer be shrunk until its resize handle disappears or the table overflows. Such columns now floor at a 48px default minimum (twice the 24px resize-handle hit target) instead of TanStack's 20px default, which was narrower than the handle. This keeps the handle grabbable when a column is dragged to its minimum and, in `fill` layout, stops a growing column from collapsing its neighbours to a sliver and pushing the table past its visible region. An explicit `minSize` on a column definition is still honoured exactly as declared. ([#124](https://github.com/VaggelisKa/angular-advanced-table/pull/124))
- Fix the first pointer-drag resize of an auto-sized column (no `size` in its column def) when the surface passes a controlled `columnSizing` state binding. The pre-drag seed that exposes a column's rendered width to TanStack's resize handler now also applies through a transient overlay merged into `columnSizing`, so `column.getSize()` reports the measured width synchronously even though a controlled binding (which can only update on a later change-detection cycle) shadows the internal sizing signal. Previously `getResizeHandler` captured TanStack's 150px default as the drag start size, so the column jumped on the first drag; later drags were unaffected because a `columnSizing` entry already existed. The overlay is cleared once the start size is captured, so it never blocks a later controlled reset, and uncontrolled resizing is unchanged. ([#124](https://github.com/VaggelisKa/angular-advanced-table/pull/124))
- Fix core table footguns around caption-only accessible names, Space shortcut matching, controller cleanup, state-template injection, DOM-light hotkey setup, and filter snapshot serialization. Also document Safari 16.2+ as the workspace browser support floor. ([#179](https://github.com/VaggelisKa/angular-advanced-table/pull/179))
- Add a regression guard that keeps the public `NatTableSortIndicatorContext` type aligned with the internal table contract source of truth. ([#176](https://github.com/VaggelisKa/angular-advanced-table/pull/176))
- Refactor the `NatTableKeyboard` interface in `libs/ng-advanced-table/src/lib/components/table/keybindings.ts` to be an inferred type alias via `ReturnType<typeof createNatTableKeyboard>`, eliminating redundant type maintenance. ([9c84754](https://github.com/VaggelisKa/angular-advanced-table/commit/9c84754))
- Keep the normal Nx `serve` target building upstream package outputs, compile showcase unit tests against library source, and add a dedicated `serve-e2e` target so Playwright can start the showcase dev server without recursively re-entering package builds. ([#155](https://github.com/VaggelisKa/angular-advanced-table/pull/155))
- Remove the redundant `keybindings` input from the core `<nat-table>` component, consolidating custom shortcut configuration to `<nat-table-surface>` and `NatTableService.surfaceKeybindings`. ([e7d56fa](https://github.com/VaggelisKa/angular-advanced-table/commit/e7d56fa))
- Add showcase-hosted Markdown usage docs with syntax-highlighted fenced code blocks under `/docs`, expand table usage guides for columns, state, data lifecycle, composition, selection/export, render metrics, theming, and accessibility, move live showcase routes under `/examples`, document the repository rule separating user-facing usage docs from maintainer material, and remove duplicated root/package Markdown docs that only repeated or linked back to usage guidance. ([#149](https://github.com/VaggelisKa/angular-advanced-table/pull/149))
- Refactor table code by splitting internal helper utility functions out of table.ts into a new table-utils.ts file. ([2b565ed](https://github.com/VaggelisKa/angular-advanced-table/commit/2b565ed))
- Reformat component CSS to the Stylelint baseline (lint-suite preset) and replace the deprecated `clip` visually-hidden rule with the modern `clip-path: inset(50%)` recipe. ([#160](https://github.com/VaggelisKa/angular-advanced-table/pull/160))
- Add regression coverage that verifies every built-in companion UI and utils locale includes non-empty consumer-facing labels and formatter output for table controls and render-metrics helpers. ([#177](https://github.com/VaggelisKa/angular-advanced-table/pull/177))
- Refine column resizing for accessibility and correctness: ([#124](https://github.com/VaggelisKa/angular-advanced-table/pull/124))

  - Keyboard resizing now announces when a column reaches its minimum or maximum width. Stepping into a bound, or pressing Alt+Home / Alt+End, emits a localized "(minimum)" / "(maximum)" marker through the live region instead of hitting a silent wall, so keyboard and screen-reader users learn a column's range. The `columnResize` announcement context gains additive `atMinimum` / `atMaximum` flags, and the built-in locale formatters append the marker.
  - `columnSizingMode: 'fixed'` is authoritative again: a resize can grow a column past the visible region and the table scrolls, as fixed layout was designed to. The viewport "fit" cap now applies to `fill` mode only.
  - Fill-flex layout honors each column's `maxSize` and distributes the surplus with integer math so the resolved column widths sum exactly to the region (no sub-pixel overflow).

- Tighten table accessibility labels, hidden header label rendering, and English companion-control copy. ([#122](https://github.com/VaggelisKa/angular-advanced-table/pull/122))

### ⚠️ Breaking Changes

- Consolidate the four published packages into a single `ng-advanced-table` package that exposes its layers through ng-packagr subpath entry points — `ng-advanced-table/ui`, `ng-advanced-table/utils`, and `ng-advanced-table/locale` — mirroring how `@angular/cdk` ships `@angular/cdk/table`, `@angular/cdk/overlay`, etc. One install, one version, atomic releases; the wildcard internal `ng-advanced-table-locales` dependency is gone (locales is now an entry point, not a published dependency). ([#186](https://github.com/VaggelisKa/angular-advanced-table/pull/186), [#191](https://github.com/VaggelisKa/angular-advanced-table/pull/191))

  BREAKING CHANGE: the standalone `ng-advanced-table-ui`, `ng-advanced-table-utils`, and `ng-advanced-table-locales` packages are no longer published. Install only `ng-advanced-table` and update imports:

  - `ng-advanced-table-ui` → `ng-advanced-table/ui`
  - `ng-advanced-table-utils` → `ng-advanced-table/utils`
  - `ng-advanced-table-locales` → `ng-advanced-table/locale`

  The core entry point (`ng-advanced-table`) and every exported symbol are unchanged.

## 1.2.0 (2026-06-16)

### 🚀 Features

- Add the ARIA grid cell-interaction keyboard model: Enter moves focus from a focused grid cell into its first interactive control, Tab and Shift+Tab walk between the grid's controls, and Escape returns focus to the cell. A cell whose entire content is one arrow-safe control (button, link, checkbox) delegates focus straight to that control — matching `@angular/aria`'s single-widget mode — so it activates with a single Enter. This closes a WCAG 2.1.1 gap where `flexRender`-ed in-cell widgets (sort buttons, action buttons) were not keyboard reachable, and updates the English `keyboardInstructions` copy to describe the new behavior. ([#102](https://github.com/VaggelisKa/angular-advanced-table/pull/102))
- Enforce that the core `<nat-table>` component must be used inside a `<nat-table-surface>` component. ([ced374f](https://github.com/VaggelisKa/angular-advanced-table/commit/ced374f))
  Remove the `[for]` input binding from all companion components (`nat-table-search`, `nat-table-pager`, `nat-table-page-size`, `nat-table-column-visibility`, `nat-table-scroll-control`, `nat-render-metrics-filter`).
  Migrate view state inputs and outputs from `<nat-table>` to `<nat-table-surface>` to centralize state management.

- Replace ambiguous accessibility naming inputs for table and companion UI controls. `NatTable` now uses `accessibleName` for hidden grid names and supports a semantic visible `caption`; companion UI controls and UI locale dictionaries now use `groupAriaLabel` for group names. This intentionally removes the previous `ariaLabel` public inputs for these surfaces while keeping the release plan at `minor` per current project policy. ([#97](https://github.com/VaggelisKa/angular-advanced-table/pull/97))
- Add `hiddenHeaderLabel` column metadata so compact utility columns can suppress redundant visible titles while preserving accessible labels. ([#99](https://github.com/VaggelisKa/angular-advanced-table/pull/99))
- Add locale dictionaries with reactive table locale switching for generated accessibility labels. ([#90](https://github.com/VaggelisKa/angular-advanced-table/pull/90))
- Add provider-level localization defaults for table accessibility copy, optional UI labels, render-metrics labels, and shared number formatting. ([#90](https://github.com/VaggelisKa/angular-advanced-table/pull/90))
- Add support for granular manual mode configuration on `<nat-table-surface>` and `<nat-table>`. The `mode` option can now accept either a single string `'auto' | 'manual'`, or a custom object configuration `Partial<{ pagination: 'auto' | 'manual', sorting: 'auto' | 'manual', filtering: 'auto' | 'manual' }>` to control client-side processing of individual slices independently. ([ced374f](https://github.com/VaggelisKa/angular-advanced-table/commit/ced374f))
- Add multi-column sorting: a new `enableMultiSort` input keeps every deduped sort entry and treats Shift+click (or Shift+Enter on a focused sort button) as a multi-sort event, header actions render an aria-hidden sort-priority badge while folding the "N of M" ordinal into the sort button's accessible name, and the sorting live announcement now receives `sortedColumns` in priority order so the English locale reads combined sorts as "Sorted by A ascending, then B descending." ([#110](https://github.com/VaggelisKa/angular-advanced-table/pull/110))
- Make the template reference variable `#grid="natTable"` and `[for]` inputs optional for all UI companion controls when placed inside `<nat-table-surface>`. ([ee6b3cc](https://github.com/VaggelisKa/angular-advanced-table/commit/ee6b3cc))
- Promote table configuration inputs (`manualPageCount`, `stickyHeader`, `enableAnnouncements`, `locale`, `accessibilityText`) from `<nat-table>` to the `<nat-table-surface>` component. Also completely remove the redundant `enableColumnPinning` and `enableColumnReorder` inputs, since column pinning and column reordering capabilities are always supported by default and driven by the state model. ([ced374f](https://github.com/VaggelisKa/angular-advanced-table/commit/ced374f))
- Declare `NatTable`'s `accessibleName` input as required so Angular enforces the grid naming contract through the component API. ([#97](https://github.com/VaggelisKa/angular-advanced-table/pull/97))
- Add table-owned loading, empty, and error body states with named loading/error/success status constants, custom state templates with table-managed focusable controls, built-in localized loading/error copy, rendered-row-count-aware summaries, and accessible announcements for data lifecycle transitions. ([#109](https://github.com/VaggelisKa/angular-advanced-table/pull/109))
- Add a reduced-motion-aware default enter transition for loading, empty, and error table state rows with CSS variables for consumers to customize or disable the motion. ([#109](https://github.com/VaggelisKa/angular-advanced-table/pull/109))

### 🩹 Fixes

- Tighten NatTable JSDoc comments while preserving non-obvious controlled-state and pinning behavior. ([#89](https://github.com/VaggelisKa/angular-advanced-table/pull/89))
- Remove default table cell padding so cells only opt into spacing through explicit CSS variables. ([#93](https://github.com/VaggelisKa/angular-advanced-table/pull/93))
- Add `ng-advanced-table-locales` as the source of truth for built-in English locale labels, with table-first `provideNatTableLocales()` and optional `/ui` and `/utils` companion locale providers. ([#90](https://github.com/VaggelisKa/angular-advanced-table/pull/90))
- Limit `aria-sort` to the primary sorted header during multi-column sorts. The table still preserves the full multi-sort state, priority badges, and combined live announcement, but secondary sort columns no longer advertise competing header-level sort semantics. ([#110](https://github.com/VaggelisKa/angular-advanced-table/pull/110))
- Fix page overscroll when sticky header is active by adding relative positioning to the table region container. ([#95](https://github.com/VaggelisKa/angular-advanced-table/pull/95))
- Float CSS variables defining table layout and region properties to the `<nat-table-surface>` component host. This includes splitting `--nat-table-region-overflow` into `--nat-table-region-overflow-x` and `--nat-table-region-overflow-y` to support independent control of table overflow on each axis. ([ced374f](https://github.com/VaggelisKa/angular-advanced-table/commit/ced374f))
- Replace core table CSS `color-mix()` fallback values with Safari 16-safe defaults while preserving theme customization through CSS variables. ([#109](https://github.com/VaggelisKa/angular-advanced-table/pull/109))

### 🧱 Updated Dependencies

- Updated ng-advanced-table-locales to 1.1.0

## 1.1.0 (2026-06-02)

### 🚀 Features

- Use TanStack `size`, `minSize`, and `maxSize` as the rendered column sizing API and add `maxSize` support to the render-metrics column helper. ([#80](https://github.com/VaggelisKa/angular-advanced-table/pull/80))
- Respect input modality for table focus and hover affordances. ([#60](https://github.com/VaggelisKa/angular-advanced-table/pull/60))
- Remove the built-in expanded-row capability from `NatTable`, including the `expanded` state slice, `canExpandRow` and `expandedRow` inputs, `(expandedChange)` output, expanded-row public types, renderer support, and associated theme tokens. ([#83](https://github.com/VaggelisKa/angular-advanced-table/pull/83))
- Add a companion horizontal scroll control for tables, with accessible left and right controls and a range bar that reflects and updates the table scroll position. ([#62](https://github.com/VaggelisKa/angular-advanced-table/pull/62))

### 🩹 Fixes

- Document accessible custom cell and row action recipes for `ng-advanced-table` consumers. ([#84](https://github.com/VaggelisKa/angular-advanced-table/pull/84))
- Clarify partial-control `NatTableState` ownership and remove full-state round-tripping from quick-start examples. ([#79](https://github.com/VaggelisKa/angular-advanced-table/pull/79))
- Document the horizontal scroll control in the root and UI package references, including its controller contract and accessibility label surface. ([#78](https://github.com/VaggelisKa/angular-advanced-table/pull/78))
- Align public documentation with the exported UI controls, recommended surface composition, and named `NatTableA11y` type namespace import. ([#77](https://github.com/VaggelisKa/angular-advanced-table/pull/77))
- Remove the stale migration-notes link from the `ng-advanced-table` package README now that the root workspace README no longer publishes a migration section. ([#55](https://github.com/VaggelisKa/angular-advanced-table/pull/55))
- Add the private `ng-advanced-table-types` contract library, align the public table metadata and state contracts against it, add type coverage to catch future drift, and document the preferred public imports. ([#86](https://github.com/VaggelisKa/angular-advanced-table/pull/86))
- Declare the `@angular/common` peer dependency for packages that import Angular Common APIs and align the published install documentation. ([#77](https://github.com/VaggelisKa/angular-advanced-table/pull/77))
- Add MIT license metadata and include the project license text. ([#56](https://github.com/VaggelisKa/angular-advanced-table/pull/56))

# 1.0.0 (2026-04-29)

### 🚀 Features

- `NatTable` API ergonomics cleanup. Adds granular per-slice change outputs so consumers can subscribe to a single slice without diffing the full state, renames the `allow*` boolean inputs to match the existing `enable*` convention, folds the standalone `ariaDescription`, `keyboardInstructions`, and `emptyStateLabel` inputs into the existing `accessibilityText` object, and tightens the typing of `globalFilterFn`, `getRowId`, and `canExpandRow` so the optional inputs no longer surface an awkward `T | undefined` union in their declarations. The `ng-advanced-table-ui` package picks up a patch bump so its integration suite tracks the renamed `enableColumnReorder` input on `<nat-table>`; its public API is unchanged. ([#53](https://github.com/VaggelisKa/angular-advanced-table/pull/53))

  **New outputs**

  - `(sortingChange)` — emits `SortingState` when the sorting slice actually changed.
  - `(globalFilterChange)` — emits `string` when the global filter slice actually changed.
  - `(columnFiltersChange)` — emits `ColumnFiltersState` when the column filters slice actually changed.
  - `(columnVisibilityChange)` — emits `VisibilityState` when the column visibility slice actually changed.
  - `(columnOrderChange)` — emits `ColumnOrderState` when the column order slice actually changed.
  - `(columnPinningChange)` — emits `ColumnPinningState` when the column pinning slice actually changed.
  - `(paginationChange)` — emits `PaginationState` when the pagination slice actually changed.
  - `(expandedChange)` — emits `ExpandedState` when the expanded-rows slice actually changed.

  The granular outputs are gated on real changes; `(stateChange)` continues to emit the full state on every update for consumers that prefer the existing surface.

  **Breaking changes**

  - Renamed input `allowColumnPinning` → `enableColumnPinning`.
  - Renamed input `allowColumnReorder` → `enableColumnReorder`.
  - Removed input `ariaDescription`. Pass `accessibilityText.description` instead.
  - Removed input `keyboardInstructions`. Pass `accessibilityText.keyboardInstructions` instead. The built-in default is preserved when the field is omitted; set it to `''` to suppress instructions entirely.
  - Removed input `emptyStateLabel`. Pass `accessibilityText.emptyState` instead. The built-in default is preserved when the field is omitted.

- DX polish for table identity, row ids, and public type surface. ([#53](https://github.com/VaggelisKa/angular-advanced-table/pull/53))

  - **`tableElementId` as `Signal<string>`.** Replaces the `tableElementId(): string` method on `NatTable`. Companion code and templates should keep calling `tableElementId()` (now a signal read). `NatTableUiController` now requires `readonly tableElementId: Signal<string>` so custom controller wrappers align with the same reactive shape.
  - **`NatTableRowIdGetter` and optional parent row.** Adds exported `NatTableRowIdGetter<TData>` with an optional third `parent` argument matching TanStack Table's `getRowId(originalRow, index, parent?)` callback; `getRowId` input on `NatTable` uses this type.
  - **`NatTableA11y` namespace.** Deep accessibility formatter context types (`NatTableAccessibilitySummaryContext`, sorting/filtering/visibility/pagination/reorder contexts, and the column-visibility change entry) are re-exported only under `import type { NatTableA11y } from 'ng-advanced-table'`. `NatTableAccessibilityText` and all non-a11y types stay at the package root. **Breaking:** remove top-level imports of the former `NatTableAccessibility*` context symbols; use `NatTableA11y.*` instead.
  - **`commitInternalState`:** reads `this.state()` once per update instead of eight separate signal reads.
  - **Docs:** root README documents pagination slice behavior when `enablePagination` is `false`, updates the controller contract and core export list; package README drops the obsolete migration anchor.

### 🩹 Fixes

- Document consumer and agent responsibilities for localizing accessibility labels, summaries, announcements, and optional UI control copy. ([#51](https://github.com/VaggelisKa/angular-advanced-table/pull/51))
- Add consumer-facing theming documentation for table packages. ([#54](https://github.com/VaggelisKa/angular-advanced-table/pull/54))
- Widen the `@tanstack/angular-table` peer dependency from `^8.21.4` to `^8.0.0` so any v8 release satisfies the peer instead of requiring a minimum minor aligned with this repo. ([#52](https://github.com/VaggelisKa/angular-advanced-table/pull/52))
- Add a machine-readable API map to the accessibility internationalization guide for agent consumers. ([#51](https://github.com/VaggelisKa/angular-advanced-table/pull/51))
- Extract accessibility customization guides into root-level `ACCESSIBILITY.md` and update package README links for discoverability. ([5690475](https://github.com/VaggelisKa/angular-advanced-table/commit/5690475))

### ⚠️ Breaking Changes

- **Breaking (`ng-advanced-table`):** Remove multi-column sorting (`enableMultiSort`, TanStack `maxMultiSortColCount`). Sorting is always single-column: merged state normalizes to one entry, TanStack is configured with `enableMultiSort: false` and `isMultiSortEvent` never true. Remove `NatTableAccessibilitySortingEntry` and the `sortings` field from `NatTableAccessibilitySortingAnnouncementContext`. ([#53](https://github.com/VaggelisKa/angular-advanced-table/pull/53))

  **`ng-advanced-table-ui`:** Header sort control calls `column.toggleSorting()` again (no `getToggleSortingHandler` / Shift path).

  Other recent `NatTable` additions (for example `(rowActivate)` and controlled-state documentation) are unchanged by this removal.

## 0.2.1 (2026-04-29)

### 🩹 Fixes

- Migrate the workspace to an Nx monorepo layout and move package versioning, changelogs, and npm publishing to Nx Release. ([#49](https://github.com/VaggelisKa/angular-advanced-table/pull/49))

### ❤️ Thank You

- Vaggelis Karavasileiadis
- VaggelisKa @VaggelisKa

# ng-advanced-table

## 0.2.0

### Minor Changes

- fb7e652: Add expandable row support to `NatTable` with controlled/uncontrolled expansion state, a row-level expansion predicate, and projected detail-row templates.

### Patch Changes

- fc084e6: Remove the showcase table's seeded initial state so examples no longer load with preset sorting, pinning, or a custom page size.
- 3da05b9: Update the GitHub Actions CI and release workflows to use the latest `actions/checkout`
  and `actions/setup-node` majors, and move the Node.js runtime from 22 to 24.
- d5de8ec: Fix three latent bugs in `<nat-table>`:
  - `hasSameColumnVisibility` now compares visibility only, so swapping purely cosmetic column metadata (e.g. i18n label changes or a new `columns` array with different headers but the same visibility map) no longer triggers a misleading "visible columns" announcement on the polite live region.
  - The helper also guards against a missing counterpart column in the previous/next accessibility snapshot, removing an unsafe property access that could throw when consumers swap an entire column set while keeping the leaf count the same.
  - The keyboard focus style no longer forces `position: relative` on pinned or sticky header cells. Sticky left/right pinned body cells and the sticky header row now keep their `position: sticky` context while focused, so keyboard users see pinned columns stay put instead of briefly unsticking when focus lands on them.

## 0.1.2

### Patch Changes

- 04116d6: Add a table options dialog to the showcase page so users can toggle capabilities such as column pinning, column reordering, pagination, search, column visibility controls, and render metrics to quickly test simpler table variants. Also collapse optional control sections entirely when toggled off so extra dividers and empty bars are removed.
- f176a19: Add documentation for building custom Angular cell components with `flexRenderComponent(...)`, including guidance for interactive cell UIs, focus management, outputs, and stable row identity.
- 835df8d: Rewrite the root README into a shorter, example-led API reference with a tighter package matrix, one representative setup example, and compact sections for the core, UI, and render-metrics APIs.
- 5330f50: Improve the showcase options modal by opening it through Angular CDK Dialog so dialog interactions (focus trapping, escape handling, and backdrop close behavior) use the framework's accessible defaults.
- 0f452b3: Document the custom row-actions column pattern, including an accessible three-dots menu example for showcase-style tables.
- 0f452b3: Add an `Actions` column to the showcase table with an accessible three-dots row menu that exposes a few demo-only actions for each instrument.
- 86dd926: Document zoneless Angular support and validate the core and UI component test suites under explicit zoneless change detection.

## 0.1.1

### Patch Changes

- dc47fce: Refine the accessibility customization API by standardizing on accessibility-prefixed label/context types and update the showcased localization examples to Danish.

  `ng-advanced-table` now exposes richer accessibility formatter contexts with localized number strings and semantic states, while `ng-advanced-table-ui` uses `accessibilityLabels` as the single customization entry point for companion controls and header actions.

- d82d039: Reorganize package documentation so the workspace README is the canonical reference and package READMEs act as scoped entry points.

  The updated docs centralize the core table, UI, and render-metrics guidance in one place, add clearer cross-links between packages, and make the published README structure easier for agents and maintainers to parse.

## 0.1.0

### Minor Changes

- 0880ce9: Split the table into a bare core package plus optional UI primitives.

  `ng-advanced-table` now ships a structural `NatTable` that focuses on TanStack state integration, sticky layout, typed metadata, and render instrumentation. Built-in search, visibility chips, page-size controls, pager buttons, header sort/pin actions, and themed card styling were removed from the core component. `showPagination` was replaced with `enablePagination`, which now defaults to `false`.

  `ng-advanced-table-ui` now provides the optional composable UI pieces that were previously bundled into the table component: `NatTableSurface`, `NatTableSearch`, `NatTableColumnVisibility`, `NatTablePageSize`, `NatTablePager`, and `withNatTableHeaderActions(...)`.

  Documentation now includes guidance for consumers who want to replace the shipped UI with their own controls, including a custom pagination example built directly against `NatTable`, `table`, and `patchState(...)`.

- c6dc4cf: Add opt-in reorderable table columns backed by TanStack state and Angular CDK drag-drop. Leaf headers can now be reordered by drag and keyboard, unpinned column order is preserved in table state, pinned columns reorder within their own left and right regions, and the built-in header action buttons continue to work while reordering is enabled.
- bf70ecf: Expose a fully CSS-variable-driven theming API for `<nat-table>`. Every color, border, radius, spacing, font, transition, focus ring, and shadow used by the component is now resolved from a `--nat-table-*` custom property, so any visual detail can be overridden without targeting internal class names. A semantic palette layer (`--nat-table-color-accent`, `--nat-table-color-text`, `--nat-table-color-surface`, etc.) drives the rest of the tokens via `color-mix()`.

### Patch Changes

- d511e2e: Fix sticky left offset calculations for pinned columns so gaps do not appear when columns are pinned in an order that differs from their natural visible order.
- c6dc4cf: Refine column reordering so draggable headers can be grabbed from the full header surface instead of a small dedicated handle. Drag previews now inherit the active table theme more faithfully, and the built-in sort and pin buttons continue to behave like buttons while reordering is enabled.
- 8b025e9: Showcase app: rename move column headers from `24h $` / `24h %` to `Chg $` / `Chg %` so the '24h' label is not repeated on adjacent columns in the live market demo.

## 0.0.2

### Patch Changes

- b6b4809: Add Changesets-based versioning, npm package metadata, and CI validation for the publishable table packages.
