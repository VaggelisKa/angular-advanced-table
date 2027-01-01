import type { RowSelectionState } from '@tanstack/angular-table';

import type { TableColumnAccessibilityState } from '../common/column-render.type';
import { NAT_TABLE_DATA_STATUS } from '../common/table-status.const';
import type { NatTableDataStatus } from '../common/table-status.type';
import {
  getSelectedRowIds,
  hasSameColumnVisibility,
  hasSameRowIds,
  hasSameWidths,
  matchesFilterQuery,
  normalizeDataStatus,
  normalizeRowSelection
} from './row-state.util';

describe('FEATURE: row-state utilities', () => {
  describe('GIVEN: normalizeRowSelection', () => {
    describe('WHEN: multi-select is enabled and multiple rows are selected', () => {
      it('THEN: it preserves the selection unchanged', () => {
        const selection: RowSelectionState = { a: true, b: true };

        expect(normalizeRowSelection(selection, true)).toBe(selection);
      });
    });

    describe('WHEN: TanStack hands over a null-prototype selection map', () => {
      it('THEN: it returns a plain object with the same entries', () => {
        const selection = Object.assign(Object.create(null) as RowSelectionState, { a: true });
        const normalized = normalizeRowSelection(selection, true);

        expect(Object.getPrototypeOf(normalized)).toBe(Object.prototype);
        expect(normalized).toStrictEqual({ a: true });
      });
    });

    describe('WHEN: multi-select is disabled and only one row is selected', () => {
      it('THEN: it preserves the selection unchanged', () => {
        const selection: RowSelectionState = { a: true };

        expect(normalizeRowSelection(selection, false)).toBe(selection);
      });
    });

    describe('WHEN: multi-select is disabled and multiple rows are selected', () => {
      it('THEN: it collapses the selection to the alphabetically first selected id', () => {
        // v9 types RowSelectionState as `Record<string, true>`, but stored `false` entries can
        // still arrive from consumer state.
        const selection = { c: true, a: true, b: false } as unknown as RowSelectionState;

        expect(normalizeRowSelection(selection, false)).toStrictEqual({ a: true });
      });
    });
  });

  describe('GIVEN: getSelectedRowIds', () => {
    describe('WHEN: the selection carries false entries', () => {
      it('THEN: it returns the selected rows only', () => {
        expect(getSelectedRowIds({ c: true, a: true, b: false })).toStrictEqual(['c', 'a']);
        expect(getSelectedRowIds({})).toStrictEqual([]);
      });
    });
  });

  describe('GIVEN: hasSameRowIds', () => {
    describe('WHEN: both lists hold the same rows', () => {
      it('THEN: their order does not count', () => {
        expect(hasSameRowIds(['a', 'b', 'c'], ['a', 'b', 'c'])).toBe(true);
        expect(hasSameRowIds(['a', 'b', 'c'], ['c', 'a', 'b'])).toBe(true);
        expect(hasSameRowIds([], [])).toBe(true);
      });
    });

    describe('WHEN: a row is added, removed or replaced', () => {
      it.each<readonly [string[], string[]]>([
        [
          ['a', 'b'],
          ['a', 'b', 'c']
        ],
        [['a', 'b'], ['a']],
        [
          ['a', 'b'],
          ['a', 'c']
        ],
        [['a', 'b'], ['a|b']],
        [[], ['']]
      ])('THEN: %j and %j differ', (left, right) => {
        expect(hasSameRowIds(left, right)).toBe(false);
        expect(hasSameRowIds(right, left)).toBe(false);
      });
    });
  });

  describe('GIVEN: normalizeDataStatus', () => {
    describe('WHEN: the status is a recognized loading or error value', () => {
      it('THEN: it preserves the status unchanged', () => {
        expect(normalizeDataStatus(NAT_TABLE_DATA_STATUS.loading)).toBe(NAT_TABLE_DATA_STATUS.loading);
        expect(normalizeDataStatus(NAT_TABLE_DATA_STATUS.error)).toBe(NAT_TABLE_DATA_STATUS.error);
      });
    });

    describe('WHEN: the status is already success', () => {
      it('THEN: it preserves the success status', () => {
        expect(normalizeDataStatus(NAT_TABLE_DATA_STATUS.success)).toBe(NAT_TABLE_DATA_STATUS.success);
      });
    });

    describe('WHEN: the status is an unrecognized value', () => {
      it('THEN: it falls back to the success status', () => {
        expect(normalizeDataStatus('bogus' as NatTableDataStatus)).toBe(NAT_TABLE_DATA_STATUS.success);
      });
    });
  });

  describe('GIVEN: matchesFilterQuery', () => {
    describe('WHEN: a string value contains the query', () => {
      it('THEN: it reports a match', () => {
        expect(matchesFilterQuery('Pending Review', 'pending')).toBe(true);
      });
    });

    describe('WHEN: a string value does not contain the query', () => {
      it('THEN: it reports no match', () => {
        expect(matchesFilterQuery('Healthy', 'pending')).toBe(false);
      });
    });

    describe('WHEN: the value has different casing than the query', () => {
      it('THEN: it matches case-insensitively by lowercasing the value', () => {
        expect(matchesFilterQuery('ACTIVE', 'active')).toBe(true);
      });
    });

    describe('WHEN: the query itself contains uppercase letters', () => {
      it('THEN: it matches case-insensitively by lowercasing both the value and the query', () => {
        expect(matchesFilterQuery('active', 'ACTIVE')).toBe(true);
      });
    });

    describe('WHEN: the value is a number', () => {
      it('THEN: it coerces the number to a string and matches', () => {
        expect(matchesFilterQuery(42, '42')).toBe(true);
      });
    });

    describe('WHEN: the value is a boolean', () => {
      it('THEN: it coerces the boolean to a string and matches', () => {
        expect(matchesFilterQuery(true, 'true')).toBe(true);
      });
    });

    describe('WHEN: the value is null or undefined', () => {
      it('THEN: it reports no match for either nullish value', () => {
        expect(matchesFilterQuery(null, 'x')).toBe(false);
        expect(matchesFilterQuery(undefined, 'x')).toBe(false);
      });
    });

    describe('WHEN: the value is a Date', () => {
      it('THEN: it matches against the lowercased ISO timestamp', () => {
        expect(matchesFilterQuery(new Date('2026-01-15T00:00:00.000Z'), '2026-01-15')).toBe(true);
      });
    });

    describe('WHEN: the value is an invalid Date', () => {
      it('THEN: it reports no match without throwing during ISO conversion', () => {
        expect(matchesFilterQuery(new Date('invalid'), 'invalid')).toBe(false);
      });
    });

    describe('WHEN: the value is an array containing a matching item', () => {
      it('THEN: it reports a match', () => {
        expect(matchesFilterQuery(['Healthy', 'Pending'], 'pending')).toBe(true);
      });
    });

    describe('WHEN: the value is an array with no matching items', () => {
      it('THEN: it reports no match', () => {
        expect(matchesFilterQuery(['Healthy', 'Degraded'], 'pending')).toBe(false);
      });
    });

    describe('WHEN: an array cycle contains no matching item', () => {
      it('THEN: it terminates and reports no match', () => {
        const value: unknown[] = ['Healthy'];

        value.push(value);

        expect(matchesFilterQuery(value, 'pending')).toBe(false);
      });
    });

    describe('WHEN: a matching item falls beyond the traversal work budget', () => {
      it('THEN: it conservatively reports no match', () => {
        const value = Array.from({ length: 10_001 }, () => 'Healthy');

        value[value.length - 1] = 'Pending';

        expect(matchesFilterQuery(value, 'pending')).toBe(false);
      });
    });

    describe('WHEN: the value is an unsupported type like a plain object', () => {
      it('THEN: it reports no match', () => {
        expect(matchesFilterQuery({ nested: 'pending' }, 'pending')).toBe(false);
      });
    });
  });

  describe('GIVEN: hasSameWidths', () => {
    describe('WHEN: both records have identical keys and values', () => {
      it('THEN: it reports equal widths', () => {
        expect(hasSameWidths({ name: 120, status: 80 }, { name: 120, status: 80 })).toBe(true);
      });
    });

    describe('WHEN: the records have a different number of keys', () => {
      it('THEN: it reports unequal widths', () => {
        expect(hasSameWidths({ name: 120 }, { name: 120, status: 80 })).toBe(false);
      });
    });

    describe('WHEN: the records have the same key count but different key names', () => {
      it('THEN: it reports unequal widths', () => {
        expect(hasSameWidths({ name: 120 }, { status: 120 })).toBe(false);
      });
    });

    describe('WHEN: a shared key has a different width value', () => {
      it('THEN: it reports unequal widths', () => {
        expect(hasSameWidths({ name: 120, status: 80 }, { name: 120, status: 90 })).toBe(false);
      });
    });
  });

  describe('GIVEN: hasSameColumnVisibility', () => {
    describe('WHEN: current and next have the same ids and visibility, but different labels', () => {
      it('THEN: it reports equal visibility, ignoring the label change', () => {
        const current: TableColumnAccessibilityState[] = [{ id: 'name', label: 'Name', visible: true }];
        const next: TableColumnAccessibilityState[] = [{ id: 'name', label: 'Nom', visible: true }];

        expect(hasSameColumnVisibility(current, next)).toBe(true);
      });
    });

    describe('WHEN: next has a different number of columns than current', () => {
      it('THEN: it reports unequal visibility', () => {
        const current: TableColumnAccessibilityState[] = [{ id: 'name', label: 'Name', visible: true }];
        const next: TableColumnAccessibilityState[] = [
          { id: 'name', label: 'Name', visible: true },
          { id: 'status', label: 'Status', visible: true }
        ];

        expect(hasSameColumnVisibility(current, next)).toBe(false);
      });
    });

    describe('WHEN: a column id in current is missing from next', () => {
      it('THEN: it reports unequal visibility', () => {
        const current: TableColumnAccessibilityState[] = [{ id: 'name', label: 'Name', visible: true }];
        const next: TableColumnAccessibilityState[] = [{ id: 'status', label: 'Status', visible: true }];

        expect(hasSameColumnVisibility(current, next)).toBe(false);
      });
    });

    describe('WHEN: a matching column id has a different visible flag', () => {
      it('THEN: it reports unequal visibility', () => {
        const current: TableColumnAccessibilityState[] = [{ id: 'name', label: 'Name', visible: true }];
        const next: TableColumnAccessibilityState[] = [{ id: 'name', label: 'Name', visible: false }];

        expect(hasSameColumnVisibility(current, next)).toBe(false);
      });
    });
  });
});
