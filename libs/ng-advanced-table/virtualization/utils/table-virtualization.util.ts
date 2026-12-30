import type { NatTableVirtualItem } from 'ng-advanced-table';

import type { NatTableVirtualRange, NatTableVirtualizationOptions } from '../common/table-virtualization.type';

type RowIdentity = { readonly id: string };

export const NAT_TABLE_DEFAULT_OVERSCAN = 5;

/**
 * An append is the only row-model change that leaves every visible row exactly where it was, so
 * that the mounted window and scroll position survive it. A first load (empty to non-empty) is not
 * an append.
 */
export const isAppendedRowSequence = (previous: readonly RowIdentity[], current: readonly RowIdentity[]): boolean =>
  current.length >= previous.length &&
  (previous.length > 0 || current.length === 0) &&
  previous.every(({ id }, index) => current[index].id === id);

export const NAT_TABLE_INITIAL_VIRTUAL_ROW_COUNT = 10;

/**
 * A plausible height rather than `1`, which would both hide every row and mount roughly
 * `viewportHeight` of them.
 */
export const NAT_TABLE_FALLBACK_ROW_HEIGHT = 40;

/** The directive warns for the invalid shapes in development builds. */
export const normalizeNatTableVirtualizationOptions = (
  options: NatTableVirtualizationOptions
): Required<NatTableVirtualizationOptions> => ({
  rowHeight: Number.isFinite(options.rowHeight) && options.rowHeight > 0 ? options.rowHeight : NAT_TABLE_FALLBACK_ROW_HEIGHT,
  overscan:
    typeof options.overscan === 'number' && Number.isFinite(options.overscan) && options.overscan >= 0
      ? Math.floor(options.overscan)
      : NAT_TABLE_DEFAULT_OVERSCAN
});

/**
 * Each names the value received: the usual cause is an unresolved signal, and `0`, `NaN` and
 * `undefined` need different fixes.
 */
export const describeNatTableVirtualizationOptionIssues = (options: NatTableVirtualizationOptions): string[] => {
  const issues: string[] = [];

  if (!Number.isFinite(options.rowHeight) || options.rowHeight <= 0) {
    issues.push(
      `rowHeight must be a finite number above zero; got ${String(options.rowHeight)}, using ${NAT_TABLE_FALLBACK_ROW_HEIGHT}px.`
    );
  }

  if (options.overscan !== undefined && (!Number.isFinite(options.overscan) || options.overscan < 0)) {
    issues.push(
      `overscan must be a finite number at or above zero; got ${String(options.overscan)}, using ${NAT_TABLE_DEFAULT_OVERSCAN}.`
    );
  }

  return issues;
};

/**
 * `null` when absent or unusable. Deliberately independent of the loaded row model: the result
 * feeds core's TanStack options, where reading the row model would read the table from inside its
 * own options.
 */
export const normalizeNatTableRemoteRowCount = (remoteRowCount: number | undefined): number | null =>
  remoteRowCount !== undefined && Number.isInteger(remoteRowCount) && remoteRowCount >= 0 ? remoteRowCount : null;

/**
 * Clamped so that the loaded window fits inside the remote extent. `0` outside remote windowing and
 * for unusable values.
 */
export const normalizeNatTableRowWindowOffset = (
  rowWindowOffset: number,
  remoteRowCount: number | null,
  loadedRowCount: number
): number => {
  if (remoteRowCount === null || !Number.isInteger(rowWindowOffset) || rowWindowOffset < 0) {
    return 0;
  }

  return Math.min(rowWindowOffset, Math.max(0, remoteRowCount - loadedRowCount));
};

/**
 * Layout engines silently clamp element heights past a 32-bit fixed-point maximum: 2^31 / 64 ≈
 * 33,554,432px in Blink and WebKit, 2^30 / 60 ≈ 17,895,697px in Gecko. Past it the scroll position
 * and the logical index diverge and the far rows become unreachable. This sits under the lowest
 * ceiling with margin for header, caption and spacer rounding.
 */
export const NAT_TABLE_MAX_SCROLL_EXTENT_PX = 16_000_000;

type NatTableRemoteWindowingDiagnosticsContext = {
  readonly remoteRowCount: number | undefined;
  readonly rowWindowOffset: number;
  readonly rowHeight: number;
  readonly loadedRowCount: number;
  readonly hasClientSorting: boolean;
  readonly hasClientFiltering: boolean;
  readonly hasClientPagination: boolean;
  readonly hasSubHeaders: boolean;
};

/**
 * Every client-side row-model transformation over the loaded window silently misrepresents the
 * remote dataset, so those combinations warn.
 */
export const describeNatTableRemoteWindowingIssues = (context: NatTableRemoteWindowingDiagnosticsContext): string[] => {
  const {
    remoteRowCount,
    rowWindowOffset,
    rowHeight,
    loadedRowCount,
    hasClientSorting,
    hasClientFiltering,
    hasClientPagination,
    hasSubHeaders
  } = context;
  const issues: string[] = [];

  if (remoteRowCount !== undefined && !(Number.isInteger(remoteRowCount) && remoteRowCount >= 0)) {
    issues.push(`remoteRowCount must be a non-negative integer; got ${String(remoteRowCount)}, ignoring it.`);
  }

  if (!(Number.isInteger(rowWindowOffset) && rowWindowOffset >= 0)) {
    issues.push(`rowWindowOffset must be a non-negative integer; got ${String(rowWindowOffset)}, using 0.`);
  }

  const remote = normalizeNatTableRemoteRowCount(remoteRowCount);

  if (remote === null) {
    return issues;
  }

  if (remote < loadedRowCount) {
    issues.push(`remoteRowCount (${remote}) is smaller than the ${loadedRowCount} loaded rows; using the loaded row count.`);
  } else if (Number.isInteger(rowWindowOffset) && rowWindowOffset >= 0 && rowWindowOffset + loadedRowCount > remote) {
    issues.push(
      `rowWindowOffset (${rowWindowOffset}) plus the ${loadedRowCount} loaded rows exceeds remoteRowCount (${remote}); clamping the window.`
    );
  }

  if (hasClientSorting) {
    issues.push('remoteRowCount requires manualSorting: client-side sorting would sort the loaded window, not the dataset.');
  }

  if (hasClientFiltering) {
    issues.push('remoteRowCount requires manualFiltering: client-side filtering would filter the loaded window, not the dataset.');
  }

  if (hasClientPagination) {
    issues.push('remoteRowCount requires manualPagination: client-side pagination would paginate the loaded window, not the dataset.');
  }

  if (hasSubHeaders) {
    issues.push('sub-header rows are not supported with remoteRowCount; they are disabled while it is set.');
  }

  if (remote * rowHeight > NAT_TABLE_MAX_SCROLL_EXTENT_PX) {
    const effectiveMaxRows = Math.floor(NAT_TABLE_MAX_SCROLL_EXTENT_PX / rowHeight);

    issues.push(
      `remoteRowCount (${remote}) needs ${remote * rowHeight}px of scroll extent at rowHeight ${rowHeight}px, above the ` +
        `${NAT_TABLE_MAX_SCROLL_EXTENT_PX}px browsers can lay out — the extent is silently clamped and rows past about ` +
        `${effectiveMaxRows} become unreachable. Keep remoteRowCount at or below ${effectiveMaxRows} for this rowHeight.`
    );
  }

  return issues;
};

export const includeVirtualIndex = (indexes: readonly number[], index: number | null, count: number): number[] => {
  if (index === null || index < 0 || index >= count || indexes.includes(index)) {
    return [...indexes];
  }

  return [...indexes, index].sort((left, right) => left - right);
};

export const rangeToRowIndexes = (range: NatTableVirtualRange, rowCount: number): number[] => {
  const start = Math.max(0, Math.min(range.start, rowCount));
  const end = Math.max(start, Math.min(range.end, rowCount));

  return Array.from({ length: end - start }, (_, offset) => start + offset);
};

/** Its sub-header renders just above it. */
export const opensSubHeaderGroup = (subHeaderOffsets: readonly number[], index: number): boolean =>
  (subHeaderOffsets[index] ?? 0) > (index > 0 ? (subHeaderOffsets[index - 1] ?? 0) : 0);

/** Strictly increasing. */
export const rowGridSlot = (subHeaderOffsets: readonly number[], index: number): number => index + (subHeaderOffsets[index] ?? 0);

/**
 * Slot where the row's mounted block begins: one above `rowGridSlot` for a group opener, which
 * travels with the sub-header above it. Strictly increasing.
 */
export const rowBlockStartSlot = (subHeaderOffsets: readonly number[], index: number): number =>
  rowGridSlot(subHeaderOffsets, index) - (opensSubHeaderGroup(subHeaderOffsets, index) ? 1 : 0);

/** The item of a row that opens a sub-header group starts one slot higher, at the sub-header's top. */
export const createVirtualItems = (
  indexes: readonly number[],
  rowHeight: number,
  subHeaderOffsets: readonly number[]
): NatTableVirtualItem[] =>
  indexes.map((index) => ({
    index,
    start: rowBlockStartSlot(subHeaderOffsets, index) * rowHeight,
    end: (rowGridSlot(subHeaderOffsets, index) + 1) * rowHeight
  }));

/** Used before any layout measurement exists (first paint, SSR). */
export const createInitialVirtualRange = (rowCount: number): NatTableVirtualRange => ({
  start: 0,
  end: Math.min(rowCount, NAT_TABLE_INITIAL_VIRTUAL_ROW_COUNT)
});
