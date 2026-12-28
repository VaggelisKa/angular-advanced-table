import { DOCUMENT } from '@angular/common';
import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NAT_TABLE_DATA_STATUS } from '../common/table-status.const';
import type { NatTableDataStatus } from '../common/table-status.type';
import { NatGrid } from '../table/table';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { queryAll } from './table-dom.helper';
import { TestTableSurface } from './table-hosts.helper';

export type Stock = { readonly id: string; readonly name: string; readonly price: number; readonly amount: number };

export const stock = (count: number): Stock[] =>
  Array.from({ length: count }, (_, index) => ({ id: `s${index}`, name: `Item ${index}`, price: index, amount: index * 10 }));

const text = (accessorKey: keyof Stock): ColumnDef<Stock> => ({ accessorKey, header: accessorKey });

const flatColumns: ColumnDef<Stock>[] = [text('name'), text('price'), text('amount')];

@Component({
  selector: 'test-grid-focus-host',
  imports: [NatGrid, NatTableCellTemplate, TestTableSurface],
  template: `
    <button data-testid="before" type="button">Before</button>
    <nat-table-surface [state]="state()">
      <nat-grid
        [columns]="columns()"
        [data]="rows()"
        [dataStatus]="status()"
        [subHeaderColumn]="subHeaderColumn()"
        accessibleName="Stock">
        @if (editing()) {
          <ng-template let-row="row" let-value natTableCell="price">
            {{ value }}
            @if (editing() === row.id) {
              <input [value]="value" aria-label="Price" data-testid="editor" />
            }
          </ng-template>
        }
      </nat-grid>
    </nat-table-surface>
  `
})
export class GridFocusHost {
  public readonly rows = signal(stock(4));
  public readonly columns = signal(flatColumns);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly status = signal<NatTableDataStatus>(NAT_TABLE_DATA_STATUS.success);
  public readonly editing = signal('');
  public readonly subHeaderColumn = signal<string | undefined>(undefined);
}

/** Names a cell by its row and its column. The row is `-` for a header. */
const nameOf = (element: Element | null): string => {
  const cell = element?.closest<HTMLElement>('[ngGridCell]');

  return cell
    ? `${cell.closest<HTMLElement>('[data-row-id]')?.dataset['rowId'] ?? '-'}/${cell.dataset['columnId'] ?? '-'}`
    : (element?.tagName ?? '');
};

export class GridFocusPage {
  private readonly document = TestBed.inject(DOCUMENT);

  private constructor(
    public readonly fixture: ComponentFixture<GridFocusHost>,
    public readonly host = fixture.componentInstance
  ) {}

  public static async open(setUp: (host: GridFocusHost) => void = (): void => undefined): Promise<GridFocusPage> {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    const page = new GridFocusPage(TestBed.createComponent(GridFocusHost));

    setUp(page.host);
    await page.fixture.whenStable();

    return page;
  }

  public readonly find = (testId: string, index = 0): HTMLElement => queryAll(this.fixture, `[data-testid="${testId}"]`)[index];

  public readonly cell = (row: number, column: string): HTMLElement => this.find(`nat-table-cell-${column}`, row);

  public readonly focused = (): string => nameOf(this.document.activeElement);

  /** Every cell that Tab can reach. */
  public readonly tabStops = (): string[] => queryAll(this.fixture, '[ngGridCell][tabindex="0"]').map(nameOf);

  public readonly update = async (change: (host: GridFocusHost) => void): Promise<void> => {
    change(this.host);
    await this.fixture.whenStable();
  };

  /** Says if the grid used the key. */
  public readonly press = async (key: string, init: KeyboardEventInit = {}): Promise<boolean> => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });

    this.document.activeElement?.dispatchEvent(event);
    await this.fixture.whenStable();

    return event.defaultPrevented;
  };
}
