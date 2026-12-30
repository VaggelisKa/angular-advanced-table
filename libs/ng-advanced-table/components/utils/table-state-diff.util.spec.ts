import type { NatTableUserState } from 'ng-advanced-table';

import { computeNatTableStateDiff } from './table-state-diff.util';

const stateWith = (rowSelection: Readonly<Record<string, boolean>>): NatTableUserState => ({
  sorting: [],
  globalFilter: '',
  columnFilters: [],
  columnVisibility: {},
  columnOrder: [],
  columnPinning: { start: [], end: [] },
  columnSizing: {},
  // v9 types the selection as `Record<string, true>`, consumer state may still carry `false`.
  rowSelection: rowSelection as NatTableUserState['rowSelection'],
  pagination: { pageIndex: 0, pageSize: 10 }
});

const selectionChanged = (prev: Readonly<Record<string, boolean>>, next: Readonly<Record<string, boolean>>): boolean =>
  computeNatTableStateDiff(stateWith(prev), stateWith(next)).rowSelectionChanged;

describe('FEATURE: table state diff', () => {
  describe('GIVEN: two row selections', () => {
    describe('WHEN: they hold the same rows', () => {
      it('THEN: order and false entries are not a change', () => {
        expect(selectionChanged({ a: true, b: true }, { b: true, a: true })).toBe(false);
        expect(selectionChanged({ a: true, b: false }, { a: true, c: false })).toBe(false);
        expect(selectionChanged({ a: true }, { a: 1 as unknown as boolean })).toBe(false);
        expect(selectionChanged({}, {})).toBe(false);
      });
    });

    describe('WHEN: a row is added, removed, replaced or turned to false', () => {
      it('THEN: it is a change', () => {
        const selection = { a: true, b: true };

        expect(selectionChanged(selection, { a: true, b: true, c: true })).toBe(true);
        expect(selectionChanged(selection, { a: true })).toBe(true);
        expect(selectionChanged(selection, { a: true, c: true })).toBe(true);
        expect(selectionChanged(selection, { a: true, b: false })).toBe(true);
      });
    });

    describe('WHEN: their row ids look the same once they are joined', () => {
      it('THEN: it is a change', () => {
        expect(selectionChanged({ a: true, b: true }, { 'a|b': true })).toBe(true);
        expect(selectionChanged({}, { '': true })).toBe(true);
      });
    });

    describe('WHEN: a row id is also the name of an object member', () => {
      it('THEN: only an own entry counts as selected', () => {
        expect(selectionChanged({ constructor: true }, {})).toBe(true);
        expect(selectionChanged({}, { toString: true })).toBe(true);
      });
    });
  });
});
