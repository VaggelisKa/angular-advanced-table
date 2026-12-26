import type { Signal } from '@angular/core';
import { afterRenderEffect, computed, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { hasSameStringOrder } from '../utils/column-order.util';
import { hasSameWidths } from '../utils/row-state.util';
import type { NatTableState } from './table.state';

/**
 * Measures the pinned columns that another pinned column sticks next to, while
 * the browser chooses the column widths. The edge column of a zone offsets no
 * other column, so a table with one pinned column per zone measures nothing.
 */
export function observePinnedWidths<TData extends RowData>(state: NatTableState<TData>, container: Signal<HTMLElement | null>): void {
  const ids = computed(
    () => {
      if (state.usesAuthoritativeLayout()) return [];

      const states = state.columnRenderStates();

      return state
        .visibleColumns()
        .map(({ id }) => id)
        .filter((id) => {
          const { pinnedLeft, pinnedRight, hasPinnedEdgeLeft, hasPinnedEdgeRight } = states[id];

          return (pinnedLeft && !hasPinnedEdgeLeft) || (pinnedRight && !hasPinnedEdgeRight);
        });
    },
    { equal: hasSameStringOrder }
  );

  afterRenderEffect({
    read: (onCleanup) => {
      const region = container();
      const pinned = new Set(ids());

      // New column groups can replace the header cells of the same columns.
      state.headerGroups();

      if (!region || !pinned.size) return;

      // Only this table's own header, because a cell can hold another table with the same column ids.
      const headers = region.querySelectorAll<HTMLElement>(':scope > table > thead > tr > th[data-column-id]');
      const cells = Array.from(headers).filter(({ dataset }) => pinned.has(dataset['columnId'] ?? ''));

      const measure = (): void => {
        const widths = { ...state.measuredHeaderWidths() };

        for (const cell of cells) {
          // Unlike the bounding box, this ignores transforms, such as a dialog that scales in. It is `auto` while hidden.
          const width = parseFloat(getComputedStyle(cell).width);

          if (width > 0) widths[cell.dataset['columnId'] ?? ''] = width;
        }

        if (!hasSameWidths(state.measuredHeaderWidths(), widths)) state.measuredHeaderWidths.set(widths);
      };

      // Before the first paint, so that no column shows at a wrong offset.
      untracked(measure);

      if (typeof ResizeObserver === 'undefined') return;

      const observer = new ResizeObserver(measure);

      for (const cell of cells) observer.observe(cell);

      onCleanup(() => observer.disconnect());
    }
  });
}
