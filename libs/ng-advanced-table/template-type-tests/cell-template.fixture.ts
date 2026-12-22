// Template type-check fixture for `ng-template[natTableCell]`, compiled by
// `cell-template.spec.mjs` with the Angular compiler (strictTemplates). The line
// after each `expect-error TSxxxx` comment must fail with that code; every other
// line must compile. Never imported or built.
import { Component, computed, input } from '@angular/core';

import { createColumnHelper } from '@tanstack/angular-table';

import { NatGrid, NatTable, NatTableCellTemplate, natTableColumns } from 'ng-advanced-table';
import type { ColumnDef, NatTableCellRef, NatTableFeatures, NatTableValueComponent } from 'ng-advanced-table';

type Service = {
  readonly id: string;
  readonly name: string;
  readonly throughput: number;
};

@Component({ selector: 'fixture-number-cell', template: '' })
class NumberCell {
  public readonly cell = input.required<NatTableCellRef<Service, number>>();
}

@Component({ selector: 'fixture-text', template: '' })
class TextValue {
  public readonly text = input.required<string>();
}

@Component({ selector: 'fixture-throughput', template: '{{ value() }}' })
class Throughput {
  public readonly value = input.required<number>();
}

@Component({ selector: 'fixture-readout', template: '{{ value() }}' })
class Readout {
  public readonly value = computed(() => 42);
}

const throughput: NatTableValueComponent<number> = Throughput;
export const valid: ColumnDef<Service, number> = { accessorKey: 'throughput', meta: { staticValueComponent: throughput } };
export const invalid: ColumnDef<Service, string> = {
  accessorKey: 'name',
  // @ts-expect-error A value cell needs a compatible signal input.

  meta: { staticValueComponent: Throughput }
};
export const invalidInputs: ColumnDef<Service>[] = [
  // @ts-expect-error A value cell needs a compatible signal input.
  { accessorKey: 'throughput', meta: { staticValueComponent: Readout } },
  // @ts-expect-error A value cell needs a compatible signal input.
  { accessorKey: 'name', meta: { staticValueComponent: TextValue } }
];

const columns = natTableColumns<Service>()([
  { accessorKey: 'name', header: 'Service' },
  { accessorKey: 'throughput', header: 'Throughput', meta: { staticValueComponent: Throughput } },
  { id: 'doubled', accessorFn: (service): number => service.throughput * 2, header: 'Doubled' }
]);

const helper = createColumnHelper<NatTableFeatures, Service>();
const tanStackColumns = helper.columns([
  helper.accessor('name', { header: 'Service' }),
  helper.accessor('throughput', { header: 'Throughput' })
]);

const annotatedColumns: ColumnDef<Service>[] = [{ accessorKey: 'throughput', header: 'Throughput' }];

@Component({
  selector: 'fixture-cell-template-host',
  imports: [NatGrid, NatTable, NatTableCellTemplate, NumberCell, TextValue],
  template: `
    <nat-table [columns]="columns" [data]="rows" accessibleName="Static services" immutableRows>
      <ng-template [natTableCellOf]="columns" let-cell="cell" let-row="row" natTableCell="throughput">
        <fixture-number-cell [cell]="cell" />
        <fixture-text [text]="row.original.name" />
      </ng-template>
    </nat-table>
    <nat-grid [columns]="columns" [data]="rows" accessibleName="Services">
      <ng-template [natTableCellOf]="columns" let-cell="cell" let-row="row" natTableCell="throughput">
        <fixture-number-cell [cell]="cell" />
        <fixture-text [text]="row.original.name" />
      </ng-template>
      <ng-template [natTableCellOf]="columns" let-cell="cell" natTableCell="doubled">
        <fixture-number-cell [cell]="cell" />
      </ng-template>
      <ng-template [natTableCellOf]="columns" let-cell="cell" let-value natTableCell="name">
        <fixture-text [text]="value" />
        <!-- expect-error TS2322 -->
        <fixture-number-cell [cell]="cell" />
      </ng-template>
      <ng-template [natTableCellOf]="columns" let-value natTableCell="throughput">
        <!-- expect-error TS2322 -->
        <fixture-text [text]="value" />
      </ng-template>
      <!-- expect-error TS2322 -->
      <ng-template [natTableCellOf]="columns" natTableCell="nope">
        <span>never rendered</span>
      </ng-template>
    </nat-grid>
    <nat-grid [columns]="tanStackColumns" [data]="rows" accessibleName="TanStack services">
      <ng-template [natTableCellOf]="tanStackColumns" let-row="row" natTableCell="throughput">
        <fixture-text [text]="row.original.name" />
      </ng-template>
    </nat-grid>
    <nat-grid [columns]="annotatedColumns" [data]="rows" accessibleName="Annotated services">
      <ng-template [natTableCellOf]="annotatedColumns" let-cell="cell" natTableCell="throughput">
        <!-- expect-error TS2322 -->
        <fixture-number-cell [cell]="cell" />
      </ng-template>
    </nat-grid>
  `
})
export class CellTemplateHost {
  protected readonly rows: Service[] = [];
  protected readonly columns = columns;
  protected readonly annotatedColumns = annotatedColumns;
  protected readonly tanStackColumns = tanStackColumns;
}
