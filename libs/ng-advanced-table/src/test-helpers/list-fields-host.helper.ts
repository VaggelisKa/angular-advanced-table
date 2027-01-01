import type { Provider, TemplateRef } from '@angular/core';
import { Component, DestroyRef, computed, inject, input, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { injectFlexRenderContext } from '@tanstack/angular-table';

import type { CellContext, ColumnDef } from '../common/table-features.type';
import type { NatListItemLayout } from '../list/common/list-layout.type';
import { NatList } from '../list/list';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { TestTableSurface } from './table-hosts.helper';

export type Order = { id: string; status: unknown };

@Component({ selector: 'test-badge', template: '<b data-testid="badge">{{ value() }}</b>' })
export class Badge {
  public static destroyed = 0;

  public readonly value = input<unknown>();

  public constructor() {
    inject(DestroyRef).onDestroy(() => Badge.destroyed++);
  }
}

/** Reads the cell through the injector, as a component without inputs does. */
@Component({ selector: 'test-context-badge', template: '<b data-testid="badge">{{ context.row.id }}</b>' })
export class ContextBadge {
  protected readonly context = injectFlexRenderContext<CellContext<Order>>();
}

const readId = ({ id }: Order): string => id;

@Component({
  selector: 'test-list-fields-host',
  imports: [NatList, NatTableCellTemplate, TestTableSurface],
  template: `
    <ng-template #returned let-context>
      <i data-testid="returned">{{ context.getValue() }}{{ suffix() }}</i>
    </ng-template>
    <nat-table-surface [state]="{ columnOrder: order(), columnVisibility: { status: shown() } }">
      <nat-list
        [columns]="columns()"
        [data]="rows()"
        [enableItemNavigation]="navigation()"
        [getRowId]="rowId"
        [itemLayout]="layout()"
        accessibleName="Orders">
        @if (projected()) {
          <ng-template let-renderer="renderer" let-row="row" let-rowIndex="rowIndex" let-value natTableCell="status">
            <u data-testid="projected">{{ value }}|{{ renderer }}|{{ rowIndex }}|{{ row.id }}{{ suffix() }}</u>
          </ng-template>
        }
      </nat-list>
    </nat-table-surface>
  `
})
export class ListFieldsHost {
  public readonly returned = viewChild.required<TemplateRef<unknown>>('returned');
  public readonly rows = signal<Order[]>([
    { id: 'a', status: 'one' },
    { id: 'b', status: 'two' }
  ]);

  public readonly status = signal<Partial<ColumnDef<Order>>>({});
  public readonly others = signal<ColumnDef<Order>[]>([]);
  public readonly order = signal(['id', 'status']);
  public readonly shown = signal(true);
  public readonly navigation = signal(false);
  public readonly layout = signal<NatListItemLayout>('grid');
  public readonly projected = signal(false);
  public readonly suffix = signal('');

  protected readonly rowId = readId;
  protected readonly columns = computed<ColumnDef<Order>[]>(() => [
    { accessorKey: 'id', header: 'Id' },
    Object.assign<ColumnDef<Order>, Partial<ColumnDef<Order>>>({ accessorKey: 'status', header: 'Status' }, this.status()),
    ...this.others()
  ]);
}

export type ListFields = {
  readonly fixture: ComponentFixture<ListFieldsHost>;
  readonly host: ListFieldsHost;
  all(testId: string, parent?: HTMLElement): HTMLElement[];
  label(columnId?: string, item?: number): HTMLElement;
  value(columnId?: string, item?: number): HTMLElement;
  /** The trimmed text of the column in every item. */
  texts(columnId?: string): string[];
  setStatus(...values: unknown[]): void;
};

export const createListFields = (...providers: Provider[]): ListFields => {
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), ...providers] });
  Badge.destroyed = 0;

  const fixture = TestBed.createComponent(ListFieldsHost);
  const host = fixture.componentInstance;
  const all: ListFields['all'] = (testId, parent = fixture.nativeElement as HTMLElement) =>
    Array.from(parent.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`));
  const field = (columnId: string, item: number): HTMLElement =>
    all('nat-list-field', all('nat-list-item')[item]).find(({ dataset }) => dataset['columnId'] === columnId) as HTMLElement;
  const value: ListFields['value'] = (columnId = 'status', item = 0) => all('nat-list-field-value', field(columnId, item))[0];

  return {
    fixture,
    host,
    all,
    value,
    label: (columnId = 'status', item = 0) => all('nat-list-field-label', field(columnId, item))[0],
    texts: (columnId = 'status') => all('nat-list-item').map((_, item) => value(columnId, item).textContent.trim()),
    setStatus: (...values): void => {
      host.rows.set(values.map((status, index) => ({ id: 'abc'[index], status })));
    }
  };
};
