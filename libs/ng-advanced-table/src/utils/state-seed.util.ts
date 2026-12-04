import type { PaginationState, Updater } from '@tanstack/angular-table';

import { DEFAULT_TABLE_STATE } from '../common/table-state.const';
import type { NatTableUserState } from '../common/table-state.type';

export const isUnavailableRequiredInputError = (error: unknown): error is Error & { readonly code?: number } => {
  return error instanceof Error && Math.abs((error as { readonly code?: number }).code ?? 0) === 950;
};

/** Resolves a TanStack `Updater<T>` (value or function) against the current value. */
export const resolveUpdater = <T>(currentValue: T, updater: Updater<T> | undefined): T => {
  if (updater === undefined) {
    return currentValue;
  }

  return updater instanceof Function ? updater(currentValue) : updater;
};

/** Resets pagination to the first page while preserving page size. */
export const firstPageUpdater: Updater<PaginationState> = (currentPagination) => ({
  ...currentPagination,
  pageIndex: 0
});

/**
 * Reads a required signal input, returning `fallback` while the input is still
 * unavailable (Angular throws NG0950 before the first binding). Re-throws anything else.
 */
export const readRequiredInput = <T>(reader: () => T, fallback: T): T => {
  try {
    return reader();
  } catch (error) {
    if (isUnavailableRequiredInputError(error)) {
      return fallback;
    }

    throw error;
  }
};

/** Returns `value` when defined, otherwise `fallback` (kept as a call so callers stay `??`-free). */
const orDefault = <T>(value: T | undefined, fallback: T): T => value ?? fallback;

/**
 * Fills every slice of a partial initial state from `defaults`, leaving the caller to
 * apply `this`-dependent normalization (sorting/selection) and the globalFilter gate.
 */
export const resolveSeedState = (initialState: Partial<NatTableUserState>, defaults: NatTableUserState): NatTableUserState => ({
  sorting: orDefault(initialState.sorting, defaults.sorting),
  globalFilter: orDefault(initialState.globalFilter, defaults.globalFilter),
  columnFilters: orDefault(initialState.columnFilters, defaults.columnFilters),
  columnVisibility: orDefault(initialState.columnVisibility, defaults.columnVisibility),
  columnOrder: orDefault(initialState.columnOrder, defaults.columnOrder),
  columnPinning: orDefault(initialState.columnPinning, defaults.columnPinning),
  columnSizing: orDefault(initialState.columnSizing, defaults.columnSizing),
  rowSelection: orDefault(initialState.rowSelection, defaults.rowSelection),
  pagination: {
    pageIndex: orDefault(initialState.pagination?.pageIndex, defaults.pagination.pageIndex),
    pageSize: orDefault(initialState.pagination?.pageSize, defaults.pagination.pageSize)
  }
});

const USER_STATE_KEYS = Object.keys(DEFAULT_TABLE_STATE) as readonly (keyof NatTableUserState)[];

/** Overlays every defined controlled slice onto the owned state; keeps `owned` when nothing is controlled. */
export const resolveControlledState = (controlled: Partial<NatTableUserState>, owned: NatTableUserState): NatTableUserState => {
  let resolved: Record<string, unknown> | null = null;

  for (const key of USER_STATE_KEYS) {
    if (controlled[key] !== undefined) {
      (resolved ??= { ...owned })[key] = controlled[key];
    }
  }

  return (resolved as NatTableUserState | null) ?? owned;
};

/** Copies the slices of `next` the consumer does not control into `owned`; controlled slices keep their owned value. */
export const mergeUncontrolledState = (
  owned: NatTableUserState,
  next: NatTableUserState,
  controlled: Partial<NatTableUserState>
): NatTableUserState => {
  const merged: Record<string, unknown> = { ...owned };

  for (const key of USER_STATE_KEYS) {
    if (controlled[key] === undefined) {
      merged[key] = next[key];
    }
  }

  return merged as NatTableUserState;
};

/** `next` with every slice that has no updater replaced by its `stored` value. */
export const keepUntouchedSlices = (
  next: NatTableUserState,
  stored: NatTableUserState,
  updaters: Partial<Record<keyof NatTableUserState, unknown>>
): NatTableUserState => {
  const kept: Record<string, unknown> = { ...next };

  for (const key of USER_STATE_KEYS) {
    if (updaters[key] === undefined) {
      kept[key] = stored[key];
    }
  }

  return kept as NatTableUserState;
};
