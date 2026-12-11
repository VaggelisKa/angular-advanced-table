import { hasNatTableStateValueChanged } from 'ng-advanced-table';
import type { NatTableUserState } from 'ng-advanced-table';

// Loose: consumer state may still carry v8-style `false` entries.
const serializeSelectedRowIds = (selection: Readonly<Record<string, boolean>>): string =>
  Object.keys(selection)
    .filter((rowId) => selection[rowId])
    .sort()
    .join('|');

export type NatTableStateDiff = {
  readonly sortingChanged: boolean;
  readonly globalFilterChanged: boolean;
  readonly columnFiltersChanged: boolean;
  readonly columnVisibilityChanged: boolean;
  readonly columnOrderChanged: boolean;
  readonly columnPinningChanged: boolean;
  readonly columnSizingChanged: boolean;
  readonly paginationChanged: boolean;
  readonly rowSelectionChanged: boolean;
};

/** A state-slice changed flag paired with the emit action for that slice. */
export type SliceEmitter = readonly [changed: boolean, emit: () => void];

export const computeNatTableStateDiff = (prev: NatTableUserState, next: NatTableUserState): NatTableStateDiff => ({
  sortingChanged: hasNatTableStateValueChanged(prev.sorting, next.sorting),
  globalFilterChanged: prev.globalFilter !== next.globalFilter,
  columnFiltersChanged: hasNatTableStateValueChanged(prev.columnFilters, next.columnFilters),
  columnVisibilityChanged: hasNatTableStateValueChanged(prev.columnVisibility, next.columnVisibility),
  columnOrderChanged: hasNatTableStateValueChanged(prev.columnOrder, next.columnOrder),
  columnPinningChanged: hasNatTableStateValueChanged(prev.columnPinning, next.columnPinning),
  columnSizingChanged: hasNatTableStateValueChanged(prev.columnSizing, next.columnSizing),
  paginationChanged: hasNatTableStateValueChanged(prev.pagination, next.pagination),
  rowSelectionChanged: serializeSelectedRowIds(prev.rowSelection) !== serializeSelectedRowIds(next.rowSelection)
});

/**
 * The slices to emit for `next`. An uncontrolled slice is emitted when it changed
 * since the last report. A controlled slice is emitted when it differs from its
 * current bound value and either changed since the last report or was committed
 * again (`touched`), so a request the consumer did not accept is emitted again
 * when repeated, while a slice the consumer already holds is never written back.
 */
export const computeEmittedStateDiff = (
  prev: NatTableUserState,
  next: NatTableUserState,
  controlled: Partial<NatTableUserState>,
  touched: ReadonlySet<keyof NatTableUserState> = new Set()
): NatTableStateDiff => {
  const sincePrevious = computeNatTableStateDiff(prev, next);
  const fromBound = computeNatTableStateDiff({ ...next, ...controlled }, next);

  return Object.fromEntries(
    (Object.keys(sincePrevious) as (keyof NatTableStateDiff)[]).map((flag) => {
      const key = flag.replace(/Changed$/, '') as keyof NatTableUserState;

      return [
        flag,
        controlled[key] === undefined ? sincePrevious[flag] : fromBound[flag] && (sincePrevious[flag] || touched.has(key))
      ];
    })
  ) as NatTableStateDiff;
};
