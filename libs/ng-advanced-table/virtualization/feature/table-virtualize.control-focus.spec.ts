import { Component, input, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatGrid, NatTableService, flexRenderComponent } from 'ng-advanced-table';
import type { ColumnDef } from 'ng-advanced-table';

import { buildRowWindow } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { NatTableVirtualize } from './table-virtualize.directive';

const REGION = '[data-testid="nat-table-region"]';
const stableRowId = (row: Row): string => row.id;
/** The row whose button is disabled. */
const disabledId = signal('');

@Component({
  selector: 'test-row-controls',
  template: `
    <button [attr.data-testid]="'button-' + id()" [disabled]="disabledId() === id()" type="button">Up</button>
    <input [attr.data-testid]="'input-' + id()" aria-label="Note" />
  `
})
class RowControls {
  public readonly id = input.required<string>();
  protected readonly disabledId = disabledId;
}

@Component({
  selector: 'test-row-checkbox',
  template: `<input [attr.data-testid]="'checkbox-' + id()" aria-label="Done" type="checkbox" />`
})
class RowCheckbox {
  public readonly id = input.required<string>();
}

const columns: ColumnDef<Row, unknown>[] = [
  { accessorKey: 'throughput', header: 'Throughput' },
  { id: 'checkbox', header: 'Done', cell: ({ row }) => flexRenderComponent(RowCheckbox, { inputs: { id: row.id } }) },
  { id: 'controls', header: 'Note', cell: ({ row }) => flexRenderComponent(RowControls, { inputs: { id: row.id } }) }
];

@Component({
  selector: 'test-control-focus-host',
  imports: [NatGrid, NatTableVirtualize],
  providers: [NatTableService],
  template: `
    <nat-grid
      [columns]="columns"
      [data]="rows()"
      [getRowId]="getRowId"
      [natTableVirtualize]="{ rowHeight: 40 }"
      [remoteRowCount]="remoteRowCount()"
      [rowWindowOffset]="rowWindowOffset()"
      accessibleName="Services" />
  `
})
class ControlFocusHost {
  public readonly rows = signal(buildRowWindow(0, 60));
  public readonly remoteRowCount = signal<number | undefined>(undefined);
  public readonly rowWindowOffset = signal(0);
  public readonly grid = viewChild.required<NatGrid<Row>>(NatGrid);
  protected readonly columns = columns;
  protected readonly getRowId = stableRowId;
}

describe('FEATURE: focus on a control in a cell of a virtualized grid', () => {
  let fixture: ComponentFixture<ControlFocusHost>;

  const rowId = (index: number): string => buildRowWindow(index, 1)[0].id;

  const removeRow = (index: number): void =>
    fixture.componentInstance.rows.update((rows) => rows.filter(({ id }) => id !== rowId(index)));

  const noteCell = (rowTestId: string, rowIndex: number): Element | undefined =>
    queryAll<HTMLTableRowElement>(fixture, `[data-testid="${rowTestId}"]`).find(
      ({ dataset }) => dataset['rowIndex'] === String(rowIndex)
    )?.cells[2];

  const focusControl = async (name: string): Promise<HTMLInputElement> => {
    const control = queryRequired<HTMLInputElement>(fixture, `[data-testid="${name}-${rowId(3)}"]`);

    control.focus();
    await fixture.whenStable();

    expect(document.activeElement).toBe(control);

    return control;
  };

  beforeEach(async () => {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
      return this.matches(REGION) ? 200 : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return new DOMRect(0, this.tagName === 'TBODY' ? -(this.closest(REGION)?.scrollTop ?? 0) : 0, 0, 0);
    });

    await TestBed.configureTestingModule({
      imports: [ControlFocusHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
    fixture = TestBed.createComponent(ControlFocusHost);
    await fixture.whenStable();
  });

  afterEach(() => {
    disabledId.set('');
    vi.restoreAllMocks();
  });

  describe('GIVEN: a reader on a control in row 3', () => {
    describe.each(['checkbox', 'button', 'input'])('WHEN: another row is removed while the %s has focus', (name) => {
      it('THEN: the control keeps focus and never loses it in between', async () => {
        const control = await focusControl(name);
        const onBlur = vi.fn<() => void>();

        control.addEventListener('blur', onBlur);
        removeRow(40);
        await fixture.whenStable();
        removeRow(1);
        await fixture.whenStable();

        expect(document.activeElement).toBe(control);
        expect(onBlur).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: a sort moves their row to the other end', () => {
      it('THEN: the grid follows the row, and the input keeps its text and focus', async () => {
        const control = await focusControl('input');

        control.value = 'Draft';
        fixture.componentInstance.grid().table.setSorting([{ id: 'throughput', desc: true }]);
        await fixture.whenStable();

        expect(control.closest('tr')?.dataset['rowIndex']).toBe('56');
        expect(queryRequired(fixture, REGION).scrollTop).toBeGreaterThan(1000);
        expect(document.activeElement).toBe(control);
        expect(control.value).toBe('Draft');
      });
    });

    describe('WHEN: a button moves their row to the top and is disabled there', () => {
      it('THEN: focus moves to the cell', async () => {
        const control = await focusControl('button');

        disabledId.set(rowId(3));
        fixture.componentInstance.rows.update((rows) => [rows[3], ...rows.slice(0, 3), ...rows.slice(4)]);
        await fixture.whenStable();

        expect(control.closest('tr')?.dataset['rowIndex']).toBe('0');
        expect(document.activeElement).toBe(control.closest('td'));
      });
    });

    describe('WHEN: their own row is removed', () => {
      it('THEN: focus moves to the same column of the first row', async () => {
        await focusControl('input');
        removeRow(3);
        await fixture.whenStable();

        expect(document.activeElement).toBe(noteCell('nat-table-row', 0));
      });
    });

    describe('WHEN: the remote total changes, and they scroll on to rows that are then loaded', () => {
      it('THEN: focus moves to the placeholder that takes the place of their row', async () => {
        const host = fixture.componentInstance;
        const region = queryRequired(fixture, REGION);

        host.remoteRowCount.set(1000);
        await fixture.whenStable();

        const control = await focusControl('input');

        host.remoteRowCount.set(990);
        await fixture.whenStable();

        expect(document.activeElement).toBe(control);

        region.scrollTop = 20_000;
        region.dispatchEvent(new Event('scroll'));
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve());
        });
        await fixture.whenStable();
        host.rows.set(buildRowWindow(480, 60));
        host.rowWindowOffset.set(480);
        await fixture.whenStable();

        expect(document.activeElement).toBe(noteCell('nat-table-row-placeholder', 3));
        expect(region.scrollTop).toBe(20_000);
      });
    });
  });
});
