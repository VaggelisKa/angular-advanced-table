import { Component, input, provideZonelessChangeDetection, signal, viewChildren } from '@angular/core';
import type { ElementRef } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatStaticContent } from './static-content.directive';
import { NatTable } from './static-table';

type Order = { id: string; status: string | null; total: number };

@Component({ selector: 'test-status', template: '<b data-testid="status">{{ value() }}</b>' })
class Status {
  public readonly value = input<unknown>();
}

@Component({ selector: 'test-mark', host: { 'data-testid': 'mark' }, template: '' })
class Mark {}

@Component({
  selector: 'test-row-cells-host',
  imports: [NatTable, NatTableCellTemplate, Status, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()" columnSizingMode="fixed">
      <nat-table [columns]="columns()" [data]="rows()" [immutableRows]="immutable()" accessibleName="Orders">
        @if (templates()) {
          <ng-template let-index="rowIndex" let-row="row" let-value natTableCell="status">
            <button #open data-testid="open" type="button" (click)="opened.push(row.original)">
              {{ index }} <test-status [value]="value" />
            </button>
          </ng-template>
          <ng-template let-cell="cell" let-column="column" natTableCell="cell">
            {{ cell.id }}/{{ cell.getValue() }}
            <i [title]="column.columnDef.meta?.label" data-testid="label"></i>
          </ng-template>
        }
        <ng-template let-value natTableCell="note">
          <input [attr.aria-label]="value" data-testid="note" />
        </ng-template>
      </nat-table>
    </nat-table-surface>
    <output data-testid="buttons">{{ buttons().length }}</output>
  `
})
class RowCellsHost {
  public readonly table = viewChildren<NatTable<Order>>(NatTable);
  public readonly buttons = viewChildren<ElementRef<HTMLElement>>('open');
  public readonly rows = signal<Order[]>([
    { id: 'a', status: 'new', total: 1 },
    { id: 'b', status: 'paid', total: 2 }
  ]);

  public readonly columns = signal<ColumnDef<Order>[]>([]);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly templates = signal(true);
  public readonly immutable = signal(false);
  public readonly opened: unknown[] = [];
}

const id: ColumnDef<Order> = { accessorKey: 'id', header: 'Order', meta: { rowHeader: true } };
const status: ColumnDef<Order> = { accessorKey: 'status', header: 'Status' };
const total: ColumnDef<Order> = { accessorKey: 'total', header: 'Total' };
// A body without component columns would draw the text of callbacks in another kind of row.
const mark: ColumnDef<Order> = { id: 'mark', header: 'Mark', cell: () => Mark };
const note: ColumnDef<Order> = { id: 'note', accessorKey: 'id', header: 'Note' };

describe('FEATURE: Plain and custom cells in one static row', () => {
  let fixture: ComponentFixture<RowCellsHost>;
  let host: RowCellsHost;

  const nodes = (testId: string): HTMLElement[] => queryAll(fixture, `[data-testid="${testId}"]`);
  const cells = (column: string): HTMLElement[] => nodes(`nat-table-cell-${column}`);
  const text = (column: string): string[] => cells(column).map((cell) => cell.textContent.replace(/\s+/gu, ' ').trim());
  const order = (): string[] => [...nodes('nat-table-row')[0].children].map((cell) => (cell as HTMLElement).dataset['columnId'] ?? '');
  const show = async (...columns: ColumnDef<Order>[]): Promise<void> => {
    host.columns.set(columns);
    await fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(RowCellsHost);
    host = fixture.componentInstance;
  });

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a component in a fixed-width column', () => {
    describe('WHEN: the column is pinned and unpinned', () => {
      it('THEN: only the pinned cell needs a second scroll container around the clipped content', async () => {
        await show(id, { ...mark, size: 120 });
        const [cell] = cells('mark');

        for (const pinned of [false, true, false]) {
          host.state.set({ columnPinning: { start: [], end: pinned ? ['mark'] : [] } });
          await fixture.whenStable();

          expect(cells('mark')[0]).toBe(cell);
          expect(getComputedStyle(cell).overflow).toBe(pinned ? 'hidden' : 'visible');
          const wrapper = nodes('mark')[0].parentElement;

          if (!wrapper) throw new Error('Expected the content wrapper.');
          expect(getComputedStyle(wrapper).overflow).toBe('hidden');
        }
      });
    });
  });

  describe('GIVEN: a column with a cell template beside plain columns', () => {
    describe('WHEN: the rows render', () => {
      it('THEN: plain cells hold only text and no cell adds a node of its own to the row', async () => {
        await show(id, status, total);

        expect(order()).toStrictEqual(['id', 'status', 'total']);
        expect(text('status')).toStrictEqual(['0 new', '1 paid']);
        expect(text('total')).toStrictEqual(['1', '2']);
        expect([cells('id')[0].tagName, cells('status')[0].tagName, cells('total')[0].tagName]).toStrictEqual(['TH', 'TD', 'TD']);
        expect(cells('id')[0].getAttribute('scope')).toBe('row');
        expect(cells('total')[0].classList.contains('is-plain')).toBe(true);
        expect(cells('total')[0].firstElementChild?.childNodes).toHaveLength(1);
        expect(fixture.debugElement.queryAllNodes(By.directive(NatStaticContent))).toHaveLength(2);

        const comments = (): number =>
          [...nodes('nat-table-row')[0].childNodes].filter((node) => node.nodeType === Node.COMMENT_NODE).length;
        const before = comments();

        await show(id, status, total, { ...total, id: 'second' }, { ...total, id: 'third' });
        expect(comments()).toBe(before);
      });
    });

    describe('WHEN: only one record changes', () => {
      it('THEN: it keeps every element and handles later clicks with the new record', async () => {
        await show(id, status, total);
        const buttons = nodes('open');
        const elements = [...cells('id'), ...cells('status'), ...cells('total')];
        const replacement = { id: 'a', status: 'sent', total: 5 };

        host.rows.update((rows) => [rows[1], replacement]);
        await fixture.whenStable();

        expect(text('status')).toStrictEqual(['0 paid', '1 sent']);
        expect(text('total')).toStrictEqual(['2', '5']);
        expect(new Set([...cells('id'), ...cells('status'), ...cells('total')])).toStrictEqual(new Set(elements));
        buttons[0].click();
        expect(host.opened[0]).toBe(replacement);
      });
    });

    describe('WHEN: no template asks for the TanStack cell', () => {
      it('THEN: it builds none, and a template that does ask receives the canonical one', async () => {
        await show(id, status);
        const [row] = host.table()[0].table.getRowModel().rows;
        const build = vi.spyOn(Object.getPrototypeOf(row) as typeof row, 'getAllCellsByColumnId');

        host.rows.update((rows) => rows.map((record) => ({ ...record })));
        await fixture.whenStable();
        expect(build).not.toHaveBeenCalled();

        await show(id, { ...total, id: 'cell' });
        expect(text('cell')).toStrictEqual(['a_cell/1', 'b_cell/2']);
        host.rows.update((rows) => rows.with(0, { ...rows[0], total: 9 }));
        await fixture.whenStable();
        expect(text('cell')).toStrictEqual(['a_cell/9', 'b_cell/2']);
      });
    });
  });

  describe.each([false, true])('GIVEN: a column that changes how it renders, with immutableRows set to %s', (immutable) => {
    describe('WHEN: it goes from a template to a callback, a value component, text and back', () => {
      it('THEN: it shows each one and updates the queries of the app that owns the template', async () => {
        const buttons = (): string => nodes('buttons')[0].textContent;
        const custom: ColumnDef<Order> = { ...status, cell: ({ row }) => `${row.original.status}!` };

        host.immutable.set(immutable);
        await show(id, custom, total, mark);
        const [cell] = cells('status');

        expect([text('status')[0], buttons()]).toStrictEqual(['0 new', '2']);

        host.templates.set(false);
        await fixture.whenStable();
        expect([text('status')[0], buttons()]).toStrictEqual(['new!', '0']);

        await show(id, { ...status, meta: { staticValueComponent: Status } }, total, mark);
        expect(nodes('status').map((node) => node.textContent)).toStrictEqual(['new', 'paid']);

        await show(id, custom, total, mark);
        expect([text('status')[0], nodes('status').length]).toStrictEqual(['new!', 0]);
        expect(cells('status')[0]).toBe(cell);

        await show(id, status, total, mark);
        expect(text('status')).toStrictEqual(['new', 'paid']);
        expect(cells('status')[0].classList.contains('is-plain')).toBe(true);

        host.templates.set(true);
        await fixture.whenStable();
        expect([text('status')[0], buttons()]).toStrictEqual(['0 new', '2']);
      });
    });
  });

  describe('GIVEN: a focused editor with a draft', () => {
    describe('WHEN: neighbors lose their value, disappear, return and move', () => {
      it('THEN: it replaces only the cells that need another element', async () => {
        host.templates.set(false);
        await show(id, status, note, total);
        const [editor] = nodes('note') as HTMLInputElement[];
        const [first, last] = [cells('id')[0], cells('total')[0]];
        const check = (...columns: string[]): void => {
          expect(order()).toStrictEqual(columns);
          expect(document.activeElement).toBe(editor);
          expect(editor.value).toBe('draft');
          expect([cells('id')[0], cells('total')[0]]).toStrictEqual([first, last]);
        };

        document.body.append(fixture.nativeElement as HTMLElement);
        editor.focus();
        editor.value = 'draft';

        const [filled] = cells('status');

        host.rows.update((rows) => rows.with(0, { ...rows[0], status: null }));
        await fixture.whenStable();
        expect([text('status')[0], filled.isConnected]).toStrictEqual(['', false]);
        check('id', 'status', 'note', 'total');

        host.rows.update((rows) => rows.with(0, { ...rows[0], status: 'back' }));
        await fixture.whenStable();
        expect(text('status')[0]).toBe('back');
        check('id', 'status', 'note', 'total');

        host.state.set({ columnVisibility: { status: false } });
        await fixture.whenStable();
        check('id', 'note', 'total');

        host.state.set({ columnVisibility: {}, columnOrder: ['total', 'id', 'note', 'status'] });
        await fixture.whenStable();
        check('total', 'id', 'note', 'status');
        expect(text('status')).toStrictEqual(['back', 'paid']);

        host.state.set({ columnOrder: ['total', 'status', 'note', 'id'] });
        await fixture.whenStable();
        check('total', 'status', 'note', 'id');

        host.rows.update((rows) => rows.with(0, { ...rows[0], status: null }));
        await fixture.whenStable();
        check('total', 'status', 'note', 'id');

        host.columns.update((shown) => [...shown, { ...total, id: 'late' }]);
        host.state.set({ columnOrder: ['late', 'total', 'status', 'note', 'id'] });
        await fixture.whenStable();
        check('late', 'total', 'status', 'note', 'id');
        expect(text('late')).toStrictEqual(['1', '2']);
      });
    });
  });

  describe('GIVEN: a new column in the middle whose accessor throws once', () => {
    describe('WHEN: the table renders again', () => {
      it('THEN: it shows every column in order', async () => {
        const read = vi.fn((row: Order): string => {
          if (read.mock.calls.length === 1) throw new Error('not ready');

          return row.id.toUpperCase();
        });

        await show(id, status, total);
        host.columns.set([id, { id: 'late', header: 'Late', accessorFn: read }, status, total]);
        await expect(fixture.whenStable()).rejects.toThrow('not ready');

        host.rows.update((rows) => rows.map((record) => ({ ...record })));
        await fixture.whenStable();
        expect(order()).toStrictEqual(['id', 'late', 'status', 'total']);
        expect(text('late')).toStrictEqual(['A', 'B']);
        expect(text('status')).toStrictEqual(['0 new', '1 paid']);
      });
    });
  });

  describe('GIVEN: a column definition that is replaced', () => {
    describe('WHEN: another column becomes the row header', () => {
      it('THEN: only the two columns that swap roles get another element', async () => {
        await show(id, status, total);
        const kept = cells('status')[0];

        await show({ ...id, meta: {} }, status, { ...total, meta: { rowHeader: true } });
        expect(order()).toStrictEqual(['id', 'status', 'total']);
        expect([cells('id')[0].tagName, cells('total')[0].tagName]).toStrictEqual(['TD', 'TH']);
        expect(cells('total')[0].getAttribute('scope')).toBe('row');
        expect(cells('status')[0]).toBe(kept);
      });
    });

    describe('WHEN: a column with a template and a tone gets another label and loses the tone', () => {
      it('THEN: the template reads the new column and the cell drops the tone', async () => {
        const cell: ColumnDef<Order> = { ...total, id: 'cell' };

        await show(id, { ...cell, meta: { label: 'Total', cellTone: ({ row }) => (row.index ? null : 'positive') } });
        const tones = (): (string | undefined)[] => cells('cell').map(({ dataset }) => dataset['tone']);

        expect(tones()).toStrictEqual(['positive', undefined]);
        expect(nodes('label').map(({ title }) => title)).toStrictEqual(['Total', 'Total']);

        await show(id, { ...cell, meta: { label: 'Sum' } });
        expect(tones()).toStrictEqual([undefined, undefined]);
        expect(nodes('label').map(({ title }) => title)).toStrictEqual(['Sum', 'Sum']);
      });
    });
  });

  describe('GIVEN: a callback column that follows a signal', () => {
    describe('WHEN: a template takes over and the signal changes', () => {
      it('THEN: it no longer calls the callback', async () => {
        const unit = signal('kg');
        const callback = vi.fn(() => unit());

        host.templates.set(false);
        await show(id, { ...status, cell: callback }, { ...total, cell: () => unit() });
        host.templates.set(true);
        await fixture.whenStable();
        // The row's effect drops the callback the next time that it runs.
        unit.set('g');
        await fixture.whenStable();
        callback.mockClear();

        unit.set('t');
        await fixture.whenStable();
        expect(text('total')).toStrictEqual(['t', 't']);
        expect(text('status')).toStrictEqual(['0 new', '1 paid']);
        expect(callback).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: the callback throws at first and then recovers', () => {
      it('THEN: the cell keeps its attributes and shows the content', async () => {
        const ready = signal(false);

        host.templates.set(false);
        host.columns.set([
          id,
          {
            ...status,
            meta: { cellTone: (): 'warning' => 'warning' },
            cell: ({ row }): string => {
              if (!ready() && row.index === 0) throw new Error('not ready');

              return row.original.id;
            }
          }
        ]);
        await expect(fixture.whenStable()).rejects.toThrow('not ready');
        expect(cells('status')[0].dataset['tone']).toBe('warning');

        ready.set(true);
        host.rows.update((rows) => rows.map((record) => ({ ...record })));
        await fixture.whenStable();
        expect(text('status')).toStrictEqual(['a', 'b']);
      });
    });
  });
});
