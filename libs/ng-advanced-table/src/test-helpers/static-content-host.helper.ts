import type { DoCheck } from '@angular/core';
import { ChangeDetectionStrategy, Component, input, output, signal, viewChild, viewChildren } from '@angular/core';

import { flexRenderComponent, injectFlexRenderContext, injectTableCellContext } from '@tanstack/angular-table';

import type { CellContext, ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatTable } from '../static-table/static-table';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { TestTableSurface } from './table-hosts.helper';

export type Task = { id: string; done: number; owner: { name: string } };

/** Shows fields of a mutable object, which no input change reveals. */
@Component({
  selector: 'test-owner',
  template: '<button data-testid="owner" type="button" (click)="clicks.set(clicks() + 1)">{{ owner().name }}/{{ clicks() }}</button>',
  host: { '[attr.data-owner]': 'owner().name' }
})
export class Owner {
  public readonly owner = input.required<Task['owner']>();
  public readonly clicks = signal(0);
}

@Component({
  selector: 'test-checked',
  template: '<span data-testid="checked">{{ seen }}</span>',
  // Covers the components that rely on being checked with their parent.

  changeDetection: ChangeDetectionStrategy.Eager
})
export class Checked implements DoCheck {
  public readonly owner = input.required<Task['owner']>();
  protected seen = '';

  public ngDoCheck(): void {
    this.seen = this.owner().name;
  }
}

/** Takes everything from the context instead of from inputs. */
@Component({
  selector: 'test-injected',
  template: '<span data-testid="injected">{{ context.row.original.done }}/{{ cell().row.index }}/{{ cell().column.id }}</span>'
})
export class Injected {
  protected readonly context = injectFlexRenderContext<CellContext<Task>>();
  protected readonly cell = injectTableCellContext();
}

@Component({
  selector: 'test-emitter',
  template: '<button data-testid="emitter" type="button" (click)="picked.emit(id())">pick</button>'
})
export class Emitter {
  public readonly id = input.required<string>();
  public readonly picked = output<string>();
}

/** Comes after the table, so an error here ends the pass once the table is done. */
@Component({ selector: 'test-after', template: '{{ content()() }}' })
export class After {
  public readonly content = input.required<() => string>();
}

export type CellCallback = (context: CellContext<Task>) => unknown;

export const custom = (column: ColumnDef<Task>, cell: CellCallback): ColumnDef<Task> => Object.assign({}, column, { cell });

export const owner: CellCallback = ({ row }) => flexRenderComponent(Owner, { inputs: { owner: row.original.owner } });

export const ownerColumn: ColumnDef<Task> = { accessorKey: 'owner', header: 'Owner' };

export const doneColumn: ColumnDef<Task> = { accessorKey: 'done', header: 'Done', sortFn: 'basic' };

export const idColumn: ColumnDef<Task> = { accessorKey: 'id', header: 'Id' };

@Component({
  selector: 'test-content-host',
  imports: [After, NatTable, NatTableCellTemplate, TestTableSurface],
  template: `
    <ng-template #first let-context>first {{ context.row.original.done }}</ng-template>
    <ng-template #second><span #mark>second</span></ng-template>
    <nat-table-surface [columnSizingMode]="sizing()" [state]="state()">
      <nat-table [columns]="columns()" [data]="rows()" [immutableRows]="immutable()" accessibleName="Tasks" enableRowSelection>
        @if (templated()) {
          <ng-template let-value natTableCell="done">template {{ value }}</ng-template>
        }
      </nat-table>
    </nat-table-surface>
    <test-after [content]="after()" />
  `
})
export class ContentHost {
  public readonly table = viewChild.required<NatTable<Task>>(NatTable);
  public readonly template = viewChild.required('first');
  public readonly markedTemplate = viewChild.required('second');
  public readonly marks = viewChildren('mark');
  public readonly rows = signal<Task[]>([
    { id: 'a', done: 1, owner: { name: 'Ann' } },
    { id: 'b', done: 2, owner: { name: 'Bob' } }
  ]);

  public readonly columns = signal<ColumnDef<Task>[]>([idColumn, doneColumn]);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly immutable = signal(false);
  public readonly sizing = signal<'fill' | 'fixed'>('fixed');
  /** Whether the `done` column shows a projected template instead of its definition. */
  public readonly templated = signal(false);
  public readonly after = signal(() => '');
}
