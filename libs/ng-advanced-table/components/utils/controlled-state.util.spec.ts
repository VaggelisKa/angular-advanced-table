import type { NatTableUserState } from 'ng-advanced-table';

import { getControlledStateKeys } from './controlled-state.util';

const echoed: Partial<NatTableUserState> = {
  sorting: [{ id: 'name', desc: true }],
  globalFilter: '',
  columnFilters: [],
  pagination: { pageIndex: 2, pageSize: 25 }
};

describe('FEATURE: controlled state keys', () => {
  describe('GIVEN: a query echoed by the surface while it controls sorting', () => {
    describe('WHEN: the consumer spreads the echo and changes pagination', () => {
      it('THEN: it controls sorting and pagination only', () => {
        const next = { ...echoed, pagination: { pageIndex: 0, pageSize: 25 } };

        expect(getControlledStateKeys(next, echoed, ['sorting'])).toStrictEqual(['sorting', 'pagination']);
      });
    });

    describe('WHEN: the consumer spreads the echo and clears sorting', () => {
      it('THEN: it releases sorting without controlling the carried-over slices', () => {
        expect(getControlledStateKeys({ ...echoed, sorting: undefined }, echoed, ['sorting'])).toStrictEqual([]);
      });
    });

    describe('WHEN: the consumer sets a new object without the echoed keys', () => {
      it('THEN: it controls every slice the object defines', () => {
        const next = { pagination: echoed.pagination, globalFilter: '' };

        expect(getControlledStateKeys(next, echoed, ['sorting'])).toStrictEqual(['pagination', 'globalFilter']);
      });
    });
  });
});
