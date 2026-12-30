/* eslint-disable max-lines -- table component: presentational template consumer + input bridging. A11y, resize, reorder, and header measurement logic live in injectable services. */
import type { CdkDragDrop } from '@angular/cdk/drag-drop';
import { CdkDrag, CdkDropList } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import type { ElementRef, TemplateRef } from '@angular/core';
import {
  Component,
  DestroyRef,
  booleanAttribute,
  computed,
  contentChild,
  contentChildren,
  effect,
  inject,
  input,
  output,
  viewChild
} from '@angular/core';

import type { RowData, Updater } from '@tanstack/angular-table';
import { FlexRender } from '@tanstack/angular-table';

import { NatTableClosedPopupExit } from '../cell-interaction/closed-popup-exit.service';
import { NatTableMousePress } from '../cell-interaction/mouse-press.service';
import { NatTableCellControlManager } from '../cell-interaction/table-cell-control-manager.service';
import { handleCellInteractionKeydown } from '../cell-interaction/utils/cell-interaction.util';
import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { TableColumnRenderState } from '../common/column-render.type';
import type { NatTableRowPlaceholderTemplateContext } from '../common/row-placeholder.type';
import type { NatTableRowRenderedEvent } from '../common/row-render.type';
import { NAT_TABLE_ROW_WINDOW_HOST } from '../common/row-window-host.type';
import type { NatTableColumnWindowHost, NatTableRowWindowHost } from '../common/row-window-host.type';
import type { NatTableRowActivateEvent, NatTableRowIdGetter } from '../common/row.type';
import type { NatTableSubHeaderGroup, NatTableSubHeaderTemplateContext } from '../common/sub-header.type';
import type { Cell, Column, ColumnDef, FilterFn, Header, HeaderGroup, Row } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NAT_TABLE_BODY_STATE, NAT_TABLE_DATA_STATUS } from '../common/table-status.const';
import type {
  NatTableDataStatus,
  NatTableEmptyTemplateContext,
  NatTableErrorTemplateContext,
  NatTableLoadingTemplateContext
} from '../common/table-status.type';
import type { NatTableUiController } from '../common/ui-controller.type';
import { NatTableA11yService } from '../domain-logic/table-a11y.service';
import { NatTableCellErrors } from '../domain-logic/table-cell-errors.service';
import { NatTableHeaderMeasurementService } from '../domain-logic/table-header-measurement.service';
import { NatTableRowRenderStrategyRegistry } from '../domain-logic/table-row-render-strategy.service';
import { connectInputs } from '../domain-logic/table-state-inputs';
import { registerStateWarnings } from '../domain-logic/table-state-warnings';
import { NatTableService } from '../domain-logic/table.service';
import { NatTableState } from '../domain-logic/table.state';
import { isSpaceShortcutKey } from '../hotkey-a11y/utils/shortcut-parsing.util';
import { NatTableReorderService } from '../reorder/table-reorder.service';
import { NatTableResizeService } from '../resize/table-resize.service';
import { getHeaderColumns } from '../resize/utils/column-resize.util';
import { createBodyColumns, createRowPlan, isSameRowPlan } from '../static-table/row-plan.util';
import { NatStaticBody, NatStaticCells, NatStaticTemplate } from '../static-table/static-body.component';
import { NatStaticContent } from '../static-table/static-content.directive';
import { NatStaticCell, NatStaticRowCells } from '../static-table/static-row-cells.directive';
import { injectRowKind } from '../static-table/static-row-kind.util';
import { NatStaticRow } from '../static-table/static-row.directive';
import { NatMovedFocus } from '../ui/moved-focus.directive';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import {
  NatTableBodyCellLayout,
  NatTableHeaderCellLayout,
  NatTablePxHeight,
  NatTableResizeGuide,
  NatTableWidth
} from '../ui/table-layout.directive';
import { NatTableRowPlaceholderTemplate } from '../ui/table-row-placeholder-template.directive';
import { NatTableEmptyTemplate, NatTableErrorTemplate, NatTableLoadingTemplate } from '../ui/table-status-templates.directive';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';
import { indexCellTemplates } from '../utils/cell-template.util';
import { getAriaColIndex, getHeaderRowColumnIds, shouldHidePrimitiveHeaderLabel } from '../utils/column-label.util';
import {
  canResizeColumn,
  isResizeKey,
  originatesFromInteractiveDescendant,
  scrollCellIntoUnobscuredView
} from '../utils/interaction.util';
import { requireNatTableService } from '../utils/table-service.util';
import { NatGridCellContent } from './grid-cell-content.directive';
import { NatGridFocus } from './grid-focus.directive';
import { createRowWindowHost } from './grid-row-window-host';
import { NatGridScroll } from './grid-scroll.directive';
import { RenderCycle, createBodyItems, createBodyRenderPlan, createGridRows, getGridItemId } from './table-body-plan';

type NatGridField<TData extends RowData> = {
  readonly id: string;
  readonly testId: string;
  readonly state: TableColumnRenderState;
  readonly template: TemplateRef<NatTableCellTemplateContext<TData>> | undefined;
  readonly plain: boolean;
  readonly cell: ColumnDef<TData>['cell'];
  readonly renderer: ColumnDef<TData>['cell'];
};

/**
 * Signals-first Angular table built on TanStack Table. Renders the table structure only: optional
 * controls, header actions and themed surfaces live in companion packages.
 */
@Component({
  selector: 'nat-grid',
  exportAs: 'natGrid',
  imports: [
    NgTemplateOutlet,
    CdkDropList,
    CdkDrag,
    FlexRender,
    NatGridCellContent,
    NatGridFocus,
    NatGridScroll,
    NatStaticBody,
    NatStaticCell,
    NatStaticCells,
    NatStaticContent,
    NatStaticRow,
    NatStaticRowCells,
    NatStaticTemplate,
    NatMovedFocus,
    NatTableHeaderCellLayout,
    NatTableBodyCellLayout,
    NatTablePxHeight,
    NatTableResizeGuide,
    NatTableWidth
  ],
  providers: [
    NatTableRowRenderStrategyRegistry,
    NatTableState,
    { provide: NAT_TABLE_ROW_WINDOW_HOST, useFactory: createRowWindowHost },
    NatTableA11yService,
    NatTableCellErrors,
    NatTableResizeService,
    NatTableReorderService,
    NatTableHeaderMeasurementService,
    NatTableCellControlManager,
    NatTableClosedPopupExit,
    NatTableMousePress
  ],
  templateUrl: './table.html',
  styleUrls: ['../ui/table-base.css', './grid.css']
})
export class NatGrid<TData extends RowData = RowData> implements NatTableUiController<TData> {
  public readonly data = input.required<readonly TData[]>();
  public readonly columns = input.required<readonly ColumnDef<TData, unknown>[]>();
  /** Accessible name announced for the grid when no visible caption is rendered. */
  public readonly accessibleName = input<string | undefined>(undefined);
  /** Visible table caption. When present, it provides the grid's accessible name. */
  public readonly caption = input<string | undefined>(undefined);
  /** Data lifecycle status. The table renders state rows; consumers still own loading, retry, and error handling. */
  public readonly dataStatus = input<NatTableDataStatus>(NAT_TABLE_DATA_STATUS.success);
  /** Optional error payload passed through to `natTableError` templates. */
  public readonly error = input<unknown>(null);
  /** Enables row selection (`aria-selected`, selection state, companion checkbox column). */
  public readonly enableRowSelection = input(false, { transform: booleanAttribute });
  /** Selection cardinality when enabled: `'multiple'` (default) or `'single'`. */
  public readonly selectionMode = input<'single' | 'multiple'>('multiple');
  public readonly globalFilterFn = input<FilterFn<TData>>();
  /** Optional row id resolver. Defaults to a string/number `row.id`, then a namespaced positional fallback. */
  public readonly getRowId = input<NatTableRowIdGetter<TData>>();
  /** Emits one `rowRendered` event per body row per cycle. Off by default. */
  public readonly emitRowRenderEvents = input(false, { transform: booleanAttribute });
  /**
   * Leaf column id whose value groups rows under rendered sub-header rows.
   * The table always sorts by this column first (hidden from sort UI and
   * emitted state); user sorting applies within groups. Unset or unknown ids
   * disable the feature.
   */
  public readonly subHeaderColumn = input<string | undefined>(undefined);
  /**
   * Optional explicit sub-header group order (e.g. `['active', 'archived']`).
   * Unlisted values sort after listed ones in natural ascending order.
   * Requires `subHeaderColumn`.
   */
  public readonly subHeaderOrder = input<readonly unknown[] | undefined>(undefined);
  /**
   * On by default. Set to `false` to ignore `subHeaderColumn`/`subHeaderOrder` on this table only, for
   * example when the same bound config drives another renderer that should keep its groups.
   */
  public readonly enableSubHeaders = input(true, { transform: booleanAttribute });

  /**
   * `'colspan'` (default) renders one cell spanning the row. `'cells'` renders a cell per column,
   * because a colspan cell cannot be pinned: pinned offsets and backgrounds would stop at every
   * group row.
   */
  public readonly subHeaderLayout = input<'colspan' | 'cells'>('colspan');

  /** Emits per-row paint timings when `emitRowRenderEvents` is enabled. */
  public readonly rowRendered = output<NatTableRowRenderedEvent>();
  /** Emits on row click or Enter/Space unless the event started on an interactive descendant. */
  public readonly rowActivate = output<NatTableRowActivateEvent<TData>>();

  private readonly natTableService = requireNatTableService(
    inject<NatTableService<TData>>(NatTableService, { optional: true }),
    'nat-grid'
  );

  private readonly state = inject<NatTableState<TData>>(NatTableState);
  private readonly a11yService = inject<NatTableA11yService<TData>>(NatTableA11yService);
  protected readonly cellErrors = inject(NatTableCellErrors);
  private readonly resizeService = inject<NatTableResizeService<TData>>(NatTableResizeService);
  private readonly reorderService = inject<NatTableReorderService<TData>>(NatTableReorderService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly mousePress = inject(NatTableMousePress);

  /** Public: NatTableUiController consumers (surface `[for]="grid"`) need these. */
  public readonly enablePagination = this.state.enablePagination;
  public readonly enableGlobalFilter = this.state.enableGlobalFilter;
  public readonly table = this.state.table;

  public flushTableOptions(): void {
    this.state.flushTableOptions();
  }

  public readonly tableElementId = this.state.tableElementId;
  public readonly tableScrollContainer = computed(() => this.tableRegionRef()?.nativeElement ?? null);
  public readonly localeId = this.state.localeId;

  protected readonly headerGroups = this.state.headerGroups;
  protected readonly bodyRows = this.state.bodyRows;
  protected readonly bodyRenderPlan = createBodyRenderPlan(this.state);
  protected readonly bodyItems = createBodyItems(this.state, this.bodyRenderPlan);
  protected readonly gridRows = createGridRows(this.state, this.bodyItems, this.bodyRenderPlan);
  protected readonly headerRowCount = this.state.headerRowCount;
  protected readonly gridRowCount = this.state.gridRowCount;
  protected readonly visibleColumns = this.state.visibleColumns;
  protected readonly bodyState = this.state.bodyState;
  protected readonly resolvedDataStatus = this.state.resolvedDataStatus;
  protected readonly resolvedCaption = this.state.resolvedCaption;
  protected readonly resolvedDirection = this.state.resolvedDirection;
  protected readonly stickyHeader = this.state.stickyHeader;
  protected readonly usesAuthoritativeLayout = this.state.usesAuthoritativeLayout;
  protected readonly tableClassMap = this.state.tableClassMap;
  protected readonly isVirtualized = this.state.hasRowRenderStrategy;
  protected readonly widthVariables = this.state.widthVariables;
  protected readonly layoutWidths = this.state.layoutWidths;
  protected readonly layoutTableWidth = this.state.layoutTableWidth;
  /** Unused here, like `resolvedColumnWidths`. A class that extends the grid can read both. */
  protected readonly fixedLayoutTableWidth = this.state.fixedLayoutTableWidth;
  protected readonly resolvedColumnWidths = this.state.resolvedColumnWidths;
  protected readonly columnRenderStates = this.state.columnRenderStates;
  protected readonly visibleColumnCount = this.state.visibleColumnCount;
  protected readonly emptyStateColSpan = this.state.emptyStateColSpan;
  protected readonly tableAriaBusy = this.state.tableAriaBusy;
  private readonly renderCycle = new RenderCycle<TData>();
  protected readonly renderCycleToken = this.renderCycle.token;
  protected readonly renderCycleStartedAt = this.renderCycle.startedAt;
  protected readonly resolvedDescription = this.state.resolvedDescription;
  protected readonly resolvedEmptyState = this.state.resolvedEmptyState;
  protected readonly resolvedLoadingState = this.state.resolvedLoadingState;
  protected readonly resolvedErrorState = this.state.resolvedErrorState;

  protected readonly tableCaptionId = this.state.tableCaptionId;
  protected readonly tableSummaryId = this.state.tableSummaryId;
  protected readonly tableDescriptionId = this.state.tableDescriptionId;
  protected readonly tableKeyboardInstructionsId = this.state.tableKeyboardInstructionsId;
  protected readonly tableAriaLabel = this.state.tableAriaLabel;
  protected readonly tableAriaLabelledBy = this.state.tableAriaLabelledBy;

  protected readonly resolvedKeyboardInstructions = computed(() => {
    const text = this.state.resolvedAccessibilityText();
    const instructions = (text.keyboardInstructions ?? '').trim();
    const reorderInstructions = text.reorderKeyboardInstructions?.trim() ?? '';
    const resizeInstructions = text.resizeKeyboardInstructions?.trim() ?? '';
    const parts = [instructions];

    if (this.reorderService.hasReorderableColumns()) {
      parts.push(reorderInstructions);
    }

    if (this.state.hasResizableColumns()) {
      parts.push(resizeInstructions);
    }

    return parts.filter((value) => !!value).join(' ');
  });

  protected readonly ariaDescribedBy = computed(() => {
    const ids: string[] = [];

    if (this.tableSummary().trim()) {
      ids.push(this.tableSummaryId());
    }

    if (this.resolvedDescription().trim()) {
      ids.push(this.tableDescriptionId());
    }

    if (this.resolvedKeyboardInstructions().trim()) {
      ids.push(this.tableKeyboardInstructionsId());
    }

    return ids.length ? ids.join(' ') : null;
  });

  private readonly loadingTemplate = contentChild(NatTableLoadingTemplate);
  private readonly emptyTemplate = contentChild(NatTableEmptyTemplate);
  private readonly errorTemplate = contentChild(NatTableErrorTemplate);
  private readonly subHeaderTemplate = contentChild(NatTableSubHeaderTemplate);
  private readonly cellTemplateDirectives = contentChildren(NatTableCellTemplate);
  private readonly rowPlaceholderTemplate = contentChild(NatTableRowPlaceholderTemplate);

  protected readonly loadingTemplateRef = computed(
    () => (this.loadingTemplate()?.templateRef ?? null) as TemplateRef<NatTableLoadingTemplateContext<TData>> | null
  );

  protected readonly emptyTemplateRef = computed(
    () => (this.emptyTemplate()?.templateRef ?? null) as TemplateRef<NatTableEmptyTemplateContext<TData>> | null
  );

  protected readonly errorTemplateRef = computed(
    () => (this.errorTemplate()?.templateRef ?? null) as TemplateRef<NatTableErrorTemplateContext<TData>> | null
  );

  protected readonly subHeaderTemplateRef = computed(
    () => (this.subHeaderTemplate()?.templateRef ?? null) as TemplateRef<NatTableSubHeaderTemplateContext<TData>> | null
  );

  protected readonly rowPlaceholderTemplateRef = computed(
    () => (this.rowPlaceholderTemplate()?.templateRef ?? null) as TemplateRef<NatTableRowPlaceholderTemplateContext<TData>> | null
  );

  /** Unused here. A class that extends the grid can read it. */
  protected readonly subHeaderGroups = this.state.subHeaderGroups;
  protected readonly subHeaderRowOffsets = this.state.subHeaderRowOffsets;

  /** A column without a template renders its column definition. */
  protected readonly cellTemplates = computed(() =>
    indexCellTemplates<NatTableCellTemplateContext<TData>>(this.cellTemplateDirectives())
  );

  private readonly rowKind = injectRowKind<TData>(
    () => ({
      columns: this.state.allLeafColumns(),
      called: this.visibleColumns().filter(({ id }) => !this.cellTemplates().has(id)),
      // The body can have nothing but placeholders.
      shown: this.bodyState() === NAT_TABLE_BODY_STATE.rows && this.bodyRows().length > 0
    }),
    // Rows on the page come first: what their callbacks return is kept until the row draws it.
    () => {
      const shown = this.gridRows().flatMap(({ row }) => row ?? []);

      return shown.length ? shown : this.bodyRows();
    }
  );

  protected readonly hasComponentRows = computed(() => this.rowKind().components);

  protected readonly bodyColumns = computed(() =>
    createBodyColumns({
      columns: this.visibleColumns(),
      templates: this.cellTemplates(),
      states: this.columnRenderStates(),
      hasColgroup: this.usesAuthoritativeLayout(),
      texts: this.rowKind().texts
    })
  );

  private readonly columnWindow = (inject(NAT_TABLE_ROW_WINDOW_HOST) as NatTableColumnWindowHost & NatTableRowWindowHost).columnWindow;
  protected readonly drawnColumns = computed(() => this.columnWindow()(this.bodyColumns()));

  protected readonly rowPlan = computed(
    () => createRowPlan(this.drawnColumns(), { components: this.hasComponentRows(), locale: this.state.localeId() }),
    { equal: isSameRowPlan }
  );

  /** The table itself only reads part of it. The rest is for a class that extends the grid. */
  protected readonly bodyFields = computed<readonly NatGridField<TData>[]>(() =>
    this.bodyColumns().map(({ id, testId, state, template, plain, column: { columnDef } }) => ({
      id,
      testId,
      state,
      template,
      plain,
      cell: columnDef.cell,
      renderer: columnDef.cell
    }))
  );

  /** Unlike a new width or sort indicator, a change here can replace the content of every row. */
  protected readonly cellContent = computed(
    () => this.bodyFields().flatMap(({ id, state, template, plain, cell }) => [id, state.rowHeader, template, plain, cell]),
    { equal: (a: readonly unknown[], b) => a.length === b.length && a.every((value, index) => value === b[index]) }
  );

  /** Reads the column definitions so that the check re-runs when they change. */
  private readonly knownCellTemplateIds = computed(() => {
    this.columns();

    return [...this.cellTemplates().keys()];
  });

  protected getCellTemplateContext(cell: Cell<TData, unknown>, rowIndex: number): NatTableCellTemplateContext<TData> {
    return this.state.getCellTemplateContext(cell, rowIndex, 'table');
  }

  /** `null` for a cell whose accessor throws, which leaves the cell blank. */
  protected readTemplateContext(cell: Cell<TData, unknown>, rowIndex: number): NatTableCellTemplateContext<TData> | null {
    try {
      return this.getCellTemplateContext(cell, rowIndex);
    } catch (error) {
      this.cellErrors.report(cell.row, cell.column.id, error);

      return null;
    }
  }

  protected getSubHeaderContext(group: NatTableSubHeaderGroup<TData>): NatTableSubHeaderTemplateContext<TData> {
    return this.state.getSubHeaderTemplateContext(group);
  }

  protected getSubHeaderAriaText(group: NatTableSubHeaderGroup<TData>): string {
    return this.state.getSubHeaderAnnouncement(group, 'table');
  }

  protected getRowPlaceholderContext(
    logicalIndex: number,
    column: Column<TData, unknown>
  ): NatTableRowPlaceholderTemplateContext<TData> {
    return { $implicit: logicalIndex, logicalIndex, column, table: this.table };
  }

  protected getRowPlaceholderAriaText(logicalIndex: number): string {
    const formatter = this.state.resolvedAccessibilityText().placeholderRow;

    if (!formatter) return '';

    const totalRowsValue = this.state.logicalRowCount();

    return formatter({
      positionValue: logicalIndex + 1,
      positionText: this.state.formatAccessibilityNumber(logicalIndex + 1),
      totalRowsValue,
      totalRowsText: this.state.formatAccessibilityNumber(totalRowsValue)
    });
  }

  protected readonly bodyRowTrackId = getGridItemId<TData>;

  protected readonly loadingTemplateContext = computed<NatTableLoadingTemplateContext<TData>>(() => ({
    ...this.state.getStateTemplateBaseContext(),
    $implicit: NAT_TABLE_BODY_STATE.loading,
    status: NAT_TABLE_BODY_STATE.loading
  }));

  protected readonly emptyTemplateContext = computed<NatTableEmptyTemplateContext<TData>>(() => ({
    ...this.state.getStateTemplateBaseContext(),
    $implicit: NAT_TABLE_BODY_STATE.empty,
    status: NAT_TABLE_BODY_STATE.empty
  }));

  protected readonly errorTemplateContext = computed<NatTableErrorTemplateContext<TData>>(() => {
    const error = this.error();

    return {
      ...this.state.getStateTemplateBaseContext(),
      $implicit: error,
      status: NAT_TABLE_BODY_STATE.error,
      error
    };
  });

  protected readonly tableSummary = this.a11yService.tableSummary;
  protected readonly liveMessage = this.a11yService.liveMessage;

  protected readonly columnResizeGuide = this.resizeService.columnResizeGuide;
  protected readonly isColumnResizing = this.resizeService.isColumnResizing;

  private readonly tableRegionRef = viewChild<ElementRef<HTMLElement>>('tableRegion');

  protected readonly getAriaColIndex = getAriaColIndex<TData>;
  protected readonly getHeaderRowColumnIds = getHeaderRowColumnIds<TData>;
  protected readonly shouldHidePrimitiveHeaderLabel = shouldHidePrimitiveHeaderLabel<TData>;
  protected readonly getCellTone = this.cellErrors.getCellTone<TData>;
  protected readonly canResizeColumn = (header: Header<TData, unknown>): boolean =>
    canResizeColumn(header, this.state.resizingEnabled());

  protected readonly isLeafHeaderRow = (headerGroup: HeaderGroup<TData>): boolean => this.reorderService.isLeafHeaderRow(headerGroup);
  protected readonly hasReorderableColumns = (): boolean => this.reorderService.hasReorderableColumns();
  protected readonly canReorderHeader = (header: Header<TData, unknown>): boolean =>
    !header.isPlaceholder && this.reorderService.canReorderHeader(header.column);

  /**
   * Not the bare `getCanSort()`: TanStack sorting is always on at table level so that programmatic
   * sorting keeps working. The active sub-header column is left out because its forced sort is
   * hidden.
   */
  protected readonly canSortHeader = (header: Header<TData, unknown>): boolean =>
    !header.isPlaceholder &&
    header.column.id !== this.state.resolvedSubHeaderColumnId() &&
    (header.column.columnDef.enableSorting ?? this.state.enableSorting()) &&
    header.column.getCanSort();

  /**
   * The browser's own focus scroll only brings the cell inside the region box, not out from under
   * pinned columns. A mouse press leaves the scroll position alone, see {@link NatTableMousePress}.
   */
  protected onRegionFocusIn(event: FocusEvent, keepsScroll: boolean): void {
    const region = this.tableRegionRef()?.nativeElement;
    const cell = event.target instanceof Element ? event.target.closest<HTMLElement>('td, th') : null;

    if (keepsScroll || this.mousePress.isMovingFocus || !region || !cell || cell.closest('table')?.parentElement !== region) {
      return;
    }

    scrollCellIntoUnobscuredView(region, cell);
  }

  public constructor() {
    // Injecting it starts its constructor lifecycle.
    inject<NatTableHeaderMeasurementService<TData>>(NatTableHeaderMeasurementService);
    inject(NatTableCellControlManager).startCellControlPreparation();
    // Listens from the moment it is created.
    inject(NatTableClosedPopupExit);

    this.natTableService.setController(this);

    this.a11yService.registerGridEffects();

    connectInputs(this.state, this);
    effect(() => this.state.caption.set(this.caption()));

    effect(() => this.state.tableRegionRef.set(this.tableRegionRef()));

    // These come right after the input bridges and before any effect that reads the table, so that
    // those reads see the current options.
    this.state.registerLifecycleEffects();
    registerStateWarnings(this.state, this.knownCellTemplateIds);
    this.renderCycle.register(this.emitRowRenderEvents, this.bodyRows, this.bodyRenderPlan);
    this.renderCycle.report(
      computed(() => (this.bodyState() === NAT_TABLE_BODY_STATE.rows ? this.bodyItems() : [])),
      (event) => this.onRowRendered(event)
    );

    this.destroyRef.onDestroy(() => {
      this.natTableService.clearController(this);
    });
  }

  public patchState(
    updaters: Partial<{
      [K in keyof NatTableUserState]: Updater<NatTableUserState[K]>;
    }>
  ): void {
    this.state.patchState(updaters);
  }

  protected onHeaderDrop(event: CdkDragDrop<string[]>, headerGroup: HeaderGroup<TData>): void {
    this.reorderService.onHeaderDrop(event, headerGroup);
  }

  protected onHeaderKeydown(event: KeyboardEvent, header: Header<TData, unknown>): void {
    const keyboard = this.natTableService.keyboard();

    // `defaultPrevented` also covers a key that the cell interaction consumed, so that it never
    // falls through to resize or reorder.
    if (event.defaultPrevented) return;

    if (handleCellInteractionKeydown(event, keyboard.cellInteraction)) return;

    if (event.altKey && !event.shiftKey && isResizeKey(event)) {
      this.resizeService.resizeFromKey(event, header.column, getHeaderColumns(header));

      return;
    }

    const directionDelta = keyboard.columnReorderDirection(event);

    if (directionDelta === null) return;

    this.reorderService.handleKeyboardReorder(event, header.column, directionDelta);
  }

  protected onResizeStart(event: MouseEvent | TouchEvent, header: Header<TData, unknown>): void {
    this.resizeService.startResize(event, header);
  }

  protected onRowRendered(event: NatTableRowRenderedEvent): void {
    this.rowRendered.emit(event);
  }

  protected rowAriaSelected(row: Row<TData>): boolean | null {
    return this.state.enableRowSelection() ? row.getIsSelected() : null;
  }

  protected onRowClick(event: MouseEvent, row: Row<TData>): void {
    if (event.button !== 0 || event.defaultPrevented) {
      return;
    }

    if (originatesFromInteractiveDescendant(event)) {
      return;
    }

    this.rowActivate.emit({
      rowData: row.original,
      row,
      originalEvent: event
    });
  }

  protected onRowKeydown(event: KeyboardEvent, row: Row<TData>): void {
    if (event.defaultPrevented) {
      return;
    }

    if (!this.natTableService.keyboard().rowActivate(event)) {
      return;
    }

    if (originatesFromInteractiveDescendant(event)) {
      return;
    }

    if (isSpaceShortcutKey(event.key)) {
      event.preventDefault();
    }

    this.rowActivate.emit({
      rowData: row.original,
      row,
      originalEvent: event
    });
  }
}
