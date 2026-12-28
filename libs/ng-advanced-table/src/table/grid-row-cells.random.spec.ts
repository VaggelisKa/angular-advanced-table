import { GridRows } from '../test-helpers/grid-row-host.helper';
import type { Product } from '../test-helpers/static-row-host.helper';
import { columns, fields } from '../test-helpers/static-row-host.helper';

type Random = () => number;

/** Values that look alike to a loose comparison. */
const values = [0, 1, '', '0', '1', ' ', false, true, 'true', null, undefined, NaN, 'NaN', 2.5, 'text'];

/** Seeded, so that a failing run can be repeated. */
const randomFrom = (seed: number): Random => {
  let state = seed;

  return () => {
    state = (state * 48_271) % 2_147_483_647;

    return state / 2_147_483_647;
  };
};
const pick = <T>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)];
const shuffle = <T>(random: Random, items: readonly T[]): T[] =>
  items
    .map((item) => ({ item, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);

const changes: Record<string, (host: GridRows['host'], random: Random) => void> = {
  edit: (host, random) => {
    host.rows.update((rows) =>
      rows.map((row) => (random() < 0.5 ? { ...row, [pick(random, fields.slice(1))]: pick(random, values) } : row))
    );
  },
  editInPlace: (host, random) => {
    pick(random, host.rows())[pick(random, fields.slice(1))] = pick(random, values);
    host.rows.update((rows) => [...rows]);
  },
  moveRows: (host, random) => {
    host.rows.update((rows) => shuffle(random, rows));
  },
  moveColumns: (host, random) => {
    host.state.update((state) => ({ ...state, columnOrder: shuffle(random, fields) }));
  },
  hide: (host, random) => {
    host.state.update((state) => ({ ...state, columnVisibility: Object.fromEntries(fields.map((id) => [id, random() < 0.7])) }));
  },
  pin: (host, random) => {
    // Now and then the same column goes to both sides, and the start wins.
    host.state.update((state) => ({
      ...state,
      columnPinning: { start: shuffle(random, fields).slice(0, 2), end: shuffle(random, fields).slice(0, 2) }
    }));
  },
  resize: (host, random) => {
    host.state.update((state) => ({ ...state, columnSizing: { [pick(random, fields)]: 100 + Math.floor(random() * 100) } }));
  },
  changeColumns: (host, random) => {
    host.columns.set(
      columns.map((column) => ({
        ...column,
        meta: { rowHeader: random() < 0.2 },
        ...(random() < 0.3 && { cell: (info): string => `<${String(info.getValue())}>` })
      }))
    );
  },
  toggleEditor: (host) => {
    host.editor.update((editor) => !editor);
  }
};

/** From left to right: pinned to the start, then the rest in order, then pinned to the end. */
const expectedColumns = (host: GridRows['host']): string[] => {
  const { columnOrder = fields, columnPinning, columnVisibility } = host.state();
  const { start = [], end = [] } = columnPinning ?? {};
  const center = columnOrder.filter((id) => !start.includes(id) && !end.includes(id));

  return [...start, ...center, ...end.filter((id) => !start.includes(id))].filter((id) => columnVisibility?.[id] !== false);
};

const expectedText = (host: GridRows['host'], row: Product, id: string): string => {
  if (id === 'price' && host.editor()) return 'editor';

  return host.columns()[fields.indexOf(id)].cell ? `<${String(row[id])}>` : String(row[id] ?? '').trim();
};

/** Worked out from the inputs and not from the table. */
const expectedCells = (host: GridRows['host']): unknown[][] =>
  host
    .rows()
    .map((row) =>
      expectedColumns(host).map((id, index) => [
        id,
        expectedText(host, row, id),
        host.columns()[fields.indexOf(id)].meta?.rowHeader ? 'TH' : 'TD',
        `${host.state().columnSizing?.[id] ?? 132}px`,
        String(index + 1)
      ])
    );

const renderedCells = (rows: readonly HTMLElement[], widths: readonly string[]): unknown[][] =>
  rows.map((row) =>
    Array.from(row.children, (child, index) => {
      const cell = child as HTMLElement;
      const text = cell.querySelector('[data-testid="price-editor"]') ? 'editor' : cell.textContent.trim();

      return [cell.dataset['columnId'], text, cell.tagName, cell.style.width || widths[index], cell.getAttribute('aria-colindex')];
    })
  );

describe('FEATURE: grid row cells under random changes', () => {
  let grid: GridRows;

  beforeEach(async () => {
    grid = await GridRows.render();
  });

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a grid whose data and columns change in any order', () => {
    describe('WHEN: 60 random changes are applied, up to three at a time', () => {
      it.each([11, 22, 33, 44])(
        'THEN: every cell shows its own value in its own place (seed %i)',
        { timeout: 30_000 },
        async (seed) => {
          const random = randomFrom(seed);
          const names = Object.keys(changes);

          for (let step = 0; step < 60; step++) {
            const applied = Array.from({ length: 1 + Math.floor(random() * 3) }, () => pick(random, names));

            for (const name of applied) changes[name](grid.host, random);

            await grid.fixture.whenStable();

            expect(renderedCells(grid.rows(), grid.widths()), `step ${step}: ${applied.join(', ')}`).toStrictEqual(
              expectedCells(grid.host)
            );
          }
        }
      );
    });
  });
});
