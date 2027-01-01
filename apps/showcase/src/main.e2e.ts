import { NgTemplateOutlet } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, computed, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

import type { ColumnDef } from 'ng-advanced-table';
import { NatGrid, NatList, NatTable, NatTableCellTemplate } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';
import { NatTableFirstRows, NatTableVirtualize } from 'ng-advanced-table/virtualization';

import { ResizableGridFixture } from './e2e-fixtures/resizable-grid.fixture';
import { ShadowRootFixture } from './e2e-fixtures/shadow-root.fixture';

@Component({
  selector: 'app-root',
  host: { 'data-testid': 'app' },
  imports: [NatTable, NatTableCellTemplate, NatTableSurface],
  template: `
    <main data-testid="container">
      <button data-testid="small" type="button" (click)="rows.set(all.slice(0, 1))">One row</button>
      <button data-testid="large" type="button" (click)="rows.set(all)">100 rows</button>
      <button data-testid="controls" type="button" (click)="controls.set(true)">Show controls</button>
      <input aria-label="Before table" data-testid="before" />
      <nat-table-surface columnSizingMode="fixed" data-testid="surface">
        <nat-table
          [caption]="controls() ? 'Παραγγελίες' : undefined"
          [columns]="columns"
          [data]="rows()"
          accessibleName="Orders"
          data-testid="host">
          @if (controls()) {
            <ng-template let-index="rowIndex" let-value natTableCell="field0">
              @if (index === 0) {
                <button data-testid="action" type="button" (click)="edited.set(true)">Edit</button>
                <input aria-label="Note" data-testid="note" size="4" />
              } @else {
                {{ value }}
              }
            </ng-template>
          }
        </nat-table>
      </nat-table-surface>
      <input aria-label="After table" data-testid="after" />
      <output data-testid="edited">{{ edited() }}</output>
    </main>
  `,
  styles: `
    main {
      --nat-table-max-height: 360px;
      max-width: 1200px;
    }

    .no-scroll {
      --nat-table-region-overflow-x: hidden;
      --nat-table-region-overflow-y: hidden;
    }
  `
})
class StaticTableFixture {
  protected readonly all = Array.from({ length: 100 }, (_, id) => ({ id }));
  protected readonly rows = signal(this.all.slice(0, 50));
  protected readonly controls = signal(false);
  protected readonly edited = signal(false);
  protected readonly columns: ColumnDef<{ id: number }, unknown>[] = Array.from({ length: 8 }, (_, index) => ({
    id: `field${index}`,
    header: `Field ${index}`,
    size: 140,
    accessorFn: (row) => row.id * 8 + index
  }));
}

@Component({
  selector: 'app-root',
  imports: [NatTable, NatTableSurface],
  template: `
    <button data-testid="longer" type="button" (click)="longer.set(true)">Longer values</button>
    <nat-table-surface [state]="{ columnPinning: { start: ['field0', 'field1'], end: ['field6', 'field7'] } }">
      <nat-table [columns]="columns" [data]="rows()" accessibleName="Orders" />
    </nat-table-surface>
  `
})
class PinnedColumnsFixture {
  protected readonly longer = signal(false);
  protected readonly rows = computed(() =>
    Array.from({ length: 5 }, (_, id) => ({ id, text: this.longer() ? 'longervalue' : 'text' }))
  );

  protected readonly columns: ColumnDef<{ id: number; text: string }, unknown>[] = Array.from({ length: 8 }, (_, index) => ({
    id: `field${index}`,
    header: `F${index}`,
    accessorFn: ({ id, text }) => (index > 1 && index < 6 ? 'x'.repeat(40) : `${text}${id}`)
  }));
}

@Component({
  selector: 'app-root',
  imports: [NatGrid, NatTable, NatTableCellTemplate, NatTableSurface],
  template: `
    <button data-testid="move" type="button" (click)="columnOrder.set(['id', 'b', 'a'])">Move A last</button>
    <nat-table-surface [state]="{ columnOrder: columnOrder() }" data-testid="static">
      <nat-table [columns]="columns" [data]="rows" accessibleName="Orders">
        <ng-template let-value natTableCell="a">
          <span animate.leave="leaving" data-testid="animated">{{ value }}</span>
        </ng-template>
      </nat-table>
    </nat-table-surface>
    <nat-table-surface [state]="{ columnOrder: columnOrder() }" data-testid="grid">
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Orders">
        <ng-template let-value natTableCell="a">
          <span animate.leave="leaving" data-testid="animated">{{ value }}</span>
        </ng-template>
      </nat-grid>
    </nat-table-surface>
  `,
  styles: `
    .leaving {
      animation: leaving 200ms;
    }

    @keyframes leaving {
      to {
        opacity: 0;
      }
    }
  `
})
class LeaveAnimationFixture {
  protected readonly columnOrder = signal(['id', 'a', 'b']);
  protected readonly rows = [1, 2, 3].map((id) => ({ id, a: `a${id}`, b: `b${id}` }));
  protected readonly columns: ColumnDef<{ id: number; a: string; b: string }, unknown>[] = [
    { accessorKey: 'id', header: 'Id' },
    { accessorKey: 'a', header: 'A' },
    { accessorKey: 'b', header: 'B' }
  ];
}

@Component({
  selector: 'app-root',
  imports: [NatGrid, NatTable, NatTableFirstRows, NatTableSurface, NatTableVirtualize],
  template: `
    <button data-testid="clear-rows" type="button" (click)="rows.set([])">Clear rows</button>
    <nat-table-surface [enableColumnResizing]="renderer === 'ResizableGrid'">
      @if (renderer === 'NatTable') {
        <nat-table [columns]="columns" [data]="rows()" accessibleName="Orders" natTableFirstRows />
      } @else if (renderer === 'WindowedGrid') {
        <nat-grid [columns]="columns" [data]="rows()" [natTableVirtualize]="{ rowHeight: 40 }" accessibleName="Orders" />
      } @else if (renderer === 'WideWindowedGrid') {
        <nat-grid [columns]="wideColumns" [data]="rows()" [natTableVirtualize]="{ rowHeight: 40 }" accessibleName="Orders" />
      } @else {
        <nat-grid [columns]="columns" [data]="rows()" accessibleName="Orders" />
      }
    </nat-table-surface>
  `,
  styles: `
    nat-table-surface {
      --nat-table-height: 400px;
    }
  `
})
class ScrollBoxFixture {
  protected readonly renderer = new URLSearchParams(location.search).get('renderer');
  protected readonly rows = signal(Array.from({ length: 100 }, (_, id) => ({ id })));
  protected readonly columns: ColumnDef<{ id: number }, unknown>[] = [{ accessorKey: 'id', header: 'Id' }];
  protected readonly wideColumns = Array.from({ length: 12 }, (_, index) => ({
    id: `id-${index}`,
    accessorKey: 'id',
    header: 'Id',
    minSize: 300
  }));
}

@Component({
  selector: 'app-root',
  imports: [NatGrid, NatTableCellTemplate, NatTableSurface],
  template: `
    <nat-table-surface>
      <nat-grid [columns]="columns" [data]="orders" accessibleName="Orders" data-testid="orders">
        <ng-template let-index="rowIndex" natTableCell="lines">
          <nat-table-surface>
            <nat-grid [attr.data-testid]="'lines-' + index" [columns]="lineColumns" [data]="lines[index]" accessibleName="Order lines">
              <ng-template let-product natTableCell="product">
                <span data-testid="product">{{ product }}</span>
              </ng-template>
            </nat-grid>
          </nat-table-surface>
        </ng-template>
      </nat-grid>
    </nat-table-surface>
  `
})
class NestedGridFixture {
  protected readonly orders = [{ id: 'two lines' }, { id: 'no lines' }];
  protected readonly lines = [[{ product: 'Desk' }, { product: 'Lamp' }], []];
  protected readonly columns: ColumnDef<{ id: string }, unknown>[] = [
    { accessorKey: 'id', header: 'Id' },
    { id: 'lines', header: 'Lines' }
  ];

  protected readonly lineColumns: ColumnDef<{ product: string }, unknown>[] = [{ accessorKey: 'product', header: 'Product' }];
}

const defineShadowField = (name: string, init: ShadowRootInit, content: string, recreates = false): void => {
  customElements.define(
    name,
    class extends HTMLElement {
      private readonly root = this.attachShadow(init);

      public constructor() {
        super();
        this.root.innerHTML = content;
      }

      public connectedCallback(): void {
        if (recreates) this.root.innerHTML = content;
      }
    }
  );
};

const SHADOW_FIELD = '<button data-testid="clear">Clear</button><input aria-label="Note" data-testid="note">';

@Component({
  selector: 'app-root',
  imports: [NatGrid, NatList, NatTable, NatTableCellTemplate, NatTableSurface, NgTemplateOutlet],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <button data-testid="reverse" type="button" (click)="reverse()">Reverse rows</button>
    <button data-testid="move" type="button" (click)="columnOrder.set(['field', 'id', 'name'])">Move field first</button>
    <nat-table-surface [attr.data-order]="order()" [state]="{ columnOrder: columnOrder() }" data-testid="surface">
      @switch (renderer) {
        @case ('NatTable') {
          <nat-table [columns]="columns" [data]="rows()" accessibleName="Orders">
            <ng-template natTableCell="field"><ng-container [ngTemplateOutlet]="field" /></ng-template>
          </nat-table>
        }
        @case ('NatGrid') {
          <nat-grid [columns]="columns" [data]="rows()" accessibleName="Orders">
            <ng-template natTableCell="field"><ng-container [ngTemplateOutlet]="field" /></ng-template>
          </nat-grid>
        }
        @default {
          <nat-list [columns]="columns" [data]="rows()" accessibleName="Orders">
            <ng-template natTableCell="field"><ng-container [ngTemplateOutlet]="field" /></ng-template>
          </nat-list>
        }
      }
    </nat-table-surface>
    <ng-template #field>
      @switch (kind) {
        @case ('nested') {
          <e2e-nested-field data-testid="field" />
        }
        @case ('delegating') {
          <e2e-delegating-field data-testid="field" />
        }
        @case ('recreated') {
          <e2e-recreated-field data-testid="field" />
        }
        @case ('focusable') {
          <e2e-labelled-field data-testid="field" tabindex="0" />
        }
        @case ('refocusing') {
          <e2e-refocusing-field data-testid="field" />
        }
        @default {
          <e2e-shadow-field data-testid="field" />
        }
      }
    </ng-template>
  `
})
class ShadowFocusFixture {
  protected readonly renderer = new URLSearchParams(location.search).get('renderer');
  protected readonly kind = new URLSearchParams(location.search).get('kind');
  protected readonly columnOrder = signal(['id', 'name', 'field']);
  protected readonly rows = signal([1, 2, 3].map((id) => ({ id })));
  protected readonly order = computed(() => [...this.columnOrder(), ...this.rows().map(({ id }) => id)].join());

  protected readonly columns: ColumnDef<{ id: number }, unknown>[] = [
    { accessorKey: 'id', header: 'Id' },
    { id: 'name', header: 'Name', accessorFn: ({ id }) => `Order ${id}` },
    { id: 'field', header: 'Field', size: 280 }
  ];

  public constructor() {
    defineShadowField('e2e-shadow-field', { mode: 'open' }, SHADOW_FIELD);
    defineShadowField('e2e-nested-field', { mode: 'open' }, '<e2e-shadow-field></e2e-shadow-field>');
    defineShadowField('e2e-delegating-field', { mode: 'open', delegatesFocus: true }, SHADOW_FIELD);
    defineShadowField('e2e-recreated-field', { mode: 'open', delegatesFocus: true }, SHADOW_FIELD, true);
    defineShadowField('e2e-labelled-field', { mode: 'open' }, `<span data-testid="label">Note</span>${SHADOW_FIELD}`);
    defineShadowField(
      'e2e-refocusing-field',
      { mode: 'open' },
      SHADOW_FIELD.replace('<button', '<button onclick="setTimeout(() => this.nextElementSibling.focus(), 100)"')
    );
  }

  protected reverse(): void {
    this.rows.update((rows) => rows.toReversed());
  }
}

// Only the Playwright server builds this entry point.
if (location.search === '?fixture=static-table') {
  document.documentElement.setAttribute('data-testid', 'document-root');
  void bootstrapApplication(StaticTableFixture);
} else if (location.search === '?fixture=pinned-columns') {
  void bootstrapApplication(PinnedColumnsFixture);
} else if (location.search === '?fixture=leave-animation') {
  void bootstrapApplication(LeaveAnimationFixture);
} else if (location.search.startsWith('?fixture=scroll-box')) {
  void bootstrapApplication(ScrollBoxFixture);
} else if (location.search === '?fixture=nested-grid') {
  void bootstrapApplication(NestedGridFixture);
} else if (location.search === '?fixture=resizable-grid') {
  void bootstrapApplication(ResizableGridFixture);
} else if (location.search.startsWith('?fixture=shadow-focus')) {
  void bootstrapApplication(ShadowFocusFixture);
} else if (location.search.startsWith('?fixture=shadow-root')) {
  void bootstrapApplication(ShadowRootFixture);
} else {
  void import('./main');
}
