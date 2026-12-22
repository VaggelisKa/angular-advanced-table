import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef, Row } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatTable } from './static-table';

type Product = { id: string; price: number; [field: string]: unknown };

const fields = ['id', 'price', ...Array.from({ length: 10 }, (_, index) => `field${index}`)];
const columns: ColumnDef<Product>[] = fields.map((accessorKey) => ({
  accessorKey,
  header: accessorKey,
  size: 132,
  meta: { rowHeader: accessorKey === 'id' }
}));
const products = (count: number): Product[] =>
  Array.from({ length: count }, (_, index) => ({
    ...Object.fromEntries(fields.map((field) => [field, index])),
    id: `item-${index}`,
    price: index
  }));

@Component({
  selector: 'test-static-row-host',
  imports: [NatTable, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface [locale]="locale()" [state]="state()" columnSizingMode="fixed">
      <nat-table
        [columns]="columns()"
        [data]="rows()"
        [immutableRows]="immutable()"
        [subHeaderColumn]="group()"
        accessibleName="Prices"
        enableRowSelection
        (rowActivate)="activated = $event.rowData">
        @if (editor()) {
          <ng-template let-index="rowIndex" let-value natTableCell="price">
            <input [attr.aria-label]="index" [value]="value" data-testid="price-editor" />
          </ng-template>
        }
      </nat-table>
    </nat-table-surface>
  `
})
class StaticRowHost {
  public readonly renderer = viewChild.required<NatTable<Product>>(NatTable);
  public readonly rows = signal(products(3));
  public readonly columns = signal(columns);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly locale = signal('en');
  public readonly group = signal<string | undefined>(undefined);
  public readonly immutable = signal(true);
  public readonly editor = signal(false);
  public activated?: Product;
}

const byTestId = (fixture: ComponentFixture<StaticRowHost>, id: string): HTMLElement[] => [
  ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)
];

const prices = (fixture: ComponentFixture<StaticRowHost>): string[] =>
  byTestId(fixture, 'nat-table-cell-price').map((cell) => cell.textContent.trim());

describe('FEATURE: immutable static rows', () => {
  let fixture: ComponentFixture<StaticRowHost>;
  let host: StaticRowHost;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(StaticRowHost);
    host = fixture.componentInstance;
  });

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: twelve plain fields per row', () => {
    describe('WHEN: data changes without a new column plan', () => {
      // Mounting and updating all 6,000 cells in jsdom took 5.5 s on CI.
      // Guard the work performed, independent of runner speed.
      it('THEN: it checks only replaced rows and constructs no cells', { timeout: 20_000 }, async () => {
        host.rows.set(products(500));
        await fixture.whenStable();

        // Observe TanStack work on this table, including rows created after each replacement.
        const table = host.renderer().table;
        const read = vi.spyOn(Object.getPrototypeOf(table.getRowModel().rows[0]) as Row<Product>, 'getValue');
        const { _cellInstanceInitFns: initializers } = table;
        const built = vi.fn();

        initializers.push(built);

        const update = async (rows: Product[], changed: Product[]): Promise<void> => {
          read.mockClear();
          host.rows.set(rows);
          await fixture.whenStable();

          expect(read).toHaveBeenCalledTimes(changed.length * fields.length);
          const checked = new Set(read.mock.contexts.map((row) => (row as Row<Product>).original));

          expect(checked.size).toBe(changed.length);
          expect(changed.every((record) => checked.has(record))).toBe(true);
          expect(built).not.toHaveBeenCalled();
          expect(prices(fixture)).toStrictEqual(rows.map((row) => String(row.price)));
        };

        for (let index = 0; index < 10; index++) {
          const edit = { ...host.rows()[index], price: 200 + index };

          await update(host.rows().with(index, edit), [edit]);
        }

        const patch = host.rows().map((row, i) => (i % 10 === 0 ? { ...row, price: row.price + 1 } : row));

        await update(
          patch,
          patch.filter((_, i) => i % 10 === 0)
        );
        await update([...patch], []);
        await update(patch.toReversed(), []);

        const clones = host.rows().map((row) => ({ ...row }));

        await update(clones, clones);

        const replaced = clones.map((row) => ({ ...row, price: row.price + 1 }));

        await update(replaced, replaced);
      });
    });
  });

  describe('GIVEN: a keyed static table', () => {
    beforeEach(async () => {
      await fixture.whenStable();
    });

    describe('WHEN: a selected record gets a new price and moves in sort order', () => {
      it('THEN: it keeps the keyed row and exposes the new record for clicks, selection and export', async () => {
        host.state.set({ rowSelection: { 'item-0': true }, sorting: [{ id: 'price', desc: false }] });
        await fixture.whenStable();

        const first = byTestId(fixture, 'nat-table-row')[0];
        const replacement = { ...host.rows()[0], price: 40 };

        host.rows.update((rows) => rows.with(0, replacement));
        await fixture.whenStable();

        const table = host.renderer().table;

        expect(prices(fixture)).toStrictEqual(['1', '2', '40']);
        expect(byTestId(fixture, 'nat-table-row')[2]).toBe(first);
        expect(first.dataset['selected']).toBe('true');
        expect(table.getSelectedRowModel().rows[0].original).toBe(replacement);
        expect(table.getCoreRowModel().rows[0].getValue('price')).toBe(40);
        first.click();
        expect(host.activated).toBe(replacement);
      });
    });

    describe('WHEN: an equal clone replaces a row and the query changes', () => {
      it('THEN: it keeps the row node but sends the current TanStack row on activation', async () => {
        const first = byTestId(fixture, 'nat-table-row')[0];
        const clone = { ...host.rows()[0] };

        host.rows.update((rows) => rows.with(0, clone));
        await fixture.whenStable();
        first.click();
        expect(host.activated).toBe(clone);
        expect(host.renderer().table.getRow(clone.id).original).toBe(clone);

        host.state.set({ columnFilters: [{ id: 'id', value: 'item-0' }] });
        await fixture.whenStable();
        expect(byTestId(fixture, 'nat-table-row')).toHaveLength(1);
        expect(byTestId(fixture, 'nat-table-row')[0]).toBe(first);
      });
    });

    describe('WHEN: only the locale changes', () => {
      it('THEN: it invalidates every row even when records and columns are unchanged', async () => {
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();

        const row = host.renderer().table.getRowModel().rows[0];
        const read = vi.spyOn(Object.getPrototypeOf(row) as Row<Product>, 'getValue');

        host.locale.set('en-US');
        await fixture.whenStable();

        expect(host.renderer().localeId()).toBe('en-US');
        expect(read).toHaveBeenCalledTimes(host.rows().length * fields.length);
      });
    });

    describe.each(['object', 'callable'])('WHEN: a plain field needs %s formatting', (kind) => {
      it('THEN: it keeps that row live while its primitive neighbors stay unchanged', async () => {
        let label = 'first';
        const format = { toString: (): string => label };
        const callback = vi.fn();
        const field0 = kind === 'callable' ? Object.assign(callback, format) : format;

        host.rows.update((rows) => rows.with(0, { ...rows[0], field0 }));
        await fixture.whenStable();

        const text = (): string => byTestId(fixture, 'nat-table-cell-field0')[0].textContent.trim();

        expect(text()).toBe('first');
        label = 'second';
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(text()).toBe('second');
        expect(callback).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: a skipped row gains and loses a pinned column', () => {
      it('THEN: it switches the row header between plain clipping and sticky layout without replacing the record', async () => {
        const header = (): HTMLElement => byTestId(fixture, 'nat-table-cell-id')[0];

        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(header().classList.contains('is-plain')).toBe(true);

        host.state.set({ columnPinning: { start: ['id'], end: [] } });
        await fixture.whenStable();
        expect(header().classList.contains('is-plain')).toBe(false);
        expect(header().style.insetInlineStart).toBe('0px');

        host.state.set({ columnPinning: { start: [], end: [] } });
        await fixture.whenStable();
        expect(header().classList.contains('is-plain')).toBe(true);
        expect(header().style.insetInlineStart).toBe('');
      });
    });

    describe('WHEN: column definitions, visibility and grouping change', () => {
      it('THEN: it refreshes the same records with current layout and field order', async () => {
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        host.columns.set([{ accessorKey: 'price', header: 'Cost', meta: { rowHeader: true } }, columns[0]]);
        await fixture.whenStable();
        expect(byTestId(fixture, 'nat-table-cell-price')[0].getAttribute('scope')).toBe('row');
        expect(byTestId(fixture, 'nat-table-row')[0].textContent.replace(/\s/g, '')).toBe('0item-0');

        host.state.set({ columnVisibility: { price: false } });
        await fixture.whenStable();
        expect(prices(fixture)).toStrictEqual([]);

        host.group.set('price');
        host.state.set({ columnVisibility: { price: true }, columnOrder: ['id', 'price'] });
        await fixture.whenStable();
        expect(byTestId(fixture, 'nat-table-sub-header-row')).toHaveLength(3);
        expect(byTestId(fixture, 'nat-table-row')[0].textContent.replace(/\s/g, '')).toBe('item-00');
      });
    });

    describe('WHEN: a projected editor appears and a neighboring record changes', () => {
      it('THEN: it preserves the focused input and draft and returns to plain text when removed', async () => {
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        host.editor.set(true);
        await fixture.whenStable();

        const editor = byTestId(fixture, 'price-editor')[0] as HTMLInputElement;

        editor.focus();
        editor.value = 'draft';
        host.rows.update((rows) => rows.with(1, { ...rows[1], price: 88 }));
        await fixture.whenStable();

        expect(document.activeElement).toBe(editor);
        expect(editor.value).toBe('draft');
        expect((byTestId(fixture, 'price-editor')[1] as HTMLInputElement).value).toBe('88');

        host.editor.set(false);
        await fixture.whenStable();
        expect(prices(fixture)).toStrictEqual(['0', '88', '2']);
      });
    });

    describe('WHEN: a callback depends on external mutable state', () => {
      it('THEN: it keeps the renderer live across replacements of the data array', async () => {
        let factor = 1;

        host.columns.set([{ accessorKey: 'price', header: 'Cost', cell: (context): number => context.row.original.price * factor }]);
        await fixture.whenStable();
        factor = 5;
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(prices(fixture)).toStrictEqual(['0', '5', '10']);
      });
    });

    describe('WHEN: mutable records are published in a new array without opting in', () => {
      it('THEN: it reads the changed field even with the same object identity', async () => {
        host.immutable.set(false);
        await fixture.whenStable();
        host.rows()[0].price = 125;
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(prices(fixture)).toStrictEqual(['125', '1', '2']);
      });
    });
  });
});
