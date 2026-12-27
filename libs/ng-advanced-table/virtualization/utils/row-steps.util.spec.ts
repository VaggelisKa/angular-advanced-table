import type { Row } from 'ng-advanced-table';

import { compareRows, countUpdates, nextSlowRowCount, rowsToKeep } from './row-steps.util';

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

describe('FEATURE: Counting the rows to update', () => {
  /** A capital letter stands for a new record under the same id. */
  const records = new Map(Array.from('abcdefgABCDEFG', (name) => [name, {}]));
  const withRecords = (names: string): Row[] =>
    Array.from(names, (name) => ({ id: name.toLowerCase(), original: records.get(name) }) as unknown as Row);

  it.each([
    ['nothing changes', 'abcdef', { unchanged: 6, changed: 0, inPlace: true, drawn: 6 }],
    ['two records change', 'abCdeF', { unchanged: 2, changed: 2, inPlace: true, drawn: 6 }],
    ['every record changes', 'ABCDEF', { unchanged: 0, changed: 6, inPlace: true, drawn: 6 }],
    ['the last row moves up', 'abfcde', { unchanged: 2, changed: 1, inPlace: false, drawn: 6 }],
    ['a row moves and another record changes', 'abfcdE', { unchanged: 2, changed: 2, inPlace: false, drawn: 6 }],
    ['a new row comes last', 'abcdefg', { unchanged: 6, changed: 1, inPlace: false, drawn: 6 }],
    ['the last row leaves', 'abcde', { unchanged: 5, changed: 0, inPlace: false, drawn: 5 }]
  ])('GIVEN: %s THEN: it knows which rows can stay as they are', (_, next, updates) => {
    expect(countUpdates(withRecords(next), withRecords('abcdef'))).toStrictEqual(updates);
  });
});

describe('FEATURE: Choosing the rows that wait', () => {
  it.each([
    ['are not among the first rows', 'fedcba', 2, 'abcd'],
    ['are still wanted', 'fexyab', 2, 'ab'],
    ['are left when every row is drawn', 'fedcba', 6, '']
  ])('GIVEN: the drawn rows THEN: only those wait that %s', (_, next, first, waiting) => {
    expect(rowsToKeep(rows('abcdef'), rows(next), first)).toStrictEqual(rows(waiting));
  });
});

describe('FEATURE: Sizing the steps by how slow the rows are', () => {
  it.each([
    ['took too long', 20, 200, 20],
    ['took much too long', 20, 2000, 20],
    ['was in time', 40, 100, 50],
    ['was quick', 40, 60, 77],
    ['was very quick', 40, 1, 90]
  ])('GIVEN: a step that %s THEN: the next one is as large as fits', (_, step, time, count) => {
    expect(nextSlowRowCount(10, 200, step, time)).toBe(count);
  });

  it('GIVEN: thousands of rows and steps that are always too slow THEN: it still takes few steps', () => {
    let count = 30;
    let steps = 0;

    for (; count < 3000; steps++) count = nextSlowRowCount(count, 3000, 10, 5000);

    expect(steps).toBeLessThanOrEqual(20);
  });

  it('GIVEN: hardly more than one step left THEN: it takes the rest', () => {
    expect(nextSlowRowCount(140, 200, 40, 100)).toBe(200);
  });
});
