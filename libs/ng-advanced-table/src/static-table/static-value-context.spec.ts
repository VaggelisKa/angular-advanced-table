import { Component, input, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { FlexRenderComponent } from '@tanstack/angular-table';
import { flexRenderComponent } from '@tanstack/angular-table';

import type { Cell, ColumnDef } from '../common/table-features.type';
import type { Stock } from '../test-helpers/static-value-host.helper';
import { Counter, Units, ValueContextHost, count, units } from '../test-helpers/static-value-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';
import { staticValueComponent } from './static-cell.util';

@Component({ selector: 'test-alias[renamed]', template: '{{ value() }}' })
class Aliased {
  public readonly value = input.required<number>({ alias: 'renamed' });
}

const withOutput = (column: ColumnDef<Stock>, receive: (row: Stock, value: number) => void): ColumnDef<Stock> => ({
  ...column,
  cell: (ctx): FlexRenderComponent<Counter> =>
    flexRenderComponent(Counter, {
      inputs: { value: ctx.getValue<number>() },
      outputs: { changed: (value): void => receive(ctx.row.original, value) }
    })
});

describe('FEATURE: static value components and live cell contexts', () => {
  let fixture: ComponentFixture<ValueContextHost>;
  let host: ValueContextHost;
  const nodes = (id: string): HTMLElement[] => queryAll(fixture, `[data-testid="${id}"]`);
  const text = (id: string): string[] => nodes(id).map((node) => node.textContent.trim());

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ValueContextHost);
    host = fixture.componentInstance;
  });

  describe.each([true, false])('GIVEN: a focused sibling editor with immutableRows set to %s', (immutable) => {
    describe.each([
      { enabled: true, direction: 'removed and restored' },
      { enabled: false, direction: 'added and removed' }
    ])('WHEN: the only value component is $direction', ({ enabled }) => {
      it('THEN: it preserves the row, draft, caret and focus and keeps the new component live', async () => {
        const sibling: ColumnDef<Stock> = { accessorKey: 'units', header: 'Units' };
        const configure = (active: boolean): void => host.columns.set([{ ...count, meta: active ? count.meta : undefined }, sibling]);

        host.immutable.set(immutable);
        host.editing.set(true);
        configure(enabled);
        await fixture.whenStable();
        const [row] = nodes('nat-table-row');
        const [editor] = nodes('editor') as HTMLInputElement[];

        editor.focus();
        editor.value = 'draft';
        editor.setSelectionRange(1, 4);

        for (const active of [!enabled, enabled]) {
          configure(active);
          await fixture.whenStable();
          const [current] = nodes('editor') as HTMLInputElement[];

          expect({
            row: nodes('nat-table-row')[0] === row,
            editor: current === editor,
            focused: document.activeElement === editor,
            draft: current.value,
            range: [current.selectionStart, current.selectionEnd]
          }).toStrictEqual({ row: true, editor: true, focused: true, draft: 'draft', range: [1, 4] });
          expect(getComputedStyle(row).isolation).not.toBe('isolate');
          expect(nodes('counter')).toHaveLength(active ? 2 : 0);
        }

        host.editing.set(false);
        configure(true);
        await fixture.whenStable();
        const [button] = nodes('counter');

        host.rows.update((records) => [...records]);
        await fixture.whenStable();
        button.click();
        await fixture.whenStable();
        expect(button.textContent).toBe('en/11');
        host.rows.update((records) => records.with(0, { ...records[0], count: 40 }));
        await fixture.whenStable();
        expect(nodes('counter')[0]).toBe(button);
        expect(button.textContent).toBe('en/41');
        expect(getComputedStyle(row).isolation).not.toBe('isolate');

        configure(false);
        await fixture.whenStable();

        host.rows.update((records) => {
          const first = immutable ? { ...records[0] } : records[0];

          first.count = 60;

          return records.with(0, first);
        });

        await fixture.whenStable();
        expect(text('nat-table-cell-count')).toStrictEqual(['60', '20']);
        // Only a body that started with the text loop can return to it without remounting.
        expect(getComputedStyle(row).isolation === 'isolate').toBe(!enabled);
      });
    });
  });

  describe.each([true, false])('GIVEN: fixed text with immutableRows set to %s', (immutable) => {
    describe('WHEN: a full renderer and a projected editor take turns beside one another', () => {
      it('THEN: it preserves the active editor and sends outputs to the current record before restoring plain text', async () => {
        const plain: ColumnDef<Stock>[] = [
          { accessorKey: 'count', header: 'Count' },
          { accessorKey: 'units', header: 'Units' }
        ];
        const received = vi.fn();

        host.immutable.set(immutable);
        host.columns.set(plain);
        await fixture.whenStable();
        const [row] = nodes('nat-table-row');

        host.columns.set([withOutput(plain[0], received), plain[1]]);
        await fixture.whenStable();
        const [button] = nodes('counter');

        host.editing.set(true);
        await fixture.whenStable();
        const [editor] = nodes('editor') as HTMLInputElement[];
        const replacement = { ...host.rows()[0], count: 40 };

        editor.focus();
        editor.value = 'draft';
        host.rows.update((records) => [records[1], replacement]);
        await fixture.whenStable();
        expect(nodes('counter')[1]).toBe(button);
        button.click();
        expect(received.mock.calls[0][0]).toBe(replacement);
        host.columns.set(plain);
        await fixture.whenStable();
        expect(button.isConnected).toBe(false);
        expect(document.activeElement).toBe(editor);
        expect(editor.value).toBe('draft');

        host.editing.set(false);
        await fixture.whenStable();
        expect(nodes('nat-table-row')[1]).toBe(row);
        expect(text('nat-table-cell-count')).toStrictEqual(['20', '40']);
        expect(nodes('nat-table-cell-units')[1].classList.contains('is-plain')).toBe(true);
      });
    });
  });

  describe('GIVEN: a keyed table with two component columns', () => {
    describe('WHEN: a keyed row moves repeatedly as its neighbors and templates change', () => {
      it('THEN: it keeps the focused component, clips only plain text and activates the latest record', async () => {
        host.columns.set([count, { accessorKey: 'units', header: 'Units' }]);
        await fixture.whenStable();
        const [button] = nodes('counter');

        button.focus();

        for (let i = 0; i < 12; i++) {
          const index = (i + 1) % 2;
          const record = { id: 'a', count: 100 + i, units: i };
          const other = { id: `new-${i}`, count: 50, units: 1 };
          const editing = i % 3 === 1;

          host.rows.set(index === 0 ? [record, other] : [other, record]);
          host.editing.set(editing);
          await fixture.whenStable();

          expect(nodes('counter')[index]).toBe(button);
          expect(document.activeElement).toBe(button);
          expect(getComputedStyle(nodes('nat-table-row')[index]).isolation).not.toBe('isolate');
          expect(nodes('nat-table-row').map((row) => row.classList.contains('is-last'))).toStrictEqual([false, true]);
          expect(nodes('nat-table-cell-count')[index].classList.contains('rendered-cell')).toBe(true);
          expect(nodes('nat-table-cell-count')[index].classList.contains('is-plain')).toBe(false);
          expect(nodes('nat-table-cell-units')[index].classList.contains('rendered-cell')).toBe(editing);
          expect(nodes('nat-table-cell-units')[index].classList.contains('is-plain')).toBe(!editing);
          const previous = host.activated;

          button.click();
          await fixture.whenStable();
          expect(button.textContent).toBe(`en/${record.count + i + 1}`);
          expect(host.activated).toBe(previous);
          nodes('nat-table-cell-count')[index].click();
          expect(host.activated).toBe(record);
        }
      });
    });

    describe.each([true, false])(
      'WHEN: a child signal, locale, sorting and component type change with immutableRows set to %s',
      (immutable) => {
        it('THEN: it updates live dependencies and replaces only the changed type', async () => {
          host.immutable.set(immutable);
          await fixture.whenStable();
          const button = nodes('counter')[0];
          const unit = nodes('units')[0];

          host.rows.update((rows) => [...rows]);
          await fixture.whenStable();
          button.click();
          await fixture.whenStable();
          expect(host.activated).toBeUndefined();
          expect(text('counter')).toStrictEqual(['en/11', 'en/20']);

          host.locale.set('en-US');
          host.state.set({ sorting: [{ id: 'count', desc: true }] });
          await fixture.whenStable();
          expect(text('counter')).toStrictEqual(['en-US/20', 'en-US/11']);
          expect(nodes('counter')[1]).toBe(button);
          expect(nodes('units')[1]).toBe(unit);

          const replacement = { ...host.rows()[0], count: 30 };

          host.rows.update((rows) => rows.with(0, replacement));
          await fixture.whenStable();
          expect(text('counter')).toStrictEqual(['en-US/31', 'en-US/20']);
          nodes('nat-table-cell-count')[0].click();
          expect(host.activated).toBe(replacement);
          host.columns.set([{ ...count, meta: { staticValueComponent: Units } }, units]);
          await fixture.whenStable();
          expect(button.isConnected).toBe(false);
          expect(nodes('units')[1]).toBe(unit);
          expect(text('units')).toStrictEqual(['30', '2', '20', '3']);
        });
      }
    );

    describe('WHEN: an editor overrides a value cell and the rows move', () => {
      it('THEN: it updates positions while preserving the focused draft and neighboring components', async () => {
        await fixture.whenStable();
        const button = nodes('counter')[0];

        host.editing.set(true);
        await fixture.whenStable();
        const editor = nodes('editor')[0] as HTMLInputElement;

        editor.focus();
        editor.value = 'draft';
        host.rows.update((rows) => rows.toReversed());
        await fixture.whenStable();
        expect(document.activeElement).toBe(editor);
        expect(editor.value).toBe('draft');
        expect(editor.getAttribute('aria-label')).toBe('1');
        expect(nodes('counter')[1]).toBe(button);
        host.editing.set(false);
        await fixture.whenStable();
        expect(text('units')).toStrictEqual(['3', '2']);
        expect(nodes('counter')[1]).toBe(button);
      });
    });

    describe('WHEN: the only component column is hidden and shown beside a focused editor', () => {
      it('THEN: it preserves the sibling control and its draft', async () => {
        host.columns.set([count, { accessorKey: 'units', header: 'Units' }]);
        host.editing.set(true);
        await fixture.whenStable();
        const editor = nodes('editor')[0] as HTMLInputElement;

        editor.focus();
        editor.value = 'draft';
        host.state.set({ columnVisibility: { count: false } });
        await fixture.whenStable();
        expect(nodes('counter')).toHaveLength(0);
        expect(document.activeElement).toBe(editor);
        host.state.set({ columnVisibility: { count: true } });
        await fixture.whenStable();
        expect(text('counter')).toStrictEqual(['en/10', 'en/20']);
        expect(document.activeElement).toBe(editor);
        expect(editor.value).toBe('draft');
      });
    });

    describe('WHEN: tone and accessor callbacks depend on position', () => {
      it('THEN: it uses the canonical TanStack cell and recomputes the input after reversal', async () => {
        const observed = new Map<string, Cell<Stock>>();

        host.columns.set([
          count,
          {
            id: 'units',
            header: 'Position',
            accessorFn: (_record, index): number => index,
            meta: {
              staticValueComponent: Units,
              cellTone: ({ row, cell }): 'positive' | null => {
                observed.set(row.id, cell);

                return row.index === 0 ? 'positive' : null;
              }
            }
          }
        ]);
        await fixture.whenStable();
        const item = nodes('units')[0];

        host.rows.update((rows) => rows.toReversed());
        await fixture.whenStable();
        expect(nodes('units')[1]).toBe(item);
        expect(text('units')).toStrictEqual(['0', '1']);
        expect(nodes('nat-table-cell-units').map((node) => node.dataset['tone'])).toStrictEqual(['positive', undefined]);
        expect(observed.get('a')).toBe(host.table().table.getRow('a').getAllCellsByColumnId()['units']);
      });
    });

    describe('WHEN: an explicit full renderer supplies an output and captures a row', () => {
      it('THEN: it keeps output callbacks current when a record is replaced', async () => {
        const received = vi.fn();

        host.columns.set([withOutput(count, received), units]);
        await fixture.whenStable();
        const replacement = { ...host.rows()[0], units: 9 };

        host.rows.update((rows) => rows.with(0, replacement));
        await fixture.whenStable();
        nodes('counter')[0].click();
        expect(received).toHaveBeenCalledExactlyOnceWith(replacement, 11);
        expect(received.mock.calls[0][0]).toBe(replacement);
      });
    });

    describe('WHEN: mutable data is republished without immutableRows', () => {
      it('THEN: it reads the new value and keeps the component instance', async () => {
        host.immutable.set(false);
        await fixture.whenStable();
        const button = nodes('counter')[0];

        host.rows()[0].count = 40;
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(nodes('counter')[0]).toBe(button);
        expect(text('counter')).toStrictEqual(['en/40', 'en/20']);
      });
    });

    describe('WHEN: the signal input has an alias', () => {
      it('THEN: it reports the unsupported binding before mounting a component', async () => {
        await fixture.whenStable();
        const column = host.table().table.getAllLeafColumns()[0];

        expect(() =>
          staticValueComponent({
            ...column,
            table: column.table,
            columnDef: { ...column.columnDef, meta: { staticValueComponent: Aliased } }
          })
        ).toThrow(/unaliased value/);
      });
    });
  });
});
