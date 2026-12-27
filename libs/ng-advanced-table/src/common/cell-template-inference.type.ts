import type { DeepValue, RowData } from '@tanstack/angular-table';

type LeafColumnDef<TColumn> = TColumn extends { readonly columns: readonly (infer TChild)[] } ? LeafColumnDef<TChild> : TColumn;

/** TanStack's id for a nested `accessorKey`: dots become underscores (`owner.name` → `owner_name`). */
type AccessorKeyId<TKey extends string> = TKey extends `${infer THead}.${infer TTail}` ? `${THead}_${AccessorKeyId<TTail>}` : TKey;

/**
 * As TanStack derives it: its `id`, else its `accessorKey`, else a string `header`. `string` when
 * none is a literal.
 */
type ColumnDefId<TColumn> = TColumn extends { readonly id: infer TId extends string }
  ? TId
  : TColumn extends { readonly accessorKey: infer TKey extends string }
    ? AccessorKeyId<TKey>
    : TColumn extends { readonly header: infer THeader extends string }
      ? THeader
      : string;

type ColumnDefValue<TData extends RowData, TColumn> = TColumn extends {
  readonly accessorFn: (originalRow: never, index: number) => infer TValue;
}
  ? TValue
  : TColumn extends { readonly accessorKey: infer TKey extends string }
    ? string extends TKey
      ? unknown
      : DeepValue<TData, TKey>
    : unknown;

type MatchingColumnValue<TData extends RowData, TColumn, TId extends string> = TColumn extends unknown
  ? string extends ColumnDefId<TColumn>
    ? never
    : TId extends ColumnDefId<TColumn>
      ? ColumnDefValue<TData, TColumn>
      : never
  : never;

/**
 * With literal ids this is their union, so an unknown id in `natTableCell="..."` fails to compile.
 * Otherwise it is `string`.
 */
export type NatTableColumnId<TColumns extends readonly unknown[]> = ColumnDefId<LeafColumnDef<TColumns[number]>>;

/**
 * `unknown` when the value cannot be inferred: annotated arrays (`ColumnDef<Row>[]`), display
 * columns, or ids the columns do not carry as literals. Declare columns with `natTableColumns`.
 */
export type NatTableColumnValue<TData extends RowData, TColumns extends readonly unknown[], TId extends string> = [
  MatchingColumnValue<TData, LeafColumnDef<TColumns[number]>, TId>
] extends [never]
  ? unknown
  : MatchingColumnValue<TData, LeafColumnDef<TColumns[number]>, TId>;
