import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableDataStatus } from '../common/table-status.type';
import { NatTable } from '../static-table/static-table';
import { NatGrid } from '../table/table';
import { NatTableService } from './table.service';

type Row = { readonly id: string };

@Component({
  selector: 'nat-state-view-host',
  imports: [NatGrid, NatTable],
  providers: [NatTableService],
  template: `
    @if (renderer() === 'nat-grid') {
      <nat-grid [columns]="columns" [data]="[]" [dataStatus]="dataStatus()" accessibleName="Rows" data-testid="renderer" />
    } @else {
      <nat-table [columns]="columns" [data]="[]" [dataStatus]="dataStatus()" accessibleName="Rows" data-testid="renderer" />
    }
  `
})
class StateViewHost {
  public readonly renderer = signal('nat-grid');
  public readonly dataStatus = signal<NatTableDataStatus>('loading');
  protected readonly columns: ColumnDef<Row, unknown>[] = [{ accessorKey: 'id', header: 'Id' }];
}

describe('FEATURE: Loading, empty and error states', () => {
  describe.each(['nat-grid', 'nat-table'])('GIVEN: a %s without rows', (renderer) => {
    describe('WHEN: loading fails', () => {
      it('THEN: it replaces the state row, so that the error fades in', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

        const fixture = TestBed.createComponent(StateViewHost);
        const getStateRow = (): Element | null | undefined =>
          (fixture.nativeElement as HTMLElement).querySelector('[data-testid="renderer"] tbody')?.firstElementChild;

        fixture.componentInstance.renderer.set(renderer);
        await fixture.whenStable();

        const loadingRow = getStateRow();

        expect(loadingRow).toBeInstanceOf(HTMLTableRowElement);

        fixture.componentInstance.dataStatus.set('error');
        await fixture.whenStable();

        expect(getStateRow()).toBeInstanceOf(HTMLTableRowElement);
        expect(getStateRow()).not.toBe(loadingRow);
      });
    });
  });
});
