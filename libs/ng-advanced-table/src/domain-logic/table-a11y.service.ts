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

/**
 * Pause between rendering the cleared live region and writing a repeated
 * message back, long enough for screen readers to register the empty state.
 */
const NAT_TABLE_REPEAT_ANNOUNCEMENT_DELAY_MS = 100;

/**
 * Cross-cutting accessibility service for the table.
 *
 * Owns the live-region text signal, all `announce*()` methods that format
 * and push screen-reader announcements, snapshot capture, state-change diffing,
 * and ARIA multiselectable management.
 *
 * Provided alongside `NatTableState` in the component's `providers`. The
 * effects every renderer needs register themselves in the constructor, so a
 * renderer that merely provides the service still announces state changes;
 * `registerGridEffects` adds the `<table>`-only behavior, `registerListEffects`
 * adds the list-renderer set, and a non-grid renderer selects its announcement
 * copy through `setRenderer`.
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
  /** Bumped by every `announce()`, so a deferred repeat write yields to any newer message. */
  private announcementSequence = 0;
  private repeatAnnouncementTimer: ReturnType<typeof setTimeout> | null = null;
  /** The message last requested, so a repeat made while the region is still cleared counts as a repeat. */
  private lastAnnouncedMessage = '';
  /** The text the region shows on screen, which can lag behind `liveMessage`. */
  private renderedMessage = '';

  /** Text written to the live region for screen-reader announcements. */
  public readonly liveMessage = signal('');

  /** Whether announcements are enabled (gate signal from NatTableService). */
  public readonly enableAnnouncements = this.natTableService.enableAnnouncements;

  /** Table summary string for `aria-describedby`. */
  public readonly tableSummary = computed(() => this.buildTableSummary());

  /**
   * List summary string for `aria-describedby`, phrased as items and fields.
   * Falls back to the `tableSummary` formatter when a consumer overrode only
   * that one.
   */
  public readonly listSummary = computed(() => this.buildTableSummary('listSummary'));

  public constructor() {
    // The effects every renderer needs — state-change announcements and the
    // dev-mode accessible-name check — register here, not behind an opt-in
    // call: the service is public API, and a renderer that provides it but
    // forgets a registration call would be silently inert, the hardest kind
    // of a11y regression to notice.
    this.registerAnnouncementEffect();
    this.registerAccessibleNameValidationEffect();
    afterRenderEffect({
      read: () => {
        this.renderedMessage = this.liveMessage();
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
   * Registers the grid-only effects: column-resize announcements, the
   * `aria-multiselectable` writer (which targets the rendered `<table>`), and
   * keybinding validation for the grid's resize/reorder shortcuts. A list
   * renderer supports none of these, so it skips them.
   */
  public registerGridEffects(): void {
    this.registerResizeAnnouncementEffect();
    this.registerAriaMultiSelectableEffect();
    this.registerKeybindingValidationEffect();
  }

  /**
   * Registers the effects a list renderer needs: the `aria-multiselectable`
   * writer (self-gating — it only targets a rendered `[role="grid"]` element,
   * so a plain list stays untouched) and dev-mode keybinding validation (the
   * list shares the `rowActivate` and cell-interaction shortcuts). Column
   * resize announcements stay grid-only.
   */
  public registerListEffects(): void {
    this.registerAriaMultiSelectableEffect();
    this.registerKeybindingValidationEffect();
  }

  // ─── Announce helpers ───

  /**
   * Low-level announce: clears the live region, then writes the message so
   * the browser re-reads the region. A new message is written on the next
   * microtask. Repeating the text the region already shows needs more: from
   * an event handler, both writes would land before zoneless change detection
   * runs (and an `afterNextRender` write alone re-renders inside the same
   * task), so the DOM would never change and screen readers would stay
   * silent. A repeat is therefore written back only after the cleared region
   * has rendered and a short pause has let assistive technology observe it.
   * A repeat that lands during that pause restarts it, since the cleared
   * region is already on screen.
   */
  public announce(message: string): void {
    const sequence = ++this.announcementSequence;
    // The region can still show this message when others were requested since but never rendered.
    const isRepeat = message !== '' && (message === this.lastAnnouncedMessage || message === this.renderedMessage);
    const clearedRegionRendered = this.repeatAnnouncementTimer !== null;

    this.lastAnnouncedMessage = message;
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

  /**
   * Format a number for screen-reader readout using the resolved locale.
   */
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

  /**
   * Announce a column resize. Called by the resize service when a pointer
   * resize ends or by keyboard resize.
   */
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

  // ─── State-change announcement effect ───
  private registerAnnouncementEffect(): void {
    // The query changes before the row model finishes updating. Capture both
    // together after rendering so the first diff includes the new count.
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

  // ─── Resize-end announcement effect ───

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

  // ─── ARIA multiselectable ───

  /**
   * Sets `aria-multiselectable` imperatively on the rendered grid element —
   * the `<table>` or, for a list with composite item navigation, the `<ul>`
   * carrying `role="grid"` (a plain list renders no grid element, so the
   * effect is inert there; `aria-multiselectable` is invalid on `role="list"`).
   * Written via `afterRenderEffect` because `ngGrid` clobbers template bindings.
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

  // ─── Summary ───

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

  // ─── Snapshot capture ───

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

  // ─── Dev-mode validation effects ───

  private registerAccessibleNameValidationEffect(): void {
    if (typeof ngDevMode !== 'undefined' && !ngDevMode) return;

    afterRenderEffect(() => {
      if (!isDevMode() || this.state.resolvedCaption() || this.state.accessibleName()?.trim()) {
        return;
      }

      // Only the grid accepts a `caption`, so a list must not be told to add one.
      const requirement = this.renderer === 'table' ? 'either `caption` or `accessibleName`' : '`accessibleName`';

      console.warn(`[ng-advanced-table] <nat-${this.renderer}> requires ${requirement} for an accessible name.`);
    });
  }

  private registerKeybindingValidationEffect(): void {
    // Lets a production build leave out the checks.
    if (typeof ngDevMode !== 'undefined' && !ngDevMode) return;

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
