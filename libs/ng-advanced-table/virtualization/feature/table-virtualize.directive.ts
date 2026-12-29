/* eslint-disable max-lines -- directive shell: input normalization, strategy/controller/engine wiring, reset semantics, and development diagnostics for both fixed-row and remote windowing live behind the one selector; the reactive graph they share does not split without cross-service signal plumbing. */
import { DestroyRef, Directive, computed, effect, inject, input, isDevMode, output, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import {
  NAT_TABLE_BODY_STATE,
  NAT_TABLE_ROW_WINDOW_HOST,
  NatTableRowRenderStrategyRegistry,
  NatTableService,
  hasNatTableStateValueChanged
} from 'ng-advanced-table';
import type { NatTableRowRenderStrategy, NatTableRowWindowHost, NatTableUserState, NatTableVirtualItem } from 'ng-advanced-table';

import type {
  NatTableVirtualRangeChange,
  NatTableVirtualizationOptions,
  NatTableVirtualizerController
} from '../common/table-virtualization.type';
import { NatTableVirtualColumnsService } from '../domain-logic/table-virtual-columns.service';
import { NatTableVirtualFocusService } from '../domain-logic/table-virtual-focus.service';
import { NatTableVirtualLayoutService } from '../domain-logic/table-virtual-layout.service';
import { NatTableVirtualScrollEngine } from '../domain-logic/table-virtual-scroll-engine.service';
import { NatTableVirtualValidationService } from '../domain-logic/table-virtual-validation.service';
import {
  createVirtualItems,
  describeNatTableRemoteWindowingIssues,
  describeNatTableVirtualizationOptionIssues,
  includeVirtualIndex,
  isAppendedRowSequence,
  normalizeNatTableRemoteRowCount,
  normalizeNatTableRowWindowOffset,
  normalizeNatTableVirtualizationOptions,
  rangeToRowIndexes
} from '../utils/table-virtualization.util';

type NatTableVirtualRowModelState = Pick<NatTableUserState, 'sorting' | 'globalFilter' | 'columnFilters' | 'pagination'>;

@Directive({
  selector: 'nat-grid[natTableVirtualize]',
  providers: [
    NatTableVirtualColumnsService,
    NatTableVirtualFocusService,
    NatTableVirtualLayoutService,
    NatTableVirtualScrollEngine,
    NatTableVirtualValidationService
  ],
  host: {
    '[style.--sys-nat-table-virtual-row-height.px]': 'rowHeight()',
    '[style.--sys-nat-table-virtual-scroll-height.px]': 'scrollHeight()'
  }
})
export class NatTableVirtualize<TData extends RowData = RowData> {
  public readonly natTableVirtualize = input.required<NatTableVirtualizationOptions>();
  /**
   * Remote windowing: total logical rows of the dataset the table represents without holding it.
   * The scroll extent, `aria-rowcount` and the `(virtualRangeChange)` indexes take this total, and
   * every logical index outside the loaded window renders as a placeholder row. When omitted, the
   * loaded row model is the full extent.
   */
  public readonly remoteRowCount = input<number | undefined>(undefined);
  /**
   * Remote windowing: logical index of the first `data` row, where the one contiguous loaded window
   * starts. Ignored while `remoteRowCount` is unset. Defaults to `0`.
   */
  public readonly rowWindowOffset = input(0);
  public readonly virtualRangeChange = output<NatTableVirtualRangeChange>();
  private readonly state = inject<NatTableRowWindowHost<TData>>(NAT_TABLE_ROW_WINDOW_HOST);
  private readonly natTableService = inject<NatTableService<TData>>(NatTableService);
  private readonly registry = inject(NatTableRowRenderStrategyRegistry);
  private readonly engine = inject<NatTableVirtualScrollEngine<TData>>(NatTableVirtualScrollEngine);
  private readonly layout = inject<NatTableVirtualLayoutService<TData>>(NatTableVirtualLayoutService);
  private readonly focus = inject<NatTableVirtualFocusService<TData>>(NatTableVirtualFocusService);
  private readonly validation = inject<NatTableVirtualValidationService<TData>>(NatTableVirtualValidationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly normalizedOptions = computed(() => normalizeNatTableVirtualizationOptions(this.natTableVirtualize()));
  protected readonly rowHeight = computed(() => this.normalizedOptions().rowHeight);

  /** Kept free of any row-model read, because core consumes it while building the TanStack options. */
  private readonly normalizedRemoteRowCount = computed(() => normalizeNatTableRemoteRowCount(this.remoteRowCount()));

  /** The remote total under remote windowing, else the row model. */
  private readonly logicalRowCount = computed(() => {
    const loadedRowCount = this.state.bodyRows().length;
    const remoteRowCount = this.normalizedRemoteRowCount();

    return remoteRowCount === null ? loadedRowCount : Math.max(remoteRowCount, loadedRowCount);
  });

  /** Clamped into the remote extent; `0` outside remote windowing. */
  private readonly normalizedRowWindowOffset = computed(() =>
    normalizeNatTableRowWindowOffset(this.rowWindowOffset(), this.normalizedRemoteRowCount(), this.state.bodyRows().length)
  );

  /**
   * The focused row stays mounted while it scrolls out of range, so that roving grid focus never
   * lands on a removed cell.
   */
  private readonly virtualItems = computed<readonly NatTableVirtualItem[]>(() => {
    const rowCount = this.logicalRowCount();
    const mountedIndexes = rangeToRowIndexes(this.engine.range(), rowCount);

    return createVirtualItems(
      includeVirtualIndex(mountedIndexes, this.focus.focusedLogicalIndex(), rowCount),
      this.rowHeight(),
      this.state.subHeaderRowOffsets()
    );
  });

  private readonly totalSize = computed(
    () => (this.logicalRowCount() + (this.state.subHeaderRowOffsets().at(-1) ?? 0)) * this.rowHeight()
  );

  /**
   * `0` while a state row replaces the body. Measured offsets drift by 1/64px as the region
   * scrolls, and every change restyles the whole grid, so sub-pixel differences are ignored.
   */
  protected readonly scrollHeight = computed(
    () => (this.state.bodyState() === NAT_TABLE_BODY_STATE.rows ? this.layout.bodyOffset() + this.totalSize() : 0),
    { equal: (previous, current) => Math.abs(previous - current) < 0.5 }
  );

  private readonly controller: NatTableVirtualizerController = {
    items: this.virtualItems,
    rowHeight: this.rowHeight,
    rowCount: this.logicalRowCount,
    rowWindowOffset: this.normalizedRowWindowOffset,
    measure: () => this.engine.measure(),
    scrollToIndex: (index, options) => this.engine.scrollToIndex(index, options?.align ?? 'auto'),
    scrollToOffset: (offset) => this.engine.scrollToOffset(offset)
  };

  private readonly strategy: NatTableRowRenderStrategy = {
    items: this.virtualItems,
    totalSize: this.totalSize,
    rowHeight: this.rowHeight,
    logicalRowCount: this.normalizedRemoteRowCount,
    rowWindowOffset: this.normalizedRowWindowOffset
  };

  public constructor() {
    const unregister = this.registry.register(this.strategy);

    this.engine.connect(this.normalizedOptions, this.logicalRowCount);
    this.focus.connect(this.controller);
    this.validation.connect(this.rowHeight, this.virtualItems, this.logicalRowCount);
    this.destroyRef.onDestroy(unregister);
    this.registerOptionValidationEffect();
    this.registerRowModelResetEffect();
    this.registerRangeChangeEffect();
  }

  /**
   * The engine range, not `virtualItems`, whose retained focused row can sit far outside it and
   * misreport the position.
   */
  private readonly mountedRange = computed<NatTableVirtualRangeChange>(
    () => {
      const indexes = rangeToRowIndexes(this.engine.range(), this.logicalRowCount());

      return { startIndex: indexes.at(0) ?? 0, endIndex: indexes.at(-1) ?? -1, count: indexes.length };
    },
    {
      equal: (previous, current) =>
        previous.startIndex === current.startIndex && previous.endIndex === current.endIndex && previous.count === current.count
    }
  );

  private registerRangeChangeEffect(): void {
    effect(() => {
      const range = this.mountedRange();

      untracked(() => this.virtualRangeChange.emit(range));
    });
  }

  /**
   * The custom equality collapses unrelated state traffic (per-frame columnSizing updates during a
   * drag-resize, selection, visibility), so that the reset effect below never re-measures for it.
   */
  private readonly rowModelState = computed<NatTableVirtualRowModelState>(
    () => {
      const { sorting, globalFilter, columnFilters, pagination } = this.state.mergedState();

      return { sorting, globalFilter, columnFilters, pagination };
    },
    { equal: (previous, current) => !hasNatTableStateValueChanged(previous, current) }
  );

  private readonly rowIdSequence = computed(() => this.state.bodyRows().map((row) => row.id));

  private registerRowModelResetEffect(): void {
    let previous: {
      readonly bodyState: ReturnType<NatTableRowWindowHost<TData>['bodyState']>;
      readonly rowIdSequence: readonly string[];
      readonly rowModelState: NatTableVirtualRowModelState;
      readonly remoteRowCount: number | null;
    } | null = null;

    effect(() => {
      // Tracked so that any data replacement re-measures, but not part of the reset condition:
      // live-polling consumers replace the array with identical row ids every cycle, and that must
      // not yank the reader back to the top.
      this.state.data();

      const bodyState = this.state.bodyState();
      const rowIdSequence = this.rowIdSequence();
      const rowModelState = this.rowModelState();
      const remoteRowCount = this.normalizedRemoteRowCount();

      // Tracked so that a rowHeight or window offset change re-measures the mounted rows, without
      // resetting.
      this.rowHeight();
      this.normalizedRowWindowOffset();

      // The computed's custom equality keeps the previous rowModelState object, so a reference
      // comparison suffices.
      //
      // A pure append is not a reset: every row the reader is looking at is still where it was.
      //
      // Under remote windowing the row ids are exempt: swapping the loaded window is the normal
      // fill after the reader scrolled somewhere.
      const shouldReset =
        previous !== null &&
        (previous.bodyState !== bodyState ||
          previous.rowModelState !== rowModelState ||
          previous.remoteRowCount !== remoteRowCount ||
          (remoteRowCount === null && !isAppendedRowSequence(previous.rowIdSequence, rowIdSequence)));

      previous = { bodyState, rowIdSequence, rowModelState, remoteRowCount };

      untracked(() => {
        const focusTargetIndex = shouldReset ? this.focus.prepareRowModelReset() : null;

        this.controller.measure();

        if (shouldReset) {
          if (focusTargetIndex === null) {
            this.controller.scrollToOffset(0);
          } else {
            this.controller.scrollToIndex(focusTargetIndex, { align: 'auto' });
          }
        }
      });
    });
  }

  private registerOptionValidationEffect(): void {
    if (!isDevMode()) {
      return;
    }

    effect(() => {
      for (const issue of describeNatTableVirtualizationOptionIssues(this.natTableVirtualize())) {
        console.warn(`[ng-advanced-table] natTableVirtualize.${issue}`);
      }
    });

    effect(() => {
      const issues = describeNatTableRemoteWindowingIssues({
        remoteRowCount: this.remoteRowCount(),
        rowWindowOffset: this.rowWindowOffset(),
        rowHeight: this.rowHeight(),
        loadedRowCount: this.state.bodyRows().length,
        hasClientSorting: !this.natTableService.manualSorting() && this.hasClientSortingInput(),
        hasClientFiltering: !this.natTableService.manualFiltering() && this.hasClientFilteringInput(),
        hasClientPagination: !this.natTableService.manualPagination() && this.natTableService.hasPagination(),
        hasSubHeaders: this.hasSubHeaderConfiguration()
      });

      for (const issue of issues) {
        console.warn(`[ng-advanced-table] ${issue}`);
      }
    });
  }

  /** The sort UI enabler, or an active sorting state. */
  private hasClientSortingInput(): boolean {
    return this.natTableService.enableSorting() || this.state.mergedState().sorting.length > 0;
  }

  /** A registered search control, or active filter state. */
  private hasClientFilteringInput(): boolean {
    const { globalFilter, columnFilters } = this.state.mergedState();

    return this.natTableService.hasSearch() || globalFilter.trim() !== '' || columnFilters.length > 0;
  }

  /**
   * Read from the table meta: core disables the groups themselves under remote windowing, so the
   * rendered offsets cannot reveal the configuration.
   */
  private hasSubHeaderConfiguration(): boolean {
    const meta = this.natTableService.controller()?.table.options.meta;

    return typeof meta?.natTableSubHeaderColumnId === 'string';
  }
}
