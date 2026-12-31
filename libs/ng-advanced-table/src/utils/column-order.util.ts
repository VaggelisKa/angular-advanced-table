import type { ColumnOrderState, ColumnPinningState, RowData } from '@tanstack/angular-table';

import type { ColumnReorderKeyboardDirection, ColumnReorderZone } from '../common/column-render.type';
import type { Column } from '../common/table-features.type';

const uniqueStringValues = (values: readonly string[]): string[] => Array.from(new Set(values));

/**
 * Unlike `normalizeColumnOrder`, retains unknown column ids in place, so that state for columns the
 * current renderer does not have survives a renderer swap.
 */
export const retainColumnOrder = (columnOrder: readonly string[], allLeafColumnIds: readonly string[]): ColumnOrderState =>
  uniqueStringValues([...columnOrder, ...allLeafColumnIds]);

export const normalizeColumnOrder = (columnOrder: readonly string[], allLeafColumnIds: readonly string[]): ColumnOrderState => {
  const validColumnIds = new Set(allLeafColumnIds);

  return retainColumnOrder(
    columnOrder.filter((columnId) => validColumnIds.has(columnId)),
    allLeafColumnIds
  );
};

/**
 * Unlike `normalizeColumnPinning`, retains unknown column ids, so that pinning of columns the
 * current renderer does not have survives a renderer swap.
 *
 * An id in both zones stays in `start` only, the zone that TanStack's `getIsPinned()` reports for
 * it. Its zone getters would return the column twice.
 */
export const retainColumnPinning = (columnPinning: Partial<ColumnPinningState>): ColumnPinningState => {
  const start = uniqueStringValues(columnPinning.start ?? []);
  const startIds = new Set(start);

  return { start, end: uniqueStringValues(columnPinning.end ?? []).filter((columnId) => !startIds.has(columnId)) };
};

export const normalizeColumnPinning = (
  // Partial: consumer state may still omit a zone, which v9 makes required.
  columnPinning: Partial<ColumnPinningState>,
  allLeafColumnIds: readonly string[]
): ColumnPinningState => {
  const validColumnIds = new Set(allLeafColumnIds);
  const { start, end } = retainColumnPinning(columnPinning);

  return {
    start: start.filter((columnId) => validColumnIds.has(columnId)),
    end: end.filter((columnId) => validColumnIds.has(columnId))
  };
};

export const moveItemInArrayCopy = (values: readonly string[], fromIndex: number, toIndex: number): string[] => {
  const nextValues = [...values];
  // An out-of-range fromIndex makes splice return [].
  const movedValue = nextValues.splice(fromIndex, 1).at(0);

  if (movedValue === undefined) return nextValues;

  nextValues.splice(toIndex, 0, movedValue);

  return nextValues;
};

export const getColumnMoveTargetIndex = (
  columnIds: readonly string[],
  columnId: string,
  directionDelta: ColumnReorderKeyboardDirection
): number | null => {
  const currentIndex = columnIds.indexOf(columnId);
  const nextIndex = currentIndex + directionDelta;

  return currentIndex !== -1 && nextIndex >= 0 && nextIndex < columnIds.length ? nextIndex : null;
};

export const replaceIdsInSlots = (
  currentOrder: readonly string[],
  nextVisibleOrder: readonly string[],
  movableIds: ReadonlySet<string>
): string[] => {
  const nextValues = [...nextVisibleOrder];

  return currentOrder.map((columnId) => {
    if (!movableIds.has(columnId)) {
      return columnId;
    }

    return nextValues.shift() ?? columnId;
  });
};

export const hasSameOrder = (left: readonly unknown[], right: readonly unknown[]): boolean =>
  left.length === right.length && left.every((value, index) => value === right[index]);

export const hasSameColumnPinning = (left: Partial<ColumnPinningState>, right: Partial<ColumnPinningState>): boolean =>
  hasSameOrder(left.start ?? [], right.start ?? []) && hasSameOrder(left.end ?? [], right.end ?? []);

/** Each column's offset is the running width sum before it, in iteration order. */
export const accumulatePinnedOffsets = <TData extends RowData>(
  columns: readonly Column<TData, unknown>[],
  widths: Record<string, number>
): Record<string, number> => {
  const offsets: Record<string, number> = {};
  let offset = 0;

  for (const { id } of columns) {
    offsets[id] = offset;
    offset += widths[id] ?? 0;
  }

  return offsets;
};

/** `accumulatePinnedOffsets` for widths in CSS. */
export const describePinnedOffsets = <TData extends RowData>(
  columns: readonly Column<TData, unknown>[],
  widths: Record<string, string>
): Record<string, string> => {
  const offsets: Record<string, string> = {};
  let sum = '0px';

  for (const { id } of columns) {
    offsets[id] = `calc(${sum})`;
    sum += ` + ${widths[id]}`;
  }

  return offsets;
};

export const resolvePinnedZoneColumns = <TData extends RowData>(
  zoneColumnIds: readonly string[] | undefined,
  visibleColumnsById: ReadonlyMap<string, Column<TData, unknown>>
): Column<TData, unknown>[] =>
  (zoneColumnIds ?? [])
    .map((columnId) => visibleColumnsById.get(columnId))
    .filter((column): column is Column<TData, unknown> => !!column);

export const getColumnZone = <TData extends RowData>(column: Column<TData, unknown>): ColumnReorderZone => {
  const pinnedState = column.getIsPinned();

  // Reorder zones keep their physical names; TanStack v9 pins to logical `start`/`end`, which are
  // `left`/`right` in a left-to-right table.
  if (pinnedState === 'start') {
    return 'left';
  }

  if (pinnedState === 'end') {
    return 'right';
  }

  return 'center';
};
