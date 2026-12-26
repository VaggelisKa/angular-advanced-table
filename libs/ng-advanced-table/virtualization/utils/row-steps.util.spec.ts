import type { Row } from 'ng-advanced-table';

import { compareRows } from './row-steps.util';

const rows = (ids: string): Row[] => Array.from(ids, (id) => ({ id }) as Row);

describe('FEATURE: Comparing the next rows with the drawn rows', () => {
  it.each([
    ['nothing changes', 'abcdef', 6, 0],
    ['the last row moves to the start', 'fabcde', 6, 1],
    ['the first row moves to the end', 'bcdefa', 6, 1],
    ['two halves swap places', 'defabc', 6, 3],
    ['the order turns around', 'fedcba', 6, 5],
    ['a row leaves', 'abdef', 5, 0],
    ['new rows come in between and after the drawn ones', 'xabcydefz', 8, 2],
    ['every row is new', 'uvwxyz', 0, 0]
  ])('GIVEN: %s THEN: it counts only the rows to create or move', (_, next, drawn, changed) => {
    expect(compareRows(rows(next), rows('abcdef'))).toStrictEqual({ drawn, changed });
  });
});
