import { Injectable, afterRenderEffect, computed, inject, signal } from '@angular/core';

import type { ColumnSizingState, RowData } from '@tanstack/angular-table';

import type { Column, Header } from '../common/table-features.type';
import { NatTableA11yService } from '../domain-logic/table-a11y.service';
import { NatTableState } from '../domain-logic/table.state';
import { readColumnEntry } from '../utils/column-def.util';
import { canResizeColumn, isColumnResizable } from '../utils/interaction.util';
import { clampWidth, computeKeyboardResizeWidth, getHeaderColumns, splitResizedWidth } from './utils/column-resize.util';

const getRowsInView = (region: HTMLElement): Element[] => {
  const view = region.getBoundingClientRect();
  const windowHeight = region.ownerDocument.defaultView?.innerHeight ?? 0;

  return Array.from(region.querySelectorAll('caption, tr')).filter((row) => {
    // The first visible cell is where the row is, also in a sticky header or with `display: contents`.
    let cell = row.firstElementChild ?? row;

    while (cell.nextElementSibling && !cell.getBoundingClientRect().height) cell = cell.nextElementSibling;

    const { top, bottom } = cell.getBoundingClientRect();

    return Math.max(top, view.top, 0) < Math.min(bottom, view.bottom, windowHeight);
  });
};

/** Uses the rendered widths, before a pointer resize begins. */
const seedColumnSizingFromMeasuredWidth = <TData extends RowData>(
  state: NatTableState<TData>,
  columns: readonly Column<TData, unknown>[]
): void => {
  const seed: ColumnSizingState = {};

  for (const column of columns) {
    const alreadyResized = readColumnEntry(state.mergedState().columnSizing, column.id) !== undefined;
    const explicitlySized = readColumnEntry(state.userColumnSizing(), column.id)?.hasSize === true;

    if (!alreadyResized && (!explicitlySized || state.isFillFlexLayout())) {
      seed[column.id] = state.getColumnEffectiveWidth(column);
    }
  }

  if (!Object.keys(seed).length) {
    return;
  }

  state.updateState({
    columnSizing: (current) => ({ ...current, ...seed })
  });

  state.resizeSeedSizing.set(seed);

  // Flush the seed synchronously so the TanStack resize handler reads it.
  state.flushTableOptions();
};

// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-table-instance service, provided by NatGrid (providers: [...]), not root.
@Injectable()
export class NatTableResizeService<TData extends RowData = RowData> {
  private readonly state = inject<NatTableState<TData>>(NatTableState);
  private readonly a11yService = inject<NatTableA11yService<TData>>(NatTableA11yService);

  /** The place of the guide in the visible part of the region. */
  private readonly resizeGuideOrigin = signal<number | null>(null);

  /** Follows the region only for a pinned column, whose edge does not scroll. */
  private readonly resizeGuideScrollLeft = signal(0);

  private isGuidePinned = false;

  public constructor() {
    // Runs its listeners outside the Angular zone, and only during a resize.
    afterRenderEffect((onCleanup) => {
      const region = this.state.tableRegionRef()?.nativeElement;

      if (!region || !this.isColumnResizing()) return;

      const update = ({ target }: Pick<Event, 'target'>): void => {
        // A wheel scroll during a drag fires no pointer event (#289).
        if (this.isGuidePinned) this.resizeGuideScrollLeft.set(region.scrollLeft);

        if ((target as Element).closest('[data-resize-cursor]')) return;

        // Styling all rows would take the browser long in a large table.
        for (const row of getRowsInView(region)) row.setAttribute('data-resize-cursor', '');
      };

      update({ target: region });

      region.addEventListener('scroll', update, true);
      // For the rows that new data or a scrolling page brought into view.
      region.addEventListener('mouseover', update, true);

      onCleanup(() => {
        region.removeEventListener('scroll', update, true);
        region.removeEventListener('mouseover', update, true);

        for (const row of region.querySelectorAll('[data-resize-cursor]')) row.removeAttribute('data-resize-cursor');
      });
    });
  }

  public readonly columnResizeGuide = computed<{ readonly left: number; readonly offset: number } | null>(() => {
    const origin = this.resizeGuideOrigin();
    const columns = this.state.getResizingColumns();

    if (!columns.length || origin === null) return null;

    const { startSize, deltaOffset } = this.state.table.atoms.columnResizing.get();
    const start = startSize ?? 0;
    const clampedDelta = clampWidth(start + (deltaOffset ?? 0), this.state.getResizeFitBounds(columns)) - start;

    return {
      left: origin + this.resizeGuideScrollLeft(),
      offset: this.state.resolvedDirection() === 'rtl' ? -clampedDelta : clampedDelta
    };
  });

  public readonly isColumnResizing = computed(() => this.state.table.atoms.columnResizing.get().isResizingColumn !== false);

  public startResize(event: MouseEvent | TouchEvent, header: Header<TData, unknown>): void {
    if (!canResizeColumn(header, this.state.resizingEnabled())) return;

    event.stopPropagation();
    seedColumnSizingFromMeasuredWidth(this.state, getHeaderColumns(header));
    this.captureGuideOrigin(event, header);
    header.getResizeHandler()(event);
    this.state.resizeSeedSizing.set({});
  }

  /** For a column group, pass the `columns` under its header. */
  public resizeFromKey(
    event: KeyboardEvent,
    column: Column<TData, unknown>,
    columns: readonly Column<TData, unknown>[] = column.getLeafColumns()
  ): void {
    if (!isColumnResizable(column, this.state.resizingEnabled())) return;

    const start = Object.fromEntries(columns.map((entry) => [entry.id, this.state.getColumnEffectiveWidth(entry)]));
    const current = Object.values(start).reduce((total, width) => total + width, 0);
    const width = computeKeyboardResizeWidth({
      key: event.key,
      current,
      ...this.state.getResizeFitBounds(columns),
      isRtl: this.state.resolvedDirection() === 'rtl'
    });

    if (width === null) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (width !== current) {
      this.state.updateState({
        columnSizing: (sizing) => ({ ...sizing, ...splitResizedWidth(columns, start, width, this.state.getResizeBounds) })
      });
    }

    this.a11yService.announceColumnResize(column, width, columns);
  }

  private captureGuideOrigin(event: MouseEvent | TouchEvent, header: Header<TData, unknown>): void {
    const region = this.state.tableRegionRef()?.nativeElement;
    const handle = event.currentTarget as HTMLElement | null;

    if (!region || !handle) {
      this.resizeGuideOrigin.set(null);

      return;
    }

    const regionRect = region.getBoundingClientRect();
    const handleRect = handle.getBoundingClientRect();
    const edge = this.state.resolvedDirection() === 'rtl' ? handleRect.left : handleRect.right;

    this.isGuidePinned = header.column.getIsPinned() !== false;
    this.resizeGuideScrollLeft.set(region.scrollLeft);
    this.resizeGuideOrigin.set(edge - regionRect.left);
  }
}
