import type { ColumnPinningState } from '@tanstack/angular-table';

import type { Column } from '../common/table-features.type';
import {
  accumulatePinnedOffsets,
  getColumnMoveTargetIndex,
  getColumnZone,
  hasSameColumnPinning,
  hasSameOrder,
  moveItemInArrayCopy,
  normalizeColumnOrder,
  normalizeColumnPinning,
  replaceIdsInSlots,
  resolvePinnedZoneColumns,
  retainColumnOrder,
  retainColumnPinning
} from './column-order.util';

type FixtureRow = { readonly id: string };

const createColumn = (id: string, pinned: false | 'start' | 'end' = false): Column<FixtureRow, unknown> =>
  ({
    id,
    getIsPinned: () => pinned
  }) as unknown as Column<FixtureRow, unknown>;

// v9 makes both pinning zones required, but consumer state can still arrive partial.
const partialPinning = (pinning: Partial<ColumnPinningState>): ColumnPinningState => pinning as ColumnPinningState;

describe('FEATURE: Column order utilities', () => {
  describe('GIVEN: normalizeColumnOrder', () => {
    it('THEN: it keeps the order unchanged when every id is already present and valid', () => {
      expect(normalizeColumnOrder(['b', 'a', 'c'], ['a', 'b', 'c'])).toStrictEqual(['b', 'a', 'c']);
    });

    it('THEN: it drops ids that are not part of the leaf column ids', () => {
      expect(normalizeColumnOrder(['a', 'ghost', 'b'], ['a', 'b'])).toStrictEqual(['a', 'b']);
    });

    it('THEN: it appends missing leaf ids in their leaf-list order when the order omits them', () => {
      expect(normalizeColumnOrder(['b'], ['a', 'b', 'c'])).toStrictEqual(['b', 'a', 'c']);
    });

    it('THEN: it deduplicates repeated ids keeping the first occurrence', () => {
      expect(normalizeColumnOrder(['a', 'a', 'b'], ['a', 'b'])).toStrictEqual(['a', 'b']);
    });

    it('THEN: it returns the leaf ids as-is when the requested order is empty', () => {
      expect(normalizeColumnOrder([], ['a', 'b'])).toStrictEqual(['a', 'b']);
    });

    it('THEN: it returns an empty array when there are no leaf column ids', () => {
      expect(normalizeColumnOrder(['a', 'b'], [])).toStrictEqual([]);
    });
  });

  describe('GIVEN: normalizeColumnPinning', () => {
    it('THEN: it keeps left and right ids unchanged when all are valid leaf ids', () => {
      const pinning: ColumnPinningState = { start: ['a'], end: ['c'] };

      expect(normalizeColumnPinning(pinning, ['a', 'b', 'c'])).toStrictEqual({ start: ['a'], end: ['c'] });
    });

    it('THEN: it filters out ids that are not part of the leaf column ids', () => {
      const pinning: ColumnPinningState = { start: ['a', 'ghost'], end: ['ghost'] };

      expect(normalizeColumnPinning(pinning, ['a', 'b'])).toStrictEqual({ start: ['a'], end: [] });
    });

    it('THEN: it deduplicates repeated ids within each zone', () => {
      const pinning: ColumnPinningState = { start: ['a', 'a'], end: ['b', 'b'] };

      expect(normalizeColumnPinning(pinning, ['a', 'b'])).toStrictEqual({ start: ['a'], end: ['b'] });
    });

    it('THEN: it defaults to empty arrays when left and right are omitted', () => {
      expect(normalizeColumnPinning(partialPinning({}), ['a', 'b'])).toStrictEqual({ start: [], end: [] });
    });

    it('THEN: it keeps an id from both zones in the start zone only', () => {
      const pinning: ColumnPinningState = { start: ['a'], end: ['b', 'a'] };

      expect(normalizeColumnPinning(pinning, ['a', 'b'])).toStrictEqual({ start: ['a'], end: ['b'] });
    });
  });

  describe('GIVEN: retainColumnOrder', () => {
    it('THEN: it keeps ids unknown to the current leaf columns in place', () => {
      expect(retainColumnOrder(['ghost', 'a', 'b'], ['a', 'b'])).toStrictEqual(['ghost', 'a', 'b']);
    });

    it('THEN: it appends missing leaf ids after the retained order', () => {
      expect(retainColumnOrder(['ghost', 'b'], ['a', 'b', 'c'])).toStrictEqual(['ghost', 'b', 'a', 'c']);
    });

    it('THEN: it deduplicates repeated ids keeping the first occurrence', () => {
      expect(retainColumnOrder(['a', 'a', 'ghost', 'ghost'], ['a'])).toStrictEqual(['a', 'ghost']);
    });
  });

  describe('GIVEN: retainColumnPinning', () => {
    it('THEN: it keeps ids unknown to the current leaf columns in both zones', () => {
      const pinning: ColumnPinningState = { start: ['ghost', 'a'], end: ['phantom'] };

      expect(retainColumnPinning(pinning)).toStrictEqual({ start: ['ghost', 'a'], end: ['phantom'] });
    });

    it('THEN: it deduplicates repeated ids within each zone', () => {
      const pinning: ColumnPinningState = { start: ['a', 'a'], end: ['b', 'b'] };

      expect(retainColumnPinning(pinning)).toStrictEqual({ start: ['a'], end: ['b'] });
    });

    it('THEN: it keeps an id from both zones in the start zone only', () => {
      const pinning: ColumnPinningState = { start: ['a', 'ghost'], end: ['ghost', 'b', 'a'] };

      expect(retainColumnPinning(pinning)).toStrictEqual({ start: ['a', 'ghost'], end: ['b'] });
    });

    it('THEN: it defaults to empty arrays when left and right are omitted', () => {
      expect(retainColumnPinning(partialPinning({}))).toStrictEqual({ start: [], end: [] });
    });
  });

  describe('GIVEN: moveItemInArrayCopy', () => {
    it('THEN: it relocates the item earlier when moving to a lower index', () => {
      expect(moveItemInArrayCopy(['a', 'b', 'c', 'd'], 2, 0)).toStrictEqual(['c', 'a', 'b', 'd']);
    });

    it('THEN: it relocates the item later when moving to a higher index', () => {
      expect(moveItemInArrayCopy(['a', 'b', 'c', 'd'], 0, 2)).toStrictEqual(['b', 'c', 'a', 'd']);
    });

    it('THEN: it returns an unchanged copy when fromIndex is beyond the array bounds', () => {
      expect(moveItemInArrayCopy(['a', 'b', 'c'], 10, 0)).toStrictEqual(['a', 'b', 'c']);
    });

    it('THEN: it treats a negative fromIndex as counting from the end of the array', () => {
      // Native Array#splice semantics: -1 removes the last element.
      expect(moveItemInArrayCopy(['a', 'b', 'c'], -1, 0)).toStrictEqual(['c', 'a', 'b']);
    });

    it('THEN: it keeps the order unchanged when fromIndex equals toIndex', () => {
      expect(moveItemInArrayCopy(['a', 'b', 'c'], 1, 1)).toStrictEqual(['a', 'b', 'c']);
    });

    it('THEN: it appends the item at the end when toIndex exceeds the array bounds', () => {
      expect(moveItemInArrayCopy(['a', 'b', 'c'], 0, 99)).toStrictEqual(['b', 'c', 'a']);
    });

    it('THEN: it does not mutate the input array', () => {
      const original = ['a', 'b', 'c'];

      moveItemInArrayCopy(original, 0, 2);

      expect(original).toStrictEqual(['a', 'b', 'c']);
    });
  });

  describe('GIVEN: getColumnMoveTargetIndex', () => {
    it('THEN: it returns the previous index when moving left from a middle position', () => {
      expect(getColumnMoveTargetIndex(['a', 'b', 'c'], 'b', -1)).toBe(0);
    });

    it('THEN: it returns the next index when moving right from a middle position', () => {
      expect(getColumnMoveTargetIndex(['a', 'b', 'c'], 'b', 1)).toBe(2);
    });

    it('THEN: it returns null when moving left from the first position', () => {
      expect(getColumnMoveTargetIndex(['a', 'b', 'c'], 'a', -1)).toBeNull();
    });

    it('THEN: it returns null when moving right from the last position', () => {
      expect(getColumnMoveTargetIndex(['a', 'b', 'c'], 'c', 1)).toBeNull();
    });

    it('THEN: it returns null when the column id is not present in the list', () => {
      expect(getColumnMoveTargetIndex(['a', 'b', 'c'], 'ghost', 1)).toBeNull();
    });
  });

  describe('GIVEN: replaceIdsInSlots', () => {
    it('THEN: it replaces every id with the next visible order when all ids are movable', () => {
      const result = replaceIdsInSlots(['a', 'b', 'c'], ['c', 'a', 'b'], new Set(['a', 'b', 'c']));

      expect(result).toStrictEqual(['c', 'a', 'b']);
    });

    it('THEN: it keeps non-movable ids in place while filling movable slots sequentially', () => {
      const result = replaceIdsInSlots(['pinL', 'a', 'b', 'pinR'], ['b', 'a'], new Set(['a', 'b']));

      expect(result).toStrictEqual(['pinL', 'b', 'a', 'pinR']);
    });

    it('THEN: it keeps the original slot id when the next visible order runs out for remaining movable slots', () => {
      const result = replaceIdsInSlots(['a', 'b', 'c'], ['x'], new Set(['a', 'b', 'c']));

      expect(result).toStrictEqual(['x', 'b', 'c']);
    });

    it('THEN: it ignores extra ids when the next visible order is longer than the movable slot count', () => {
      const result = replaceIdsInSlots(['a', 'pin', 'b'], ['x', 'y', 'z'], new Set(['a', 'b']));

      expect(result).toStrictEqual(['x', 'pin', 'y']);
    });

    it('THEN: it returns the current order unchanged when no ids are movable', () => {
      const result = replaceIdsInSlots(['a', 'b'], ['x', 'y'], new Set());

      expect(result).toStrictEqual(['a', 'b']);
    });
  });

  describe('GIVEN: hasSameOrder', () => {
    it('THEN: it returns true when both arrays contain the same values in the same order', () => {
      expect(hasSameOrder(['a', 'b', 'c'], ['a', 'b', 'c'])).toBe(true);
    });

    it('THEN: it returns false when the arrays contain the same values in a different order', () => {
      expect(hasSameOrder(['a', 'b', 'c'], ['a', 'c', 'b'])).toBe(false);
    });

    it('THEN: it returns false when the arrays differ in length', () => {
      expect(hasSameOrder(['a', 'b'], ['a', 'b', 'c'])).toBe(false);
    });

    it('THEN: it returns true when both arrays are empty', () => {
      expect(hasSameOrder([], [])).toBe(true);
    });
  });

  describe('GIVEN: hasSameColumnPinning', () => {
    it('THEN: it returns true for distinct objects holding the same zones in the same order', () => {
      expect(hasSameColumnPinning({ start: ['a'], end: ['b', 'c'] }, { start: ['a'], end: ['b', 'c'] })).toBe(true);
    });

    it('THEN: it treats a missing zone as an empty one', () => {
      expect(hasSameColumnPinning(partialPinning({ start: ['a'] }), { start: ['a'], end: [] })).toBe(true);
    });

    it('THEN: it returns false when a zone differs in order or membership', () => {
      expect(hasSameColumnPinning({ start: ['a', 'b'], end: [] }, { start: ['b', 'a'], end: [] })).toBe(false);
      expect(hasSameColumnPinning({ start: ['a'], end: [] }, { start: [], end: ['a'] })).toBe(false);
    });

    it('THEN: it returns false when one zone extends the other with extra ids', () => {
      expect(hasSameColumnPinning(partialPinning({ start: ['a'] }), partialPinning({ start: ['a', 'b'] }))).toBe(false);
      expect(hasSameColumnPinning(partialPinning({ start: ['a', 'b'] }), partialPinning({ start: ['a'] }))).toBe(false);
    });
  });

  describe('GIVEN: accumulatePinnedOffsets', () => {
    const columns = [createColumn('a'), createColumn('b'), createColumn('c')];
    const add = (sum: number, width: number): number => sum + width;

    it('THEN: it gives each column the sum of the widths before it', () => {
      const offsets = accumulatePinnedOffsets(columns, { a: 100, b: 50, c: 20 }, 0, add);

      expect([...offsets]).toStrictEqual([
        ['a', 0],
        ['b', 100],
        ['c', 150]
      ]);
    });

    it('THEN: it adds up widths in CSS the same way', () => {
      const offsets = accumulatePinnedOffsets(
        columns,
        { a: '100px', b: 'min(5px, 1cqi)', c: '20px' },
        '0px',
        (sum, width) => `${sum} + ${width}`
      );

      expect([...offsets]).toStrictEqual([
        ['a', '0px'],
        ['b', '0px + 100px'],
        ['c', '0px + 100px + min(5px, 1cqi)']
      ]);
    });

    it('THEN: it treats a column without a width as zero width', () => {
      expect([...accumulatePinnedOffsets(columns, { a: 100 }, 0, add).values()]).toStrictEqual([0, 100, 100]);
    });

    it('THEN: it returns no offsets when there are no columns', () => {
      expect([...accumulatePinnedOffsets([], {}, 0, add)]).toStrictEqual([]);
    });
  });

  describe('GIVEN: resolvePinnedZoneColumns', () => {
    it('THEN: it resolves zone ids to their visible columns preserving zone order', () => {
      const columnA = createColumn('a');
      const columnB = createColumn('b');
      const visibleColumnsById = new Map([
        ['a', columnA],
        ['b', columnB]
      ]);

      expect(resolvePinnedZoneColumns(['b', 'a'], visibleColumnsById)).toStrictEqual([columnB, columnA]);
    });

    it('THEN: it filters out zone ids that are not present in the visible columns map', () => {
      const columnA = createColumn('a');
      const visibleColumnsById = new Map([['a', columnA]]);

      expect(resolvePinnedZoneColumns(['a', 'ghost'], visibleColumnsById)).toStrictEqual([columnA]);
    });

    it('THEN: it returns an empty array when zoneColumnIds is undefined', () => {
      expect(resolvePinnedZoneColumns(undefined, new Map())).toStrictEqual([]);
    });
  });

  describe('GIVEN: getColumnZone', () => {
    it('THEN: it returns left for a column pinned left', () => {
      expect(getColumnZone(createColumn('a', 'start'))).toBe('left');
    });

    it('THEN: it returns right for a column pinned right', () => {
      expect(getColumnZone(createColumn('a', 'end'))).toBe('right');
    });

    it('THEN: it returns center for a column that is not pinned', () => {
      expect(getColumnZone(createColumn('a', false))).toBe('center');
    });
  });
});
