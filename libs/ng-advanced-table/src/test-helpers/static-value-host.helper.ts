import { Component, inject, input, output, signal, viewChild } from '@angular/core';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatTableService } from '../domain-logic/table.service';
import { NatTable } from '../static-table/static-table';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { TestTableSurface } from './table-hosts.helper';

export type Stock = { id: string; count: number; units: number };

@Component({
  selector: 'test-counter',
  template: `<button data-testid="counter" type="button" (click)="add()">{{ locale() }}/{{ value() + delta() }}</button>`
})
export class Counter {
  public readonly value = input.required<number>();
  public readonly delta = signal(0);
  public readonly locale = inject(NatTableService).locale;
  public readonly changed = output<number>();

  public add(): void {
    this.delta.update((n) => n + 1);
    this.changed.emit(this.value() + this.delta());
  }
}

@Component({ selector: 'test-units', template: '<span data-testid="units">{{ value() }}</span>' })
export class Units {
  public readonly value = input<number>();
}

@Component({ selector: 'test-alias[renamed]', template: '{{ value() }}' })
export class Aliased {
  public readonly value = input.required<number>({ alias: 'renamed' });
}

export const count: ColumnDef<Stock> = {
  accessorKey: 'count',
  header: 'Count',
  sortFn: 'basic',
  meta: { staticValueComponent: Counter }
};

export const units: ColumnDef<Stock> = {
  accessorKey: 'units',
  header: 'Units',
  meta: { staticValueComponent: Units, rowHeader: true }
};

@Component({
  selector: 'test-component-host',
  imports: [NatTable, TestTableSurface, NatTableCellTemplate],
  template: `
    <nat-table-surface [locale]="locale()" [state]="state()" columnSizingMode="fixed">
      <nat-table
        [columns]="columns()"
        [data]="rows()"
        [immutableRows]="immutable()"
        accessibleName="Stock"
        (rowActivate)="activated = $event.rowData">
        @if (editing()) {
          <ng-template let-index="rowIndex" let-value natTableCell="units">
            <input [attr.aria-label]="index" [value]="value" data-testid="editor" />
          </ng-template>
        }
      </nat-table>
    </nat-table-surface>
  `
})
export class ValueContextHost {
  public readonly table = viewChild.required<NatTable<Stock>>(NatTable);
  public readonly rows = signal<Stock[]>([
    { id: 'a', count: 10, units: 2 },
    { id: 'b', count: 20, units: 3 }
  ]);

  public readonly columns = signal([count, units]);
  public readonly locale = signal('en');
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly editing = signal(false);
  public readonly immutable = signal(true);
  public activated?: Stock;
}
