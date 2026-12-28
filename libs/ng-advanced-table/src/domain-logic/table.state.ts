/* eslint-disable max-lines -- irreducible per-instance reactive store: a single @Injectable owns the signal graph + TanStack table instance; further splitting only relocates coupling into cross-service signal reads and Injector.get() cycles. Pure arithmetic (widths, resize math, const defaults) already extracted to utils/common. */
import { Directionality } from '@angular/cdk/bidi';
import type { ElementRef } from '@angular/core';
import { Injectable, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';

import type { ColumnSizingState, RowData, SortingState, TableOptions, Updater } from '@tanstack/angular-table';
import { injectTable } from '@tanstack/angular-table';

import {
  NAT_EN_LOCALE_ID,
  NAT_TABLE_INTL,
  formatNatTableNumber,
  mergeNatTableAccessibilityText,
  resolveNatTableIntl
} from 'ng-advanced-table/locale';

import { isNatTableDelegatedCellControl } from '../cell-interaction/utils/cell-interaction.util';
import type { NatTableCellTemplateContext, NatTableCellTemplateRenderer } from '../common/cell-template.type';
import type { NatTableColumnMoveDirection } from '../common/column-meta.type';
import type {
  ColumnRenderStateContext,
  ColumnReorderKeyboardDirection,
  ColumnReorderZone,
  NatTableColumnReorderResult,
  TableColumnRenderState
} from '../common/column-render.type';
import type { NatTableRowIdGetter } from '../common/row.type';
import type { NatTableSubHeaderGroup, NatTableSubHeaderItems, NatTableSubHeaderTemplateContext } from '../common/sub-header.type';
import type { Cell, Column, ColumnDef, FilterFn, NatTableFeatures, Row, Table, VisibilityState } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NAT_TABLE_BODY_STATE, NAT_TABLE_DATA_STATUS } from '../common/table-status.const';
import type { NatTableBodyState, NatTableDataStatus } from '../common/table-status.type';
import { clampColumnSizingWidths, clampWidth, getColumnResizeBounds } from '../resize/utils/column-resize.util';
import {
  getColumnDefLeafIds,
  getUserColumnSizing,
  patchLeafColumnDefSorting,
  readColumnEntry,
  someLeafColumnDef
} from '../utils/column-def.util';
import {
  accumulatePinnedOffsets,
  getColumnMoveTargetIndex,
  getColumnZone,
  hasSameColumnPinning,
  hasSameStringOrder,
  moveItemInArrayCopy,
  normalizeColumnOrder,
  normalizeColumnPinning,
  replaceIdsInSlots,
  resolvePinnedZoneColumns,
  retainColumnOrder,
  retainColumnPinning
} from '../utils/column-order.util';
import { buildColumnRenderState } from '../utils/column-render-state.util';
import { computeFillFlexWidths, computeIntrinsicWidths } from '../utils/column-width.util';
import { genericGlobalFilter } from '../utils/global-filter.util';
import { isColumnReorderable, isColumnResizable } from '../utils/interaction.util';
import { normalizeDataStatus, normalizeRowSelection, resolveDefaultRowId } from '../utils/row-state.util';
import { normalizeSortingState } from '../utils/sorting.util';
import { firstPageUpdater, keepUntouchedSlices, resolveUpdater } from '../utils/state-seed.util';
import {
  buildSubHeaderRowGroups,
  buildSubHeaderRowOffsets,
  createSubHeaderOrderSortingFn,
  identifySubHeaders,
  prependForcedSortingEntry,
  resolveSubHeaderValueText,
  stripNatTableSubHeaderSorting
} from '../utils/sub-header.util';
import { NAT_TABLE_FEATURES } from './table-features.const';
import { NatTableRowRenderStrategyRegistry } from './table-row-render-strategy.service';
import { NatTableService } from './table.service';

type ColumnRenderInputs<TData extends RowData> = Pick<
  ColumnRenderStateContext<TData>,
  'widths' | 'userColumnSizing' | 'fixedLayout' | 'state'
> & {
  readonly columns: readonly Column<TData, unknown>[];
};

let nextTableId = 0;

/**
 * Holds no view state of its own: it reads the central state and surface configuration from
 * `NatTableService` and commits every change back to it, so that all renderers under one surface
 * share a single state.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-table-instance state, provided by NatGrid (providers: [NatTableState]), not root.
@Injectable()
export class NatTableState<TData extends RowData = RowData> {
  private readonly natTableService = inject<NatTableService<TData>>(NatTableService);
  private readonly cellTemplateContexts = new WeakMap<Cell<TData, unknown>, NatTableCellTemplateContext<TData>>();
  private readonly directionality = inject(Directionality, { optional: true });
  // `self` keeps a nested renderer from inheriting the outer table's window; `optional` covers
  // renderers that provide no registry (NatList).
  private readonly rowRenderStrategies = inject(NatTableRowRenderStrategyRegistry, { optional: true, self: true });
  public readonly rowRenderStrategy = computed(() => this.rowRenderStrategies?.strategy() ?? null);
  public readonly hasRowRenderStrategy = computed(() => this.rowRenderStrategy() !== null);

  /**
   * Not clamped against the row model: this feeds the TanStack options `meta`, and reading
   * `bodyRows` here would read the table from inside its own options.
   */
  private readonly strategyLogicalRowCount = computed<number | null>(() => {
    const logicalRowCount = this.rowRenderStrategy()?.logicalRowCount?.() ?? null;

    return logicalRowCount !== null && Number.isInteger(logicalRowCount) && logicalRowCount >= 0 ? logicalRowCount : null;
  });

  private readonly remoteRowCount = computed<number | null>(() => {
    const logicalRowCount = this.strategyLogicalRowCount();

    return logicalRowCount === null ? null : Math.max(logicalRowCount, this.bodyRows().length);
  });

  public isDelegatedCellControl(cell: HTMLElement, target: HTMLElement): boolean {
    return isNatTableDelegatedCellControl(cell, target);
  }

  public readonly data = signal<readonly TData[]>([]);
  public readonly columnDefs = signal<readonly ColumnDef<TData, unknown>[]>([]);
  public readonly dataStatus = signal<NatTableDataStatus>(NAT_TABLE_DATA_STATUS.success);
  public readonly error = signal<unknown>(null);
  public readonly enableRowSelection = signal(false);
  public readonly selectionMode = signal<'single' | 'multiple'>('multiple');
  public readonly globalFilterFn = signal<FilterFn<TData> | undefined>(undefined);
  public readonly getRowId = signal<NatTableRowIdGetter<TData> | undefined>(undefined);
  public readonly accessibleName = signal<string | undefined>(undefined);
  public readonly caption = signal<string | undefined>(undefined);
  public readonly subHeaderColumn = signal<string | undefined>(undefined);
  public readonly subHeaderOrder = signal<readonly unknown[] | undefined>(undefined);
  public readonly enableSubHeaders = signal(true);

  public readonly initialState = this.natTableService.initialState;
  public readonly enablePagination = this.natTableService.hasPagination;
  public readonly enableGlobalFilter = this.natTableService.hasSearch;
  public readonly manualPagination = this.natTableService.manualPagination;
  public readonly manualSorting = this.natTableService.manualSorting;
  public readonly manualFiltering = this.natTableService.manualFiltering;
  public readonly manualPageCount = this.natTableService.manualPageCount;
  public readonly enableAnnouncements = this.natTableService.enableAnnouncements;
  public readonly stickyHeader = this.natTableService.stickyHeader;
  public readonly enableMultiSort = this.natTableService.enableMultiSort;
  public readonly locale = this.natTableService.locale;
  public readonly accessibilityText = this.natTableService.accessibilityText;
  public readonly columnResizeMode = this.natTableService.columnResizeMode;
  public readonly columnSizingMode = this.natTableService.columnSizingMode;
  public readonly resizingEnabled = this.natTableService.enableColumnResizing;
  public readonly enableReordering = this.natTableService.enableReordering;
  public readonly enableSorting = this.natTableService.enableSorting;
  public readonly enablePinning = this.natTableService.enablePinning;
  public readonly direction = this.natTableService.direction;
  public readonly isFixedLayout = computed(() => this.columnSizingMode() === 'fixed');

  /** Before renderer gating. */
  private readonly userState = this.natTableService.state;
  public readonly hasSeededInitialState = this.natTableService.hasSeededState;
  /** Transient width seed for the column a pointer resize is about to drag. */
  public readonly resizeSeedSizing = signal<ColumnSizingState>({});

  public readonly tableElementId = signal(`nat-table-${nextTableId++}`);

  public readonly tableCaptionId = computed(() => `${this.tableElementId()}-caption`);
  public readonly tableSummaryId = computed(() => `${this.tableElementId()}-summary`);
  public readonly tableDescriptionId = computed(() => `${this.tableElementId()}-description`);
  public readonly tableKeyboardInstructionsId = computed(() => `${this.tableElementId()}-instructions`);

  private readonly tableIntlConfig = inject(NAT_TABLE_INTL);
  public readonly localeId = computed(() => this.locale() ?? NAT_EN_LOCALE_ID);
  private readonly tableIntl = computed(() => resolveNatTableIntl(this.tableIntlConfig, this.localeId()));
  public readonly resolvedAccessibilityText = computed(() =>
    mergeNatTableAccessibilityText(this.tableIntl().accessibilityText, this.accessibilityText())
  );

  public readonly allLeafColumnIds = computed(() => getColumnDefLeafIds(this.columnDefs()));
  public readonly userColumnSizing = computed(() => getUserColumnSizing(this.columnDefs()));

  /** `null` when disabled, unset, or not a leaf column. */
  public readonly resolvedSubHeaderColumnId = computed<string | null>(() => {
    const columnId = this.subHeaderColumn();

    if (!this.enableSubHeaders() || columnId === undefined || columnId === '') {
      return null;
    }

    return this.allLeafColumnIds().includes(columnId) ? columnId : null;
  });

  /**
   * With a sub-header value order, the sub-header column carries the order-aware sorting function.
   * Otherwise the consumer defs pass through by reference.
   */
  private readonly resolvedColumnDefs = computed<readonly ColumnDef<TData, unknown>[]>(() => {
    const columnId = this.resolvedSubHeaderColumnId();
    const order = this.subHeaderOrder();

    if (columnId === null || !order?.length) {
      return this.columnDefs();
    }

    return patchLeafColumnDefSorting(this.columnDefs(), columnId, createSubHeaderOrderSortingFn(order));
  });

  // User-facing order and pinning retain ids unknown to this renderer's columns, so that shared
  // surface state survives a renderer swap. Only the TanStack-facing state below filters them.
  // All four keep their previous array while the ids are unchanged: TanStack memoizes each row's
  // cells on these arrays by reference, so a fresh-but-equal array makes every rendered row rebuild
  // every cell.
  private readonly resolvedColumnOrder = computed(() => retainColumnOrder(this.userState().columnOrder, this.allLeafColumnIds()), {
    equal: hasSameStringOrder
  });

  private readonly resolvedColumnPinning = computed(() => retainColumnPinning(this.userState().columnPinning), {
    equal: hasSameColumnPinning
  });

  private readonly tanstackColumnOrder = computed(() => normalizeColumnOrder(this.resolvedColumnOrder(), this.allLeafColumnIds()), {
    equal: hasSameStringOrder
  });

  private readonly tanstackColumnPinning = computed(
    () => normalizeColumnPinning(this.resolvedColumnPinning(), this.allLeafColumnIds()),
    { equal: hasSameColumnPinning }
  );

  private readonly resolvedColumnSizing = computed<ColumnSizingState>(() => {
    const resolved = this.userState().columnSizing;
    const seed = this.resizeSeedSizing();

    let merged: ColumnSizingState | null = null;

    for (const columnId of Object.keys(seed)) {
      if (!(columnId in resolved)) {
        (merged ??= { ...resolved })[columnId] = seed[columnId];
      }
    }

    return merged ?? resolved;
  });

  /**
   * Kept even while no search control is registered, when `mergedState` gates it to `''`. Reported
   * state carries this value, so that a two-way `[(query)]` binding never has its controlled
   * `globalFilter` overwritten.
   */
  private readonly userGlobalFilter = computed(() => this.userState().globalFilter);

  public readonly mergedState = computed<NatTableUserState>(() => {
    const state = this.userState();

    return {
      sorting: normalizeSortingState(state.sorting, this.enableMultiSort()),
      globalFilter: this.enableGlobalFilter() ? this.userGlobalFilter() : '',
      columnFilters: state.columnFilters,
      columnVisibility: state.columnVisibility,
      columnOrder: this.resolvedColumnOrder(),
      columnPinning: this.resolvedColumnPinning(),
      columnSizing: this.resolvedColumnSizing(),
      rowSelection: normalizeRowSelection(state.rowSelection, this.selectionMode() === 'multiple'),
      pagination: state.pagination
    };
  });

  /**
   * Prepends the forced sub-header entry. Kept out of `mergedState`, so that aria-sort, a11y
   * snapshots and `sortingChange` never see it.
   */
  private readonly tanstackSortingState = computed<SortingState>(() => {
    // TanStack's sorted-row-model memo keys on the sorting state, not on the sortingFn of a column
    // def, so an order change needs a fresh sorting reference.
    this.subHeaderOrder();

    return prependForcedSortingEntry(this.mergedState().sorting, this.resolvedSubHeaderColumnId());
  });

  public readonly resolvedDescription = computed(() => this.resolvedAccessibilityText().description ?? '');
  public readonly resolvedEmptyState = computed(() => this.resolvedAccessibilityText().emptyState ?? '');
  public readonly resolvedLoadingState = computed(() => this.resolvedAccessibilityText().loadingState ?? '');
  public readonly resolvedErrorState = computed(() => this.resolvedAccessibilityText().errorState ?? '');
  public readonly resolvedDataStatus = computed(() => normalizeDataStatus(this.dataStatus()));
  public readonly resolvedCaption = computed(() => this.caption()?.trim() ?? '');
  public readonly resolvedDirection = computed<'ltr' | 'rtl'>(() => this.direction() ?? this.directionality?.value ?? 'ltr');

  /**
   * v9's `injectTable` forwards option changes from an effect, which is too late for a read right
   * after a state change. So `syncTableOptions` is the one place that calls `setOptions`, and
   * `injectTable` only reads the options to construct the table.
   */
  private readonly tableOptions = computed(() => this.buildTableOptions());

  private lastSyncedTableOptions: TableOptions<NatTableFeatures, TData> | null = null;

  public readonly table: Table<TData> = injectTable<NatTableFeatures, TData>(() => untracked(() => this.tableOptions()));

  private buildTableOptions(): TableOptions<NatTableFeatures, TData> {
    return {
      features: NAT_TABLE_FEATURES,
      data: this.data() as TData[],
      columns: this.resolvedColumnDefs() as ColumnDef<TData, unknown>[],
      state: {
        ...this.mergedState(),
        sorting: this.tanstackSortingState(),
        columnOrder: this.tanstackColumnOrder(),
        columnPinning: this.tanstackColumnPinning()
      },
      pageCount: this.manualPagination() ? this.manualPageCount() : undefined,
      // v9 registers the paginated row model once in the fixed feature set, so a table without
      // pagination runs it in manual mode, which passes every row through.
      manualPagination: this.manualPagination() || !this.enablePagination(),
      manualSorting: this.manualSorting(),
      manualFiltering: this.manualFiltering(),
      enableMultiSort: this.enableMultiSort(),
      isMultiSortEvent: (event) => this.enableMultiSort() && (event as { readonly shiftKey?: boolean }).shiftKey === true,
      enableSorting: true,
      enableColumnPinning: true,
      enableColumnResizing: true,
      columnResizeMode: this.columnResizeMode(),
      columnResizeDirection: this.resolvedDirection(),
      enableRowSelection: this.enableRowSelection(),
      enableMultiRowSelection: this.selectionMode() === 'multiple',
      meta: {
        natTableLocaleId: this.localeId(),
        natTableCanMoveColumn: (columnId, direction) => this.canMoveColumn(columnId, direction),
        natTableMoveColumn: (columnId, direction) => this.moveColumn(columnId, direction),
        natTableSortingEnabled: this.enableSorting(),
        natTablePinningEnabled: this.enablePinning(),
        natTableSubHeaderColumnId: this.resolvedSubHeaderColumnId(),
        natTableRemoteRowCount: this.strategyLogicalRowCount()
      },
      autoResetPageIndex: false,
      globalFilterFn: (this.globalFilterFn() ?? genericGlobalFilter) as FilterFn<TData>,
      getRowId: (row, index, parent) => this.resolveRowId(row, index, parent),
      onSortingChange: (updater) => this.applySortingChange(updater),
      onGlobalFilterChange: (updater: Updater<string>) => this.updateState({ globalFilter: updater, pagination: firstPageUpdater }),
      onColumnFiltersChange: (updater) => this.updateState({ columnFilters: updater, pagination: firstPageUpdater }),
      onColumnVisibilityChange: (updater: Updater<VisibilityState>) => this.updateState({ columnVisibility: updater }),
      onColumnOrderChange: (updater) => this.updateState({ columnOrder: updater }),
      onColumnPinningChange: (updater) => this.updateState({ columnPinning: updater }),
      onColumnSizingChange: (updater) => this.applyColumnSizingChange(updater),
      onRowSelectionChange: (updater) => this.updateState({ rowSelection: updater }),
      onPaginationChange: (updater) => this.updateState({ pagination: updater })
    };
  }

  /**
   * Applies the current options now instead of on the next effect flush, so that a read of
   * `table.atoms.<slice>` right after a state change sees it. Untracked, so that calling it from an
   * `effect` adds no dependencies.
   */
  public flushTableOptions(): void {
    untracked(() => {
      const options = this.tableOptions();

      if (options === this.lastSyncedTableOptions) {
        return;
      }

      this.lastSyncedTableOptions = options;
      this.table.setOptions((previous) => ({ ...previous, ...options }));
    });
  }

  public readonly headerGroups = computed(() => this.table.getHeaderGroups());
  public readonly bodyRows = computed(() => this.table.getRowModel().rows);

  public readonly allLeafColumns = computed(() => this.table.getAllLeafColumns());
  public readonly hasResizableColumns = computed(() =>
    this.allLeafColumns().some((column) => isColumnResizable(column, this.resizingEnabled()))
  );

  public readonly hasReorderableColumns = computed(() =>
    someLeafColumnDef(this.columnDefs(), (column) => column.meta?.reorderable ?? this.enableReordering())
  );

  // Pinned zones follow their `columnPinning` array order, which `getVisibleLeafColumns()` ignores.
  // The `<colgroup>` maps widths to columns by position, so it must match the header/body order, or
  // a reordered pinned column resizes its neighbor (#273).
  public readonly visibleColumns = computed(() => [
    ...this.table.getStartVisibleLeafColumns(),
    ...this.table.getCenterVisibleLeafColumns(),
    ...this.table.getEndVisibleLeafColumns()
  ]);

  public readonly leafHeaderRowId = computed(() => this.table.getHeaderGroups().at(-1)?.id ?? null);

  public readonly visibleColumnCount = computed(() => this.visibleColumns().length);
  public readonly visibleRowCount = computed(() => this.bodyRows().length);
  public readonly totalRowCount = computed(() => this.data().length);

  /**
   * The strategy's remote total under remote windowing, otherwise the loaded row model. An empty
   * loaded window inside a non-empty remote extent therefore renders placeholder rows instead of
   * the empty state.
   */
  public readonly logicalRowCount = computed(() => this.remoteRowCount() ?? this.visibleRowCount());
  public readonly resolvedPageCount = computed(() => {
    if (this.manualPagination()) {
      return this.manualPageCount() ?? 1;
    }

    return this.enablePagination() ? Math.max(this.table.getPageCount(), 1) : 1;
  });

  public readonly visibleColumnIds = computed(() =>
    this.visibleColumns()
      .map((column) => column.id)
      .join('|')
  );

  public readonly emptyStateColSpan = computed(() => Math.max(this.visibleColumnCount(), 1));
  public readonly tableAriaBusy = computed(() => (this.resolvedDataStatus() === NAT_TABLE_DATA_STATUS.loading ? 'true' : null));

  public readonly bodyState = computed<NatTableBodyState>(() => {
    const dataStatus = this.resolvedDataStatus();

    if (dataStatus === NAT_TABLE_DATA_STATUS.error) {
      return NAT_TABLE_BODY_STATE.error;
    }

    if (dataStatus === NAT_TABLE_DATA_STATUS.loading && this.totalRowCount() === 0) {
      return NAT_TABLE_BODY_STATE.loading;
    }

    return this.logicalRowCount() > 0 ? NAT_TABLE_BODY_STATE.rows : NAT_TABLE_BODY_STATE.empty;
  });

  public readonly headerRowCount = computed(() => this.headerGroups().length);

  public readonly renderedVisibleRowCount = computed(() =>
    this.bodyState() === NAT_TABLE_BODY_STATE.rows ? this.visibleRowCount() : 0
  );

  /** Keyed by the id of the page row that opens each group segment. */
  public readonly subHeaderGroups = computed<ReadonlyMap<string, NatTableSubHeaderGroup<TData>>>(() => {
    const columnId = this.resolvedSubHeaderColumnId();

    // Remote windowing disables sub-headers: groups computed over a loaded window would misstate
    // the dataset, and their extra rows have no slot on the remote fixed-height grid.
    if (columnId === null || this.bodyState() !== NAT_TABLE_BODY_STATE.rows || this.remoteRowCount() !== null) {
      return new Map<string, NatTableSubHeaderGroup<TData>>();
    }

    return buildSubHeaderRowGroups(this.bodyRows(), this.table.getPrePaginatedRowModel().rows, columnId);
  });

  /** Each group keeps its id across updates. Another sub-header column starts over. */
  public readonly subHeaderItems = linkedSignal<
    { readonly columnId: string | null; readonly groups: ReadonlyMap<string, NatTableSubHeaderGroup<TData>> },
    NatTableSubHeaderItems<TData>
  >({
    source: () => ({ columnId: this.resolvedSubHeaderColumnId(), groups: this.subHeaderGroups() }),
    computation: ({ columnId, groups }, previous) =>
      identifySubHeaders(groups, previous?.source.columnId === columnId ? previous.value : undefined)
  }).asReadonly();

  /** See `NatTableRowWindowHost.subHeaderRowOffsets`. */
  public readonly subHeaderRowOffsets = computed(() => buildSubHeaderRowOffsets(this.bodyRows(), this.subHeaderGroups()));

  /** `aria-rowcount`, counted from the logical row model because a windowed body mounts a subset. */
  public readonly gridRowCount = computed(
    () =>
      this.headerRowCount() +
      this.subHeaderGroups().size +
      (this.bodyState() === NAT_TABLE_BODY_STATE.rows ? this.logicalRowCount() : 1)
  );

  public readonly stateTotalRowCount = computed(() => {
    const bodyState = this.bodyState();

    if (bodyState === NAT_TABLE_BODY_STATE.loading || bodyState === NAT_TABLE_BODY_STATE.error) {
      return 0;
    }

    // Summaries and announcements report the remote total, so that a reader is never told the
    // loaded window is everything.
    return this.remoteRowCount() ?? this.totalRowCount();
  });

  public readonly renderedPageIndex = computed(() =>
    this.bodyState() === NAT_TABLE_BODY_STATE.rows ? this.mergedState().pagination.pageIndex : 0
  );

  public readonly renderedPageCount = computed(() => (this.bodyState() === NAT_TABLE_BODY_STATE.rows ? this.resolvedPageCount() : 1));

  public readonly tableRegionRef = signal<ElementRef<HTMLElement> | undefined>(undefined);

  /** `NatGrid` uses it to scroll to the header; `NatTable` has no scroll handling. */
  public onColumnMoved: ((columnId: string) => void) | null = null;

  public readonly resolvedKeyboardInstructions = computed(() => {
    const text = this.resolvedAccessibilityText();
    const instructions = (text.keyboardInstructions ?? '').trim();
    const reorderInstructions = text.reorderKeyboardInstructions?.trim() ?? '';
    const resizeInstructions = text.resizeKeyboardInstructions?.trim() ?? '';
    const parts = [instructions];

    if (this.hasReorderableColumns()) {
      parts.push(reorderInstructions);
    }

    if (this.hasResizableColumns()) {
      parts.push(resizeInstructions);
    }

    return parts.filter((value) => !!value).join(' ');
  });

  /**
   * Falls back to the grid `keyboardInstructions` when only that one is overridden, like the other
   * `list*` accessibility entries.
   */
  public readonly resolvedListKeyboardInstructions = computed(() => {
    const text = this.resolvedAccessibilityText();

    return (text.listKeyboardInstructions ?? text.keyboardInstructions ?? '').trim();
  });

  public readonly tableAriaLabel = computed(() => {
    if (this.resolvedCaption()) {
      return null;
    }

    const name = this.accessibleName()?.trim();

    return name === undefined || name === '' ? null : name;
  });

  public readonly tableAriaLabelledBy = computed(() => (this.resolvedCaption() ? this.tableCaptionId() : null));

  public readonly tableClassMap = computed(() =>
    [
      'data-table',
      this.stickyHeader() && 'has-sticky-header',
      this.usesAuthoritativeLayout() && 'is-fixed-layout',
      this.hasRowRenderStrategy() && 'is-virtualized'
    ]
      .filter(Boolean)
      .join(' ')
  );

  public readonly measuredHeaderWidths = signal<Record<string, number>>({});
  public readonly regionViewportWidth = signal<number>(0);

  /**
   * Fill layout with a measured region and either a resizable column or a registered row-render
   * strategy. Renders widths that sum to the region, so that resizing is pixel-exact while the
   * other columns flex, and a windowed body keeps its column widths when a different row window
   * mounts.
   */
  private readonly isFillFlexLayout = computed(
    () => !this.isFixedLayout() && (this.hasResizableColumns() || this.hasRowRenderStrategy()) && this.regionViewportWidth() > 0
  );

  /** A row-render strategy needs the colgroup even before the region has been measured. */
  public readonly usesAuthoritativeLayout = computed(
    () => this.isFixedLayout() || this.isFillFlexLayout() || this.hasRowRenderStrategy()
  );

  public readonly resolvedColumnWidths = computed<Record<string, number>>(() => {
    const visibleColumns = this.visibleColumns();
    const columnSizing = this.mergedState().columnSizing;
    const clamp = (column: Column<TData, unknown>, width: number): number => this.clampColumnWidth(column, width);

    if (this.isFillFlexLayout()) {
      return computeFillFlexWidths(visibleColumns, columnSizing, {
        container: this.regionViewportWidth(),
        clamp,
        getBounds: (column) => this.getResizeBounds(column)
      });
    }

    return computeIntrinsicWidths(visibleColumns, columnSizing, {
      measured: this.measuredHeaderWidths(),
      userSizing: this.userColumnSizing(),
      usesAuthoritativeLayout: this.usesAuthoritativeLayout(),
      clamp
    });
  });

  public readonly fixedLayoutTableWidth = computed(() => {
    const widths = this.resolvedColumnWidths();

    return this.visibleColumns().reduce((total, column) => total + (widths[column.id] ?? 0), 0);
  });

  // A getter can add or remove a size constraint without rebuilding the column tree or changing the
  // width. That also changes plain cell layout.
  public readonly columnRenderStates = linkedSignal<ColumnRenderInputs<TData>, Record<string, TableColumnRenderState>>({
    source: () => ({
      columns: this.table.getAllColumns(),
      widths: this.resolvedColumnWidths(),
      userColumnSizing: this.userColumnSizing(),
      fixedLayout: this.usesAuthoritativeLayout(),
      state: this.mergedState()
    }),
    computation: ({ columns, widths, userColumnSizing, fixedLayout, state }, previous) => {
      const visibleColumns = this.visibleColumns();
      const visibleColumnsById = new Map(visibleColumns.map((column) => [column.id, column] as const));
      const leftVisibleColumns = resolvePinnedZoneColumns(state.columnPinning.start, visibleColumnsById);
      const rightVisibleColumns = resolvePinnedZoneColumns(state.columnPinning.end, visibleColumnsById);
      const context: ColumnRenderStateContext<TData> = {
        widths,
        state,
        fixedLayout,
        userColumnSizing,
        primarySortColumnId: state.sorting.at(0)?.id ?? null,
        leftVisibleColumns,
        rightVisibleColumns,
        leftPinnedIds: new Set(leftVisibleColumns.map((column) => column.id)),
        rightPinnedIds: new Set(rightVisibleColumns.map((column) => column.id)),
        leftOffsets: accumulatePinnedOffsets(leftVisibleColumns, widths),
        rightOffsets: accumulatePinnedOffsets([...rightVisibleColumns].reverse(), widths)
      };
      const result: Record<string, TableColumnRenderState> = {};

      for (const column of visibleColumns) {
        const { id } = column;
        const reuse =
          previous?.source.columns === columns &&
          previous.source.userColumnSizing === userColumnSizing &&
          previous.source.fixedLayout === fixedLayout &&
          previous.source.state.columnSizing[id] === state.columnSizing[id] &&
          previous.source.widths[id] === widths[id];

        result[id] = buildColumnRenderState(column, context, reuse ? previous.value[id] : undefined);
      }

      return result;
    }
  }).asReadonly();

  public resizeCommit: { readonly columnId: string; readonly width: number } | null = null;

  public getResizeBounds(column: Column<TData, unknown>): { readonly min: number; readonly max: number | null } {
    return getColumnResizeBounds(column, this.userColumnSizing());
  }

  public getResizeFitBounds(column: Column<TData, unknown>): { readonly min: number; readonly max: number | null } {
    const { min, max: ownMax } = this.getResizeBounds(column);
    const fit = this.getViewportFitMax(column, this.regionViewportWidth());

    if (fit === null) return { min, max: ownMax };

    const cappedMax = ownMax !== null ? Math.min(ownMax, fit) : fit;

    return { min, max: Math.max(Math.round(cappedMax), min) };
  }

  /**
   * `null` when no cap applies. Fixed layout caps only pinned columns; fill/flex caps every column,
   * so that the table fills the region without overflowing.
   */
  private getViewportFitMax(column: Column<TData, unknown>, region: number): number | null {
    if (region <= 0) return null;

    if (this.isFixedLayout()) {
      return column.getIsPinned() !== false ? this.getPinnedFixedFitMax(column, region) : null;
    }

    return this.getFillFitMax(column, region);
  }

  /**
   * Growing a pinned column past the viewport pushes the following pinned columns' sticky offsets
   * beyond the viewport edge. And if the pinned columns cover the entire viewport, no amount of
   * scrolling can reveal the others. So this reserves room for the widest non-pinned column, up to
   * half the viewport.
   *
   * Never below the column's current width, so that an already-overflowing pin set doesn't force a
   * shrink.
   */
  private getPinnedFixedFitMax(column: Column<TData, unknown>, region: number): number {
    const widths = this.resolvedColumnWidths();
    let sumOtherPinned = 0;
    let widestNonPinned = 0;

    for (const other of this.visibleColumns()) {
      if (other.id === column.id) continue;

      if (other.getIsPinned() === false) {
        widestNonPinned = Math.max(widestNonPinned, widths[other.id] ?? this.getColumnEffectiveWidth(other));
      } else {
        sumOtherPinned += widths[other.id] ?? this.getColumnEffectiveWidth(other);
      }
    }

    const nonPinnedReserve = Math.min(widestNonPinned, region / 2);
    const current = widths[column.id] ?? this.getColumnEffectiveWidth(column);

    return Math.max(current, region - sumOtherPinned - nonPinnedReserve);
  }

  /**
   * The viewport minus what the other columns can yield: their minimums when unsized in fill flex,
   * otherwise their current widths. Never below the column's current width.
   */
  private getFillFitMax(column: Column<TData, unknown>, region: number): number {
    const widths = this.resolvedColumnWidths();
    const columnSizing = this.mergedState().columnSizing;
    let sumOthers = 0;

    for (const other of this.visibleColumns()) {
      if (other.id === column.id) continue;

      sumOthers +=
        this.isFillFlexLayout() && readColumnEntry(columnSizing, other.id) === undefined
          ? this.getResizeBounds(other).min
          : (widths[other.id] ?? 0);
    }

    const current = widths[column.id] ?? this.getColumnEffectiveWidth(column);

    return Math.max(current, region - sumOthers);
  }

  public clampColumnWidth(column: Column<TData, unknown>, width: number): number {
    return clampWidth(width, this.getResizeBounds(column));
  }

  public clampColumnSizing(sizing: ColumnSizingState): ColumnSizingState {
    return clampColumnSizingWidths(
      sizing,
      (columnId) => this.table.getColumn(columnId),
      (column, width) => this.clampColumnWidth(column, width)
    );
  }

  public getColumnEffectiveWidth(column: Column<TData, unknown>): number {
    return this.clampColumnWidth(column, this.resolvedColumnWidths()[column.id] ?? column.getSize());
  }

  /** Uses the rendered width, before a pointer resize begins. */
  public seedColumnSizingFromMeasuredWidth(column: Column<TData, unknown>): void {
    const alreadyResized = readColumnEntry(this.mergedState().columnSizing, column.id) !== undefined;
    const explicitlySized = readColumnEntry(this.userColumnSizing(), column.id)?.hasSize === true;

    if (alreadyResized || (explicitlySized && !this.isFillFlexLayout())) {
      return;
    }

    const measuredWidth = this.getColumnEffectiveWidth(column);

    this.updateState({
      columnSizing: (current) => ({ ...current, [column.id]: measuredWidth })
    });

    this.resizeSeedSizing.set({ [column.id]: measuredWidth });

    // Flush the seed synchronously so the TanStack resize handler reads it.
    this.flushTableOptions();
  }

  public applyColumnSizingChange(updater: Updater<ColumnSizingState>): void {
    const resizingColumnId = this.table.atoms.columnResizing.get().isResizingColumn;

    if (typeof resizingColumnId !== 'string') {
      this.updateState({ columnSizing: updater });

      return;
    }

    const next: ColumnSizingState = {
      ...resolveUpdater(this.mergedState().columnSizing, updater)
    };
    const column = this.table.getColumn(resizingColumnId);
    const raw = readColumnEntry(next, resizingColumnId);

    if (column && raw !== undefined) {
      const { min, max } = this.getResizeFitBounds(column);
      const capped = Math.max(min, max !== null ? Math.min(max, raw) : raw);

      next[resizingColumnId] = capped;
      this.resizeCommit = { columnId: resizingColumnId, width: Math.round(capped) };
    } else {
      this.resizeCommit = null;
    }

    this.updateState({ columnSizing: next });
  }

  public canMoveColumn(columnId: string, direction: NatTableColumnMoveDirection): boolean {
    return this.canMoveColumnByDelta(columnId, direction === 'left' ? -1 : 1);
  }

  public moveColumn(columnId: string, direction: NatTableColumnMoveDirection): NatTableColumnReorderResult | null {
    const result = this.moveColumnByDelta(columnId, direction === 'left' ? -1 : 1);

    if (result) this.onColumnMoved?.(result.movingColumnId);

    return result;
  }

  public canMoveColumnByDelta(columnId: string, directionDelta: ColumnReorderKeyboardDirection): boolean {
    const column = this.table.getColumn(columnId);

    if (!column || !isColumnReorderable(column, this.enableReordering())) return false;

    const zone = this.getColumnZoneById(columnId);

    if (!zone) return false;

    const visibleZoneColumnIds = this.getVisibleZoneColumnIds(zone);

    return getColumnMoveTargetIndex(visibleZoneColumnIds, columnId, directionDelta) !== null;
  }

  public moveColumnByDelta(columnId: string, directionDelta: ColumnReorderKeyboardDirection): NatTableColumnReorderResult | null {
    const column = this.table.getColumn(columnId);

    if (!column || !isColumnReorderable(column, this.enableReordering())) return null;

    const zone = this.getColumnZoneById(columnId);

    if (!zone) return null;

    const visibleZoneColumnIds = this.getVisibleZoneColumnIds(zone);
    const currentIndex = visibleZoneColumnIds.indexOf(columnId);
    const nextIndex = getColumnMoveTargetIndex(visibleZoneColumnIds, columnId, directionDelta);

    if (nextIndex === null) return null;

    const nextVisibleZoneOrder = moveItemInArrayCopy(visibleZoneColumnIds, currentIndex, nextIndex);

    return this.applyVisibleZoneReorder(zone, columnId, nextVisibleZoneOrder);
  }

  public applyVisibleZoneReorder(
    zone: ColumnReorderZone,
    movingColumnId: string,
    nextVisibleZoneOrder: readonly string[]
  ): NatTableColumnReorderResult | null {
    const movingColumn = this.table.getColumn(movingColumnId);

    if (!movingColumn || !isColumnReorderable(movingColumn, this.enableReordering())) return null;

    const currentState = this.mergedState();
    const currentVisibleZoneColumnIds = this.getVisibleZoneColumnIds(zone);

    if (!currentVisibleZoneColumnIds.length || hasSameStringOrder(currentVisibleZoneColumnIds, nextVisibleZoneOrder)) {
      return null;
    }

    const result: NatTableColumnReorderResult = { movingColumnId, zone, nextVisibleZoneOrder };

    if (zone === 'center') {
      const nextColumnOrder = replaceIdsInSlots(currentState.columnOrder, nextVisibleZoneOrder, new Set(currentVisibleZoneColumnIds));

      if (hasSameStringOrder(currentState.columnOrder, nextColumnOrder)) {
        return null;
      }

      this.updateState({ columnOrder: nextColumnOrder });

      return result;
    }

    // TanStack v9 stores the left/right zones under the logical `start`/`end` keys.
    const pinningKey = zone === 'left' ? 'start' : 'end';
    const currentPinnedZoneOrder = currentState.columnPinning[pinningKey];
    const nextPinnedZoneOrder = replaceIdsInSlots(currentPinnedZoneOrder, nextVisibleZoneOrder, new Set(currentVisibleZoneColumnIds));

    if (hasSameStringOrder(currentPinnedZoneOrder, nextPinnedZoneOrder)) {
      return null;
    }

    this.updateState({
      columnPinning: {
        ...currentState.columnPinning,
        [pinningKey]: nextPinnedZoneOrder
      }
    });

    return result;
  }

  public getColumnZoneById(columnId: string): ColumnReorderZone | null {
    const column = this.table.getColumn(columnId);

    return column ? getColumnZone(column) : null;
  }

  public getVisibleZoneColumnIds(zone: ColumnReorderZone): string[] {
    // visibleColumns() is pin-aware. TanStack's getVisibleLeafColumns() orders pinned columns by
    // columnOrder, so the next reorder in that zone would be wrongly rejected as a no-op.
    return this.visibleColumns()
      .filter((column) => getColumnZone(column) === zone)
      .map((column) => column.id);
  }

  /**
   * A renderer mounting later (a table/list swap) finds the service already seeded and keeps the
   * current state.
   */
  public seedInitialState(): void {
    this.natTableService.seedState(() => this.getReportedState());
    this.flushTableOptions();
  }

  /** `mergedState` with the consumer's ungated global filter, as reported to the surface. */
  private getReportedState(): NatTableUserState {
    return { ...this.mergedState(), globalFilter: this.userGlobalFilter() };
  }

  public patchState(
    updaters: Partial<{
      [K in keyof NatTableUserState]: Updater<NatTableUserState[K]>;
    }>
  ): void {
    this.updateState(updaters);
  }

  /**
   * The updater runs against the TanStack-facing sorting, forced sub-header entry included. That
   * entry is then stripped, so that user-visible state stays clean.
   */
  public applySortingChange(updater: Updater<SortingState>): void {
    const next = resolveUpdater(this.tanstackSortingState(), updater);

    this.updateState({ sorting: stripNatTableSubHeaderSorting(next, this.resolvedSubHeaderColumnId()) });
  }

  public updateState(
    updaters: Partial<{
      [K in keyof NatTableUserState]: Updater<NatTableUserState[K]>;
    }>
  ): void {
    // The one tracked read: the seed replaces a write made before it, so an effect that wrote too
    // early runs once more after the seed. The flag flips only once, so this cannot loop.
    this.hasSeededInitialState();
    // Untracked: an effect that writes would otherwise run again on its own commit, before the host
    // view can bind an accepted value, and never settle.
    untracked(() => {
      const currentState = this.mergedState();
      const nextState: NatTableUserState = {
        sorting: normalizeSortingState(resolveUpdater(currentState.sorting, updaters.sorting), this.enableMultiSort()),
        // Resolved against the ungated value so reported state keeps the consumer's filter.
        globalFilter: resolveUpdater(this.userGlobalFilter(), updaters.globalFilter),
        columnFilters: resolveUpdater(currentState.columnFilters, updaters.columnFilters),
        columnVisibility: resolveUpdater(currentState.columnVisibility, updaters.columnVisibility),
        columnOrder: retainColumnOrder(resolveUpdater(currentState.columnOrder, updaters.columnOrder), this.allLeafColumnIds()),
        columnPinning: retainColumnPinning(resolveUpdater(currentState.columnPinning, updaters.columnPinning)),
        columnSizing: this.clampColumnSizing(resolveUpdater(currentState.columnSizing, updaters.columnSizing)),
        rowSelection: normalizeRowSelection(
          resolveUpdater(currentState.rowSelection, updaters.rowSelection),
          this.selectionMode() === 'multiple'
        ),
        pagination: resolveUpdater(currentState.pagination, updaters.pagination)
      };

      // Slices this change did not touch stay as stored, not as this renderer's read-time view:
      // another renderer sharing the service, or a later `[columns]` change, still sees the raw
      // value.
      this.natTableService.commitState(nextState, keepUntouchedSlices(nextState, this.userState(), updaters), updaters);
      // v9 forwards option changes from an effect. Without this the next read of
      // `table.atoms.<slice>` still sees the old state, and controls that correct it write again
      // and can loop.
      this.flushTableOptions();
    });
  }

  public getStateTemplateBaseContext(): {
    readonly table: Table<TData>;
    readonly visibleRowsValue: number;
    readonly totalRowsValue: number;
    readonly visibleColumnsValue: number;
    readonly filtered: boolean;
  } {
    return {
      table: this.table,
      visibleRowsValue: this.renderedVisibleRowCount(),
      totalRowsValue: this.stateTotalRowCount(),
      visibleColumnsValue: this.visibleColumnCount(),
      filtered: this.isFiltered()
    };
  }

  public getSubHeaderTemplateContext(group: NatTableSubHeaderGroup<TData>): NatTableSubHeaderTemplateContext<TData> {
    return {
      $implicit: group.value,
      value: group.value,
      rowCountValue: group.rowCountValue,
      row: group.row,
      table: this.table
    };
  }

  /** Cached per cell so that an unchanged cell hands the outlet the same object on every pass. */
  public getCellTemplateContext(
    cell: Cell<TData, unknown>,
    rowIndex: number,
    renderer: NatTableCellTemplateRenderer
  ): NatTableCellTemplateContext<TData> {
    const value = cell.getValue();
    const cached = this.cellTemplateContexts.get(cell);

    if (cached && Object.is(cached.value, value) && cached.rowIndex === rowIndex && cached.renderer === renderer) {
      return cached;
    }

    const context: NatTableCellTemplateContext<TData> = {
      $implicit: value,
      value,
      row: cell.row,
      column: cell.column,
      cell,
      rowIndex,
      renderer,
      table: this.table
    };

    this.cellTemplateContexts.set(cell, context);

    return context;
  }

  public getSubHeaderAnnouncement(group: NatTableSubHeaderGroup<TData>, renderer: 'table' | 'list'): string {
    const accessibilityText = this.resolvedAccessibilityText();
    const formatter =
      renderer === 'list' ? (accessibilityText.listSubHeaderRow ?? accessibilityText.subHeaderRow) : accessibilityText.subHeaderRow;

    if (!formatter) {
      return '';
    }

    return formatter({
      value: group.value,
      valueText: resolveSubHeaderValueText(group.value),
      rowCountValue: group.rowCountValue,
      rowCountText: this.formatAccessibilityNumber(group.rowCountValue)
    });
  }

  public isFiltered(): boolean {
    const state = this.mergedState();

    return !!state.globalFilter.trim() || state.columnFilters.length > 0;
  }

  public formatAccessibilityNumber(value: number): string {
    return formatNatTableNumber(this.tableIntl(), value, undefined, this.localeId());
  }

  private resolveRowId(row: TData, index: number, parent?: Row<TData>): string {
    const getRowIdFn = this.getRowId();

    return getRowIdFn ? getRowIdFn(row, index, parent) : resolveDefaultRowId(row, index, parent);
  }

  /**
   * Seeds the state, applies the table options and keeps the page in range, in that order. Call it
   * in the injection context, after the renderer's effects that write the state the options are
   * built from, and before any effect that reads the table.
   */
  public registerLifecycleEffects(): void {
    effect(() => {
      if (!this.hasSeededInitialState()) {
        this.seedInitialState();
      }
    });

    effect(() => {
      this.tableOptions();
      this.flushTableOptions();
    });

    // A computed, so a consumer that keeps its own out-of-range page gets one proposal, not one per write.
    const lastPageIndex = computed(() => this.findLastPageIndex());

    effect(() => {
      const pageIndex = lastPageIndex();

      if (pageIndex !== null && this.hasSeededInitialState()) {
        this.updateState({ pagination: (current) => ({ ...current, pageIndex }) });
      }
    });
  }

  /** For example after the app deletes rows or filters them itself. `null` while the page is in range. */
  private findLastPageIndex(): number | null {
    // Without data the page is kept, so rows that load late, or reload, open on it.
    if (
      !this.enablePagination() ||
      this.manualPagination() ||
      this.resolvedDataStatus() !== NAT_TABLE_DATA_STATUS.success ||
      this.table.getCoreRowModel().rows.length === 0
    ) {
      return null;
    }

    const lastPageIndex = Math.max(0, this.table.getPageCount() - 1);

    return this.mergedState().pagination.pageIndex > lastPageIndex ? lastPageIndex : null;
  }
}
