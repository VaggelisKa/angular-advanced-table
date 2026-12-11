import type { Equal, Expect } from 'ng-advanced-table/testing';

import { natTableColumns } from './table-columns.util';
import type { NatTableColumnId, NatTableColumnValue } from '../common/cell-template-inference.type';

type Position = {
  readonly symbol: string;
  readonly price: number;
  readonly risk: { readonly band: 'low' | 'high' };
};

const helperColumns = natTableColumns<Position>()([
  { accessorKey: 'risk.band', header: 'Risk' },
  { id: 'notional', accessorFn: (position): number => position.price * 100, header: 'Notional' },
  { id: 'actions', header: 'Actions' }
]);

type HelperColumns = typeof helperColumns;

type IdsAreTheLiteralIds = Expect<Equal<NatTableColumnId<HelperColumns>, 'risk_band' | 'notional' | 'actions'>>;
type AccessorKeyValueIsTheDeepField = Expect<Equal<NatTableColumnValue<Position, HelperColumns, 'risk_band'>, 'low' | 'high'>>;
type AccessorFnValueIsTheReturnType = Expect<Equal<NatTableColumnValue<Position, HelperColumns, 'notional'>, number>>;
type DisplayColumnValueIsUnknown = Expect<Equal<NatTableColumnValue<Position, HelperColumns, 'actions'>, unknown>>;

describe('FEATURE: natTableColumns', () => {
  describe('GIVEN: column definitions for a row type', () => {
    describe('WHEN: they are declared through the helper', () => {
      it('THEN: it returns them unchanged with literal ids and per-column value types', () => {
        // Compile-time assertions: the tuple only type-checks when every resolution holds.
        const checks: [
          IdsAreTheLiteralIds,
          AccessorKeyValueIsTheDeepField,
          AccessorFnValueIsTheReturnType,
          DisplayColumnValueIsUnknown
        ] = [true, true, true, true];
        const definitions = [{ accessorKey: 'symbol', header: 'Symbol' }] as const;

        expect(checks).toHaveLength(4);
        expect(helperColumns).toHaveLength(3);
        expect(natTableColumns<Position>()(definitions)).toBe(definitions);
      });
    });
  });
});
