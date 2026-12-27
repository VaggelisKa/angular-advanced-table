import type { Signal } from '@angular/core';
import { DestroyRef, ElementRef, Injectable, afterNextRender, afterRenderEffect, inject, isDevMode, signal } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { NAT_TABLE_ROW_WINDOW_HOST } from 'ng-advanced-table';
import type { NatTableRowWindowHost, NatTableVirtualItem } from 'ng-advanced-table';

import { NAT_TABLE_INITIAL_VIRTUAL_ROW_COUNT } from '../utils/table-virtualization.util';

const ROW_KINDS = [
  ['tr.data-row', 'data'],
  ['tr.sub-header-row', 'sub-header']
] as const;

// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- one instance is scoped to NatTableVirtualize.
@Injectable()
export class NatTableVirtualValidationService<TData extends RowData = RowData> {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly state = inject<NatTableRowWindowHost<TData>>(NAT_TABLE_ROW_WINDOW_HOST);
  private readonly destroyRef = inject(DestroyRef);
  private readonly regionResizeRevision = signal(0);
  private regionResizeObserver: ResizeObserver | null = null;
  private rowHeight: Signal<number> | null = null;
  private items: Signal<readonly NatTableVirtualItem[]> | null = null;
  /** The remote total under remote windowing, else the row model. */
  private logicalRowCount: Signal<number> | null = null;

  public constructor() {
    // Not development-only: an unbounded region makes the window converge on every row, and it is
    // the failure most likely to surface only in production.
    this.registerBoundedRegionValidationEffect();

    // Development only, so that the scroll hot path never pays for the DOM measurements in
    // production.
    if (!isDevMode()) {
      return;
    }

    afterNextRender(() => this.observeRegionSize());
    this.registerRowHeightValidationEffect();
    this.destroyRef.onDestroy(() => this.regionResizeObserver?.disconnect());
  }

  public connect(rowHeight: Signal<number>, items: Signal<readonly NatTableVirtualItem[]>, logicalRowCount: Signal<number>): void {
    this.rowHeight = rowHeight;
    this.items = items;
    this.logicalRowCount = logicalRowCount;
  }

  private observeRegionSize(): void {
    const region = this.state.tableRegionRef()?.nativeElement;

    if (!region || typeof ResizeObserver === 'undefined') {
      return;
    }

    this.regionResizeObserver = new ResizeObserver(() => this.regionResizeRevision.update((revision) => revision + 1));
    this.regionResizeObserver.observe(region);
  }

  private registerBoundedRegionValidationEffect(): void {
    let hasWarned = false;

    afterRenderEffect({
      earlyRead: () => {
        // The logical extent, not the loaded rows: under remote windowing the loaded window can sit
        // at or below the bootstrap count and would suppress the warning.
        const rowCount = this.logicalRowCount === null ? this.state.bodyRows().length : this.logicalRowCount();
        const region = this.state.tableRegionRef()?.nativeElement;

        this.regionResizeRevision();

        return region ? { clientHeight: region.clientHeight, rowCount, scrollHeight: region.scrollHeight } : null;
      },
      write: (measurementsSignal) => {
        const measurements = measurementsSignal();

        if (
          hasWarned ||
          !measurements ||
          measurements.clientHeight <= 0 ||
          measurements.scrollHeight > measurements.clientHeight + 1 ||
          measurements.rowCount <= NAT_TABLE_INITIAL_VIRTUAL_ROW_COUNT
        ) {
          return;
        }

        hasWarned = true;
        console.warn(
          '[ng-advanced-table] natTableVirtualize needs a bounded region; set --nat-table-height or --nat-table-max-height.'
        );
      }
    });
  }

  /** Covers data rows and sub-header rows alike, since both occupy one slot on the fixed row grid. */
  private registerRowHeightValidationEffect(): void {
    // Latched per row kind, so that a data-row warning does not hide a sub-header one. Only the
    // first mounted row of each kind is measured, because this runs on every window move.
    const warnedKinds = new Set<string>();

    afterRenderEffect({
      earlyRead: () => {
        const expectedHeight = this.rowHeight?.() ?? 0;

        this.items?.();

        for (const [selector, label] of ROW_KINDS) {
          if (warnedKinds.has(label)) {
            continue;
          }

          const actualHeight = this.elementRef.nativeElement.querySelector(selector)?.getBoundingClientRect().height ?? 0;

          if (actualHeight > 0 && Math.abs(actualHeight - expectedHeight) > 1) {
            return { label, actualHeight, expectedHeight };
          }
        }

        return null;
      },
      write: (mismatchSignal) => {
        const mismatch = mismatchSignal();

        if (!mismatch || warnedKinds.has(mismatch.label)) {
          return;
        }

        warnedKinds.add(mismatch.label);
        console.warn(
          `[ng-advanced-table] natTableVirtualize expected ${mismatch.expectedHeight}px rows but measured ` +
            `${mismatch.actualHeight}px on a ${mismatch.label} row.`
        );
      }
    });
  }
}
