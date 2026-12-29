import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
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

export class GridRows {
  private constructor(
    public readonly fixture: ComponentFixture<GridRowHost>,
    public readonly host = fixture.componentInstance
  ) {}

  public static async render(): Promise<GridRows> {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    const grid = new GridRows(TestBed.createComponent(GridRowHost));

    await grid.fixture.whenStable();

    return grid;
  }

  public readonly body = (): HTMLElement => queryAll(this.fixture, '[data-testid="nat-table-body"]')[0];
  public readonly rows = (): HTMLElement[] => queryAll(this.fixture, '[data-testid="nat-table-row"]');
  public readonly cells = (id: string): HTMLElement[] => queryAll(this.fixture, `[data-testid="nat-table-cell-${id}"]`);
  public readonly widths = (): string[] => queryAll(this.fixture, '[data-testid="nat-table-col"]').map((column) => column.style.width);
  public readonly texts = (id: string): string[] => this.cells(id).map((cell) => cell.textContent.trim());

  /** The columns whose cells a change wrote to or created, once for each cell. */
  public readonly changedBy = async (change: () => void): Promise<string[]> => {
    const allCells = (): HTMLElement[] => queryAll(this.fixture, '[data-testid^="nat-table-cell-"]');
    const known = new Set(allCells());
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((added) => records.push(...added));

    observer.observe(this.body(), {
      attributeFilter: ['class', 'style'],
      attributeOldValue: true,
      characterData: true,
      childList: true,
      subtree: true
    });
    change();
    await this.fixture.whenStable();

    records.push(...observer.takeRecords());
    observer.disconnect();

    const written = records.flatMap(({ attributeName, oldValue, target }) => {
      if (!(target instanceof Element)) return target.parentElement ?? [];

      return attributeName && target.getAttribute(attributeName) === oldValue ? [] : target;
    });
    const created = allCells().filter((cell) => !known.has(cell));

    return [...new Set([...written.map((element) => element.closest<HTMLElement>('[data-column-id]')), ...created])].flatMap(
      (cell) => cell?.dataset['columnId'] ?? []
    );
  };

  public readonly replaceColumn = (id: string, change: Pick<ColumnDef<Product>, 'cell' | 'meta'>): void =>
    this.host.columns.update((defs) => defs.map((def, index) => (fields[index] === id ? { ...def, ...change } : def)));
}
