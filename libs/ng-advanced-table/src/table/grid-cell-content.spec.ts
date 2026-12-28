import { GRID_CELL, Grid, GridCell, GridCellWidget, GridRow } from '@angular/aria/grid';
import { Component, inject, provideZonelessChangeDetection, signal, viewChildren } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import type { Stock } from '../test-helpers/grid-focus-host.helper';
import { stock } from '../test-helpers/grid-focus-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatGrid } from './table';

@Component({
  selector: 'test-cell-reader',
  template: `<span [attr.data-active-cell]="cell.active()" data-testid="reader">{{ cell.role() }} {{ cell.id() }}</span>`
})
class CellReader {
  protected readonly cell = inject(GRID_CELL);
}

@Component({
  selector: 'test-inner-grid',
  imports: [Grid, GridCell, GridRow],
  template: `
    <div ngGrid>
      <div ngGridRow><span data-testid="inner-cell" ngGridCell>Inner</span></div>
    </div>
  `
})
class InnerGrid {}

@Component({
  selector: 'test-widget-host',
  imports: [GridCellWidget, NatGrid, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-grid [columns]="columns" [data]="rows()" accessibleName="Stock">
        <ng-template let-row="row" natTableCell="price">
          <button data-testid="simple" ngGridCellWidget type="button">Buy</button>
        </ng-template>
        <ng-template let-value natTableCell="amount">
          <span
            #widget="ngGridCellWidget"
            [attr.data-open]="widget.isActivated()"
            data-testid="editable"
            ngGridCellWidget
            widgetType="editable">
            {{ value }}
          </span>
        </ng-template>
      </nat-grid>
    </nat-table-surface>
  `
})
class WidgetHost {
  public readonly rows = signal(stock(3));
  public readonly editors = viewChildren<GridCellWidget>('widget');
  protected readonly columns: ColumnDef<Stock>[] = [
    { accessorKey: 'name', header: () => flexRenderComponent(CellReader), cell: () => flexRenderComponent(CellReader) },
    { accessorKey: 'price', header: 'Price' },
    { accessorKey: 'amount', header: 'Amount' },
    { id: 'inner', header: 'Inner', cell: () => flexRenderComponent(InnerGrid) }
  ];
}

describe('FEATURE: Grid cells for `ngGridCellWidget`', () => {
  let fixture: ComponentFixture<WidgetHost>;

  const all = (testId: string): HTMLElement[] => queryAll(fixture, `[data-testid="${testId}"]`);
  const press = async (target: HTMLElement, key: string): Promise<void> => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await fixture.whenStable();
  };
  const focus = async (target: HTMLElement): Promise<void> => {
    target.focus();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(WidgetHost);
    await fixture.whenStable();
  });

  describe('GIVEN: a simple widget in the cells of a column', () => {
    describe('WHEN: focus moves from cell to cell', () => {
      it('THEN: only the widget in the active cell is a tab stop', async () => {
        const widgets = all('simple');

        expect(widgets.map(({ tabIndex }) => tabIndex)).toStrictEqual([-1, -1, -1]);

        await focus(all('nat-table-cell-price')[0]);

        expect(widgets.map(({ tabIndex }) => tabIndex)).toStrictEqual([0, -1, -1]);

        await press(document.activeElement as HTMLElement, 'ArrowDown');

        expect(widgets.map(({ tabIndex }) => tabIndex)).toStrictEqual([-1, 0, -1]);
      });
    });
  });

  describe('GIVEN: an editable widget', () => {
    describe('WHEN: the app opens it', () => {
      it('THEN: only that widget opens', async () => {
        fixture.componentInstance.editors()[1].activate();
        await fixture.whenStable();

        expect(all('editable').map((widget) => widget.dataset['open'])).toStrictEqual(['false', 'true', 'false']);
      });
    });
  });

  describe('GIVEN: a component that asks for its cell', () => {
    describe('WHEN: it renders in a header and in the rows', () => {
      it('THEN: it gets the cell that it is in', async () => {
        const readers = all('reader');
        const cells = readers.map((reader) => reader.closest('th, td'));

        expect(readers.map((reader) => reader.textContent)).toStrictEqual(
          cells.map((cell) => `${cell?.getAttribute('role')} ${cell?.id}`)
        );
        expect(new Set(cells.map((cell) => cell?.id)).size).toBe(4);

        await focus(all('nat-table-cell-name')[1]);

        expect(readers.map((reader) => reader.dataset['activeCell'])).toStrictEqual(['false', 'false', 'true', 'false']);
      });
    });

    describe('WHEN: other cells have plain text', () => {
      it('THEN: those cells get no extra id', () => {
        expect(queryRequired(fixture, '[data-testid="nat-table-header-price"]').id).toBe('');
      });
    });
  });

  describe('GIVEN: a cell with a grid of its own', () => {
    describe('WHEN: focus goes into the inner grid', () => {
      it('THEN: the cell around it becomes the tab stop of the outer grid', async () => {
        await focus(all('inner-cell')[1]);

        expect(all('nat-table-cell-inner').map(({ tabIndex }) => tabIndex)).toStrictEqual([-1, 0, -1]);
      });
    });
  });
});
