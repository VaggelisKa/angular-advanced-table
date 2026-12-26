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
import { registerStateWarnings } from '../domain-logic/table-state-warnings';
import { NatTableService } from '../domain-logic/table.service';
import { NatTableState } from '../domain-logic/table.state';
import { isSpaceShortcutKey } from '../hotkey-a11y/utils/shortcut-parsing.util';
import { NatListItemOutlet } from '../ui/list-item-outlet.directive';
import { NatListItemTemplate } from '../ui/list-item-template.directive';
import { NatListPointerSurface } from '../ui/list-pointer-surface.directive';
import { NatMovedFocus } from '../ui/moved-focus.directive';
import { NatTableCellTemplateInjector } from '../ui/table-cell-template-injector.directive';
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
import { findRowCell, hasStaticLabel, isSrOnlyLabel } from './utils/list-column.util';
import { resolveListFieldWidth } from './utils/list-flow-layout.util';
import { buildListStateTemplateContext, resolveListStateView } from './utils/list-state.util';

/**
 * SPIKE: list renderer sharing the table engine (`NatTableState`).
 *
 * Renders each row as a stacked list item whose fields follow the visible
 * column order, so sorting, filtering, column order, and column visibility
 * state drive the list exactly as they drive the table. Implements
 * `NatTableUiController`, so surface-bound companion controls resolve it.
 *
 * `enableItemNavigation` opts into the table's composite grid pattern
 * (`@angular/aria/grid` + the cell-interaction model) with one gridcell per
 * item.
 *
 * Deliberately omitted: column resizing, pinning, header measurement, and
 * reorder DOM affordances — consumers drive sorting and field order through
 * surface state / `patchState`.
 */
@Component({
  selector: 'nat-list',
  exportAs: 'natList',
  // A runtime state binding, not a theme default — exempt from the "never
  // declare --nat-table-* tokens on hosts" rule, and it targets the internal
  // `--sys-*` bridge anyway.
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
    NatListItemOutlet,
    NatListPointerSurface,
    NatMovedFocus,
    NatTableCellTemplateInjector,
    NatTableCellInteraction,
    NgTemplateOutlet
  ],
  providers: [NatTableState, NatTableA11yService, NatTableCellControlManager, NatTableClosedPopupExit, NatTableMousePress],
  templateUrl: './list.html',
  styleUrl: './list.css'
})
export class NatList<TData extends RowData = RowData> implements NatTableUiController<TData> {
  // ─── Inputs ───

  /** Row data rendered by the list. */
  public readonly data = input.required<readonly TData[]>();
  /** TanStack column definitions for the current row type. */
  public readonly columns = input.required<readonly ColumnDef<TData, unknown>[]>();
  /** Accessible name announced for the list. */
  public readonly accessibleName = input<string | undefined>(undefined);
  /** Data lifecycle status. The list renders state items; consumers still own loading, retry, and error handling. */
  public readonly dataStatus = input<NatTableDataStatus>(NAT_TABLE_DATA_STATUS.success);
  /** Optional error payload. */
  public readonly error = input<unknown>(null);
  /** Optional override for the global filter implementation. */
  public readonly globalFilterFn = input<FilterFn<TData>>();
  /** Optional row id resolver. Defaults to a string/number `row.id`, then a namespaced positional fallback. */
  public readonly getRowId = input<NatTableRowIdGetter<TData>>();
  /**
   * Enables row selection state. Pair with a selection column (for example
   * `withNatTableSelectionColumn(...)`) to render a per-item checkbox; the
   * item then carries `data-selected` for styling.
   */
  public readonly enableRowSelection = input(false, { transform: booleanAttribute });
  /** Selection cardinality when enabled: `'multiple'` (default) or `'single'`. */
  public readonly selectionMode = input<'single' | 'multiple'>('multiple');
  /**
   * Makes items activatable: each item renders a stretched activator button
   * that emits `rowActivate` on click and Enter/Space.
   *
   * A real `<button>` rather than a focusable `<li>`: a focusable listitem
   * exposes no interactive role, so assistive technology would announce it as
   * plain text with no way to discover that Enter does anything (WCAG 4.1.2).
   * Opt-in because it adds a tab stop per item.
   *
   * With `enableItemNavigation` the activator is not rendered: the focusable
   * gridcell already carries an interactive role, so items activate on click
   * and on the `rowActivate` shortcut directly, exactly like table rows.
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
   * Renderer-level sub-header gate, on by default. Set to `false` to ignore
   * `subHeaderColumn`/`subHeaderOrder` on this list only — useful when the
   * same bound config drives another renderer that should keep its groups.
   */
  public readonly enableSubHeaders = input(true, { transform: booleanAttribute });
  /**
   * Enables composite item navigation (the APG layout-grid pattern, shared
   * with `NatGrid`): the list becomes one tab stop, Up/Down arrows move a
   * roving focus between items, Enter steps into an item's controls, Tab
   * cycles through them, and Escape returns to the item. Items render as
   * `role="row"`/`role="gridcell"` instead of plain list items, items emit
   * `rowActivate` on click and on the `rowActivate` shortcut, and native
   * controls inside fields are managed into the roving tab order.
   *
   * Opt-in: the default plain list keeps browse-mode-friendly `role="list"`
   * semantics, which suit short lists; composite navigation suits long lists
   * where one tab stop per item would make keyboard traversal expensive.
   */
  // One tab stop for the whole list, roving focus between items via
  // `@angular/aria`'s grid, one gridcell per item, and the cell-interaction
  // model for controls inside items. The `<ul>` keeps HTML validity (ul only
  // permits li children), while `role="grid"`/`role="row"`/`role="gridcell"`
  // replace list semantics. (Notes on the template live here because the
  // package ships template comments.)
  public readonly enableItemNavigation = input(false, { transform: booleanAttribute });

  /**
   * How fields are laid out inside one item. `grid` (default) places each
   * field in a named grid area; `flow` renders the fields as a wrapping row of
   * slots sized by `--nat-list-field-width-<column-id>`: fields that fit stay
   * aligned across items, a field whose value is wider than its slot widens
   * to it, and the fields that no longer fit the line wrap to the next line
   * in that item only. See `NatListItemLayout`.
   */
  public readonly itemLayout = input<NatListItemLayout>(NAT_LIST_ITEM_LAYOUT.grid);

  // ─── Outputs ───

  /** Emits when an item's activator button is clicked or keyboard-activated. */
  public readonly rowActivate = output<NatTableRowActivateEvent<TData>>();

  // ─── Injected services ───

  // Optional so a missing provider fails with an actionable message, not a raw NG0201.
  private readonly natTableService = requireNatTableService(
    inject<NatTableService<TData>>(NatTableService, { optional: true }),
    'nat-list'
  );

  private readonly state = inject<NatTableState<TData>>(NatTableState);
  private readonly a11yService = inject<NatTableA11yService<TData>>(NatTableA11yService);
  private readonly destroyRef = inject(DestroyRef);

  // ─── NatTableUiController contract ───

  public readonly enablePagination = this.state.enablePagination;
  public readonly enableGlobalFilter = this.state.enableGlobalFilter;
  public readonly table = this.state.table;

  public flushTableOptions(): void {
    this.state.flushTableOptions();
  }

  /** Stable DOM id for the rendered `<ul>` element. */
  public readonly tableElementId = this.state.tableElementId;
  /** Scrollable wrapper around the rendered list for companion scroll controls. */
  public readonly tableScrollContainer = computed(() => this.listRegionRef()?.nativeElement ?? null);
  /** Resolved locale id (from the surface or the built-in English default). */
  public readonly localeId = this.state.localeId;

  // ─── State-derived template aliases ───

  protected readonly bodyRows = this.state.bodyRows;
  protected readonly visibleColumns = this.state.visibleColumns;
  protected readonly bodyState = this.state.bodyState;

  /**
   * Whether at least one visible column still participates in row activation.
   * Keyboard activation targets the whole item (focus never sits on a field),
   * so when every visible column sets `meta.rowActivation: false` the item has
   * no activatable surface at all: composite Enter/Space and item-padding
   * clicks stop emitting, and plain mode renders no activator button.
   */
  protected readonly hasActivatableField = computed(
    () =>
      // A `natListItem` template shows no fields, so column `meta` cannot switch its activation off.
      this.itemTemplateRef() !== null || this.visibleColumns().some((column) => column.columnDef.meta?.rowActivation !== false)
  );

  /** Plain-mode activator gate: the consumer opt-in plus at least one activatable field. */
  // The activator is a real button, so the activation affordance has an
  // interactive role (WCAG 4.1.2): a focusable listitem announces as plain
  // text. A stretched sibling rather than a wrapper: nesting the fields (and
  // e.g. a selection checkbox) inside a button would be invalid HTML and can
  // hide the nested controls from assistive technology. Interactive
  // descendants stack above it in CSS, which replaces the old event-origin
  // guard. Named by the item's FIRST visible field (label + value), so screen
  // readers get a concise name instead of re-hearing the whole item; the id is
  // index-keyed because row ids are consumer input and may contain characters
  // invalid in an id list. Trade-off, documented in the docs topic: the
  // stretched overlay owns mousedown, so field text cannot be mouse-selected
  // while activation is enabled.
  protected readonly rendersActivator = computed(() => this.enableRowActivation() && this.hasActivatableField());

  /**
   * Default stacked `grid-template-areas` for a list item: one row per visible
   * column, named by column id. Written to the internal `--sys-*` bridge so a
   * consumer's `--nat-list-item-areas` (plus `-columns`) can lay out the
   * named field areas freely; each field carries `grid-area: <column-id>`.
   */
  protected readonly defaultItemAreas = computed(() =>
    this.visibleColumns()
      .map((column) => `'${column.id}'`)
      .join(' ')
  );

  protected readonly isFlowLayout = computed(() => this.itemLayout() === NAT_LIST_ITEM_LAYOUT.flow);

  /**
   * Per-column `flex-basis` values for the `flow` layout, written to each
   * field's `--sys-nat-table-list-field-width` bridge: the consumer's
   * `--nat-list-field-width-<column-id>` token, defaulting to an equal split
   * of the visible fields. `null` in the `grid` layout, so no inline style is
   * rendered.
   */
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
  protected readonly resolvedListKeyboardInstructions = this.state.resolvedListKeyboardInstructions;
  protected readonly listAriaLabel = this.state.tableAriaLabel;

  /**
   * Rendered loading/empty/error item, or `null` while rows are shown. Keeps
   * the three states on one markup shape so they share a base design.
   */
  protected readonly stateView = computed(() =>
    resolveListStateView(this.bodyState(), {
      [NAT_TABLE_BODY_STATE.loading]: this.resolvedLoadingState(),
      [NAT_TABLE_BODY_STATE.empty]: this.resolvedEmptyState(),
      [NAT_TABLE_BODY_STATE.error]: this.resolvedErrorState()
    })
  );

  // ─── Consumer state templates (same directives the table accepts) ───

  private readonly loadingTemplate = contentChild(NatTableLoadingTemplate);
  private readonly emptyTemplate = contentChild(NatTableEmptyTemplate);
  private readonly errorTemplate = contentChild(NatTableErrorTemplate);
  private readonly subHeaderTemplate = contentChild(NatTableSubHeaderTemplate);
  private readonly cellTemplateDirectives = contentChildren(NatTableCellTemplate);
  private readonly itemTemplate = contentChild(NatListItemTemplate);

  // ─── Sub-header groups (delegated to state) ───

  /** Unused here. A class that extends the list can read it. */
  protected readonly subHeaderGroups = this.state.subHeaderGroups;

  /** Sub-headers and rows in display order. A row brings its index among the rows. */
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

  /** Projected `natTableCell` templates by column id; a column without one renders its column definition. */
  protected readonly cellTemplates = computed(() =>
    indexCellTemplates<NatTableCellTemplateContext<TData>>(this.cellTemplateDirectives())
  );

  /**
   * Template ids to check against the columns. Reads the column definitions so
   * the check re-runs when they change.
   */
  private readonly knownCellTemplateIds = computed(() => {
    this.columns();

    return [...this.cellTemplates().keys()];
  });

  protected getCellTemplateContext(cell: Cell<TData, unknown>, rowIndex: number): NatTableCellTemplateContext<TData> {
    return this.state.getCellTemplateContext(cell, rowIndex, 'list');
  }

  // ─── Item template (`natListItem`) ───

  /** Projected `natListItem` template, or `null` to render the built-in fields. */
  protected readonly itemTemplateRef = computed<TemplateRef<NatListItemTemplateContext<TData>> | null>(() => {
    const templateRef = this.itemTemplate()?.templateRef;

    return templateRef ? (templateRef as TemplateRef<NatListItemTemplateContext<TData>>) : null;
  });

  /** Visible column ids in display order; one stable array per column change, so item contexts stay cached. */
  private readonly visibleColumnIds = computed<readonly string[]>(() => this.visibleColumns().map((column) => column.id));

  private readonly itemOutlets = viewChildren(NatListItemOutlet);

  /** Render indexes of templated items that hold no `natListItemLabel` element. */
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

  /** Cached per row so an unchanged item hands the outlet the same object on every pass. */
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

  /**
   * Whether the activator falls back to a generated name: the item renders a
   * `natListItem` template that marked no `natListItemLabel` element.
   */
  protected usesFallbackActivatorName(index: number): boolean {
    return this.itemTemplateRef() !== null && this.unlabelledItemIndexes().has(index);
  }

  /**
   * Fallback activator name for a templated item without a label: the first
   * visible column holding text or a number, so a leading selection or action
   * column does not turn the name into the row id.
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

  /**
   * Active consumer state template plus its context, or `null` to fall back to
   * the built-in indicator and message. The template replaces the state item's
   * content while keeping the shared `list-state` shell and its style tokens.
   */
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

  // ─── A11y (delegated to service) ───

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

    // Keyboard instructions only exist in composite mode — a plain list has
    // no grid keyboard model to describe.
    if (this.enableItemNavigation() && this.resolvedListKeyboardInstructions().trim()) {
      ids.push(this.tableKeyboardInstructionsId());
    }

    return ids.length ? ids.join(' ') : null;
  });

  // ─── DOM-coupled state ───

  private readonly listRegionRef = viewChild<ElementRef<HTMLElement>>('listRegion');

  // ─── Template-bound util aliases ───

  protected readonly resolveColumnLabel = resolveColumnLabel<TData>;

  protected readonly cellForColumn = findRowCell<TData>;

  /** The field's `flow` width value, or `null` in the `grid` layout. */
  protected fieldWidth(columnId: string): string | null {
    return this.flowFieldWidths()?.get(columnId) ?? null;
  }

  protected readonly hasStaticLabel = hasStaticLabel<TData>;

  protected readonly isSrOnlyLabel = isSrOnlyLabel<TData>;

  /**
   * Selected flag for a list item, or `null` when selection is disabled.
   *
   * Exposed as `data-selected` rather than `aria-selected`: `aria-selected` is
   * invalid on `role="listitem"`, and the selection control inside the item
   * (a real checkbox) already conveys state to assistive technology. In
   * composite mode the item row additionally carries `aria-selected` (valid on
   * `role="row"`) via `rowAriaSelected`, mirroring the table.
   */
  protected rowSelectedAttribute(row: Row<TData>): string | null {
    return this.enableRowSelection() ? String(row.getIsSelected()) : null;
  }

  /** `aria-selected` for a composite-mode item row, mirroring `NatGrid`. */
  protected rowAriaSelected(row: Row<TData>): boolean | null {
    return this.enableRowSelection() ? row.getIsSelected() : null;
  }

  /** Leaf header contexts by column id, for rendering non-string header defs as field labels. */
  protected readonly leafHeaderContexts = computed<Map<string, HeaderContext<TData, unknown>>>(() => {
    const leafHeaders = this.state.headerGroups().at(-1)?.headers ?? [];

    return new Map(
      leafHeaders.filter((header) => !header.isPlaceholder).map((header) => [header.column.id, header.getContext()] as const)
    );
  });

  // ─── Constructor ───

  public constructor() {
    // Prepares native controls inside `[natTableCellInteraction]` gridcells (roving
    // `tabindex="-1"` + managed-widget marker). Inert in plain list mode:
    // only the composite branch renders `[natTableCellInteraction]` elements, so the
    // manager finds no owned cells until item navigation is enabled.
    inject(NatTableCellControlManager).startCellControlPreparation();
    // Listens from the moment it is created.
    inject(NatTableClosedPopupExit);

    this.natTableService.setController(this);

    // ── Accessibility copy ──
    // The shared a11y effects self-register in the service constructor; the
    // list selects its announcement copy (items/fields, not rows/columns) and
    // registers the list-renderer set — the `aria-multiselectable` writer
    // (self-gating on a rendered `[role="grid"]`) and keybinding validation.
    // Column-resize announcements stay `registerGridEffects`-only.
    this.a11yService.setRenderer('list');
    this.a11yService.registerListEffects();

    // ── Signal-based input bridging (same pattern as NatGrid) ──
    effect(() => this.state.data.set(this.data()));
    effect(() => this.state.columnDefs.set(this.columns()));
    effect(() => this.state.dataStatus.set(this.dataStatus()));
    effect(() => this.state.error.set(this.error()));
    effect(() => this.state.globalFilterFn.set(this.globalFilterFn()));
    effect(() => this.state.getRowId.set(this.getRowId()));
    effect(() => this.state.accessibleName.set(this.accessibleName()));
    effect(() => this.state.enableRowSelection.set(this.enableRowSelection()));
    effect(() => this.state.selectionMode.set(this.selectionMode()));
    effect(() => this.state.subHeaderColumn.set(this.subHeaderColumn()));
    effect(() => this.state.subHeaderOrder.set(this.subHeaderOrder()));
    effect(() => this.state.enableSubHeaders.set(this.enableSubHeaders()));

    effect(() => this.state.tableRegionRef.set(this.listRegionRef()));

    // After render, so every item's template (and the labels inside it) exists
    // before the check runs.
    afterRenderEffect(() => {
      // Item navigation renders no activator button, so there is nothing to name.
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

    // Seed and options sync come before any effect that reads the table.
    this.state.registerSeedEffect();
    this.state.registerOptionsSyncEffect();
    registerStateWarnings(this.state, this.knownCellTemplateIds);

    this.destroyRef.onDestroy(() => {
      this.natTableService.clearController(this);
    });
  }

  // ─── Row activation ───

  /**
   * Id of the item's first visible field, naming the activator button via
   * `aria-labelledby`. Keyed by render index, not `row.id`: row ids come from
   * the consumer's `getRowId` and may contain whitespace or other characters
   * that break an id reference (`aria-labelledby` is a space-separated list),
   * which would leave the activator with no accessible name.
   */
  protected activatorLabelId(index: number): string {
    return `${this.tableElementId()}-item-${index}-label`;
  }

  // No interactive-descendant guard here: the activator is a stretched sibling
  // of the fields, so events from controls inside fields never reach it — they
  // stack above it in CSS.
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

    // Emit through the configured keybinding (so a surface rebind applies to
    // the list) and suppress the button's own native activation: without this,
    // Enter/Space would synthesize a click and emit twice, and Space would
    // scroll the page.
    event.preventDefault();
    this.rowActivate.emit({ rowData: row.original, row, originalEvent: event });
  }

  // ─── Composite-mode item activation (mirrors NatGrid's row handlers) ───

  // Bound on the item row (not the gridcell) so the cell-interaction model on
  // the cell handles Enter/Tab/Escape first and stops propagation when it
  // does; only unhandled events bubble here. Emits unconditionally like table
  // rows — the focusable gridcell is the activation affordance, so
  // `enableRowActivation` (a plain-mode tab-stop trade-off) does not gate it.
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
   * Plain mode: item content that forms its own layer (a projected template, a
   * cell component with a positioned or transformed wrapper) paints over the
   * stretched activator, so a click on it never reaches the button. The button
   * stays the keyboard and assistive-technology affordance; this only keeps
   * pointer activation working. Fields that opt out through
   * `meta.rowActivation: false` and interactive controls are skipped by
   * `onItemClick`; labels and focusable elements are skipped here, matching the
   * controls the stylesheet raises above the activator. Composite mode already
   * listens on the item.
   */
  protected onItemSurfaceClick(event: MouseEvent, row: Row<TData>, withActivator: boolean): void {
    if (withActivator && !originatesFromRaisedControl(event)) {
      this.onItemClick(event, row);
    }
  }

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

  // ─── NatTableUiController implementation (delegates to state) ───

  public patchState(
    updaters: Partial<{
      [K in keyof NatTableUserState]: Updater<NatTableUserState[K]>;
    }>
  ): void {
    this.state.patchState(updaters);
  }
}
