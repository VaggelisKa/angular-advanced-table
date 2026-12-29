import type { Equal, Expect } from 'ng-advanced-table/testing';

import { natTableColumns } from 'ng-advanced-table';
import type { ColumnDef, NatTableColumnId, NatTableColumnValue } from 'ng-advanced-table';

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

export type IdsAreTheLiteralLeafIds = Expect<
  Equal<NatTableColumnId<TypedColumns>, 'symbol' | 'price' | 'risk_band' | 'notional' | 'actions' | 'Notes'>
>;
export type AccessorKeyValueIsTheRowField = Expect<Equal<NatTableColumnValue<Position, TypedColumns, 'price'>, number>>;
export type NestedAccessorKeyValueIsTheDeepField = Expect<
  Equal<NatTableColumnValue<Position, TypedColumns, 'risk_band'>, 'low' | 'high'>
>;
export type AccessorFnValueIsTheReturnType = Expect<Equal<NatTableColumnValue<Position, TypedColumns, 'notional'>, number>>;
export type DisplayColumnValueIsUnknown = Expect<Equal<NatTableColumnValue<Position, TypedColumns, 'actions'>, unknown>>;
export type SatisfiedAccessorKeyValueIsTheRowField = Expect<Equal<NatTableColumnValue<Position, SatisfiedColumns, 'price'>, number>>;
export type SatisfiedWideIdValueIsUnknown = Expect<Equal<NatTableColumnValue<Position, SatisfiedColumns, 'notional'>, unknown>>;
export type WideIdsAcceptAnyString = Expect<string extends NatTableColumnId<WideColumns> ? true : false>;
export type WideValueIsUnknown = Expect<Equal<NatTableColumnValue<Position, WideColumns, 'price'>, unknown>>;

const helperColumns = natTableColumns<Position>()([
  { accessorKey: 'risk.band', header: 'Risk' },
  { id: 'notional', accessorFn: (position): number => position.price * 100, header: 'Notional' },
  { id: 'actions', header: 'Actions' }
]);

type HelperColumns = typeof helperColumns;

export type HelperIdsAreTheLiteralIds = Expect<Equal<NatTableColumnId<HelperColumns>, 'risk_band' | 'notional' | 'actions'>>;
export type HelperAccessorKeyValueIsTheDeepField = Expect<
  Equal<NatTableColumnValue<Position, HelperColumns, 'risk_band'>, 'low' | 'high'>
>;
export type HelperAccessorFnValueIsTheReturnType = Expect<Equal<NatTableColumnValue<Position, HelperColumns, 'notional'>, number>>;
export type HelperDisplayColumnValueIsUnknown = Expect<Equal<NatTableColumnValue<Position, HelperColumns, 'actions'>, unknown>>;
