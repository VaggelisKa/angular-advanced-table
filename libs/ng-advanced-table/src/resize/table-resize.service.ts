import { Injectable, computed, effect, inject, signal } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Header } from '../common/table-features.type';
import { NatTableA11yService } from '../domain-logic/table-a11y.service';
import { NatTableState } from '../domain-logic/table.state';
import { readColumnEntry } from '../utils/column-def.util';
import { canResizeColumn, isColumnResizable } from '../utils/interaction.util';
import { computeKeyboardResizeWidth } from './utils/column-resize.util';

/** Uses the rendered width, before a pointer resize begins. */
const seedColumnSizingFromMeasuredWidth = <TData extends RowData>(
  state: NatTableState<TData>,
  column: Column<TData, unknown>
): void => {
  const alreadyResized = readColumnEntry(state.mergedState().columnSizing, column.id) !== undefined;
  const explicitlySized = readColumnEntry(state.userColumnSizing(), column.id)?.hasSize === true;

  if (alreadyResized || (explicitlySized && !state.isFillFlexLayout())) {
    return;
  }

  const measuredWidth = state.getColumnEffectiveWidth(column);

  state.updateState({
    columnSizing: (current) => ({ ...current, [column.id]: measuredWidth })
  });

  state.resizeSeedSizing.set({ [column.id]: measuredWidth });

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
    const info = this.state.table.atoms.columnResizing.get();
    const origin = this.resizeGuideOrigin();
    const resizingId = info.isResizingColumn;

    if (resizingId === false || origin === null) return null;

    // A pinned edge stays fixed in the viewport, so cancel the guide's own scroll translation.
    const left = this.resizeGuidePinned() ? origin + (this.regionScrollLeft() - this.resizeStartScrollLeft()) : origin;

    const widthDelta = info.deltaOffset ?? 0;
    const column = this.state.table.getColumn(resizingId);

    if (!column) return { left, offset: widthDelta };

    const { min, max } = this.state.getResizeFitBounds(column);
    const startSize = info.startSize ?? this.state.getColumnEffectiveWidth(column);
    const clampedDelta = Math.max(min - startSize, max !== null ? Math.min(max - startSize, widthDelta) : widthDelta);

    return {
      left,
      offset: this.state.resolvedDirection() === 'rtl' ? -clampedDelta : clampedDelta
    };
  });

  public readonly isColumnResizing = computed(() => this.state.table.atoms.columnResizing.get().isResizingColumn !== false);

  public startResize(event: MouseEvent | TouchEvent, header: Header<TData, unknown>): void {
    if (!canResizeColumn(header, this.state.resizingEnabled())) return;

    event.stopPropagation();
    seedColumnSizingFromMeasuredWidth(this.state, header.column);
    this.captureGuideOrigin(event, header);
    header.getResizeHandler()(event);
    this.state.resizeSeedSizing.set({});
  }

  public resizeFromKey(event: KeyboardEvent, column: Column<TData, unknown>): void {
    const result = this.resizeByKey(event, column);

    if (result) {
      this.a11yService.announceColumnResize(column, result.width);
    }
  }

  private resizeByKey(
    event: KeyboardEvent,
    column: Column<TData, unknown>
  ): { readonly width: number; readonly changed: boolean } | null {
    if (!isColumnResizable(column, this.state.resizingEnabled())) return null;

    const { min, max } = this.state.getResizeFitBounds(column);
    const current = this.state.getColumnEffectiveWidth(column);
    const clamped = computeKeyboardResizeWidth({
      key: event.key,
      current,
      min,
      max,
      isRtl: this.state.resolvedDirection() === 'rtl'
    });

    if (clamped === null) {
      return null;
    }

    event.preventDefault();
    event.stopPropagation();

    if (clamped === current) {
      return { width: current, changed: false };
    }

    this.state.updateState({
      columnSizing: (currentSizing) => ({ ...currentSizing, [column.id]: clamped })
    });

    return { width: clamped, changed: true };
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
