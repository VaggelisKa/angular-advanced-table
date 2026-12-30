import type { ColumnDef, NatTableColumnSizingMode, NatTableQueryState, NatTableViewState } from 'ng-advanced-table';
import { flexRenderComponent } from 'ng-advanced-table';

import type { Item } from './columns';
import { Amount, FORMATTED, buildColumns } from './columns';

export type TableInputs = {
  readonly rows: readonly Item[];
  readonly state?: Partial<NatTableViewState>;
  readonly query?: Partial<NatTableQueryState>;
  readonly scrollTop?: number;
};

type Step = (current: TableInputs) => TableInputs;

export type Scenario = {
  readonly renderer: 'grid' | 'table' | 'virtual-grid';
  /** `fixed` when left out. The library itself defaults to `fill`. */
  readonly columnSizingMode?: NatTableColumnSizingMode;
  readonly immutableRows?: boolean;
  readonly rowCount: number;
  readonly columns: readonly ColumnDef<Item, unknown>[];
  readonly cellTemplates?: boolean;
  /** Run in this order, after the table opens and before it closes. */
  readonly steps: Readonly<Record<string, Step>>;
};

const buildItem = (index: number, columnCount: number): Item => ({
  ...Object.fromEntries(Array.from({ length: columnCount }, (_, column) => [`field${column}`, index * columnCount + column])),
  id: `row-${index}`
});

/** Changes a text cell and a cell that can be custom. */
const edit = (item: Item): Item => ({ ...item, field0: Number(item['field0']) + 1, field1: Number(item['field1']) + 1 });

const editOne: Step = (current) => ({ ...current, rows: current.rows.with(1, edit(current.rows[1])) });

const editTenth: Step = (current) => ({ ...current, rows: current.rows.map((item, index) => (index % 10 ? item : edit(item))) });

const sameRecords: Step = (current) => ({ ...current, rows: [...current.rows] });

const equalRecords: Step = (current) => ({ ...current, rows: current.rows.map((item) => ({ ...item })) });

const reverse: Step = (current) => ({ ...current, rows: current.rows.toReversed() });

const appendOne: Step = (current) => ({ ...current, rows: [...current.rows, { ...current.rows[0], id: 'appended' }] });

const nextPage: Step = (current) => ({ ...current, rows: current.rows.map((item) => ({ ...edit(item), id: `next-${item['id']}` })) });

const selectOne: Step = (current) => ({ ...current, state: { ...current.state, rowSelection: { ['row-1']: true } } });

const hideColumn: Step = (current) => ({ ...current, state: { ...current.state, columnVisibility: { field2: false } } });

const pinColumn: Step = (current) => ({ ...current, state: { ...current.state, columnPinning: { start: ['id'], end: [] } } });

const resizeColumn: Step = (current) => ({ ...current, state: { ...current.state, columnSizing: { field3: 180 } } });

const sortBy =
  (desc: boolean): Step =>
  (current) => ({ ...current, query: { sorting: [{ id: 'field1', desc }] } });

const scrollTo =
  (scrollTop: number): Step =>
  (current) => ({ ...current, scrollTop });

const DATA_STEPS = {
  'edit one row': editOne,
  'edit every tenth row': editTenth,
  'same records in a new array': sameRecords,
  'equal copies of every record': equalRecords,
  'reverse the rows': reverse
};

const VIEW_STEPS = {
  'select a row': selectOne,
  'resize a column': resizeColumn,
  'pin a column': pinColumn,
  'hide a column': hideColumn,
  // Ascending, because the rows are reversed by now.
  'sort the rows': sortBy(false)
};

export const buildRows = (scenario: Scenario): Item[] =>
  Array.from({ length: scenario.rowCount }, (_, index) => buildItem(index, scenario.columns.length));

export const SCENARIOS: Readonly<Record<string, Scenario>> = {
  'NatTable, 50 rows': { renderer: 'table', rowCount: 50, columns: buildColumns(8), steps: { 'edit one row': editOne } },
  'NatTable, text cells': {
    renderer: 'table',
    rowCount: 100,
    columns: buildColumns(12),
    steps: { ...DATA_STEPS, ...VIEW_STEPS, 'go to the next page': nextPage }
  },
  'NatTable, text cells, immutable rows': {
    renderer: 'table',
    immutableRows: true,
    rowCount: 100,
    columns: buildColumns(12),
    steps: DATA_STEPS
  },
  'NatTable, default widths': {
    renderer: 'table',
    columnSizingMode: 'fill',
    rowCount: 100,
    columns: buildColumns(12, {}, { size: false }),
    steps: { ...DATA_STEPS, ...VIEW_STEPS }
  },
  'NatTable, default widths, formatted text': {
    renderer: 'table',
    columnSizingMode: 'fill',
    rowCount: 100,
    columns: buildColumns(12, FORMATTED, { size: false }),
    steps: { ...DATA_STEPS, ...VIEW_STEPS }
  },
  'NatTable, formatted text': {
    renderer: 'table',
    rowCount: 100,
    columns: buildColumns(12, FORMATTED),
    steps: { ...DATA_STEPS, 'go to the next page': nextPage }
  },
  'NatTable, value components': {
    renderer: 'table',
    rowCount: 100,
    columns: buildColumns(12, { meta: { staticValueComponent: Amount } }),
    steps: DATA_STEPS
  },
  'NatTable, custom cells': {
    renderer: 'table',
    rowCount: 100,
    columns: buildColumns(12, { cell: ({ getValue }) => flexRenderComponent(Amount, { inputs: { value: getValue() } }) }),
    steps: DATA_STEPS
  },
  'NatTable, default widths, cell templates': {
    renderer: 'table',
    columnSizingMode: 'fill',
    rowCount: 100,
    columns: buildColumns(12, {}, { size: false }),
    cellTemplates: true,
    steps: DATA_STEPS
  },
  'NatGrid, text cells': {
    renderer: 'grid',
    rowCount: 100,
    columns: buildColumns(12),
    steps: { ...DATA_STEPS, ...VIEW_STEPS, 'go to the next page': nextPage }
  },
  'NatGrid, default widths, formatted text': {
    renderer: 'grid',
    columnSizingMode: 'fill',
    rowCount: 100,
    columns: buildColumns(12, FORMATTED, { size: false }),
    steps: { ...DATA_STEPS, ...VIEW_STEPS }
  },
  'NatGrid, custom cells': {
    renderer: 'grid',
    rowCount: 100,
    columns: buildColumns(12, { cell: ({ getValue }) => flexRenderComponent(Amount, { inputs: { value: getValue() } }) }),
    steps: DATA_STEPS
  },
  'NatGrid, 20,000 virtual rows': {
    renderer: 'virtual-grid',
    rowCount: 20_000,
    columns: buildColumns(8),
    steps: {
      'edit one row': editOne,
      'same records in a new array': sameRecords,
      'append a row': appendOne,
      'scroll by a page': scrollTo(480),
      'jump to the middle': scrollTo(400_000),
      'sort the rows': sortBy(true)
    }
  }
};
