import type { Mock } from 'vitest';

import { createRandom } from '../test-helpers/sorted-table.helper';
import type { LastSort, RowComparator } from './sort-start.util';
import { continueLastSort, haveOneOrder, stillFits } from './sort-start.util';

const buildRandomValues = (seed: number): number[] => {
  const random = createRandom(seed);

  return Array.from({ length: 1000 }, () => Math.floor(random() * 1e6));
};

describe('FEATURE: the row order a sort starts from', () => {
  describe('GIVEN: the sort keys of a column', () => {
    describe.each<readonly [string, readonly unknown[]]>([
      ['numbers', [3, -0, 0, Infinity]],
      ['text', ['b', '', 'a']],
      ['booleans', [true, false]],
      ['big integers', [2n, 1n]],
      ['null next to numbers other than 0', [3, null, -1, null]],
      ['only null', [null, null]],
      ['no keys', []]
    ])('WHEN: they are %s', (_, keys) => {
      it('THEN: any start order gives the same result', () => {
        expect(haveOneOrder(keys, false)).toBe(true);
      });
    });

    describe.each<readonly [string, readonly unknown[]]>([
      ['null next to 0', [null, 5, 0]],
      ['null next to text', [null, 'a']],
      ['NaN', [1, Number.NaN]],
      ['numbers next to text', [1, 'a']],
      ['objects', [new Date(1), new Date(1)]]
    ])('WHEN: they are %s', (_, keys) => {
      it('THEN: the result depends on the start order', () => {
        expect(haveOneOrder(keys, true)).toBe(false);
      });
    });

    describe('WHEN: some are undefined', () => {
      it('THEN: they only count when the column does not place undefined values itself', () => {
        expect(haveOneOrder([undefined, 2, undefined, 1], true)).toBe(true);
        expect(haveOneOrder([undefined, 2, undefined, 1], false)).toBe(false);
      });
    });
  });

  describe('GIVEN: the order of 1,000 sorted rows', () => {
    const values = buildRandomValues(2);
    const order = values.map((_, index) => index).sort((a, b) => values[a] - values[b]);

    it.each<readonly [string, readonly number[], boolean]>([
      ['one row changed', values.with(500, -1), true],
      ['every row moved a little', values.map((value, index) => value + (index % 7) * 2000), true],
      ['they were turned around', values.map((value) => -value), true],
      ['the rows are others', buildRandomValues(3), false]
    ])('WHEN: %s, THEN: it knows whether the order is worth starting from', (_, newValues, expected) => {
      expect(stillFits(order, (a, b) => newValues[a] - newValues[b] || a - b)).toBe(expected);
    });
  });

  describe('GIVEN: the order of the last sort', () => {
    const lastSort = (): LastSort => ({ id: 'name', desc: false, order: [2, 0, 1] });
    const comparing = (values: readonly number[], direction = 1): Mock<RowComparator> =>
      vi.fn((a, b) => direction * (values[a] - values[b]) || a - b);

    describe('WHEN: the same column is sorted again', () => {
      it('THEN: it compares each row once, after it found that the source is not in order', () => {
        const compare = comparing([20, 30, 10]);

        expect(continueLastSort(lastSort(), { id: 'name', desc: false }, 3, compare)).toStrictEqual([2, 0, 1]);
        expect(compare).toHaveBeenCalledTimes(2 + 2);
      });
    });

    describe('WHEN: the direction flips', () => {
      it('THEN: it starts from the reversed order', () => {
        const last = lastSort();
        const reverse = vi.spyOn(last.order, 'reverse');

        expect(continueLastSort(last, { id: 'name', desc: true }, 3, comparing([20, 30, 10], -1))).toStrictEqual([1, 0, 2]);
        expect(reverse).toHaveBeenCalledTimes(1);

        continueLastSort(last, { id: 'name', desc: true }, 3, comparing([20, 30, 10], -1));

        expect(reverse).toHaveBeenCalledTimes(1);
      });
    });

    describe('WHEN: there are more rows, fewer rows or another column', () => {
      it.each<readonly [string, readonly number[], number[]]>([
        ['name', [20, 30, 10, 25, 5], [4, 2, 0, 3, 1]],
        ['name', [30, 10], [1, 0]],
        ['amount', [30, 10, 20], [1, 2, 0]]
      ])('THEN: it sorts all of them, by %s with values %j', (id, values, expected) => {
        const last = lastSort();

        expect(continueLastSort(last, { id, desc: false }, values.length, comparing(values))).toStrictEqual(expected);
        expect(last).toStrictEqual({ id, desc: false, order: expected });
      });
    });
  });
});
