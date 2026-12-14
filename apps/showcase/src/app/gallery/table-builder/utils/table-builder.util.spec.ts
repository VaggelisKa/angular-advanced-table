import type { NatTableUserState } from 'ng-advanced-table';

import { DEFAULT_FLAGS } from '../common';
import { buildSeedState, reconcileToggleState } from './table-builder.util';

describe('FEATURE: table builder column state', () => {
  describe('GIVEN: column reordering is enabled', () => {
    describe('WHEN: building the initial table state', () => {
      it('THEN: column order includes Owner before Value', () => {
        expect(buildSeedState(DEFAULT_FLAGS).columnOrder).toEqual(['name', 'category', 'status', 'owner', 'value']);
      });

      it('THEN: column visibility includes Owner', () => {
        expect(buildSeedState(DEFAULT_FLAGS).columnVisibility).toMatchObject({ owner: true });
      });
    });

    describe('WHEN: re-enabling column reordering', () => {
      it('THEN: seeded column order includes Owner before Value', () => {
        expect(reconcileToggleState({}, 'withColumnReorder', true).columnOrder).toEqual([
          'name',
          'category',
          'status',
          'owner',
          'value'
        ]);
      });
    });
  });

  describe('GIVEN: a feature that owns a table state slice is switched off', () => {
    describe('WHEN: reconciling the working state', () => {
      it('THEN: it resets each owned slice to its empty value instead of omitting it', () => {
        const state: Partial<NatTableUserState> = {
          sorting: [{ id: 'name', desc: true }],
          columnOrder: ['value', 'name'],
          columnSizing: { name: 300 },
          rowSelection: { r1: true }
        };

        expect(reconcileToggleState(state, 'withSorting', false).sorting).toEqual([]);
        expect(reconcileToggleState(state, 'withColumnReorder', false).columnOrder).toEqual([]);
        expect(reconcileToggleState(state, 'withColumnResizing', false).columnSizing).toEqual({});
        expect(reconcileToggleState(state, 'withRowSelection', false).rowSelection).toEqual({});
      });
    });
  });
});
