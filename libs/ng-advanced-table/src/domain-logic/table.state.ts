/* eslint-disable max-lines -- irreducible per-instance reactive store: a single @Injectable owns the signal graph + TanStack table instance; further splitting only relocates coupling into cross-service signal reads and Injector.get() cycles. Pure arithmetic (widths, resize math, const defaults) already extracted to utils/common. */
import { Directionality } from '@angular/cdk/bidi';
import type { ElementRef } from '@angular/core';
import { Injectable, afterRenderEffect, computed, effect, inject, isDevMode, linkedSignal, signal, untracked } from '@angular/core';

import type { ColumnSizingState, RowData, SortingState, TableOptions, Updater } from '@tanstack/angular-table';
import { injectTable } from '@tanstack/angular-table';

import {
  NAT_EN_LOCALE_ID,
  NAT_TABLE_INTL,
  formatNatTableNumber,
  matchNatTableLocaleId,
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
import type { NatListItemTemplateContext } from '../common/list-item-template.type';
import type { NatTableRowPlaceholderTemplateContext } from '../common/row-placeholder.type';
import type { NatTableBodyRenderPlan } from '../common/row-render-strategy.type';
import type { NatTableRowIdGetter } from '../common/row.type';
import type { NatTableSubHeaderGroup, NatTableSubHeaderTemplateContext } from '../common/sub-header.type';
import type { Cell, Column, ColumnDef, FilterFn, NatTableFeatures, Row, Table, VisibilityState } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NAT_TABLE_BODY_STATE, NAT_TABLE_DATA_STATUS } from '../common/table-status.const';
import type { NatTableBodyState, NatTableDataStatus } from '../common/table-status.type';
import {
  clampColumnSizingWidths,
  clampWidth,
  computeKeyboardResizeWidth,
  getColumnResizeBounds
} from '../resize/utils/column-resize.util';
import { buildNatTableBodyRenderPlan } from '../utils/body-render-plan.util';
import { assignNatTableBodyPlanTrackKeys } from '../utils/body-row-slot.util';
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
  prependForcedSortingEntry,
  resolveSubHeaderValueText,
  stripNatTableSubHeaderSorting
} from '../utils/sub-header.util';
import { NAT_TABLE_FEATURES } from './table-features.const';
import { NatTableLocaleWarningState } from './table-locale-warning.service';
import { NatTableRowRenderStrategyRegistry } from './table-row-render-strategy.service';
import { NatTableService } from './table.service';

type ColumnRenderInputs<TData extends RowData> = Pick<ColumnRenderStateContext<TData>, 'widths' | 'userColumnSizing' | 'state'> & {
  readonly columns: readonly Column<TData, unknown>[];
};

// ─── Constants ───

let nextTableId = 0;

/**
 * Per-renderer engine: owns the TanStack table instance, renderer inputs,
 * column width resolution, resize/reorder logic, and derived render computeds.
 *
 * It holds no view state of its own. It reads the central state and surface
 * configuration from `NatTableService` and commits every change back to it,
 * so all renderers under one surface share a single state.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-table-instance state, provided by NatGrid (providers: [NatTableState]), not root.
@Injectable()
export class NatTableState<TData extends RowData = RowData> {
  private readonly natTableService = inject<NatTableService<TData>>(NatTableService);
  private readonly localeWarnings = inject(NatTableLocaleWarningState);
  private readonly cellTemplateContexts = new WeakMap<Cell<TData, unknown>, NatTableCellTemplateContext<TData>>();
  private readonly warnedCellTemplateIds = new Set<string>();
  private readonly listItemTemplateContexts = new WeakMap<Row<TData>, NatListItemTemplateContext<TData>>();
  private readonly directionality = inject(Directionality, { optional: true });
  // `self` keeps a nested renderer from inheriting the outer table's window;
  // `optional` covers renderers that provide no registry (NatList).
  private readonly rowRenderStrategies = inject(NatTableRowRenderStrategyRegistry, { optional: true, self: true });
  private readonly rowRenderStrategy = computed(() => this.rowRenderStrategies?.strategy() ?? null);
  public readonly hasRowRenderStrategy = computed(() => this.rowRenderStrategy() !== null);

  /**
   * Remote row count declared by the row-render strategy, or `null` when the
   * loaded row model is the full extent. Deliberately not clamped against the
   * row model: this computed feeds the TanStack options `meta`, and reading
   * `bodyRows` here would read the table from inside its own options.
   */
  private readonly strategyLogicalRowCount = computed<number | null>(() => {
    const logicalRowCount = this.rowRenderStrategy()?.logicalRowCount?.() ?? null;

    return logicalRowCount !== null && Number.isInteger(logicalRowCount) && logicalRowCount >= 0 ? logicalRowCount : null;
  });

  /** `strategyLogicalRowCount` clamped so the loaded rows always fit inside it. */
  private readonly remoteRowCount = computed<number | null>(() => {
    const logicalRowCount = this.strategyLogicalRowCount();

    return logicalRowCount === null ? null : Math.max(logicalRowCount, this.bodyRows().length);
  });

  /** `NatTableRowWindowHost` bridge; keeps the cell-interaction predicate internal. */
  public isDelegatedCellControl(cell: HTMLElement, target: HTMLElement): boolean {
    return isNatTableDelegatedCellControl(cell, target);
  }

  // ─── Input bridging signals (written by the NatGrid component) ───

  /** The row data signal, set from the component's required input. */
  public readonly data = signal<readonly TData[]>([]);
  /** The column definitions signal, set from the component's required input. */
  public readonly columnDefs = signal<readonly ColumnDef<TData, unknown>[]>([]);
  /** Data lifecycle status, set from the component's input. */
  public readonly dataStatus = signal<NatTableDataStatus>(NAT_TABLE_DATA_STATUS.success);
  /** Optional error payload, set from the component's input. */
  public readonly error = signal<unknown>(null);
  /** Whether row selection is enabled, set from the component's input. */
  public readonly enableRowSelection = signal(false);
  /** Selection cardinality, set from the component's input. */
  public readonly selectionMode = signal<'single' | 'multiple'>('multiple');
  /** Optional global filter function override. */
  public readonly globalFilterFn = signal<FilterFn<TData> | undefined>(undefined);
  /** Optional row id resolver. */
  public readonly getRowId = signal<NatTableRowIdGetter<TData> | undefined>(undefined);
  /** Accessible name when no caption. */
  public readonly accessibleName = signal<string | undefined>(undefined);
  /** Visible table caption. */
  public readonly caption = signal<string | undefined>(undefined);
  /** Whether to emit row render timing events. */
  public readonly emitRowRenderEvents = signal(false);
  /** Leaf column id whose value groups rows under sub-header rows, set from the component's input. */
  public readonly subHeaderColumn = signal<string | undefined>(undefined);
  /** Optional explicit sub-header group value order, set from the component's input. */
  public readonly subHeaderOrder = signal<readonly unknown[] | undefined>(undefined);
  /** Renderer-level sub-header gate: false ignores the sub-header config entirely. */
  public readonly enableSubHeaders = signal(true);

  // ─── Surface configuration (owned by NatTableService) ───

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

  // ─── View state (owned by NatTableService) ───

  /** Central view state: controlled slices over the service-owned ones, before renderer gating. */
  private readonly userState = this.natTableService.state;
  public readonly hasSeededInitialState = this.natTableService.hasSeededState;
  /** Transient width seed for the column a pointer resize is about to drag. */
  public readonly resizeSeedSizing = signal<ColumnSizingState>({});

  // ─── Stable DOM id ───

  public readonly tableElementId = signal(`nat-table-${nextTableId++}`);

  // ─── ARIA element ids ───

  public readonly tableCaptionId = computed(() => `${this.tableElementId()}-caption`);
  public readonly tableSummaryId = computed(() => `${this.tableElementId()}-summary`);
  public readonly tableDescriptionId = computed(() => `${this.tableElementId()}-description`);
  public readonly tableKeyboardInstructionsId = computed(() => `${this.tableElementId()}-instructions`);

  // ─── Intl/locale ───

  private readonly tableIntlConfig = inject(NAT_TABLE_INTL);
  public readonly localeId = computed(() => this.locale() ?? NAT_EN_LOCALE_ID);
  private readonly tableIntl = computed(() => resolveNatTableIntl(this.tableIntlConfig, this.localeId()));
  public readonly resolvedAccessibilityText = computed(() =>
    mergeNatTableAccessibilityText(this.tableIntl().accessibilityText, this.accessibilityText())
  );

  // ─── Derived column state ───

  public readonly allLeafColumnIds = computed(() => getColumnDefLeafIds(this.columnDefs()));
  public readonly userColumnSizing = computed(() => getUserColumnSizing(this.columnDefs()));

  // ─── Sub-header grouping ───

  /** Active sub-header leaf column id, or null when disabled, unset, or not a leaf column. */
  public readonly resolvedSubHeaderColumnId = computed<string | null>(() => {
    const columnId = this.subHeaderColumn();

    if (!this.enableSubHeaders() || columnId === undefined || columnId === '') {
      return null;
    }

    return this.allLeafColumnIds().includes(columnId) ? columnId : null;
  });

  /**
   * Column defs handed to TanStack: when a sub-header value order is set, the
   * sub-header column carries the order-aware sorting function; otherwise the
   * consumer defs pass through by reference.
   */
  private readonly resolvedColumnDefs = computed<readonly ColumnDef<TData, unknown>[]>(() => {
    const columnId = this.resolvedSubHeaderColumnId();
    const order = this.subHeaderOrder();

    if (columnId === null || !order?.length) {
      return this.columnDefs();
    }

    return patchLeafColumnDefSorting(this.columnDefs(), columnId, createSubHeaderOrderSortingFn(order));
  });

  // User-facing order/pinning retain ids unknown to this renderer's columns, so
  // shared surface state survives a renderer swap (e.g. table <-> list with
  // different column sets). Only the TanStack-facing state below filters them.
  // All four keep their previous array while the ids are unchanged: they rerun
  // on every `state()` write (a sort, a selection toggle), and TanStack memoizes
  // each row's cells on these arrays by reference, so a fresh-but-equal array
  // makes every rendered row rebuild every cell and re-render its content.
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

  // ─── Merged state ───

  /**
   * The consumer's global filter, kept even while no search control is
   * registered. Only the effective `mergedState` gates it to `''`; reported
   * state carries this value so a two-way `[(query)]` binding never has its
   * controlled `globalFilter` overwritten.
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
   * Sorting handed to TanStack: the forced sub-header entry prepended to the
   * user-visible sorting. Deliberately kept out of `mergedState`, so aria-sort,
   * a11y snapshots, and `sortingChange` never see the forced entry.
   */
  private readonly tanstackSortingState = computed<SortingState>(() => {
    // Read the order so an order change produces a fresh sorting reference:
    // TanStack's sorted-row-model memo keys on the sorting state (not on
    // column-def sortingFn identity), so a changed order would otherwise keep
    // serving the stale sorted rows.
    this.subHeaderOrder();

    return prependForcedSortingEntry(this.mergedState().sorting, this.resolvedSubHeaderColumnId());
  });

  // ─── Resolved a11y text / status computeds ───

  public readonly resolvedDescription = computed(() => this.resolvedAccessibilityText().description ?? '');
  public readonly resolvedEmptyState = computed(() => this.resolvedAccessibilityText().emptyState ?? '');
  public readonly resolvedLoadingState = computed(() => this.resolvedAccessibilityText().loadingState ?? '');
  public readonly resolvedErrorState = computed(() => this.resolvedAccessibilityText().errorState ?? '');
  public readonly resolvedDataStatus = computed(() => normalizeDataStatus(this.dataStatus()));
  public readonly resolvedCaption = computed(() => this.caption()?.trim() ?? '');
  public readonly resolvedDirection = computed<'ltr' | 'rtl'>(() => this.direction() ?? this.directionality?.value ?? 'ltr');

  // ─── TanStack table instance ───

  /**
   * Options handed to TanStack. v9's `injectTable` forwards option changes from
   * an effect, where v8 applied them whenever the table was read, so this class
   * owns the sync instead: `syncTableOptions` is the one place that calls
   * `setOptions`, from state commits, the initial seed, and each renderer's
   * view effect. `injectTable` only reads the options to construct the table.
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
      // v9 registers the paginated row model once in the fixed feature set; a
      // table without pagination runs it in manual mode, which passes every row
      // through, instead of omitting the factory as v8 did.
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
   * Applies the current options to the table now instead of on the next effect
   * flush, so a read of `table.atoms.<slice>` right after a state change sees it.
   * Untracked, so calling it from an `effect` adds no dependencies, and a no-op
   * when the table already has this exact options object.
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

  // ─── Derived TanStack computeds ───

  public readonly headerGroups = computed(() => this.table.getHeaderGroups());
  public readonly bodyRows = computed(() => this.table.getRowModel().rows);
  /**
   * Body plan for the template. While a row-render strategy windows the body,
   * every row carries the track key of a reusable view slot: rows that stay
   * mounted keep their slot (the focused row included), and rows entering the
   * window take over the views of rows that left, so a scroll frame updates a
   * few row views in place instead of destroying and rebuilding them and every
   * cell inside. Without a strategy rows track by their own identity.
   */
  public readonly bodyRenderPlan = linkedSignal<NatTableBodyRenderPlan<TData>, NatTableBodyRenderPlan<TData>>({
    source: () => buildNatTableBodyRenderPlan(this.bodyRows(), this.rowRenderStrategy()),
    computation: (plan, previous) => (this.rowRenderStrategy() ? assignNatTableBodyPlanTrackKeys(plan, previous?.value) : plan)
  }).asReadonly();

  public readonly allLeafColumns = computed(() => this.table.getAllLeafColumns());
  public readonly hasResizableColumns = computed(() =>
    this.allLeafColumns().some((column) => isColumnResizable(column, this.resizingEnabled()))
  );

  public readonly hasReorderableColumns = computed(() =>
    someLeafColumnDef(this.columnDefs(), (column) => column.meta?.reorderable ?? this.enableReordering())
  );

  // Physical left-to-right render order: pinned zones follow their `columnPinning`
  // array order, which `getVisibleLeafColumns()` ignores (it stays in `columnOrder`).
  // The `<colgroup>` maps `<col>` widths to columns by position, so it must match the
  // header/body order or a reordered pinned column resizes its neighbor (issue #273).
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
   * Logical rows the grid represents: the strategy's remote total under remote
   * windowing, otherwise the loaded row model. Drives `aria-rowcount` and the
   * rows/empty body decision, so an empty loaded window inside a non-empty
   * remote extent still renders placeholder rows instead of the empty state.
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

  /**
   * Sub-header group segments keyed by the id of the page row that opens each
   * segment. Empty when no sub-header column is active or no data rows render.
   */
  public readonly subHeaderGroups = computed<ReadonlyMap<string, NatTableSubHeaderGroup<TData>>>(() => {
    const columnId = this.resolvedSubHeaderColumnId();

    // Remote windowing disables sub-headers: groups computed over a loaded
    // window would misstate the dataset, and their extra rows have no slot on
    // the remote fixed-height grid. The virtualize directive warns in dev.
    if (columnId === null || this.bodyState() !== NAT_TABLE_BODY_STATE.rows || this.remoteRowCount() !== null) {
      return new Map<string, NatTableSubHeaderGroup<TData>>();
    }

    return buildSubHeaderRowGroups(this.bodyRows(), this.table.getPrePaginatedRowModel().rows, columnId);
  });

  /** See `NatTableRowWindowHost.subHeaderRowOffsets`; empty when no sub-header renders. */
  public readonly subHeaderRowOffsets = computed(() => buildSubHeaderRowOffsets(this.bodyRows(), this.subHeaderGroups()));

  /**
   * `aria-rowcount`, counted from the logical row model because a windowed
   * body mounts a subset — and from the remote total under remote windowing,
   * because the loaded window is itself a subset of the represented dataset.
   */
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

    // Under remote windowing the represented dataset is the remote total, not
    // the loaded `data` array — summaries and announcements report it so a
    // reader is never told the loaded window is everything.
    return this.remoteRowCount() ?? this.totalRowCount();
  });

  public readonly renderedPageIndex = computed(() =>
    this.bodyState() === NAT_TABLE_BODY_STATE.rows ? this.mergedState().pagination.pageIndex : 0
  );

  public readonly renderedPageCount = computed(() => (this.bodyState() === NAT_TABLE_BODY_STATE.rows ? this.resolvedPageCount() : 1));

  // ─── DOM context (written by the component, read by services) ───

  /** Scrollable wrapper around the rendered `<table>`. Set by the component after render. */
  public readonly tableRegionRef = signal<ElementRef<HTMLElement> | undefined>(undefined);

  // ─── ARIA attribute computeds ───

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
   * Keyboard instructions for a list rendering with composite item navigation.
   * Item-phrased copy with no reorder/resize appendixes (a list has neither);
   * falls back to the grid `keyboardInstructions` when only that one is
   * overridden, mirroring the other `list*` accessibility entries.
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

  // ─── Header measurement signals (written by the header-measurement service) ───

  public readonly measuredHeaderWidths = signal<Record<string, number>>({});
  public readonly regionViewportWidth = signal<number>(0);

  // ─── Column width resolution ───

  /**
   * Fill layout with a measured region and either a resizable column or a
   * registered row-render strategy. The table then renders authoritative widths
   * (a colgroup under `table-layout: fixed`) that sum to the region, so resizing
   * a column is pixel-exact while the other columns flex to keep the table
   * filled — and a windowed body keeps its column widths when a different row
   * window mounts. This also gates `resolvedColumnWidths` and the resize
   * distribution, so the strategy branch widens more than the colgroup.
   */
  private readonly isFillFlexLayout = computed(
    () => !this.isFixedLayout() && (this.hasResizableColumns() || this.hasRowRenderStrategy()) && this.regionViewportWidth() > 0
  );

  /**
   * Authoritative widths drive the layout: explicit `fixed` sizing mode, fill
   * flex, or a registered row-render strategy — which needs the colgroup even
   * before the region has been measured. Renders the colgroup and switches the
   * table to `table-layout: fixed`.
   */
  public readonly usesAuthoritativeLayout = computed(
    () => this.isFixedLayout() || this.isFillFlexLayout() || this.hasRowRenderStrategy()
  );

  /**
   * Per-column widths used for sticky pinned offsets, the colgroup, and the keyboard
   * resize base.
   */
  public readonly resolvedColumnWidths = computed<Record<string, number>>(() => {
    const visibleColumns = this.visibleColumns();
    const columnSizing = this.mergedState().columnSizing;
    const clamp = (column: Column<TData, unknown>, width: number): number => this.clampColumnWidth(column, width);

    if (this.isFillFlexLayout()) {
      return computeFillFlexWidths(visibleColumns, columnSizing, {
        container: this.regionViewportWidth(),
        clamp,
        getBounds: (column) => this.getResizeBounds(column),
        getColumn: (columnId) => this.table.getColumn(columnId)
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

  // ─── Column render state ───

  // A getter can add or remove a size constraint without rebuilding the
  // column tree or changing the width. That also changes plain cell layout.
  public readonly columnRenderStates = linkedSignal<ColumnRenderInputs<TData>, Record<string, TableColumnRenderState>>({
    source: () => ({
      columns: this.table.getAllColumns(),
      widths: this.resolvedColumnWidths(),
      userColumnSizing: this.userColumnSizing(),
      state: this.mergedState()
    }),
    computation: ({ columns, widths, userColumnSizing, state }, previous) => {
      const visibleColumns = this.visibleColumns();
      const visibleColumnsById = new Map(visibleColumns.map((column) => [column.id, column] as const));
      const leftVisibleColumns = resolvePinnedZoneColumns(state.columnPinning.start, visibleColumnsById);
      const rightVisibleColumns = resolvePinnedZoneColumns(state.columnPinning.end, visibleColumnsById);
      const context: ColumnRenderStateContext<TData> = {
        widths,
        state,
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
          previous.source.state.columnSizing[id] === state.columnSizing[id] &&
          previous.source.widths[id] === widths[id];

        result[id] = buildColumnRenderState(column, context, reuse ? previous.value[id] : undefined);
      }

      return result;
    }
  }).asReadonly();

  // ─── Render cycle tracking ───

  public readonly renderCycleToken = signal(0);
  public readonly renderCycleStartedAt = signal(0);

  // ─── Resize state (no DOM) ───

  /**
   * Commit info from the in-progress pointer/touch resize drag, used by the
   * resize directive for announcing the final width on drag end.
   */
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
   * Viewport cap on a column's resize, or `null` when no cap applies (the column may grow to
   * its own maxSize and scroll). Fixed layout caps only pinned columns (see getPinnedFixedFitMax);
   * fill/flex caps every column so the table fills the region without overflowing (getFillFitMax).
   */
  private getViewportFitMax(column: Column<TData, unknown>, region: number): number | null {
    if (region <= 0) return null;

    if (this.isFixedLayout()) {
      return column.getIsPinned() !== false ? this.getPinnedFixedFitMax(column, region) : null;
    }

    return this.getFillFitMax(column, region);
  }

  /**
   * Largest width a pinned column may take in fixed layout while all pinned columns still fit
   * within the viewport AND leave a scrollable strip for the non-pinned columns. Never below the
   * column's current width, so an already-overflowing pin set doesn't force a shrink.
   *
   * A pinned column is sticky: growing it past the viewport pushes the following pinned columns'
   * sticky offsets beyond the viewport edge (an empty band opens on the left). And if the pinned
   * columns cover the entire viewport, the sticky cells hide the non-pinned columns for good —
   * no amount of scrolling can reveal them. So reserve room for the widest non-pinned column (up
   * to half the viewport) so it can be scrolled fully into view. Non-pinned columns themselves
   * keep growing and scrolling freely — fixed mode's intended overflow.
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
   * Largest width a column may take in fill/flex layout: the viewport minus what the other
   * columns can yield (their minimums when unsized in fill flex, otherwise their current
   * widths), so the table fills the region without overflowing. Never below the column's
   * current width.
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

  /**
   * Seed an auto-sized column's `columnSizing` entry with its real rendered
   * width before a pointer resize begins.
   */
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

  /**
   * Resize `column` by one keyboard step. Returns the new width for
   * announcement by the caller, or null if no change occurred.
   */
  public resizeColumnFromKey(
    event: KeyboardEvent,
    column: Column<TData, unknown>
  ): { readonly width: number; readonly changed: boolean } | null {
    if (!isColumnResizable(column, this.resizingEnabled())) return null;

    const { min, max } = this.getResizeFitBounds(column);
    const current = this.getColumnEffectiveWidth(column);
    const clamped = computeKeyboardResizeWidth({
      key: event.key,
      current,
      min,
      max,
      isRtl: this.resolvedDirection() === 'rtl'
    });

    if (clamped === null) {
      return null;
    }

    event.preventDefault();
    event.stopPropagation();

    if (clamped === current) {
      return { width: current, changed: false };
    }

    this.updateState({
      columnSizing: (currentSizing) => ({ ...currentSizing, [column.id]: clamped })
    });

    return { width: clamped, changed: true };
  }

  /**
   * Commit a column-sizing change from TanStack's pointer/touch resize handler.
   */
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

  // ─── Reorder state (no DOM) ───

  public canMoveColumn(columnId: string, direction: NatTableColumnMoveDirection): boolean {
    return this.canMoveColumnByDelta(columnId, direction === 'left' ? -1 : 1);
  }

  public moveColumn(columnId: string, direction: NatTableColumnMoveDirection): NatTableColumnReorderResult | null {
    return this.moveColumnByDelta(columnId, direction === 'left' ? -1 : 1);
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

    // `zone` narrows to 'left' | 'right' here because the center branch above returns;
    // TanStack v9 stores those zones under the logical `start`/`end` keys.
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

  public isDropIndexWithinZone(rowColumnIds: readonly string[], zone: ColumnReorderZone, currentIndex: number): boolean {
    const zoneIndices = rowColumnIds.reduce<number[]>((indices, columnId, index) => {
      if (this.getColumnZoneById(columnId) === zone) {
        indices.push(index);
      }

      return indices;
    }, []);

    if (!zoneIndices.length) {
      return false;
    }

    return currentIndex >= zoneIndices[0] && currentIndex <= zoneIndices[zoneIndices.length - 1];
  }

  public getColumnZoneById(columnId: string): ColumnReorderZone | null {
    const column = this.table.getColumn(columnId);

    return column ? getColumnZone(column) : null;
  }

  public getVisibleZoneColumnIds(zone: ColumnReorderZone): string[] {
    // visibleColumns() is pin-aware (left/center/right zone getters); TanStack's
    // getVisibleLeafColumns() orders pinned columns by columnOrder, not by the
    // columnPinning arrays, so after a pinned reorder it reports the stale order
    // and the next reorder in that zone is wrongly rejected as a no-op.
    return this.visibleColumns()
      .filter((column) => getColumnZone(column) === zone)
      .map((column) => column.id);
  }

  // ─── State management ───

  /**
   * Seeds the surface state on the first renderer to mount and reports the
   * seeded state once. A renderer mounting later (a table/list swap) finds the
   * service already seeded and keeps the current state.
   */
  public seedInitialState(): void {
    this.natTableService.seedState(() => this.getReportedState());
    // Apply the seeded state to TanStack now, as a state commit does.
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
   * Commits a sorting change from TanStack. The functional updater runs
   * against the TanStack-facing sorting (forced sub-header entry included);
   * the forced entry is then stripped so user-visible state stays clean.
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
    // The one tracked read: the seed replaces a write made before it, so an effect that wrote
    // too early runs once more after the seed. The flag flips only once, so this cannot loop.
    this.hasSeededInitialState();
    // Untracked: a write made from an effect must not make that effect depend on the state it writes. It would
    // run again on its own commit, before the host view can bind an accepted value, and never settle.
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

      // Slices this change did not touch stay as stored, not as this renderer's read-time view
      // (expanded column order, selection trimmed to its selection mode): another renderer
      // sharing the service, or a later `[columns]` change, still sees the raw value. The
      // service also reports only the touched slices as changed.
      this.natTableService.commitState(nextState, keepUntouchedSlices(nextState, this.userState(), updaters), updaters);
      // v9 forwards option changes from an effect; without this the next read of
      // `table.atoms.<slice>` (a companion control, a TanStack handler) still sees
      // the old state, and controls that correct it write again and can loop.
      this.flushTableOptions();
    });
  }

  // ─── Template state contexts ───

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

  /** Template context for a rendered sub-header row. */
  public getSubHeaderTemplateContext(group: NatTableSubHeaderGroup<TData>): NatTableSubHeaderTemplateContext<TData> {
    return {
      $implicit: group.value,
      value: group.value,
      rowCountValue: group.rowCountValue,
      row: group.row,
      table: this.table
    };
  }

  /**
   * Template context for a projected `natTableCell` template. Cached per cell
   * so an unchanged cell hands the outlet the same object on every pass.
   */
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

  /**
   * Template context for a projected `natListItem` template. Cached per row so
   * an unchanged item hands the outlet the same object on every pass.
   */
  public getListItemTemplateContext(
    row: Row<TData>,
    rowIndex: number,
    visibleColumnIds: readonly string[]
  ): NatListItemTemplateContext<TData> {
    const selected = row.getIsSelected();
    const cached = this.listItemTemplateContexts.get(row);

    if (cached?.rowIndex === rowIndex && cached.selected === selected && cached.visibleColumnIds === visibleColumnIds) {
      return cached;
    }

    const context: NatListItemTemplateContext<TData> = {
      $implicit: row.original,
      row,
      rowIndex,
      selected,
      visibleColumnIds,
      table: this.table
    };

    this.listItemTemplateContexts.set(row, context);

    return context;
  }

  /** Template context for one placeholder cell of an unfetched logical row slot. */
  public getRowPlaceholderTemplateContext(
    logicalIndex: number,
    column: Column<TData, unknown>
  ): NatTableRowPlaceholderTemplateContext<TData> {
    return {
      $implicit: logicalIndex,
      logicalIndex,
      column,
      table: this.table
    };
  }

  /** Screen-reader text rendered inside a placeholder row for an unfetched logical slot. */
  public getRowPlaceholderAnnouncement(logicalIndex: number): string {
    const formatter = this.resolvedAccessibilityText().placeholderRow;

    if (!formatter) {
      return '';
    }

    const totalRowsValue = this.logicalRowCount();

    return formatter({
      positionValue: logicalIndex + 1,
      positionText: this.formatAccessibilityNumber(logicalIndex + 1),
      totalRowsValue,
      totalRowsText: this.formatAccessibilityNumber(totalRowsValue)
    });
  }

  /** Screen-reader announcement text for a sub-header row, phrased per renderer. */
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

  // ─── Private helpers ───

  private resolveRowId(row: TData, index: number, parent?: Row<TData>): string {
    const getRowIdFn = this.getRowId();

    return getRowIdFn ? getRowIdFn(row, index, parent) : resolveDefaultRowId(row, index, parent);
  }

  // ─── Lifecycle effects (seed + render cycle) ───

  /**
   * Applies the table options in the renderer's own change-detection pass.
   * Register it after the renderer's input-bridging and seed effects, which
   * write the state the options are built from, and before any effect that
   * reads the table, so those reads and the first render see current options.
   */
  public registerOptionsSyncEffect(): void {
    effect(() => {
      this.tableOptions();
      this.flushTableOptions();
    });
  }

  /**
   * Moves to the last page when client-side rows no longer reach the current
   * one, for example after the app deletes rows or filters them itself. Must be
   * called in the injection context, after `registerOptionsSyncEffect`.
   */
  public registerPageRangeEffect(): void {
    // A computed, so a consumer that keeps its own out-of-range page gets one proposal, not one per write.
    const correctedPageIndex = computed(() => {
      if (this.manualPagination() || !this.enablePagination() || this.resolvedDataStatus() !== NAT_TABLE_DATA_STATUS.success) {
        return null;
      }

      // Without data the page is kept, so rows that load late, or reload, open on it.
      if (this.table.getCoreRowModel().rows.length === 0) {
        return null;
      }

      const lastPageIndex = Math.max(0, this.table.getPageCount() - 1);

      return this.mergedState().pagination.pageIndex > lastPageIndex ? lastPageIndex : null;
    });

    effect(() => {
      const pageIndex = correctedPageIndex();

      if (pageIndex !== null && this.hasSeededInitialState()) {
        this.updateState({ pagination: (current) => ({ ...current, pageIndex }) });
      }
    });
  }

  /**
   * Seeds the surface state once `initialState` is available. Must be called
   * in the injection context (constructor or field initializer).
   */
  public registerSeedEffect(): void {
    effect(() => {
      if (this.hasSeededInitialState()) {
        return;
      }

      this.seedInitialState();
    });
  }

  /**
   * Dev-mode warning for projected cell templates whose id matches no column.
   * Must be called in the injection context. Runs after render because a plain
   * `effect` runs before Angular sets the inputs of templates inside `@if` and
   * `@for`, and reading a bound column id that early throws NG0950.
   */
  public registerCellTemplateValidationEffect(columnIds: () => Iterable<string>): void {
    afterRenderEffect({
      read: () => {
        if (isDevMode()) {
          this.warnUnknownCellTemplateIds(columnIds());
        }
      }
    });
  }

  /** Dev-mode warning, once per id, for projected cell templates whose id matches no column. */
  private warnUnknownCellTemplateIds(columnIds: Iterable<string>): void {
    const leafColumns = this.table.getAllLeafColumns();

    // Columns that arrive later (async, feature-flagged) are not a mismatch yet.
    if (leafColumns.length === 0) {
      return;
    }

    for (const columnId of columnIds) {
      // Not `table.getColumn()`: TanStack logs its own error for an unknown id.
      if (this.warnedCellTemplateIds.has(columnId) || leafColumns.some((column) => column.id === columnId)) {
        continue;
      }

      this.warnedCellTemplateIds.add(columnId);
      console.warn(
        `[ng-advanced-table] natTableCell="${columnId}" matches no column id, so the template is never rendered. ` +
          `Use the column's id, or its accessorKey when no id is set (dots become underscores: 'owner.name' is 'owner_name').`
      );
    }
  }

  /**
   * Dev-mode warnings for sub-header misconfiguration. Must be called in the
   * injection context (constructor or field initializer).
   */
  public registerSubHeaderValidationEffect(): void {
    effect(() => {
      // A disabled renderer deliberately ignores the config — no warnings.
      if (!isDevMode() || !this.enableSubHeaders()) {
        return;
      }

      const columnId = this.subHeaderColumn();
      const hasColumnKey = columnId !== undefined && columnId !== '';
      const leafColumnIds = this.allLeafColumnIds();

      if (hasColumnKey && leafColumnIds.length > 0 && !leafColumnIds.includes(columnId)) {
        console.warn(`[ng-advanced-table] subHeaderColumn "${columnId}" does not match any leaf column id; sub-headers are disabled.`);
      }

      if (!hasColumnKey && this.subHeaderOrder() !== undefined) {
        console.warn('[ng-advanced-table] subHeaderOrder is set but subHeaderColumn is not; the order has no effect.');
      }
    });
  }

  /**
   * Dev-mode warning for a `[locale]` id that no provider registered. Every
   * dictionary except English is opt-in, so an unregistered id is otherwise a
   * silent fall back to English copy. Warns once per id per application, since
   * every table on the page resolves the same registry. Must be called in the
   * injection context.
   */
  public registerLocaleValidationEffect(): void {
    effect(() => {
      if (!isDevMode()) {
        return;
      }

      const localeId = this.localeId();

      if (localeId === NAT_EN_LOCALE_ID || matchNatTableLocaleId(this.tableIntlConfig.locales, localeId) !== null) {
        return;
      }

      if (!this.localeWarnings.claim(localeId)) {
        return;
      }

      console.warn(
        `[ng-advanced-table] locale "${localeId}" has no dictionary registered with provideNatTableLocales(), so table ` +
          `copy falls back to English. Register one — the built-in dictionaries are exported from ng-advanced-table/locale ` +
          `— or register {} to keep English copy with this locale's number formatting. Companion controls and ` +
          `render-metrics copy is registered separately and falls back to English without warning.`
      );
    });
  }

  /**
   * Drives row-render event timing. A cycle is one row-model rebuild; a moved
   * row window restamps the clock without opening one, because the rows that
   * stayed mounted did not re-render — re-timing them would report afterRender
   * latency as render cost.
   */
  public registerRenderCycleEffect(): void {
    let previousRows: readonly Row<TData>[] | null = null;

    effect(() => {
      if (!this.emitRowRenderEvents()) {
        previousRows = null;
        this.renderCycleToken.set(0);
        this.renderCycleStartedAt.set(0);

        return;
      }

      const rows = this.bodyRows();

      // Tracked, not read: a moved window hands out a new plan object and
      // restamps the clock below.
      this.bodyRenderPlan();

      this.renderCycleStartedAt.set(performance.now());

      if (rows !== previousRows) {
        previousRows = rows;
        this.renderCycleToken.update((token) => token + 1);
      }
    });
  }
}
