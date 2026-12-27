import { Component, booleanAttribute, computed, effect, inject, input, output, untracked } from '@angular/core';

import type {
  ColumnFiltersState,
  ColumnOrderState,
  ColumnPinningState,
  ColumnSizingState,
  PaginationState,
  RowSelectionState,
  SortingState
} from '@tanstack/angular-table';

import type {
  NatTableAccessibilityText,
  NatTableKeybindings,
  NatTableMode,
  NatTableModeConfiguration,
  NatTableQueryState,
  NatTableUserState,
  NatTableViewState,
  VisibilityState
} from 'ng-advanced-table';
import { NatTableService } from 'ng-advanced-table';

import { NAT_TABLE_QUERY_STATE_KEYS, NAT_TABLE_VIEW_STATE_KEYS } from '../../common/state-split.const';
import { createControlledSlices } from '../../domain-logic/controlled-slices';
import { hasSameControlledState } from '../../utils/controlled-state.util';
import type { NatTableStateDiff, SliceEmitter } from '../../utils/table-state-diff.util';
import { computeEmittedStateDiff } from '../../utils/table-state-diff.util';

@Component({
  selector: 'nat-table-surface',
  template: `<div class="surface">
    <ng-content />
  </div>`,
  styleUrl: './table-surface.css',
  providers: [NatTableService]
})
export class NatTableSurface {
  /**
   * Two-way bindable query slices. A slice you set is controlled; the others follow the table. With
   * a one-way `[query]` binding, a controlled slice changes only when you bind a new value, so you
   * can reject a proposal from `queryChange`.
   */
  // eslint-disable-next-line @angular-eslint/prefer-signal-model -- a model writes its own value on emit, so a one-way binding could not reject a proposal.
  public readonly query = input<Partial<NatTableQueryState>>({});
  public readonly queryChange = output<Partial<NatTableQueryState>>();
  /** Two-way bindable view slices. A slice you set is controlled; the others follow the table. */
  // eslint-disable-next-line @angular-eslint/prefer-signal-model -- see `query`.
  public readonly state = input<Partial<NatTableViewState>>({});
  public readonly stateChange = output<Partial<NatTableViewState>>();
  /** One-time seed for any slice, query or view. */
  public readonly initialState = input<Partial<NatTableUserState>>({});
  /**
   * `'auto'` is client-side and `'manual'` is server-side or external. Takes one value for all
   * slices or one per slice.
   */
  public readonly mode = input<NatTableMode | NatTableModeConfiguration>('auto');

  /** Total page count for manual (server-side) pagination. */
  public readonly manualPageCount = input<number | undefined>(undefined);
  /** Enables polite live announcements for sort/filter/pagination changes. */
  public readonly enableAnnouncements = input(true, { transform: booleanAttribute });
  public readonly stickyHeader = input(true, { transform: booleanAttribute });
  /** Off by default: one sort column at a time. */
  public readonly enableMultiSort = input(false, { transform: booleanAttribute });
  /**
   * Locale id for the generated accessibility copy. Resolved by RFC 4647 lookup against the ids
   * registered with `provideNatTableLocales()` and the companion `provideNatTable*Locales()`
   * helpers, so a registered `da` also serves `da-DK`. An id that matches nothing falls back to
   * English copy while still formatting numbers for this id.
   */
  public readonly locale = input<string | undefined>(undefined);
  public readonly accessibilityText = input<NatTableAccessibilityText>({});
  public readonly keybindings = input<NatTableKeybindings>({});
  /** `'onEnd'` (default) applies the width on pointer release, `'onChange'` live. */
  public readonly columnResizeMode = input<'onEnd' | 'onChange'>('onEnd');
  /**
   * `'fill'` (default) stretches the columns to fill the container. With `'fixed'`, column widths
   * are authoritative and the region scrolls horizontally, giving pixel-exact resizing.
   */
  public readonly columnSizingMode = input<'fill' | 'fixed'>('fill');
  /** Off by default. A column overrides this with `enableResizing`. */
  public readonly enableColumnResizing = input(false, { transform: booleanAttribute });
  /**
   * Enables column drag/drop, keyboard reordering and the menu's move items. Off by default. A
   * column overrides this with `meta.reorderable`.
   */
  public readonly enableReordering = input(false, { transform: booleanAttribute });
  /**
   * Enables the built-in header sort UI. Off by default. A column overrides this with
   * `enableSorting`. Gates only the sort button and indicator: sort state and programmatic
   * `setSorting` work regardless. (`enableSortActions` on the header-actions helper is a second,
   * independent UI gate.)
   */
  public readonly enableSorting = input(false, { transform: booleanAttribute });
  /** Off by default. A column overrides this with `enablePinning`. */
  public readonly enablePinning = input(false, { transform: booleanAttribute });
  /** Falls back to the inherited CDK direction, then `'ltr'`. */
  public readonly direction = input<'ltr' | 'rtl'>();

  public readonly sortingChange = output<SortingState>();
  public readonly globalFilterChange = output<string>();
  public readonly columnFiltersChange = output<ColumnFiltersState>();
  public readonly columnVisibilityChange = output<VisibilityState>();
  public readonly columnOrderChange = output<ColumnOrderState>();
  public readonly columnPinningChange = output<ColumnPinningState>();
  public readonly columnSizingChange = output<ColumnSizingState>();
  public readonly paginationChange = output<PaginationState>();
  public readonly rowSelectionChange = output<RowSelectionState>();

  private readonly natTableService = inject(NatTableService);

  /** `null` until the first (seed) report, which only sets the baseline. */
  private previousTableState: NatTableUserState | null = null;

  private readonly querySlices = createControlledSlices(
    this.query,
    (query) => this.queryChange.emit(query),
    NAT_TABLE_QUERY_STATE_KEYS
  );

  private readonly viewSlices = createControlledSlices(this.state, (state) => this.stateChange.emit(state), NAT_TABLE_VIEW_STATE_KEYS);

  private readonly controlledState = computed(() => ({ ...this.querySlices.controlled(), ...this.viewSlices.controlled() }), {
    equal: hasSameControlledState
  });

  public constructor() {
    // State manager → initiator: committed state becomes `[(query)]`, `[(state)]`, and the slice outputs.
    effect(() => {
      const nextState = this.natTableService.stateChanges();

      if (nextState) {
        this.emitStateSliceChanges(nextState);
      }
    });

    // Initiator → state manager: the service reads these signals directly.
    this.natTableService.connect({
      state: this.controlledState,
      initialState: this.initialState,
      mode: this.mode,
      manualPageCount: this.manualPageCount,
      enableAnnouncements: this.enableAnnouncements,
      stickyHeader: this.stickyHeader,
      enableMultiSort: this.enableMultiSort,
      locale: this.locale,
      accessibilityText: this.accessibilityText,
      keybindings: this.keybindings,
      columnResizeMode: this.columnResizeMode,
      columnSizingMode: this.columnSizingMode,
      enableColumnResizing: this.enableColumnResizing,
      enableReordering: this.enableReordering,
      enableSorting: this.enableSorting,
      enablePinning: this.enablePinning,
      direction: this.direction
    });
  }

  private emitStateSliceChanges(nextState: NatTableUserState): void {
    const prev = this.previousTableState ?? this.natTableService.seedReport ?? nextState;

    this.previousTableState = nextState;

    const diff = computeEmittedStateDiff(
      prev,
      nextState,
      untracked(this.controlledState),
      this.natTableService.takeStateChangeSlices()
    );

    const changedKeys = new Set(
      [...NAT_TABLE_QUERY_STATE_KEYS, ...NAT_TABLE_VIEW_STATE_KEYS].filter((key) => diff[`${key}Changed` as keyof NatTableStateDiff])
    );

    this.querySlices.echo(nextState, changedKeys);
    this.viewSlices.echo(nextState, changedKeys);

    // In declaration order, which consumers see.
    const sliceEmitters: readonly SliceEmitter[] = [
      [diff.sortingChanged, (): void => this.sortingChange.emit(nextState.sorting)],
      [diff.globalFilterChanged, (): void => this.globalFilterChange.emit(nextState.globalFilter)],
      [diff.columnFiltersChanged, (): void => this.columnFiltersChange.emit(nextState.columnFilters)],
      [diff.columnVisibilityChanged, (): void => this.columnVisibilityChange.emit(nextState.columnVisibility)],
      [diff.columnOrderChanged, (): void => this.columnOrderChange.emit(nextState.columnOrder)],
      [diff.columnPinningChanged, (): void => this.columnPinningChange.emit(nextState.columnPinning)],
      [diff.columnSizingChanged, (): void => this.columnSizingChange.emit(nextState.columnSizing)],
      [diff.paginationChanged, (): void => this.paginationChange.emit(nextState.pagination)],
      [diff.rowSelectionChanged, (): void => this.rowSelectionChange.emit(nextState.rowSelection)]
    ];

    for (const [changed, emit] of sliceEmitters) {
      if (changed) {
        emit();
      }
    }
  }
}
