import { Injectable, computed, effect, inject, signal } from '@angular/core';

import type { ColumnSizingState, RowData } from '@tanstack/angular-table';

import type { Column, Header } from '../common/table-features.type';
import { NatTableA11yService } from '../domain-logic/table-a11y.service';
import { NatTableState } from '../domain-logic/table.state';
import { readColumnEntry } from '../utils/column-def.util';
import { canResizeColumn, isColumnResizable } from '../utils/interaction.util';
import { clampWidth, computeKeyboardResizeWidth, getHeaderColumns, splitResizedWidth } from './utils/column-resize.util';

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

  private readonly resizeGuideOrigin = signal<number | null>(null);

  private readonly resizeGuidePinned = signal(false);

  private readonly resizeStartScrollLeft = signal(0);

  private readonly regionScrollLeft = signal(0);

  public constructor() {
    // A wheel scroll during a drag fires no pointer event, so the guide of a pinned column would
    // drift off its sticky edge (#289). Only written while resizing, to keep idle scrolls out of
    // change detection.
    effect((onCleanup) => {
      const region = this.state.tableRegionRef()?.nativeElement;

      if (!region) return;

      const onScroll = (): void => {
        if (this.isColumnResizing()) this.regionScrollLeft.set(region.scrollLeft);
      };

      region.addEventListener('scroll', onScroll, { passive: true });
      onCleanup(() => region.removeEventListener('scroll', onScroll));
    });
  }

  public readonly columnResizeGuide = computed<{ readonly left: number; readonly offset: number } | null>(() => {
    const origin = this.resizeGuideOrigin();
    const columns = this.state.getResizingColumns();

    if (!columns.length || origin === null) return null;

    // A pinned edge stays fixed in the viewport, so cancel the guide's own scroll translation.
    const left = this.resizeGuidePinned() ? origin + (this.regionScrollLeft() - this.resizeStartScrollLeft()) : origin;

    const { startSize, deltaOffset } = this.state.table.atoms.columnResizing.get();
    const start = startSize ?? 0;
    const clampedDelta = clampWidth(start + (deltaOffset ?? 0), this.state.getResizeFitBounds(columns)) - start;

    return {
      left,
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
    const scrollLeft = region.scrollLeft;

    this.resizeGuidePinned.set(header.column.getIsPinned() !== false);
    this.resizeStartScrollLeft.set(scrollLeft);
    this.regionScrollLeft.set(scrollLeft);
    this.resizeGuideOrigin.set(edge - regionRect.left + scrollLeft);
  }
}
