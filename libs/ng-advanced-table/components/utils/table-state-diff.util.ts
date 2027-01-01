import { hasNatTableStateValueChanged } from 'ng-advanced-table';
import type { NatTableUserState } from 'ng-advanced-table';

type LooseRowSelection = Readonly<Record<string, boolean>>;

// Loose: consumer state may still carry v8-style `false` entries.
const selectsMoreThan = (selection: LooseRowSelection, other: LooseRowSelection): boolean =>
  Object.keys(selection).some((rowId) => selection[rowId] && !(other[rowId] && Object.hasOwn(other, rowId)));

const hasSelectionChanged = (prev: LooseRowSelection, next: LooseRowSelection): boolean =>
  prev !== next && (selectsMoreThan(prev, next) || selectsMoreThan(next, prev));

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
  rowSelectionChanged: hasSelectionChanged(prev.rowSelection, next.rowSelection)
});

/**
 * An uncontrolled slice is emitted when it changed since the last report. A controlled slice is
 * emitted when it differs from its current bound value and either changed since the last report or
 * was committed again (`touched`), so that repeating a request the consumer did not accept emits it
 * again.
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
