import type { Column } from '../common/table-features.type';
import { computeFillFlexWidths } from './column-width.util';

type FixtureRow = Record<string, unknown>;

/** Minimal Column stub exposing only `id` and `getSize()`, the only properties the util reads directly. */
const createColumn = (id: string, size: number): Column<FixtureRow, unknown> =>
  ({
    id,
    getSize: () => size
  }) as unknown as Column<FixtureRow, unknown>;

describe('FEATURE: fill widths with maximum column widths', () => {
  describe('GIVEN: computeFillFlexWidths', () => {
    describe('WHEN: a flex column declares an explicit maximum', () => {
      it('THEN: the width it cannot take goes to the columns that can still grow', () => {
        const columns = [createColumn('a', 100), createColumn('b', 100), createColumn('c', 300)];
        const maximums: Record<string, number> = { a: 60, b: 150 };

        const widths = computeFillFlexWidths(
          columns,
          {},
          {
            container: 800,
            clamp: (_column, width) => width,
            getBounds: (column) => ({ min: 50, max: maximums[column.id] ?? null }),
            getColumn: (id) => columns.find((column) => column.id === id)
          }
        );

        expect(widths).toStrictEqual({ a: 60, b: 150, c: 590 });
      });

      it('THEN: a column that reaches its maximum only in a later round is capped too', () => {
        const columns = [createColumn('a', 100), createColumn('b', 100), createColumn('c', 100)];
        const maximums: Record<string, number> = { a: 60, b: 220 };

        const widths = computeFillFlexWidths(
          columns,
          {},
          {
            container: 600,
            clamp: (_column, width) => width,
            getBounds: (column) => ({ min: 50, max: maximums[column.id] ?? null }),
            getColumn: (id) => columns.find((column) => column.id === id)
          }
        );

        expect(widths).toStrictEqual({ a: 60, b: 220, c: 320 });
      });
    });

    describe('WHEN: every flex column is at its maximum', () => {
      it('THEN: the rest of the container stays empty', () => {
        const columns = [createColumn('a', 100)];

        const widths = computeFillFlexWidths(
          columns,
          {},
          {
            container: 200,
            clamp: (_column, width) => width,
            getBounds: () => ({ min: 48, max: 60 }),
            getColumn: (id) => columns.find((column) => column.id === id)
          }
        );

        expect(widths).toStrictEqual({ a: 60 });
      });
    });
  });
});
