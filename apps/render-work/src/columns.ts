import { Component, input } from '@angular/core';

import type { ColumnDef } from 'ng-advanced-table';

export type Item = Readonly<Record<string, number | string>>;

@Component({ selector: 'app-amount', template: '<b>{{ value() }}</b>' })
export class Amount {
  public readonly value = input.required<unknown>();
}

export const buildItem = (index: number, columnCount: number): Item => ({
  ...Object.fromEntries(Array.from({ length: columnCount }, (_, column) => [`field${column}`, index * columnCount + column])),
  id: `row-${index}`
});

/** A callback that returns text. */
export const FORMATTED: Partial<ColumnDef<Item, unknown>> = { cell: ({ getValue }) => `${String(getValue())} kr.` };

export const buildColumns = (
  count: number,
  amount: Partial<ColumnDef<Item, unknown>> = {},
  { size = true, limit = true }: { readonly size?: boolean; readonly limit?: boolean } = {}
): ColumnDef<Item, unknown>[] =>
  ['id', ...Array.from({ length: count - 1 }, (_, index) => `field${index}`)].map((key) => ({
    accessorKey: key,
    header: key,
    ...(size ? { size: 120 } : {}),
    meta: { rowHeader: key === 'id', ...(limit ? {} : { cellMaxLines: Infinity }) },
    // Every fourth field uses the custom cell.
    ...(/^field[048]$/.test(key) ? amount : {})
  }));
