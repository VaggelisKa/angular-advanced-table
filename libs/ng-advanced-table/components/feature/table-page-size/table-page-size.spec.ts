import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import type { NatTableQueryState } from 'ng-advanced-table';
import { NatGrid } from 'ng-advanced-table';

import { baseColumns, buildRows } from '../../test-helpers/table-data.helper';
import { root } from '../../test-helpers/table-dom.helper';
import { NatTableSurface } from '../table-surface/table-surface';
import { NatTablePageSize } from './table-page-size';

@Component({
  selector: 'nat-page-size-host',
  imports: [NatGrid, NatTablePageSize, NatTableSurface],
  template: `
    <nat-table-surface [query]="query()" (queryChange)="query.set($event)">
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Operations table" />
      <nat-table-page-size [pageSizeOptions]="pageSizeOptions()" />
    </nat-table-surface>
  `
})
class PageSizeHost {
  protected readonly rows = buildRows(100);
  protected readonly columns = baseColumns;
  public readonly pageSizeOptions = signal<readonly number[]>([10, 25, 50]);
  public readonly query = signal<Partial<NatTableQueryState>>({ pagination: { pageIndex: 0, pageSize: 25 } });
}

describe('FEATURE: NatTablePageSize', () => {
  let fixture: ComponentFixture<PageSizeHost>;

  const pageSizeSelect = (): HTMLSelectElement =>
    root(fixture).querySelector('[data-testid="nat-table-page-size"]') as HTMLSelectElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageSizeHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();

    fixture = TestBed.createComponent(PageSizeHost);
    await fixture.whenStable();
  });

  describe('GIVEN: a starting page size that is not the first option', () => {
    describe('WHEN: the table loads', () => {
      it('THEN: it shows the page size in use', () => {
        expect(pageSizeSelect().value).toBe('25');
      });
    });

    describe('WHEN: the user picks another page size', () => {
      it('THEN: it applies that page size and keeps showing it', async () => {
        pageSizeSelect().value = '10';
        pageSizeSelect().dispatchEvent(new Event('change'));
        await fixture.whenStable();

        expect(fixture.componentInstance.query().pagination).toStrictEqual({ pageIndex: 0, pageSize: 10 });
        expect(pageSizeSelect().value).toBe('10');
      });
    });

    describe('WHEN: the options change around the page size in use', () => {
      it('THEN: it still shows the page size in use', async () => {
        fixture.componentInstance.pageSizeOptions.set([5, 20, 25]);
        await fixture.whenStable();

        expect(pageSizeSelect().value).toBe('25');
      });
    });
  });
});
