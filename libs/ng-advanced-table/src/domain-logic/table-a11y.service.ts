/* eslint-disable max-lines -- a11y service residual: DI + the liveMessage signal + snapshot capture that must read live signals + the summary computeds + five effect/afterRenderEffect registrations (the shared pair self-registers in the constructor; renderer-specific sets register through registerGridEffects/registerListEffects so each renderer opts into what it supports), plus the thin announce* capture-then-delegate call sites. All pure announcement/summary/context formatting was extracted to the table-announcement, table-pagination-announcement, and table-summary utils. */
import {
  DestroyRef,
  Injectable,
  Injector,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  isDevMode,
  signal,
  untracked
} from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableRendererKind, TableAccessibilitySnapshot } from '../common/table-a11y.type';
import type { Column } from '../common/table-features.type';
import { validateKeybindings } from '../hotkey-a11y/utils/keybindings.util';
import { resolveColumnLabel } from '../utils/column-label.util';
import { serializeRowSelection } from '../utils/row-state.util';
import { serializeColumnFilters, serializeSorting } from '../utils/sorting.util';
import { describeAccessibilityChange } from '../utils/table-announcement.util';
import { buildColumnReorderContext, buildColumnResizeContext, getSummaryContext } from '../utils/table-summary.util';
import { NatTableService } from './table.service';
import { NatTableState } from './table.state';

/** Long enough for screen readers to register the cleared live region before a repeated message returns. */
const NAT_TABLE_REPEAT_ANNOUNCEMENT_DELAY_MS = 100;

/**
 * The effects every renderer needs register themselves in the constructor, so that a renderer that
 * merely provides the service still announces state changes.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-table-instance state, provided by NatGrid (providers: [NatTableA11yService]), not root.
@Injectable()
export class NatTableA11yService<TData extends RowData = RowData> {
  private readonly natTableService = inject<NatTableService<TData>>(NatTableService);
  private readonly state = inject<NatTableState<TData>>(NatTableState);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private renderer: NatTableRendererKind = 'table';
  private lastAccessibilitySnapshot: TableAccessibilitySnapshot | null = null;
  private previousResizingColumnId: string | null = null;
  /** A deferred repeat write yields to any newer message. */
  private announcementSequence = 0;
  private repeatAnnouncementTimer: ReturnType<typeof setTimeout> | null = null;
  /** Can lag behind `liveMessage`. Kept while the region is cleared. */
  private renderedMessage = '';

  public readonly liveMessage = signal('');

  public readonly enableAnnouncements = this.natTableService.enableAnnouncements;

  public readonly tableSummary = computed(() => this.buildTableSummary());

  /** Falls back to the `tableSummary` formatter when a consumer overrode only that one. */
  public readonly listSummary = computed(() => this.buildTableSummary('listSummary'));

  public constructor() {
    // Registered here, not behind an opt-in call: a renderer that forgets that call would be
    // silently inert.
    this.registerAnnouncementEffect();
    this.registerAccessibleNameValidationEffect();
    afterRenderEffect({
      read: () => {
        this.renderedMessage = this.liveMessage() || this.renderedMessage;
      }
    });
    this.destroyRef.onDestroy(() => this.cancelRepeatAnnouncement());
  }

  /**
   * Selects renderer-specific announcement copy, so a list announces items and
   * fields where a grid (the default) announces rows and columns.
   */
  public setRenderer(renderer: NatTableRendererKind): void {
    this.renderer = renderer;
  }

  /**
   * Column-resize announcements, the `aria-multiselectable` writer and validation of the
   * resize/reorder shortcuts. A list supports none of these.
   */
  public registerGridEffects(): void {
    this.registerResizeAnnouncementEffect();
    this.registerAriaMultiSelectableEffect();
    this.registerKeybindingValidationEffect();
  }

  /**
   * The `aria-multiselectable` writer only targets a rendered `[role="grid"]` element, so a plain
   * list stays untouched. Column-resize announcements stay grid-only.
   */
  public registerListEffects(): void {
    this.registerAriaMultiSelectableEffect();
    this.registerKeybindingValidationEffect();
  }

  /**
   * Clears the live region, then writes the message, so that the browser re-reads the region.
   *
   * Repeating the text the region already shows needs a pause: from an event handler, both writes
   * would land before zoneless change detection runs, so the DOM would never change and screen
   * readers would stay silent. A repeat that lands during that pause restarts it.
   */
  public announce(message: string): void {
    const sequence = ++this.announcementSequence;
    // Not the last message requested, as that one may never have reached the screen.
    const isRepeat = message !== '' && message === this.renderedMessage;
    const clearedRegionRendered = this.repeatAnnouncementTimer !== null;

    this.cancelRepeatAnnouncement();
    this.liveMessage.set('');

    if (!isRepeat) {
      queueMicrotask(() => {
        if (sequence === this.announcementSequence) {
          this.liveMessage.set(message);
        }
      });

      return;
    }

    if (clearedRegionRendered) {
      this.scheduleRepeatAnnouncement(message);

      return;
    }

    afterNextRender(
      {
        write: () => {
          if (sequence === this.announcementSequence) {
            this.scheduleRepeatAnnouncement(message);
          }
        }
      },
      { injector: this.injector }
    );
  }

  private scheduleRepeatAnnouncement(message: string): void {
    this.repeatAnnouncementTimer = setTimeout(() => {
      this.repeatAnnouncementTimer = null;
      this.liveMessage.set(message);
    }, NAT_TABLE_REPEAT_ANNOUNCEMENT_DELAY_MS);
  }

  private cancelRepeatAnnouncement(): void {
    if (this.repeatAnnouncementTimer !== null) {
      clearTimeout(this.repeatAnnouncementTimer);
      this.repeatAnnouncementTimer = null;
    }
  }

  public formatAccessibilityNumber(value: number): string {
    return this.state.formatAccessibilityNumber(value);
  }

  /**
   * Announce a column reorder. Called by `NatTableReorderService` and
   * companion header-action controls after applying the column order change.
   */
  public announceColumnReorder(
    movingColumnId: string,
    zone: 'left' | 'center' | 'right',
    nextVisibleZoneOrder: readonly string[]
  ): void {
    const movingColumn = this.state.table.getColumn(movingColumnId);

    if (!movingColumn) return;

    const label = resolveColumnLabel(movingColumn);
    const nextIndex = nextVisibleZoneOrder.indexOf(movingColumnId);

    if (nextIndex === -1) {
      return;
    }

    const formatter = this.state.resolvedAccessibilityText().columnReorder;
    const context = buildColumnReorderContext(
      {
        columnId: movingColumnId,
        label,
        zone,
        positionValue: nextIndex + 1,
        totalValue: nextVisibleZoneOrder.length
      },
      (value) => this.formatAccessibilityNumber(value)
    );

    this.announce(formatter?.(context) ?? '');
  }

  public announceColumnResize(column: Column<TData, unknown>, width: number): void {
    const label = resolveColumnLabel(column);
    const formatter = this.state.resolvedAccessibilityText().columnResize;
    const { min } = this.state.getResizeBounds(column);
    const { max } = this.state.getResizeFitBounds(column);
    const context = buildColumnResizeContext(
      {
        columnId: column.id,
        label,
        widthValue: width,
        min,
        max
      },
      (value) => this.formatAccessibilityNumber(value)
    );

    this.announce(formatter?.(context) ?? '');
  }

  private registerAnnouncementEffect(): void {
    // The query changes before the row model finishes updating. Capture both together after
    // rendering, so that the first diff includes the new count.
    afterRenderEffect(() => {
      if (!this.state.hasSeededInitialState()) {
        return;
      }

      const snapshot = this.captureAccessibilitySnapshot();
      const previousSnapshot = this.lastAccessibilitySnapshot;

      this.lastAccessibilitySnapshot = snapshot;

      if (!previousSnapshot || !this.enableAnnouncements()) {
        return;
      }

      const message = describeAccessibilityChange(
        previousSnapshot,
        snapshot,
        () => this.state.resolvedAccessibilityText(),
        (value) => this.formatAccessibilityNumber(value),
        this.renderer
      );

      if (message) {
        this.announce(message);
      }
    });
  }

  private registerResizeAnnouncementEffect(): void {
    effect(() => {
      const resizingColumnId = this.state.table.atoms.columnResizing.get().isResizingColumn || null;

      untracked(() => this.handleResizeEnd(resizingColumnId));
    });
  }

  private handleResizeEnd(resizingColumnId: string | null): void {
    const previous = this.previousResizingColumnId;

    this.previousResizingColumnId = resizingColumnId;

    if (!previous || resizingColumnId || !this.enableAnnouncements()) {
      return;
    }

    const commit = this.state.resizeCommit;

    this.state.resizeCommit = null;

    if (commit?.columnId !== previous) {
      return;
    }

    const column = this.state.table.getColumn(previous);

    if (column) {
      this.announceColumnResize(column, commit.width);
    }
  }

  /**
   * `ngGrid` clobbers template bindings, so this writes from an `afterRenderEffect`.
   * `aria-multiselectable` is invalid on the `role="list"` of a plain list.
   */
  private registerAriaMultiSelectableEffect(): void {
    afterRenderEffect(() => {
      const multiSelectable = this.state.enableRowSelection() && this.state.selectionMode() === 'multiple';
      const grid = this.state.tableRegionRef()?.nativeElement.querySelector(':scope > table, :scope > ul[role="grid"]');

      if (!grid) {
        return;
      }

      if (multiSelectable) {
        grid.setAttribute('aria-multiselectable', 'true');
      } else {
        grid.removeAttribute('aria-multiselectable');
      }
    });
  }

  private buildTableSummary(formatterKey: 'tableSummary' | 'listSummary' = 'tableSummary'): string {
    const summaryContext = getSummaryContext(
      {
        visibleRows: this.state.renderedVisibleRowCount(),
        totalRows: this.state.stateTotalRowCount(),
        visibleColumns: this.state.visibleColumnCount(),
        pageIndex: this.state.renderedPageIndex(),
        pageCount: this.state.renderedPageCount(),
        isFiltered: this.state.isFiltered(),
        paginationEnabled: this.state.enablePagination()
      },
      (value) => this.formatAccessibilityNumber(value)
    );
    const accessibilityText = this.state.resolvedAccessibilityText();
    const formatter = accessibilityText[formatterKey] ?? accessibilityText.tableSummary;

    return formatter?.(summaryContext) ?? '';
  }

  private captureAccessibilitySnapshot(): TableAccessibilitySnapshot {
    const state = this.state.mergedState();

    return {
      dataStatus: this.state.resolvedDataStatus(),
      sorting: state.sorting,
      sortingKey: serializeSorting(state.sorting),
      globalFilter: state.globalFilter.trim(),
      columnFiltersKey: serializeColumnFilters(state.columnFilters),
      rowSelectionKey: serializeRowSelection(state.rowSelection),
      selectedRowCount: Object.values(state.rowSelection).filter(Boolean).length,
      pagination: {
        ...state.pagination,
        pageIndex: this.state.renderedPageIndex()
      },
      pageCount: this.state.renderedPageCount(),
      visibleRows: this.state.renderedVisibleRowCount(),
      totalRows: this.state.stateTotalRowCount(),
      columns: this.state.allLeafColumns().map((column) => ({
        id: column.id,
        label: resolveColumnLabel(column),
        visible: column.getIsVisible()
      }))
    };
  }

  private registerAccessibleNameValidationEffect(): void {
    // Production builds keep code that follows an early return.
    if (typeof ngDevMode === 'undefined' || ngDevMode) {
      afterRenderEffect(() => {
        if (!isDevMode() || this.state.resolvedCaption() || this.state.accessibleName()?.trim()) {
          return;
        }

        // Only the grid accepts a `caption`, so a list must not be told to add one.
        const requirement = this.renderer === 'table' ? 'either `caption` or `accessibleName`' : '`accessibleName`';

        console.warn(`[ng-advanced-table] <nat-${this.renderer}> requires ${requirement} for an accessible name.`);
      });
    }
  }

  private registerKeybindingValidationEffect(): void {
    // Production builds keep code that follows an early return.
    if (typeof ngDevMode === 'undefined' || ngDevMode) {
      effect(() => {
        const bindings = this.natTableService.keybindings();

        if (isDevMode()) {
          const warnings = validateKeybindings(bindings);

          for (const warning of warnings) {
            console.warn(`[ng-advanced-table] ${warning}`);
          }
        }
      });
    }
  }
}
