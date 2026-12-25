import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatGridCell } from '../table/grid-row-cells.directive';
import { NatGrid } from '../table/table';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import type { Product } from './static-row-host.helper';
import { columns, fields, products } from './static-row-host.helper';
import { queryAll } from './table-dom.helper';
import { TestTableSurface } from './table-hosts.helper';

@Component({
  selector: 'test-grid-row-host',
  imports: [NatGrid, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()" columnSizingMode="fixed">
      <nat-grid
        [columns]="columns()"
        [data]="rows()"
        [enableRowSelection]="true"
        accessibleName="Prices"
        (rowActivate)="activated = $event.rowData">
        @if (editor()) {
          <ng-template let-index="rowIndex" let-value natTableCell="price">
            <input [attr.aria-label]="'Price ' + index" [value]="value" data-testid="price-editor" />
          </ng-template>
        }
      </nat-grid>
    </nat-table-surface>
  `
})
export class GridRowHost {
  public readonly grid = viewChild.required<NatGrid<Product>>(NatGrid);
  public readonly rows = signal(products(4));
  public readonly columns = signal(columns);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly editor = signal(false);
  public activated?: Product;
}

/** A rendered grid with four rows that records which cell views Angular checks. */
export class GridRows {
  private readonly rendered: string[] = [];

  private constructor(
    public readonly fixture: ComponentFixture<GridRowHost>,
    public readonly host = fixture.componentInstance
  ) {}

  public static async render(): Promise<GridRows> {
    const { renderText } = NatGridCell.prototype;

    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    const grid = new GridRows(TestBed.createComponent(GridRowHost));
    const { rendered } = grid;

    vi.spyOn(NatGridCell.prototype, 'renderText').mockImplementation(function (this: NatGridCell<Product>) {
      rendered.push(this.field.id);

      return renderText.call(this);
    });
    await grid.fixture.whenStable();

    return grid;
  }

  public readonly body = (): HTMLElement => queryAll(this.fixture, '[data-testid="nat-table-body"]')[0];
  public readonly rows = (): HTMLElement[] => queryAll(this.fixture, '[data-testid="nat-table-row"]');
  public readonly cells = (id: string): HTMLElement[] => queryAll(this.fixture, `[data-testid="nat-table-cell-${id}"]`);
  public readonly texts = (id: string): string[] => this.cells(id).map((cell) => cell.textContent.trim());

  /** Applies a change and returns the column id of every cell view that Angular checked for it. */
  public readonly checkedBy = async (change: () => void): Promise<string[]> => {
    this.rendered.length = 0;
    change();
    await this.fixture.whenStable();

    return [...this.rendered];
  };

  public readonly replaceColumn = (id: string, change: Pick<ColumnDef<Product>, 'cell' | 'meta'>): void =>
    this.host.columns.update((defs) => defs.map((def, index) => (fields[index] === id ? { ...def, ...change } : def)));
}
