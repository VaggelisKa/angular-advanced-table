import type { RowData, RowSelectionState } from '@tanstack/angular-table';

import type { TableColumnAccessibilityState } from '../common/column-render.type';
import { NAT_TABLE_DATA_STATUS } from '../common/table-status.const';
import type { NatTableDataStatus } from '../common/table-status.type';

const DEFAULT_ROW_ID_INDEX_PREFIX = '__nat-table-row-index__:';
const MAX_FILTER_VALUE_NODES = 10_000;

const primitiveMatchesFilterQuery = (value: unknown, normalizedQuery: string): boolean => {
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean' && typeof value !== 'bigint') {
    return false;
  }

  return String(value).toLowerCase().includes(normalizedQuery);
};

const dateMatchesFilterQuery = (value: unknown, normalizedQuery: string): boolean =>
  value instanceof Date && Number.isFinite(value.getTime()) && value.toISOString().toLowerCase().includes(normalizedQuery);

const isNullish = (value: unknown): value is null | undefined => value === null || value === undefined;

const scalarMatchesFilterQuery = (value: unknown, normalizedQuery: string): boolean =>
  primitiveMatchesFilterQuery(value, normalizedQuery) || dateMatchesFilterQuery(value, normalizedQuery);

const shouldSkipArrayTraversal = (value: unknown, visitedArrays: WeakSet<unknown[]>): boolean =>
  !Array.isArray(value) || visitedArrays.has(value);

export const resolveDefaultRowId = <TData extends RowData>(row: TData, index: number, parent?: { readonly id: string }): string => {
  // v9 constrains RowData to records and arrays; `?.` still guards a null row from untyped callers.
  const id: unknown = (row as { readonly id?: unknown } | null)?.id;

  if (typeof id === 'string' && id.trim()) {
    return id;
  }

  if (typeof id === 'number' && Number.isFinite(id)) {
    return String(id);
  }

  const fallbackId = `${DEFAULT_ROW_ID_INDEX_PREFIX}${index}`;

  return parent ? `${parent.id}.${fallbackId}` : fallbackId;
};

/** v9 types selected ids as `true` only, but v8-era state can still carry `false` entries. */
type LooseRowSelection = Readonly<Record<string, boolean>>;

export const getSelectedRowIds = (selection: LooseRowSelection): string[] => Object.keys(selection).filter((id) => selection[id]);

/** Single mode keeps the first selected key by sort order. */
export const normalizeRowSelection = (selection: LooseRowSelection, allowMulti: boolean): RowSelectionState => {
  // TanStack v9 builds selection maps with `Object.create(null)`. The public state stays a plain
  // object so that consumers can deep-compare it and call `Object.prototype` methods on it.
  const plainSelection = (Object.getPrototypeOf(selection) === null ? { ...selection } : selection) as RowSelectionState;

  if (allowMulti) {
    return plainSelection;
  }

  const selectedIds = getSelectedRowIds(selection).sort();

  if (selectedIds.length <= 1) {
    return plainSelection;
  }

  return { [selectedIds[0]]: true };
};

/** In no particular order, and no id twice in one list. */
export const hasSameRowIds = (left: readonly string[], right: readonly string[]): boolean =>
  left.length === right.length &&
  (left.every((id, index) => id === right[index]) || new Set([...left, ...right]).size === left.length);

export const normalizeDataStatus = (status: NatTableDataStatus): NatTableDataStatus => {
  return status === NAT_TABLE_DATA_STATUS.loading || status === NAT_TABLE_DATA_STATUS.error ? status : NAT_TABLE_DATA_STATUS.success;
};

export const matchesFilterQuery = (value: unknown, query: string): boolean => {
  const normalizedQuery = query.toLowerCase();

  if (!Array.isArray(value)) {
    return scalarMatchesFilterQuery(value, normalizedQuery);
  }

  const pendingValues: unknown[] = [value];
  const visitedArrays = new WeakSet<unknown[]>();
  let examinedNodes = 0;

  while (pendingValues.length > 0 && examinedNodes < MAX_FILTER_VALUE_NODES) {
    const currentValue = pendingValues.pop();

    examinedNodes += 1;

    if (isNullish(currentValue)) {
      continue;
    }

    if (scalarMatchesFilterQuery(currentValue, normalizedQuery)) {
      return true;
    }

    if (currentValue instanceof Date) {
      continue;
    }

    if (shouldSkipArrayTraversal(currentValue, visitedArrays)) {
      continue;
    }

    const currentArray = currentValue as unknown[];

    visitedArrays.add(currentArray);

    const remainingCapacity = MAX_FILTER_VALUE_NODES - examinedNodes - pendingValues.length;
    const scheduledItemCount = Math.min(currentArray.length, Math.max(remainingCapacity, 0));

    for (let index = scheduledItemCount - 1; index >= 0; index -= 1) {
      pendingValues.push(currentArray[index]);
    }
  }

  return false;
};

export const hasSameWidths = (left: Record<string, number>, right: Record<string, number>): boolean => {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);

  if (leftKeys.length !== rightKeys.length) {
    return false;
  }

  for (const key of leftKeys) {
    if (left[key] !== right[key]) {
      return false;
    }
  }

  return true;
};

export const hasSameColumnVisibility = (
  current: readonly TableColumnAccessibilityState[],
  next: readonly TableColumnAccessibilityState[]
): boolean => {
  if (current.length !== next.length) {
    return false;
  }

  // Ignores label changes on purpose: swapping i18n labels must not announce a visibility change.
  return current.every((column) => {
    const nextColumn = next.find((candidate) => candidate.id === column.id);

    if (!nextColumn) {
      return false;
    }

    return nextColumn.visible === column.visible;
  });
};
