import type { Row } from 'ng-advanced-table';

import type { DrawnRows } from './next-rows.util';
import { moreRows } from './next-rows.util';

const buildRows = (count: number): Row[] => Array.from({ length: count }, (_, index) => ({ id: String(index) }) as Row);

describe('FEATURE: Choosing the next step while rows wait', () => {
  const drawn: DrawnRows = {
    count: 30,
    waiting: buildRows(200).slice(30),
    step: 30,
    rowHeight: 0,
    redraws: 0,
    restarts: 0
  };

  it.each([
    ['no row is missing', 200, 64],
    ['many more rows are missing', 6000, 90]
  ])('GIVEN: slow rows, and %s THEN: a table of %i rows is up to date to row %i', (_, total, count) => {
    const table = document.createElement('div');

    expect(moreRows(table, drawn, { rows: buildRows(total), first: 30, time: 1000 }).count).toBe(count);
  });
});
