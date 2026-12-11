import type { Equal, Expect } from 'ng-advanced-table/testing';

import type { NatTableColumnId, NatTableColumnValue } from './cell-template-inference.type';
import type { ColumnDef } from './table-features.type';

type Position = {
  readonly symbol: string;
  readonly price: number;
  readonly risk: { readonly band: 'low' | 'high' };
};

const typedColumns = [
  { accessorKey: 'symbol', header: 'Symbol' },
  { header: 'Pricing', columns: [{ accessorKey: 'price', header: 'Price' }] },
  { accessorKey: 'risk.band', header: 'Risk' },
  { id: 'notional', accessorFn: (position: Position): number => position.price * 100, header: 'Notional' },
  { id: 'actions', header: 'Actions' },
  { header: 'Notes' }
] as const satisfies readonly ColumnDef<Position, unknown>[];

const satisfiedColumns = [
  { accessorKey: 'price', header: 'Price' },
  { id: 'notional', accessorFn: (position: Position): number => position.price * 100, header: 'Notional' }
] satisfies ColumnDef<Position, unknown>[];

type TypedColumns = typeof typedColumns;
type SatisfiedColumns = typeof satisfiedColumns;
type WideColumns = ColumnDef<Position, unknown>[];

type IdsAreTheLiteralLeafIds = Expect<
  Equal<NatTableColumnId<TypedColumns>, 'symbol' | 'price' | 'risk_band' | 'notional' | 'actions' | 'Notes'>
>;
type AccessorKeyValueIsTheRowField = Expect<Equal<NatTableColumnValue<Position, TypedColumns, 'price'>, number>>;
type NestedAccessorKeyValueIsTheDeepField = Expect<Equal<NatTableColumnValue<Position, TypedColumns, 'risk_band'>, 'low' | 'high'>>;
type AccessorFnValueIsTheReturnType = Expect<Equal<NatTableColumnValue<Position, TypedColumns, 'notional'>, number>>;
type DisplayColumnValueIsUnknown = Expect<Equal<NatTableColumnValue<Position, TypedColumns, 'actions'>, unknown>>;
type SatisfiedAccessorKeyValueIsTheRowField = Expect<Equal<NatTableColumnValue<Position, SatisfiedColumns, 'price'>, number>>;
type SatisfiedWideIdValueIsUnknown = Expect<Equal<NatTableColumnValue<Position, SatisfiedColumns, 'notional'>, unknown>>;
type WideIdsAcceptAnyString = Expect<string extends NatTableColumnId<WideColumns> ? true : false>;
type WideValueIsUnknown = Expect<Equal<NatTableColumnValue<Position, WideColumns, 'price'>, unknown>>;

describe('FEATURE: natTableCell value inference types', () => {
  describe('GIVEN: const, satisfies-only, and annotated column definitions', () => {
    describe('WHEN: the column id and value types are resolved', () => {
      it('THEN: it resolves literal ids and per-column values, and falls back to any string id and an unknown value', () => {
        // Compile-time assertions: the tuple only type-checks when every resolution holds.
        const checks: [
          IdsAreTheLiteralLeafIds,
          AccessorKeyValueIsTheRowField,
          NestedAccessorKeyValueIsTheDeepField,
          AccessorFnValueIsTheReturnType,
          DisplayColumnValueIsUnknown,
          SatisfiedAccessorKeyValueIsTheRowField,
          SatisfiedWideIdValueIsUnknown,
          WideIdsAcceptAnyString,
          WideValueIsUnknown
        ] = [true, true, true, true, true, true, true, true, true];

        expect(checks).toHaveLength(9);
        expect(typedColumns).toHaveLength(6);
        expect(satisfiedColumns).toHaveLength(2);
      });
    });
  });
});
