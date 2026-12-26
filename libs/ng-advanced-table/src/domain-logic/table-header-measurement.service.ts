import { DestroyRef, Injectable, afterNextRender, afterRenderEffect, inject } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { hasSameWidths } from '../utils/row-state.util';
import { NatTableState } from './table.state';

/** Only the grid's own header, because a cell can hold another table with the same column ids. */
const getHeaderCells = (region: HTMLElement): NodeListOf<HTMLTableCellElement> =>
  region.querySelectorAll<HTMLTableCellElement>(':scope > table > thead > tr > th[data-column-id]');

/**
 * Per-table service that manages header-cell ResizeObserver lifecycle and
 * viewport-width measurement. Writes measured widths back to the store
 * so the authoritative column-width layout stays in sync.
 *
 * Provided alongside `NatTableState` in the component's `providers`.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-table-instance service, provided by NatGrid (providers: [...]), not root.
@Injectable()
export class NatTableHeaderMeasurementService<TData extends RowData = RowData> {
  private readonly state = inject<NatTableState<TData>>(NatTableState);
  private readonly destroyRef = inject(DestroyRef);

  private headerResizeObserver: ResizeObserver | null = null;

  public constructor() {
    this.destroyRef.onDestroy(() => this.headerResizeObserver?.disconnect());

    afterNextRender(() => this.initializeHeaderObservation());

    afterRenderEffect(() => {
      this.state.visibleColumnIds();
      this.reattachHeaderObservers();
    });
  }

  // ─── ResizeObserver lifecycle ───

  private initializeHeaderObservation(): void {
    if (typeof ResizeObserver === 'undefined' || this.headerResizeObserver) return;

    this.headerResizeObserver = new ResizeObserver(() => {
      this.measureHeaderWidths();
      this.measureRegionViewportWidth();
    });
    this.reattachHeaderObservers();
  }

  private reattachHeaderObservers(): void {
    const observer = this.headerResizeObserver;
    const region = this.state.tableRegionRef()?.nativeElement;

    if (!observer || !region) return;

    observer.disconnect();
    observer.observe(region);

    for (const cell of getHeaderCells(region)) {
      observer.observe(cell);
    }

    this.measureHeaderWidths();
    this.measureRegionViewportWidth();
  }

  private measureHeaderWidths(): void {
    const region = this.state.tableRegionRef()?.nativeElement;

    if (!region) {
      return;
    }

    const next: Record<string, number> = {};

    for (const cell of getHeaderCells(region)) {
      const columnId = cell.dataset['columnId'];

      if (!columnId) {
        continue;
      }

      next[columnId] = cell.getBoundingClientRect().width;
    }

    if (hasSameWidths(this.state.measuredHeaderWidths(), next)) {
      return;
    }

    this.state.measuredHeaderWidths.set(next);
  }

  private measureRegionViewportWidth(): void {
    const region = this.state.tableRegionRef()?.nativeElement;

    if (!region) {
      return;
    }

    const width = region.clientWidth;

    if (width > 0 && width !== this.state.regionViewportWidth()) {
      this.state.regionViewportWidth.set(width);
    }
  }
}
