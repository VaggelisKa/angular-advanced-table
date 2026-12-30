/* eslint-disable max-lines -- list component shell, mirroring table.ts: inputs/outputs, the NatTableUiController surface, state-signal aliases, and input bridging. All pure logic (state views, template contexts, column label resolution) lives in ./utils and ./common. */
import { Grid, GridCell, GridRow } from '@angular/aria/grid';
import { NgTemplateOutlet } from '@angular/common';
import type { ElementRef, TemplateRef } from '@angular/core';
import {
  Component,
  DestroyRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  contentChildren,
  effect,
  inject,
  input,
  isDevMode,
  output,
  viewChild,
  viewChildren
} from '@angular/core';

import type { RowData, Updater } from '@tanstack/angular-table';
import { FlexRender } from '@tanstack/angular-table';

import { NatTableClosedPopupExit } from '../cell-interaction/closed-popup-exit.service';
import { NatTableMousePress } from '../cell-interaction/mouse-press.service';
import { NatTableCellControlManager } from '../cell-interaction/table-cell-control-manager.service';
import { NatTableCellInteraction } from '../cell-interaction/table-cell-interaction.directive';
import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { NatListItemTemplateContext } from '../common/list-item-template.type';
import type { NatTableRowActivateEvent, NatTableRowIdGetter } from '../common/row.type';
import type { NatTableSubHeaderGroup, NatTableSubHeaderTemplateContext } from '../common/sub-header.type';
import type { Cell, ColumnDef, FilterFn, HeaderContext, Row } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NAT_TABLE_BODY_STATE, NAT_TABLE_DATA_STATUS } from '../common/table-status.const';
import type { NatTableDataStatus } from '../common/table-status.type';
import type { NatTableUiController } from '../common/ui-controller.type';
import { NatTableA11yService } from '../domain-logic/table-a11y.service';
import { NatTableCellErrors } from '../domain-logic/table-cell-errors.service';
import { connectInputs } from '../domain-logic/table-state-inputs';
import { registerStateWarnings } from '../domain-logic/table-state-warnings';
import { NatTableService } from '../domain-logic/table.service';
import { NatTableState } from '../domain-logic/table.state';
import { isSpaceShortcutKey } from '../hotkey-a11y/utils/shortcut-parsing.util';
import { NatStaticContent } from '../static-table/static-content.directive';
import { NatListItemOutlet } from '../ui/list-item-outlet.directive';
import { NatListItemTemplate } from '../ui/list-item-template.directive';
import { NatListPointerSurface } from '../ui/list-pointer-surface.directive';
import { NatMovedFocus } from '../ui/moved-focus.directive';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatTableEmptyTemplate, NatTableErrorTemplate, NatTableLoadingTemplate } from '../ui/table-status-templates.directive';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';
import { indexCellTemplates } from '../utils/cell-template.util';
import { resolveColumnLabel } from '../utils/column-label.util';
import { originatesFromInteractiveDescendant, originatesFromRaisedControl } from '../utils/interaction.util';
import { requireNatTableService } from '../utils/table-service.util';
import { NAT_LIST_ITEM_LAYOUT } from './common/list-layout.const';
import type { NatListItemLayout } from './common/list-layout.type';
import type { NatListStateKey } from './common/list-state.type';
import { NatListFieldArea } from './list-field-area.directive';
import { NatListFields } from './list-fields.directive';
import { findRowCell, hasStaticLabel, isSrOnlyLabel } from './utils/list-column.util';
import { resolveListFieldWidth } from './utils/list-flow-layout.util';
import { buildListStateTemplateContext, resolveListStateView } from './utils/list-state.util';

/**
 * SPIKE: list renderer on the shared table engine. Renders each row as a stacked list item whose
 * fields follow the visible column order.
 *
 * Leaves out column resizing, pinning, header measurement and reorder DOM affordances: consumers
 * drive sorting and field order through surface state / `patchState`.
 */
@Component({
  selector: 'nat-list',
  exportAs: 'natList',
  host: {
    '[attr.data-item-layout]': 'itemLayout()',
    '[style.--sys-nat-table-list-item-areas]': 'defaultItemAreas()'
  },
  imports: [
    FlexRender,
    Grid,
    GridCell,
    GridRow,
    NatListFieldArea,
    NatListFields,
    NatListItemOutlet,
    NatListPointerSurface,
    NatMovedFocus,
    NatStaticContent,
    NatTableCellInteraction,
    NgTemplateOutlet
  ],
  providers: [
    NatTableState,
    NatTableA11yService,
    NatTableCellControlManager,
    NatTableCellErrors,
    NatTableClosedPopupExit,
    NatTableMousePress
  ],
  templateUrl: './list.html',
  styleUrl: './list.css'
})
export class NatList<TData extends RowData = RowData> implements NatTableUiController<TData> {
  public readonly data = input.required<readonly TData[]>();
  public readonly columns = input.required<readonly ColumnDef<TData, unknown>[]>();
  /** Accessible name announced for the list. */
  public readonly accessibleName = input<string | undefined>(undefined);
  /** Data lifecycle status. The list renders state items; consumers still own loading, retry, and error handling. */
  public readonly dataStatus = input<NatTableDataStatus>(NAT_TABLE_DATA_STATUS.success);
  public readonly error = input<unknown>(null);
  public readonly globalFilterFn = input<FilterFn<TData>>();
  /** Optional row id resolver. Defaults to a string/number `row.id`, then a namespaced positional fallback. */
  public readonly getRowId = input<NatTableRowIdGetter<TData>>();
  /**
   * Pair with a selection column (for example `withNatTableSelectionColumn(...)`) to render a
   * per-item checkbox. The item then carries `data-selected` for styling.
   */
  public readonly enableRowSelection = input(false, { transform: booleanAttribute });
  /** Selection cardinality when enabled: `'multiple'` (default) or `'single'`. */
  public readonly selectionMode = input<'single' | 'multiple'>('multiple');
  /**
   * Each item renders a stretched activator button that emits `rowActivate` on click and
   * Enter/Space. Opt-in because it adds a tab stop per item.
   *
   * A real `<button>` rather than a focusable `<li>`: a focusable listitem exposes no interactive
   * role, so assistive technology would announce it as plain text (WCAG 4.1.2).
   *
   * With `enableItemNavigation` the activator is not rendered: items activate on click and on the
   * `rowActivate` shortcut directly, like table rows.
   */
  public readonly enableRowActivation = input(false, { transform: booleanAttribute });
  /**
   * Leaf column id whose value groups items under rendered sub-header items.
   * The list always sorts by this column first (hidden from sort UI and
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
   * On by default. Set to `false` to ignore `subHeaderColumn`/`subHeaderOrder` on this list only, for
   * example when the same bound config drives another renderer that should keep its groups.
   */
  public readonly enableSubHeaders = input(true, { transform: booleanAttribute });
  /**
   * Turns the list into one tab stop (the APG layout-grid pattern, shared with `NatGrid`): Up/Down
   * arrows move between items, Enter steps into an item's controls, Tab cycles through them, and
   * Escape returns to the item. Items render as `role="row"`/`role="gridcell"` and emit
   * `rowActivate` on click and on the `rowActivate` shortcut.
   *
   * The default plain list keeps browse-mode-friendly `role="list"` semantics, which suit short
   * lists. Item navigation suits long lists, where one tab stop per item would make keyboard
   * traversal expensive.
   */
  public readonly enableItemNavigation = input(false, { transform: booleanAttribute });

  /** Defaults to `grid`. See `NatListItemLayout`. */
  public readonly itemLayout = input<NatListItemLayout>(NAT_LIST_ITEM_LAYOUT.grid);

  /** Emits when an item's activator button is clicked or keyboard-activated. */
  public readonly rowActivate = output<NatTableRowActivateEvent<TData>>();

  private readonly natTableService = requireNatTableService(
    inject<NatTableService<TData>>(NatTableService, { optional: true }),
    'nat-list'
  );

  private readonly state = inject<NatTableState<TData>>(NatTableState);
  private readonly a11yService = inject<NatTableA11yService<TData>>(NatTableA11yService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly enablePagination = this.state.enablePagination;
  public readonly enableGlobalFilter = this.state.enableGlobalFilter;
  public readonly table = this.state.table;

  public flushTableOptions(): void {
    this.state.flushTableOptions();
  }

  public readonly tableElementId = this.state.tableElementId;
  /** Scrollable wrapper around the rendered list for companion scroll controls. */
  public readonly tableScrollContainer = computed(() => this.listRegionRef()?.nativeElement ?? null);
  public readonly localeId = this.state.localeId;

  protected readonly bodyRows = this.state.bodyRows;
  // The template reads the fields from this and not from `row.getVisibleCells()`, so that a new column order
  // or visibility renders them again.
  protected readonly visibleColumns = this.state.visibleColumns;
  protected readonly bodyState = this.state.bodyState;

  /**
   * Keyboard activation targets the whole item, so when every visible column sets
   * `meta.rowActivation: false` the item has no activatable surface at all.
   */
  protected readonly hasActivatableField = computed(
    () =>
      // A `natListItem` template shows no fields, so column `meta` cannot switch its activation off.
      this.itemTemplateRef() !== null || this.visibleColumns().some((column) => column.columnDef.meta?.rowActivation !== false)
  );

  // The button is named by the item's first visible field, so that screen readers get a concise
  // name instead of re-hearing the whole item. Trade-off, documented in the docs topic: the
  // stretched button owns mousedown, so field text cannot be mouse-selected while activation is
  // enabled.
  protected readonly rendersActivator = computed(() => this.enableRowActivation() && this.hasActivatableField());

  /**
   * Written to the internal `--sys-*` bridge so that a consumer's `--nat-list-item-areas` can lay
   * out the field areas.
   */
  protected readonly defaultItemAreas = computed(() =>
    this.visibleColumns()
      .map((column) => `'${column.id}'`)
      .join(' ')
  );

  protected readonly isFlowLayout = computed(() => this.itemLayout() === NAT_LIST_ITEM_LAYOUT.flow);

  /** `null` in the `grid` layout, so that no inline style is rendered. */
  private readonly flowFieldWidths = computed(() => {
    if (!this.isFlowLayout()) {
      return null;
    }

    const columns = this.visibleColumns();

    return new Map(columns.map((column) => [column.id, resolveListFieldWidth(column.id, columns.length)]));
  });

  protected readonly tableAriaBusy = this.state.tableAriaBusy;
  protected readonly resolvedDirection = this.state.resolvedDirection;
  protected readonly resolvedDescription = this.state.resolvedDescription;
  protected readonly resolvedEmptyState = this.state.resolvedEmptyState;
  protected readonly resolvedLoadingState = this.state.resolvedLoadingState;
  protected readonly resolvedErrorState = this.state.resolvedErrorState;
  protected readonly listSummaryId = this.state.tableSummaryId;
  protected readonly tableDescriptionId = this.state.tableDescriptionId;
  protected readonly tableKeyboardInstructionsId = this.state.tableKeyboardInstructionsId;

  /**
   * Falls back to the grid `keyboardInstructions` when only that one is overridden, like the other
   * `list*` accessibility entries.
   */
  protected readonly resolvedListKeyboardInstructions = computed(() => {
    const text = this.state.resolvedAccessibilityText();

    return (text.listKeyboardInstructions ?? text.keyboardInstructions ?? '').trim();
  });

  protected readonly listAriaLabel = this.state.tableAriaLabel;

  protected readonly stateView = computed(() =>
    resolveListStateView(this.bodyState(), {
      [NAT_TABLE_BODY_STATE.loading]: this.resolvedLoadingState(),
      [NAT_TABLE_BODY_STATE.empty]: this.resolvedEmptyState(),
      [NAT_TABLE_BODY_STATE.error]: this.resolvedErrorState()
    })
  );

  private readonly loadingTemplate = contentChild(NatTableLoadingTemplate);
  private readonly emptyTemplate = contentChild(NatTableEmptyTemplate);
  private readonly errorTemplate = contentChild(NatTableErrorTemplate);
  private readonly subHeaderTemplate = contentChild(NatTableSubHeaderTemplate);
  private readonly cellTemplateDirectives = contentChildren(NatTableCellTemplate);
  private readonly itemTemplate = contentChild(NatListItemTemplate);

  /** Unused here. A class that extends the list can read it. */
  protected readonly subHeaderGroups = this.state.subHeaderGroups;

  /** A row brings its index among the rows. */
  protected readonly bodyItems = computed(() =>
    this.bodyRows().flatMap((row, index) => {
      const item = { id: row.id, subHeader: null, row, index };
      const subHeader = this.state.subHeaderItems().get(row.id);

      return subHeader ? [subHeader, item] : [item];
    })
  );

  protected readonly subHeaderTemplateRef = computed<TemplateRef<NatTableSubHeaderTemplateContext<TData>> | null>(() => {
    const templateRef = this.subHeaderTemplate()?.templateRef;

    return templateRef ? (templateRef as TemplateRef<NatTableSubHeaderTemplateContext<TData>>) : null;
  });

  /** A column without a template renders its column definition. */
  protected readonly cellTemplates = computed(() =>
    indexCellTemplates<NatTableCellTemplateContext<TData>>(this.cellTemplateDirectives())
  );

  /** Reads the column definitions so that the check re-runs when they change. */
  private readonly knownCellTemplateIds = computed(() => {
    this.columns();

    return [...this.cellTemplates().keys()];
  });

  protected getCellTemplateContext(cell: Cell<TData, unknown>, rowIndex: number): NatTableCellTemplateContext<TData> {
    return this.state.getCellTemplateContext(cell, rowIndex, 'list');
  }

  protected readonly itemTemplateRef = computed<TemplateRef<NatListItemTemplateContext<TData>> | null>(() => {
    const templateRef = this.itemTemplate()?.templateRef;

    return templateRef ? (templateRef as TemplateRef<NatListItemTemplateContext<TData>>) : null;
  });

  /** One stable array per column change, so that item contexts stay cached. */
  private readonly visibleColumnIds = computed<readonly string[]>(() => this.visibleColumns().map((column) => column.id));

  private readonly itemOutlets = viewChildren(NatListItemOutlet);

  private readonly unlabelledItemIndexes = computed(
    () =>
      new Set(
        this.itemOutlets()
          .filter((outlet) => !outlet.hasLabel())
          .map((outlet) => outlet.itemIndex())
      )
  );

  private warnedMissingItemLabel = false;

  private readonly itemTemplateContexts = new WeakMap<Row<TData>, NatListItemTemplateContext<TData>>();

  /** Cached per row so that an unchanged item hands the outlet the same object on every pass. */
  protected getItemTemplateContext(row: Row<TData>, rowIndex: number): NatListItemTemplateContext<TData> {
    const selected = row.getIsSelected();
    const visibleColumnIds = this.visibleColumnIds();
    const cached = this.itemTemplateContexts.get(row);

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

    this.itemTemplateContexts.set(row, context);

    return context;
  }

  protected usesFallbackActivatorName(index: number): boolean {
    return this.itemTemplateRef() !== null && this.unlabelledItemIndexes().has(index);
  }

  /**
   * The first visible column holding text or a number, so that a leading selection or action column
   * does not turn the name into the row id.
   */
  protected fallbackActivatorName(row: Row<TData>): string {
    for (const column of this.visibleColumns()) {
      const value = this.cellForColumn(row, column.id)?.getValue();
      const name = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';

      if (name) {
        return name;
      }
    }

    return row.id;
  }

  protected getSubHeaderContext(group: NatTableSubHeaderGroup<TData>): NatTableSubHeaderTemplateContext<TData> {
    return this.state.getSubHeaderTemplateContext(group);
  }

  protected getSubHeaderAriaText(group: NatTableSubHeaderGroup<TData>): string {
    return this.state.getSubHeaderAnnouncement(group, 'list');
  }

  protected readonly stateTemplateView = computed(() => {
    const bodyState = this.bodyState();

    if (bodyState === NAT_TABLE_BODY_STATE.rows) {
      return null;
    }

    const templateRefs: Record<NatListStateKey, TemplateRef<unknown> | undefined> = {
      [NAT_TABLE_BODY_STATE.loading]: this.loadingTemplate()?.templateRef,
      [NAT_TABLE_BODY_STATE.empty]: this.emptyTemplate()?.templateRef,
      [NAT_TABLE_BODY_STATE.error]: this.errorTemplate()?.templateRef
    };
    const templateRef = templateRefs[bodyState];

    return templateRef
      ? { templateRef, context: buildListStateTemplateContext(this.state.getStateTemplateBaseContext(), bodyState, this.error()) }
      : null;
  });

  protected readonly listSummary = this.a11yService.listSummary;
  protected readonly liveMessage = this.a11yService.liveMessage;

  protected readonly ariaDescribedBy = computed(() => {
    const ids: string[] = [];

    if (this.listSummary().trim()) {
      ids.push(this.listSummaryId());
    }

    if (this.resolvedDescription().trim()) {
      ids.push(this.tableDescriptionId());
    }

    // Only composite mode has a grid keyboard model to describe.
    if (this.enableItemNavigation() && this.resolvedListKeyboardInstructions().trim()) {
      ids.push(this.tableKeyboardInstructionsId());
    }

    return ids.length ? ids.join(' ') : null;
  });

  private readonly listRegionRef = viewChild<ElementRef<HTMLElement>>('listRegion');

  protected readonly resolveColumnLabel = resolveColumnLabel<TData>;

  protected readonly cellForColumn = findRowCell<TData>;

  protected fieldWidth(columnId: string): string | null {
    return this.flowFieldWidths()?.get(columnId) ?? null;
  }

  protected readonly hasStaticLabel = hasStaticLabel<TData>;

  protected readonly isSrOnlyLabel = isSrOnlyLabel<TData>;

  /**
   * `data-selected` rather than `aria-selected`, which is invalid on `role="listitem"`. The
   * checkbox inside the item already conveys the state to assistive technology.
   */
  protected rowSelectedAttribute(row: Row<TData>): string | null {
    return this.enableRowSelection() ? String(row.getIsSelected()) : null;
  }

  protected rowAriaSelected(row: Row<TData>): boolean | null {
    return this.enableRowSelection() ? row.getIsSelected() : null;
  }

  protected readonly leafHeaderContexts = computed<Map<string, HeaderContext<TData, unknown>>>(() => {
    const leafHeaders = this.state.headerGroups().at(-1)?.headers ?? [];

    return new Map(
      leafHeaders.filter((header) => !header.isPlaceholder).map((header) => [header.column.id, header.getContext()] as const)
    );
  });

  public constructor() {
    // Inert in plain list mode, which renders no `[natTableCellInteraction]` elements.
    inject(NatTableCellControlManager).startCellControlPreparation();
    // Listens from the moment it is created.
    inject(NatTableClosedPopupExit);

    this.natTableService.setController(this);

    this.a11yService.setRenderer('list');
    this.a11yService.registerListEffects();

    connectInputs(this.state, this);

    effect(() => this.state.tableRegionRef.set(this.listRegionRef()));

    // After render, so that every item's template and the labels inside it exist before the check
    // runs.
    afterRenderEffect(() => {
      if (!isDevMode() || this.warnedMissingItemLabel || this.enableItemNavigation() || !this.rendersActivator()) {
        return;
      }

      if (this.unlabelledItemIndexes().size === 0) {
        return;
      }

      this.warnedMissingItemLabel = true;
      console.warn(
        '[ng-advanced-table] A natListItem template with enableRowActivation needs an element marked natListItemLabel ' +
          "to name each item's activator button. Falling back to the row's first visible value."
      );
    });

    // These come before any effect that reads the table.
    this.state.registerLifecycleEffects();
    registerStateWarnings(this.state, this.knownCellTemplateIds);

    this.destroyRef.onDestroy(() => {
      this.natTableService.clearController(this);
    });
  }

  /**
   * Keyed by render index, not `row.id`: row ids come from the consumer's `getRowId` and may
   * contain whitespace, which breaks an `aria-labelledby` reference. Only in the page while the item
   * renders its activator button.
   */
  protected activatorLabelId(index: number): string {
    return `${this.tableElementId()}-item-${index}-label`;
  }

  // No interactive-descendant guard: controls inside fields stack above the activator in CSS, so
  // their events never reach it.
  protected onActivatorClick(event: MouseEvent, row: Row<TData>): void {
    if (event.defaultPrevented || event.button !== 0) {
      return;
    }

    this.rowActivate.emit({ rowData: row.original, row, originalEvent: event });
  }

  protected onActivatorKeydown(event: KeyboardEvent, row: Row<TData>): void {
    if (event.defaultPrevented || !this.natTableService.keyboard().rowActivate(event)) {
      return;
    }

    // Emits through the configured keybinding and suppresses the native activation of the button:
    // Enter/Space would otherwise synthesize a click and emit twice, and Space would scroll the
    // page.
    event.preventDefault();
    this.rowActivate.emit({ rowData: row.original, row, originalEvent: event });
  }

  // Not gated by `enableRowActivation`, which only trades a tab stop in plain mode: in composite
  // mode the focusable gridcell is the activation affordance, as in the table.
  protected onItemClick(event: MouseEvent, row: Row<TData>): void {
    if (event.button !== 0 || event.defaultPrevented || !this.hasActivatableField()) {
      return;
    }

    if (originatesFromInteractiveDescendant(event)) {
      return;
    }

    this.rowActivate.emit({ rowData: row.original, row, originalEvent: event });
  }

  /**
   * Plain mode only: item content that forms its own layer paints over the stretched activator, so
   * a click on it never reaches the button. Labels and focusable elements are skipped here,
   * matching the controls that the stylesheet raises above the activator.
   */
  protected onItemSurfaceClick(event: MouseEvent, row: Row<TData>, withActivator: boolean): void {
    if (withActivator && !originatesFromRaisedControl(event)) {
      this.onItemClick(event, row);
    }
  }

  // Listens on the row, not on its cell: the cell interaction handles Enter, Tab and Escape there first, and
  // stops the event when it does.
  protected onItemKeydown(event: KeyboardEvent, row: Row<TData>): void {
    if (event.defaultPrevented || !this.hasActivatableField()) {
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

    this.rowActivate.emit({ rowData: row.original, row, originalEvent: event });
  }

  public patchState(
    updaters: Partial<{
      [K in keyof NatTableUserState]: Updater<NatTableUserState[K]>;
    }>
  ): void {
    this.state.patchState(updaters);
  }
}
