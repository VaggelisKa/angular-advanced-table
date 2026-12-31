import { Component, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from 'ng-advanced-table';
import { NatGrid } from 'ng-advanced-table';

import { withNatTableHeaderActions } from '../../ui/table-header-actions/with-table-header-actions';
import { withNatTableSelectionColumn } from '../../ui/table-selection/with-table-selection-column';
import { NatTableSurface } from './table-surface';

type Row = { readonly name: string };

const selectionColumns = withNatTableSelectionColumn<Row>([{ accessorKey: 'name', header: 'Service' }], { columnId: 'select' });

const withMenus = (columns: ColumnDef<Row, unknown>[]): ColumnDef<Row, unknown>[] =>
  withNatTableHeaderActions(columns, { enableColumnPinActions: true, enableColumnReorderActions: true });

@Component({
  selector: 'nat-selection-menu-host',
  imports: [NatGrid, NatTableSurface],
  template: `
    <nat-table-surface [enablePinning]="true" [enableReordering]="true">
      <nat-grid [columns]="columns" [data]="rows" [enableRowSelection]="true" accessibleName="Services" />
    </nat-table-surface>
  `
})
class SelectionMenuHost {
  public columns = withMenus(selectionColumns);
  protected readonly rows: Row[] = [{ name: 'Alpha' }];
}

describe('FEATURE: The column menu of a selection column', () => {
  let fixture: ComponentFixture<SelectionMenuHost>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [SelectionMenuHost], providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(SelectionMenuHost);
  });

  const menuButton = (columnId: string): Element | null =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="nat-table-header-actions-menu-${columnId}"]`);

  describe('GIVEN: header actions with pin and move menus', () => {
    describe('WHEN: they wrap a selection column', () => {
      it('THEN: every column but the selection column gets a menu', async () => {
        await fixture.whenStable();

        expect(menuButton('name')).not.toBeNull();
        expect(menuButton('select')).toBeNull();
      });
    });

    describe('WHEN: the app replaces the header actions of the selection column', () => {
      it('THEN: the selection column gets the menu back', async () => {
        fixture.componentInstance.columns = withMenus(
          selectionColumns.map((column) =>
            column.id === 'select' ? { ...column, meta: { ...column.meta, headerActions: {} } } : column
          )
        );
        await fixture.whenStable();

        expect(menuButton('select')).not.toBeNull();
      });
    });
  });
});
