/* eslint-disable max-lines -- static renderer component shell, mirroring table.ts: inputs/outputs, the NatTableUiController surface, state-signal aliases, and input bridging. Pure logic lives in the shared engine and utils. */
import { NgTemplateOutlet } from '@angular/common';
import type { ElementRef, TemplateRef } from '@angular/core';
import {
  Component,
  DestroyRef,
  Injector,
  booleanAttribute,
  computed,
  contentChild,
  contentChildren,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  untracked,
  viewChild
} from '@angular/core';

import type { RowData, Updater } from '@tanstack/angular-table';
import { FlexRender } from '@tanstack/angular-table';

import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import { NAT_TABLE_ROW_STEPS } from '../common/row-steps.type';
import type { NatTableRowSteps } from '../common/row-steps.type';
import type { NatTableRowActivateEvent, NatTableRowIdGetter } from '../common/row.type';
import type { NatTableSubHeaderGroup, NatTableSubHeaderItem, NatTableSubHeaderTemplateContext } from '../common/sub-header.type';
import type { Cell, CellContext, ColumnDef, FilterFn, Row as TanstackRow } from '../common/table-features.type';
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
import { registerStateWarnings } from '../domain-logic/table-state-warnings';
import { NatTableService } from '../domain-logic/table.service';
import { NatTableState } from '../domain-logic/table.state';
import { NatMovedFocus } from '../ui/moved-focus.directive';
import { observeTableOverflow } from '../ui/static-table-overflow';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatTableBodyCellLayout, NatTableHeaderCellLayout, NatTablePxHeight, NatTablePxWidth } from '../ui/table-layout.directive';
import { NatTableEmptyTemplate, NatTableErrorTemplate, NatTableLoadingTemplate } from '../ui/table-status-templates.directive';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';
import { indexCellTemplates } from '../utils/cell-template.util';
import { shouldHidePrimitiveHeaderLabel } from '../utils/column-label.util';
import { originatesFromInteractiveDescendant } from '../utils/interaction.util';
import { requireNatTableService } from '../utils/table-service.util';
import { NatStaticBody, NatStaticCells, NatStaticStyledText, NatStaticTemplate } from './static-body.component';
import { NatStaticCellStyle } from './static-cell-style.directive';
import { cellStyle, needsCellStyle, renderedCellClasses } from './static-cell-style.util';
import type { PlainValue, RowPlan } from './static-cell.type';
import { isCallbackField, isPlainField, planFixedText, readField, readStaticCell, staticValueComponent } from './static-cell.util';
import { NatStaticContent } from './static-content.directive';
import { NatStaticCell, NatStaticRowCells } from './static-row-cells.directive';
import type { RowKind, RowKindSource } from './static-row-kind.util';
import { resolveRowKind } from './static-row-kind.util';
import { NatStaticRow } from './static-row.directive';
import { NatStaticScroll } from './static-scroll.directive';

type BodyItem<TData extends RowData> = NatTableSubHeaderItem<TData> | TanstackRow<TData>;

/**
 * Static table renderer sharing the table engine (`NatTableState`).
 *
 * Renders the same surface-driven state as `NatGrid` — sorting, filtering,
 * pinning, column order/visibility/sizing, sub-headers, and data states — as a
 * plain semantic `<table>` with no ARIA grid: no grid roles, no roving cell
 * keyboard model, no cell tab stops, and no managed in-cell controls. Controls
 * rendered inside cells stay in the natural tab order. Implements
 * `NatTableUiController`, so surface-bound companion controls resolve it.
 *
 * Deliberately omitted: the grid keyboard model, drag/keyboard column
 * reordering, column resize affordances, cell-interaction management, and
 * virtualization — none of `@angular/aria` or the CDK drag machinery is
 * imported, so consumers using only the static renderer tree-shake them away.
 * Cells built on `ngGridCellWidget` require the grid context and cannot render
 * here; exclude those columns, as with `NatList`.
 */
@Component({
  selector: 'nat-table',
  exportAs: 'natTable',
  imports: [
    FlexRender,
    NatStaticBody,
    NatStaticCell,
    NatStaticCells,
    NatStaticCellStyle,
    NatStaticContent,
    NatStaticTemplate,
    NatStaticRow,
    NatStaticRowCells,
    NatStaticScroll,
    NatStaticStyledText,
    NatMovedFocus,
    NatTableBodyCellLayout,
    NatTableHeaderCellLayout,
    NatTablePxHeight,
    NatTablePxWidth,
    NgTemplateOutlet
  ],
  providers: [NatTableState, NatTableA11yService, NatTableCellErrors],
  templateUrl: './static-table.html',
  styleUrls: ['../ui/table-base.css', './static-table.css']
})
export class NatTable<TData extends RowData = RowData> implements NatTableUiController<TData> {
  // ─── Inputs ───

  /** Row data rendered by the table. */
  public readonly data = input.required<readonly TData[]>();
  /**
   * Skip unchanged plain and value-only rows. Opt in only when every visible value is
   * immutable for the lifetime of its record. Replace changed records and
   * the data array, retaining the original references for unchanged rows.
   */
  public readonly immutableRows = input(false, { transform: booleanAttribute });
  /** TanStack column definitions for the current row type. */
  public readonly columns = input.required<readonly ColumnDef<TData, unknown>[]>();
  /** Accessible name announced for the table when no visible caption is rendered. */
  public readonly accessibleName = input<string | undefined>(undefined);
  /** Visible table caption. When present, it provides the table's accessible name. */
  public readonly caption = input<string | undefined>(undefined);
  /** Data lifecycle status. The table renders state rows; consumers still own loading, retry, and error handling. */
  public readonly dataStatus = input<NatTableDataStatus>(NAT_TABLE_DATA_STATUS.success);
  /** Optional error payload passed through to `natTableError` templates. */
  public readonly error = input<unknown>(null);
  /** Enables row selection state. Selected rows carry `data-selected` for styling. */
  public readonly enableRowSelection = input(false, { transform: booleanAttribute });
  /** Selection cardinality when enabled: `'multiple'` (default) or `'single'`. */
  public readonly selectionMode = input<'single' | 'multiple'>('multiple');
  /** Optional override for the global filter implementation. */
  public readonly globalFilterFn = input<FilterFn<TData>>();
  /** Optional row id resolver. Defaults to a string/number `row.id`, then a namespaced positional fallback. */
  public readonly getRowId = input<NatTableRowIdGetter<TData>>();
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
  public readonly subHeaderLayout = input<'colspan' | 'cells'>('colspan');

  // ─── Outputs ───

  /** Emits on row click unless the event started on an interactive descendant. */
  public readonly rowActivate = output<NatTableRowActivateEvent<TData>>();

  // ─── Injected services ───

  // Optional so a missing provider fails with an actionable message, not a raw NG0201.
  private readonly natTableService = requireNatTableService(
    inject<NatTableService<TData>>(NatTableService, { optional: true }),
    'nat-table'
  );

  private readonly state = inject<NatTableState<TData>>(NatTableState);
  private readonly a11yService = inject<NatTableA11yService<TData>>(NatTableA11yService);
  protected readonly cellErrors = inject(NatTableCellErrors);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  /** Draws the rows in steps for `natTableFirstRows`. */
  protected readonly rowSteps = inject<NatTableRowSteps<TData>>(NAT_TABLE_ROW_STEPS, { optional: true, self: true });

  // ─── NatTableUiController contract ───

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

  // ─── State-derived template aliases ───

  protected readonly headerGroups = this.state.headerGroups;
  protected readonly bodyRows = this.state.bodyRows;
  protected readonly visibleColumns = this.state.visibleColumns;
  protected readonly bodyState = this.state.bodyState;
  protected readonly resolvedCaption = this.state.resolvedCaption;
  protected readonly resolvedDirection = this.state.resolvedDirection;
  protected readonly usesAuthoritativeLayout = this.state.usesAuthoritativeLayout;
  protected readonly tableClassMap = this.state.tableClassMap;
  protected readonly fixedLayoutTableWidth = this.state.fixedLayoutTableWidth;
  protected readonly resolvedColumnWidths = this.state.resolvedColumnWidths;
  protected readonly columnRenderStates = this.state.columnRenderStates;
  protected readonly emptyStateColSpan = this.state.emptyStateColSpan;
  protected readonly tableAriaBusy = this.state.tableAriaBusy;
  protected readonly resolvedDescription = this.state.resolvedDescription;
  protected readonly resolvedEmptyState = this.state.resolvedEmptyState;
  protected readonly resolvedLoadingState = this.state.resolvedLoadingState;
  protected readonly resolvedErrorState = this.state.resolvedErrorState;
  protected readonly tableCaptionId = this.state.tableCaptionId;
  protected readonly tableSummaryId = this.state.tableSummaryId;
  protected readonly tableDescriptionId = this.state.tableDescriptionId;
  protected readonly tableAriaLabel = this.state.tableAriaLabel;
  protected readonly tableAriaLabelledBy = this.state.tableAriaLabelledBy;

  /**
   * No keyboard-instructions id here: a static table has no grid keyboard
   * model to describe, so `aria-describedby` carries summary + description only.
   */
  protected readonly ariaDescribedBy = computed(() => {
    const ids: string[] = [];

    if (this.tableSummary().trim()) {
      ids.push(this.tableSummaryId());
    }

    if (this.resolvedDescription().trim()) {
      ids.push(this.tableDescriptionId());
    }

    return ids.length ? ids.join(' ') : null;
  });

  // ─── Consumer state templates (same directives the table accepts) ───

  private readonly loadingTemplate = contentChild(NatTableLoadingTemplate);
  private readonly emptyTemplate = contentChild(NatTableEmptyTemplate);
  private readonly errorTemplate = contentChild(NatTableErrorTemplate);
  private readonly subHeaderTemplate = contentChild(NatTableSubHeaderTemplate);
  private readonly cellTemplateDirectives = contentChildren(NatTableCellTemplate);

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

  // ─── Sub-header groups (delegated to state) ───

  protected readonly subHeaderGroups = this.state.subHeaderGroups;

  /**
   * Rows with the sub-header of each group in front of its first row. Both are
   * items of one list, so a sub-header stays when a sort moves that row away.
   */
  protected readonly bodyItems = computed<readonly BodyItem<TData>[]>(() => {
    const rows = this.rowSteps?.drawnRows() ?? this.bodyRows();
    const subHeaders = this.state.subHeaderItems();

    if (subHeaders.size === 0) return rows;

    return rows.flatMap<BodyItem<TData>>((row) => {
      const subHeader = subHeaders.get(row.id);

      return subHeader ? [subHeader, row] : row;
    });
  });

  /** Positions of the rows by id, or `null` without sub-headers, which take up positions among the items. */
  protected readonly groupedRowIndexes = computed(() =>
    this.subHeaderGroups().size > 0 ? new Map(this.bodyRows().map((row, index) => [row.id, index])) : null
  );

  /** Projected `natTableCell` templates by column id; a column without one renders its column definition. */
  protected readonly cellTemplates = computed(() =>
    indexCellTemplates<NatTableCellTemplateContext<TData>>(this.cellTemplateDirectives())
  );

  // Hiding the last component column must not replace the row or a focused sibling, so this counts hidden columns.
  private readonly rowKind = linkedSignal<RowKindSource<TData>, RowKind<TData>>({
    source: () => ({
      columns: this.state.allLeafColumns(),
      called: this.visibleColumns().filter(({ id }) => !this.cellTemplates().has(id)),
      shown: this.bodyState() === NAT_TABLE_BODY_STATE.rows
    }),
    computation: (source, previous) =>
      resolveRowKind(source, source.shown ? untracked(this.bodyRows) : [], previous?.value, this.injector)
  });

  protected readonly hasComponentRows = computed(() => this.rowKind().components);

  protected readonly bodyColumns = computed(() => {
    const templates = this.cellTemplates();
    const states = this.columnRenderStates();
    const hasColgroup = this.usesAuthoritativeLayout();
    const { texts } = this.rowKind();

    return this.visibleColumns().map((column, index) => {
      const { id } = column;
      const template = templates.get(id);
      const state = states[id];

      const styled = needsCellStyle(state, hasColgroup, column.columnDef.meta);
      const component = template ? undefined : staticValueComponent(column);
      const direct = !template && isPlainField(column);
      const custom = !template && !component && !direct && isCallbackField(column);
      const renderedClasses = renderedCellClasses(state, custom && !styled);

      return {
        id,
        index,
        column,
        testId: `nat-table-cell-${id}`,
        template,
        component,
        direct,
        custom,
        text: texts.has(column),
        plain: direct && !component,
        state,
        classes: texts.has(column) ? `${renderedClasses} is-plain` : `${state.cellClassMap} is-plain`,
        renderedClasses,
        styled,
        // Unused here. A class that extends the table can read it.
        colgroupOnly: !styled,
        style: styled ? cellStyle(state) : null,
        tone: column.columnDef.meta?.cellTone
      };
    });
  });

  // The field array can change on each data update. Its per-column state
  // is stable until the definition, layout or sort indicator changes.
  protected readonly rowPlan = computed(
    () => {
      const immutable = this.immutableRows();
      const fields = this.bodyColumns();

      const components = this.hasComponentRows();

      // Only component rows can skip their template and still reach custom cells that show more than text.
      if (!fields.every((field) => field.direct || (field.custom && (components || field.text)))) return null;

      const fixed = components ? null : planFixedText(fields);

      if (!immutable && !components && !fixed) return null;

      const values = fields.filter((field) => field.direct || field.text) as typeof fields & RowPlan['values'];

      // A custom cell can show a record that changed in place, so keep reading
      // its plain neighbors too.
      const texts = (values as RowPlan['values']).filter(({ text }) => text).map(({ column }) => column);

      return {
        fields,
        values,
        texts: texts.length ? new Set(texts) : null,
        locale: this.localeId(),
        fixed,
        immutable: immutable && !texts.length && values.length === fields.length
      };
    },
    {
      equal: (a, b) => {
        if (!a || !b) return a === b;

        return (
          a.immutable === b.immutable &&
          a.fixed?.styled === b.fixed?.styled &&
          a.locale === b.locale &&
          a.fields.length === b.fields.length &&
          // New column definitions also bring new states.
          a.fields.every(
            ({ column, state, styled, component, custom, text }, i) =>
              column === b.fields[i].column &&
              text === b.fields[i].text &&
              state === b.fields[i].state &&
              styled === b.fields[i].styled &&
              component === b.fields[i].component &&
              custom === b.fields[i].custom
          )
        );
      }
    }
  );

  /**
   * Changes when columns appear, disappear, move or pick other markup for their
   * cells, or when rows are drawn again. Either can replace the cells of every
   * row. Edited records keep it.
   */
  protected readonly cellLayoutKey = computed(() => {
    if (this.bodyState() !== 'rows') return '';

    return JSON.stringify([
      this.hasComponentRows(),
      this.rowSteps?.redraws(),
      ...this.bodyColumns().map(({ id, state, styled, template, component, direct, custom, text }) => [
        id,
        state.rowHeader,
        state.rowActivationAttribute,
        styled,
        !!template,
        !!component,
        direct,
        custom,
        text
      ])
    ]);
  });

  /** Changes with everything that can move a row between fixed text and general cells, except for signals. */
  protected readonly replaceableRows = computed(() => {
    const plan = this.bodyState() === 'rows' ? this.rowPlan() : null;

    return plan?.fixed ? [this.bodyRows(), plan] : null;
  });

  // The table renders its cells without these four. They stay for apps that extend this class.
  protected readonly readValue = (row: TanstackRow<TData>, id: string, immutable: boolean): unknown =>
    readField(row, id, immutable, this.cellErrors);

  protected readonly readCell = (
    row: TanstackRow<TData>,
    id: string,
    plain: boolean,
    immutable: boolean
  ): PlainValue | CellContext<TData> => readStaticCell(row, { id, plain }, immutable, this.cellErrors);

  protected readonly getCellTone = this.cellErrors.getCellTone<TData>;

  protected getCellTemplateContext(cell: Cell<TData, unknown>, rowIndex: number): NatTableCellTemplateContext<TData> {
    return this.state.getCellTemplateContext(cell, rowIndex, 'table');
  }

  /**
   * Template ids to check against the columns. Reads the column definitions so
   * the check re-runs when they change.
   */
  private readonly knownCellTemplateIds = computed(() => {
    this.columns();

    return [...this.cellTemplates().keys()];
  });

  protected getSubHeaderContext(group: NatTableSubHeaderGroup<TData>): NatTableSubHeaderTemplateContext<TData> {
    return this.state.getSubHeaderTemplateContext(group);
  }

  protected getSubHeaderAriaText(group: NatTableSubHeaderGroup<TData>): string {
    return this.state.getSubHeaderAnnouncement(group, 'table');
  }

  // ─── A11y (delegated to service) ───

  protected readonly tableSummary = this.a11yService.tableSummary;
  protected readonly liveMessage = this.a11yService.liveMessage;

  // ─── DOM-coupled state ───

  private readonly tableRegionRef = viewChild<ElementRef<HTMLElement>>('tableRegion');

  // ─── Template-bound util aliases ───

  protected readonly shouldHidePrimitiveHeaderLabel = shouldHidePrimitiveHeaderLabel<TData>;

  // ─── Constructor ───

  public constructor() {
    this.natTableService.setController(this);

    this.rowSteps?.connect(this.state);

    // The shared a11y effects (state-change announcements, summaries)
    // self-register in the service constructor; the grid-only and list-only
    // effect sets are deliberately not registered — a static table has no
    // roving keyboard model, resize announcements, or managed widgets.

    // ── Signal-based input bridging (same pattern as NatGrid) ──
    effect(() => this.state.data.set(this.data()));
    effect(() => this.state.columnDefs.set(this.columns()));
    effect(() => this.state.dataStatus.set(this.dataStatus()));
    effect(() => this.state.error.set(this.error()));
    effect(() => this.state.globalFilterFn.set(this.globalFilterFn()));
    effect(() => this.state.getRowId.set(this.getRowId()));
    effect(() => this.state.accessibleName.set(this.accessibleName()));
    effect(() => this.state.caption.set(this.caption()));
    effect(() => this.state.enableRowSelection.set(this.enableRowSelection()));
    effect(() => this.state.selectionMode.set(this.selectionMode()));
    effect(() => this.state.subHeaderColumn.set(this.subHeaderColumn()));
    effect(() => this.state.subHeaderOrder.set(this.subHeaderOrder()));
    effect(() => this.state.enableSubHeaders.set(this.enableSubHeaders()));

    effect(() => this.state.tableRegionRef.set(this.tableRegionRef()));

    observeTableOverflow(this.tableScrollContainer, () => {
      const labelledBy = this.tableAriaLabelledBy();
      const label = this.tableAriaLabel() ?? (labelledBy ? null : this.tableSummary().trim());

      return { label, labelledBy };
    });

    // Seed and options sync come before any effect that reads the table.
    this.state.registerSeedEffect();
    this.state.registerOptionsSyncEffect();
    registerStateWarnings(this.state, this.knownCellTemplateIds);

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

  protected onRowClick(event: MouseEvent, row: TanstackRow<TData>): void {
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
}
