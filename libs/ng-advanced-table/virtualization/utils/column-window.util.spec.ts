import { COLUMN_MARGIN, createColumnGaps, moveColumnSpan, resolveColumnWindow } from './column-window.util';
import type { WindowedColumn } from './column-window.util';

const TOTAL = 10_000;

const buildColumns = (count: number, kept: readonly number[] = []): WindowedColumn[] =>
  Array.from({ length: count }, (_, index) => ({ width: 100, isKept: kept.includes(index) }));

const buildFields = (ids: Iterable<string>): { id: string; index: number; column: { id: string } }[] =>
  [...ids].map((id, index) => ({ id, index, column: { id } }));

const spansOf = (fields: readonly object[]): (number | undefined)[] => fields.map((field) => (field as { span?: number }).span);

describe('FEATURE: window of drawn columns', () => {
  describe('GIVEN: a span with a margin on both sides of the view', () => {
    const span = { from: 1000 - COLUMN_MARGIN, to: 1800 + COLUMN_MARGIN };

    describe('WHEN: the view moves by less than half the margin', () => {
      it('THEN: the span stays', () => {
        expect(moveColumnSpan(span, { from: 1200, to: 2000 }, TOTAL)).toBe(span);
        expect(moveColumnSpan(span, { from: 800, to: 1600 }, TOTAL)).toBe(span);
      });
    });

    describe('WHEN: the view moves by more than half the margin', () => {
      it.each([
        ['to the end', 1201],
        ['to the start', 799],
        ['far away', 6000]
      ])('THEN: the span follows it %s', (_, from) => {
        expect(moveColumnSpan(span, { from, to: from + 800 }, TOTAL)).toStrictEqual({
          from: from - COLUMN_MARGIN,
          to: from + 800 + COLUMN_MARGIN
        });
      });
    });

    describe('WHEN: the view gets much smaller', () => {
      it('THEN: the span shrinks with it', () => {
        expect(moveColumnSpan(span, { from: 1200, to: 1500 }, TOTAL)).toStrictEqual({
          from: 1200 - COLUMN_MARGIN,
          to: 1500 + COLUMN_MARGIN
        });
      });
    });
  });

  describe('GIVEN: a span that reaches an edge of the table', () => {
    describe('WHEN: the view is at that edge', () => {
      it('THEN: the span needs no margin there', () => {
        const start = { from: 0, to: 1200 };
        const end = { from: 8800, to: TOTAL };

        expect(moveColumnSpan(start, { from: 0, to: 800 }, TOTAL)).toBe(start);
        expect(moveColumnSpan(end, { from: 9200, to: TOTAL }, TOTAL)).toBe(end);
      });
    });
  });

  describe('GIVEN: twenty columns', () => {
    describe('WHEN: the span covers a part of them', () => {
      it('THEN: every column that it touches is drawn', () => {
        expect([...(resolveColumnWindow(buildColumns(20), { from: 499, to: 801 }) ?? [])]).toStrictEqual([4, 5, 6, 7, 8]);
        expect([...(resolveColumnWindow(buildColumns(20), { from: 500, to: 800 }) ?? [])]).toStrictEqual([5, 6, 7]);
      });

      it('THEN: kept columns are drawn as well', () => {
        expect([...(resolveColumnWindow(buildColumns(20, [0, 19]), { from: 500, to: 700 }) ?? [])]).toStrictEqual([0, 5, 6, 19]);
      });
    });

    describe('WHEN: only a few would be left out', () => {
      it('THEN: all of them are drawn', () => {
        expect(resolveColumnWindow(buildColumns(20), { from: 0, to: 1500 })?.size).toBe(15);
        expect(resolveColumnWindow(buildColumns(20), { from: 0, to: 1600 })).toBeNull();
      });
    });
  });

  describe('GIVEN: fields of which some are not drawn', () => {
    describe('WHEN: the gaps are created', () => {
      it('THEN: neighbors share one gap and drawn fields stay the same objects', () => {
        const fields = buildFields('abcdefg');
        const result = createColumnGaps(fields, new Set([0, 3, 4]));

        expect(result.map(({ id, index }) => [id, index])).toStrictEqual([
          ['a', 0],
          [fields[1].column, 1],
          ['d', 3],
          ['e', 4],
          [fields[5].column, 5]
        ]);
        expect(spansOf(result)).toStrictEqual([undefined, 2, undefined, undefined, 2]);
        expect([result[0], result[2], result[3]]).toStrictEqual([fields[0], fields[3], fields[4]]);
      });
    });

    describe('WHEN: more neighbors are missing than one cell can span', () => {
      it('THEN: several gaps cover them', () => {
        const result = createColumnGaps(buildFields(Array.from({ length: 2502 }, (_, index) => `c${index}`)), new Set([0, 2501]));

        expect(spansOf(result)).toStrictEqual([undefined, 1000, 1000, 500, undefined]);
        expect(result.map(({ index }) => index)).toStrictEqual([0, 1, 1001, 2001, 2501]);
      });
    });
  });
});
