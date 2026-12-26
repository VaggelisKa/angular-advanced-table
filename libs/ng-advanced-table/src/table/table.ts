/* eslint-disable max-lines -- table component: presentational template consumer + input bridging. A11y, resize, reorder, and header measurement logic live in injectable services. */
import { Grid, GridCell, GridRow } from '@angular/aria/grid';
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
  linkedSignal,
  output,
  viewChild
} from '@angular/core';

import type { RowData, Updater } from '@tanstack/angular-table';
import { FlexRender } from '@tanstack/angular-table';

import { NatTableClosedPopupExit } from '../cell-interaction/closed-popup-exit.service';
import { NatTableMousePress } from '../cell-interaction/mouse-press.service';
import { NatTableCellControlManager } from '../cell-interaction/table-cell-control-manager.service';
import { NatTableCellInteraction } from '../cell-interaction/table-cell-interaction.directive';
import { handleCellInteractionKeydown } from '../cell-interaction/utils/cell-interaction.util';
import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { NatTableRowPlaceholderTemplateContext } from '../common/row-placeholder.type';
import type { NatTableRenderedBodyItem } from '../common/row-render-strategy.type';
import type { NatTableRowRenderedEvent } from '../common/row-render.type';
import { NAT_TABLE_ROW_WINDOW_HOST } from '../common/row-window-host.type';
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
import { registerStateWarnings } from '../domain-logic/table-state-warnings';
import { NatTableService } from '../domain-logic/table.service';
import { NatTableState } from '../domain-logic/table.state';
import { isSpaceShortcutKey } from '../hotkey-a11y/utils/shortcut-parsing.util';
import { NatTableReorderService } from '../reorder/table-reorder.service';
import { NatTableResizeService } from '../resize/table-resize.service';
import { isPlainField } from '../static-table/static-cell.util';
import { NatMovedFocus } from '../ui/moved-focus.directive';
import { NatTableRowRenderEmitter } from '../ui/row-render-emitter.directive';
import { NatTableCellTemplateInjector } from '../ui/table-cell-template-injector.directive';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import {
  NatTableBodyCellLayout,
  NatTableHeaderCellLayout,
  NatTablePxHeight,
  NatTablePxWidth,
  NatTableResizeGuide
} from '../ui/table-layout.directive';
import { NatTableRowPlaceholderTemplate } from '../ui/table-row-placeholder-template.directive';
import { NatTableEmptyTemplate, NatTableErrorTemplate, NatTableLoadingTemplate } from '../ui/table-status-templates.directive';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';
import { getNatTableBodyRowIdentity } from '../utils/body-row-slot.util';
import { indexCellTemplates } from '../utils/cell-template.util';
import { getHeaderRowColumnIds, shouldHidePrimitiveHeaderLabel } from '../utils/column-label.util';
import {
  canResizeColumn,
  isResizeKey,
  originatesFromInteractiveDescendant,
  scrollCellIntoUnobscuredView
} from '../utils/interaction.util';
import { requireNatTableService } from '../utils/table-service.util';
import type { NatGridField } from './grid-row-cells.directive';
import { NatGridRowCells, NatGridRowHeader, guardCellRenderer, reuseGridFields } from './grid-row-cells.directive';
import { NatGridScroll } from './grid-scroll.directive';
import { RenderCycle, createBodyItems, createBodyRenderPlan } from './table-body-plan';

/**
 * Track expression for the body: the id of a sub-header, the reusable view
 * slot key of a row when the plan carries one (a windowed body), else the
 * row's own identity.
 */
const trackNatTableBodyItem = <TData extends RowData>(item: NatTableRenderedBodyItem<TData>): string | symbol =>
  item.kind === 'sub-header' ? item.id : (item.trackKey ?? getNatTableBodyRowIdentity(item));

/**
 * Signals-first Angular table primitive built on TanStack Table.
 *
 * The core component renders the table structure only. Optional controls,
 * header actions, and themed surfaces live in companion packages.
 *
 * State ownership, TanStack wiring, column widths, resize/reorder state logic
 * and derived computeds are delegated to the injected `NatTableState`.
 * Accessibility announcements are handled by `NatTableA11yService`.
 * Resize DOM interactions are handled by `NatTableResizeService`.
 * Reorder scroll-into-view is handled by `NatTableReorderService`.
 * Header measurement is handled by `NatTableHeaderMeasurementService`.
 */
@Component({
  selector: 'nat-grid',
  exportAs: 'natGrid',
  imports: [
    NgTemplateOutlet,
    Grid,
    GridCell,
    GridRow,
    CdkDropList,
    CdkDrag,
    FlexRender,
    NatGridRowCells,
    NatGridRowHeader,
    NatGridScroll,
    NatMovedFocus,
    NatTableRowRenderEmitter,
    NatTableCellInteraction,
    NatTableHeaderCellLayout,
    NatTableBodyCellLayout,
    NatTableCellTemplateInjector,
    NatTablePxHeight,
    NatTablePxWidth,
    NatTableResizeGuide
  ],
  providers: [
    NatTableRowRenderStrategyRegistry,
    NatTableState,
    { provide: NAT_TABLE_ROW_WINDOW_HOST, useExisting: NatTableState },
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
  // ─── Inputs ───

  /** Row data rendered by the table. */
  public readonly data = input.required<readonly TData[]>();
  /** TanStack column definitions for the current row type. */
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
  /** Optional override for the global filter implementation. */
  public readonly globalFilterFn = input<FilterFn<TData>>();
  /** Optional row id resolver. Defaults to a string/number `row.id`, then a namespaced positional fallback. */
  public readonly getRowId = input<NatTableRowIdGetter<TData>>();
  /** Emits one `rowRendered` event per body row per cycle. Off by default (adds an `afterRenderEffect` per row). */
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
   * Renderer-level sub-header gate, on by default. Set to `false` to ignore
   * `subHeaderColumn`/`subHeaderOrder` on this table only — useful when the
   * same bound config drives another renderer that should keep its groups.
   */
  public readonly enableSubHeaders = input(true, { transform: booleanAttribute });

  /**
   * Layout mode for the sub-header row.
   * - `'colspan'` (default): Renders a single cell spanning the entire row.
   * - `'cells'`: Renders individual cells matching the column structure, preserving pinned column boundaries.
   */
  // `cells` renders one td per visible column. A colspan cell cannot be pinned,
  // so with that layout a horizontally scrolled table shows pinned columns'
  // sticky offsets and backgrounds stopping at every group row. Here each td
  // takes its own column's layout state (width, pinned offset, pinned
  // background) via natTableBodyCellLayout, so the pinned zones run unbroken
  // through the sub-header row. The group label renders once, inside the first
  // cell; the rest stay empty. (Notes on the template live here because the
  // package ships template comments.)
  public readonly subHeaderLayout = input<'colspan' | 'cells'>('colspan');

  // ─── Outputs ───

  /** Emits per-row paint timings when `emitRowRenderEvents` is enabled. */
  public readonly rowRendered = output<NatTableRowRenderedEvent>();
  /** Emits on row click or Enter/Space unless the event started on an interactive descendant. */
  public readonly rowActivate = output<NatTableRowActivateEvent<TData>>();

  // ─── Injected services and directives ───

  // Optional so a missing provider fails with an actionable message, not a raw NG0201.
  private readonly natTableService = requireNatTableService(
    inject<NatTableService<TData>>(NatTableService, { optional: true }),
    'nat-grid'
  );

  private readonly state = inject<NatTableState<TData>>(NatTableState);
  private readonly a11yService = inject<NatTableA11yService<TData>>(NatTableA11yService);
  private readonly cellErrors = inject(NatTableCellErrors);
  private readonly resizeService = inject<NatTableResizeService<TData>>(NatTableResizeService);
  private readonly reorderService = inject<NatTableReorderService<TData>>(NatTableReorderService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly mousePress = inject(NatTableMousePress);

  // ─── State-derived template aliases ───
  // These expose state signals to the template with the same names the template expects.

  /** Public: NatTableUiController consumers (surface `[for]="grid"`) need these. */
  public readonly enablePagination = this.state.enablePagination;
  public readonly enableGlobalFilter = this.state.enableGlobalFilter;
  public readonly table = this.state.table;

  public flushTableOptions(): void {
    this.state.flushTableOptions();
  }

  /** Stable DOM id for the rendered `<table>` element. */
  public readonly tableElementId = this.state.tableElementId;
  /** Scrollable wrapper around the rendered `<table>` for companion scroll controls. */
  public readonly tableScrollContainer = computed(() => this.tableRegionRef()?.nativeElement ?? null);
  /** Resolved locale id (from the surface or the built-in English default). */
  public readonly localeId = this.state.localeId;

  protected readonly headerGroups = this.state.headerGroups;
  protected readonly bodyRows = this.state.bodyRows;
  protected readonly bodyRenderPlan = createBodyRenderPlan(this.state);
  protected readonly bodyItems = createBodyItems(this.state, this.bodyRenderPlan);
  protected readonly headerRowCount = this.state.headerRowCount;
  protected readonly gridRowCount = this.state.gridRowCount;
  protected readonly visibleColumns = this.state.visibleColumns;
  protected readonly visibleColumnIds = this.state.visibleColumnIds;
  protected readonly bodyState = this.state.bodyState;
  protected readonly resolvedDataStatus = this.state.resolvedDataStatus;
  protected readonly resolvedCaption = this.state.resolvedCaption;
  protected readonly resolvedDirection = this.state.resolvedDirection;
  protected readonly stickyHeader = this.state.stickyHeader;
  protected readonly usesAuthoritativeLayout = this.state.usesAuthoritativeLayout;
  protected readonly tableClassMap = this.state.tableClassMap;
  protected readonly isVirtualized = this.state.hasRowRenderStrategy;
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

  // ─── ARIA computeds (delegated to state, except ariaDescribedBy which bridges state + service) ───

  protected readonly tableCaptionId = this.state.tableCaptionId;
  protected readonly tableSummaryId = this.state.tableSummaryId;
  protected readonly tableDescriptionId = this.state.tableDescriptionId;
  protected readonly tableKeyboardInstructionsId = this.state.tableKeyboardInstructionsId;
  protected readonly tableAriaLabel = this.state.tableAriaLabel;
  protected readonly tableAriaLabelledBy = this.state.tableAriaLabelledBy;
  protected readonly resolvedKeyboardInstructions = this.state.resolvedKeyboardInstructions;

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

  // ─── Template ref queries (component-owned, DOM-coupled) ───

  private readonly loadingTemplate = contentChild(NatTableLoadingTemplate);
  private readonly emptyTemplate = contentChild(NatTableEmptyTemplate);
  private readonly errorTemplate = contentChild(NatTableErrorTemplate);
  private readonly subHeaderTemplate = contentChild(NatTableSubHeaderTemplate);
  private readonly cellTemplateDirectives = contentChildren(NatTableCellTemplate);
  private readonly rowPlaceholderTemplate = contentChild(NatTableRowPlaceholderTemplate);

  protected readonly loadingTemplateRef = computed<TemplateRef<NatTableLoadingTemplateContext<TData>> | null>(() => {
    const templateRef = this.loadingTemplate()?.templateRef;

    return templateRef ? (templateRef as TemplateRef<NatTableLoadingTemplateContext<TData>>) : null;
  });

  protected readonly emptyTemplateRef = computed<TemplateRef<NatTableEmptyTemplateContext<TData>> | null>(() => {
    const templateRef = this.emptyTemplate()?.templateRef;

    return templateRef ? (templateRef as TemplateRef<NatTableEmptyTemplateContext<TData>>) : null;
  });

  protected readonly errorTemplateRef = computed<TemplateRef<NatTableErrorTemplateContext<TData>> | null>(() => {
    const templateRef = this.errorTemplate()?.templateRef;

    return templateRef ? (templateRef as TemplateRef<NatTableErrorTemplateContext<TData>>) : null;
  });

  protected readonly subHeaderTemplateRef = computed<TemplateRef<NatTableSubHeaderTemplateContext<TData>> | null>(() => {
    const templateRef = this.subHeaderTemplate()?.templateRef;

    return templateRef ? (templateRef as TemplateRef<NatTableSubHeaderTemplateContext<TData>>) : null;
  });

  protected readonly rowPlaceholderTemplateRef = computed<TemplateRef<NatTableRowPlaceholderTemplateContext<TData>> | null>(() => {
    const templateRef = this.rowPlaceholderTemplate()?.templateRef;

    return templateRef ? (templateRef as TemplateRef<NatTableRowPlaceholderTemplateContext<TData>>) : null;
  });

  // ─── Sub-header groups (delegated to state) ───

  /** Unused here. A class that extends the grid can read it. */
  protected readonly subHeaderGroups = this.state.subHeaderGroups;
  protected readonly subHeaderRowOffsets = this.state.subHeaderRowOffsets;

  /** Projected `natTableCell` templates by column id; a column without one renders its column definition. */
  protected readonly cellTemplates = computed(() =>
    indexCellTemplates<NatTableCellTemplateContext<TData>>(this.cellTemplateDirectives())
  );

  /** Body columns, shared by every row. Unchanged columns keep their object, so their cells need no check. */
  protected readonly bodyFields = linkedSignal<readonly NatGridField<TData>[], readonly NatGridField<TData>[]>({
    source: () => {
      const templates = this.cellTemplates();
      const states = this.columnRenderStates();

      return this.visibleColumns().map((column) => {
        const { id } = column;
        const template = templates.get(id);

        const { cell } = column.columnDef;

        return {
          id,
          testId: `nat-table-cell-${id}`,
          state: states[id],
          template,
          plain: !template && isPlainField(column),
          cell,
          renderer: guardCellRenderer(cell, this.cellErrors)
        };
      });
    },
    computation: (fields, previous) => reuseGridFields(fields, previous?.value ?? [])
  }).asReadonly();

  /**
   * Template ids to check against the columns. Reads the column definitions so
   * the check re-runs when they change.
   */
  private readonly knownCellTemplateIds = computed(() => {
    this.columns();

    return [...this.cellTemplates().keys()];
  });

  protected getCellTemplateContext(cell: Cell<TData, unknown>, rowIndex: number): NatTableCellTemplateContext<TData> {
    return this.state.getCellTemplateContext(cell, rowIndex, 'table');
  }

  /** Returns `null` for a cell whose accessor throws, which leaves the cell blank. */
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

  /** Template context for one placeholder cell of an unfetched logical row slot. */
  protected getRowPlaceholderContext(
    logicalIndex: number,
    column: Column<TData, unknown>
  ): NatTableRowPlaceholderTemplateContext<TData> {
    return { $implicit: logicalIndex, logicalIndex, column, table: this.table };
  }

  /** Screen-reader text rendered inside a placeholder row for an unfetched logical slot. */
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

  /** Bound to the body `@for` track; see `trackNatTableBodyItem`. */
  protected readonly bodyRowTrackId = trackNatTableBodyItem<TData>;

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

  // ─── A11y (delegated to service) ───

  protected readonly tableSummary = this.a11yService.tableSummary;
  protected readonly liveMessage = this.a11yService.liveMessage;

  // ─── Resize (delegated to service) ───

  protected readonly columnResizeGuide = this.resizeService.columnResizeGuide;
  protected readonly isColumnResizing = this.resizeService.isColumnResizing;

  // ─── DOM-coupled state ───

  private readonly tableRegionRef = viewChild<ElementRef<HTMLElement>>('tableRegion');

  // ─── Template-bound util aliases ───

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
   * Whether a header's column is user-sortable, for the `is-sortable` styling
   * hook. Mirrors the header-actions gate rather than bare `getCanSort()`:
   * TanStack sorting is always on at table level so programmatic sorting keeps
   * working, so availability resolves as `column.enableSorting ?? surface`,
   * and the active sub-header column is excluded because its forced sort is
   * hidden and its sort button is never rendered.
   */
  protected readonly canSortHeader = (header: Header<TData, unknown>): boolean =>
    !header.isPlaceholder &&
    header.column.id !== this.state.resolvedSubHeaderColumnId() &&
    (header.column.columnDef.enableSorting ?? this.state.enableSorting()) &&
    header.column.getCanSort();

  /**
   * Region focusin: when keyboard focus lands on a body/header cell (or a
   * control inside one) that a sticky pinned zone covers, center it in the
   * unobscured span. Runs after the browser's own focus scroll, which only
   * brings the cell inside the region box, not out from under pinned columns.
   * A mouse press leaves the scroll position alone, see {@link NatTableMousePress}.
   */
  protected onRegionFocusIn(event: FocusEvent, keepsScroll: boolean): void {
    const region = this.tableRegionRef()?.nativeElement;
    const cell = event.target instanceof Element ? event.target.closest<HTMLElement>('td, th') : null;

    if (keepsScroll || this.mousePress.isMovingFocus || !region || !cell || cell.closest('table')?.parentElement !== region) {
      return;
    }

    scrollCellIntoUnobscuredView(region, cell);
  }

  // ─── Constructor ───

  public constructor() {
    // NatTableHeaderMeasurementService is self-contained; injecting triggers its constructor lifecycle.
    inject<NatTableHeaderMeasurementService<TData>>(NatTableHeaderMeasurementService);
    inject(NatTableCellControlManager).startCellControlPreparation();
    // Listens from the moment it is created.
    inject(NatTableClosedPopupExit);

    this.natTableService.setController(this);

    // ── Accessibility effects ──
    // The shared effects self-register in the service constructor; only the
    // grid-only trio (resize announcements, aria-multiselectable, keybinding
    // validation) is opt-in.
    this.a11yService.registerGridEffects();

    // ── Signal-based input bridging ──
    // Sync component inputs → state writable signals via effects (no ngOnChanges).
    effect(() => this.state.data.set(this.data()));
    effect(() => this.state.columnDefs.set(this.columns()));
    effect(() => this.state.dataStatus.set(this.dataStatus()));
    effect(() => this.state.error.set(this.error()));
    effect(() => this.state.enableRowSelection.set(this.enableRowSelection()));
    effect(() => this.state.selectionMode.set(this.selectionMode()));
    effect(() => this.state.globalFilterFn.set(this.globalFilterFn()));
    effect(() => this.state.getRowId.set(this.getRowId()));
    effect(() => this.state.accessibleName.set(this.accessibleName()));
    effect(() => this.state.caption.set(this.caption()));
    effect(() => this.state.subHeaderColumn.set(this.subHeaderColumn()));
    effect(() => this.state.subHeaderOrder.set(this.subHeaderOrder()));
    effect(() => this.state.enableSubHeaders.set(this.enableSubHeaders()));

    // ── Wire table region ref to state (read by all services) ──
    effect(() => this.state.tableRegionRef.set(this.tableRegionRef()));

    // ── Lifecycle effects (seed + options sync delegated to state) ──
    // Seed and options sync come right after the input bridges and before any
    // effect that reads the table, so those reads see the current options.
    this.state.registerSeedEffect();
    this.state.registerOptionsSyncEffect();
    registerStateWarnings(this.state, this.knownCellTemplateIds);
    this.renderCycle.register(this.emitRowRenderEvents, this.bodyRows, this.bodyRenderPlan);

    this.destroyRef.onDestroy(() => {
      this.natTableService.clearController(this);
    });
  }

  // ─── NatTableUiController implementation (public API, delegates to state) ───

  public patchState(
    updaters: Partial<{
      [K in keyof NatTableUserState]: Updater<NatTableUserState[K]>;
    }>
  ): void {
    this.state.patchState(updaters);
  }

  // ─── Template event handlers ───

  protected onHeaderDrop(event: CdkDragDrop<string[]>, headerGroup: HeaderGroup<TData>): void {
    this.reorderService.onHeaderDrop(event, headerGroup);
  }

  protected onHeaderKeydown(event: KeyboardEvent, column: Column<TData, unknown>): void {
    const keyboard = this.natTableService.keyboard();

    // `defaultPrevented` also covers the NatTableCellInteraction host listener on the same
    // header cell, so a key it consumed can never fall through to resize/reorder.
    if (event.defaultPrevented) return;

    if (handleCellInteractionKeydown(event, keyboard.cellInteraction)) return;

    if (event.altKey && !event.shiftKey && isResizeKey(event)) {
      this.resizeService.resizeFromKey(event, column);

      return;
    }

    const directionDelta = keyboard.columnReorderDirection(event);

    if (directionDelta === null) return;

    this.reorderService.handleKeyboardReorder(event, column, directionDelta);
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
