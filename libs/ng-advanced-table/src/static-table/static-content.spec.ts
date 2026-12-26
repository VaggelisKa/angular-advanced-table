import { provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { CellContext, ColumnDef } from '../common/table-features.type';
import type { CellCallback, Task } from '../test-helpers/static-content-host.helper';
import {
  Checked,
  ContentHost,
  Injected,
  Owner,
  custom,
  doneColumn,
  idColumn,
  owner,
  ownerColumn
} from '../test-helpers/static-content-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

describe.each([
  { late: false, rows: 'component rows' },
  { late: true, rows: 'rows that first showed plain text' }
])('FEATURE: Custom NatTable cells in $rows', ({ late }) => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;

  const nodes = (id: string): HTMLElement[] => queryAll(fixture, `[data-testid="${id}"]`);
  const text = (id: string): string[] => nodes(id).map((node) => node.textContent.trim());
  const cells = (id: string): string[] => text(`nat-table-cell-${id}`);
  const show = async (...columns: ColumnDef<Task>[]): Promise<void> => {
    host.columns.set(columns);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ContentHost);
    host = fixture.componentInstance;

    // A table keeps the kind of rows that it first rendered.
    if (late) await fixture.whenStable();
  });

  afterEach(() => vi.restoreAllMocks());

  describe.each([false, true])('GIVEN: an app that changes records in place with immutableRows set to %s', (immutable) => {
    beforeEach(() => host.immutable.set(immutable));

    describe('WHEN: it publishes the same records again', () => {
      it('THEN: callbacks, components, hooks and host bindings show the current record', async () => {
        await show(
          custom(idColumn, ({ row }) => `${row.original.id}:${row.original.done}`),
          custom(ownerColumn, owner),
          custom({ id: 'checked' }, ({ row }) => flexRenderComponent(Checked, { inputs: { owner: row.original.owner } }))
        );
        const buttons = nodes('owner');

        buttons[0].click();
        await fixture.whenStable();
        expect(text('owner')).toStrictEqual(['Ann/1', 'Bob/0']);

        const [record] = host.rows();

        record.done = 9;
        record.owner.name = 'Amy';
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();

        expect(cells('id')).toStrictEqual(['a:9', 'b:2']);
        expect(text('owner')).toStrictEqual(['Amy/1', 'Bob/0']);
        expect(buttons[0].parentElement?.dataset['owner']).toBe('Amy');
        expect(text('checked')).toStrictEqual(['Amy', 'Bob']);
        expect(nodes('owner')).toStrictEqual(buttons);
      });
    });
  });

  describe('GIVEN: cells that read more than their value', () => {
    describe('WHEN: an outside signal changes', () => {
      it('THEN: it only calls the callbacks that read the signal and keeps following it for new rows', async () => {
        const unit = signal('h');
        const reads = vi.fn(({ row }: CellContext<Task>) => (row.original.id === 'a' ? `${row.original.done}${unit()}` : 'fixed'));
        const other = vi.fn(({ row }: CellContext<Task>) => row.original.id);

        await show(custom(doneColumn, reads), custom(idColumn, other));
        expect(cells('done')).toStrictEqual(['1h', 'fixed']);
        // Rows of text find out about their signals with the first change.
        unit.set('m');
        await fixture.whenStable();
        expect(cells('done')).toStrictEqual(['1m', 'fixed']);
        reads.mockClear();
        other.mockClear();

        unit.set('d');
        await fixture.whenStable();
        expect(cells('done')).toStrictEqual(['1d', 'fixed']);
        expect(reads).toHaveBeenCalledTimes(1);
        expect(other).not.toHaveBeenCalled();

        host.rows.update((rows) => rows.with(0, { ...rows[0], done: 5 }));
        await fixture.whenStable();
        unit.set('w');
        await fixture.whenStable();
        expect(cells('done')).toStrictEqual(['5w', 'fixed']);
      });
    });

    describe('WHEN: selection, sorting and pinning change', () => {
      it('THEN: callbacks show the current table state', async () => {
        await show(
          custom(idColumn, ({ row, column, table }) => {
            const { sorting } = table.store.state;

            return `${row.original.id}/${row.getIsSelected()}/${String(column.getIsPinned())}/${sorting.length}`;
          }),
          doneColumn
        );
        expect(cells('id')).toStrictEqual(['a/false/false/0', 'b/false/false/0']);

        host.table().table.getRow('b').toggleSelected(true);
        await fixture.whenStable();
        expect(cells('id')).toStrictEqual(['a/false/false/0', 'b/true/false/0']);

        host.state.set({ sorting: [{ id: 'done', desc: true }], columnPinning: { start: ['id'], end: [] } });
        await fixture.whenStable();
        expect(cells('id')).toStrictEqual(['b/true/start/1', 'a/false/start/1']);
      });
    });

    describe('WHEN: a callback reads its position, its cell and the row it belongs to', () => {
      it('THEN: it receives the canonical objects and follows moves', async () => {
        await show(
          custom(doneColumn, ({ cell, row, column, table, getValue, renderValue }) =>
            [
              row.getAllCellsByColumnId()[column.id] === cell,
              table.getRow(row.id) === row,
              getValue() === renderValue(),
              row.index,
              getValue<number>()
            ].join('/')
          )
        );
        expect(cells('done')).toStrictEqual(['true/true/true/0/1', 'true/true/true/1/2']);

        host.rows.update((rows) => rows.toReversed());
        await fixture.whenStable();
        expect(cells('done')).toStrictEqual(['true/true/true/0/2', 'true/true/true/1/1']);
      });
    });

    describe('WHEN: a component injects the cell context', () => {
      it('THEN: the injected context stays live in the same component', async () => {
        await show(custom(doneColumn, () => Injected));
        const [node] = nodes('injected');

        expect(text('injected')).toStrictEqual(['1/0/done', '2/1/done']);
        host.rows.update(([a, b]) => [b, { ...a, done: 7 }]);
        await fixture.whenStable();
        expect(text('injected')).toStrictEqual(['2/0/done', '7/1/done']);
        expect(nodes('injected')[1]).toBe(node);
      });
    });
  });

  describe('GIVEN: a callback that returns different kinds of content', () => {
    describe('WHEN: the kind, component type and key change', () => {
      it('THEN: it replaces the content only when it cannot be reused', async () => {
        const content = signal<CellCallback>(() => 'text');

        await show(custom(ownerColumn, (context) => content()(context)));
        const expectContent = async (callback: CellCallback, expected: string): Promise<void> => {
          content.set(callback);
          await fixture.whenStable();
          expect(cells('owner')[0]).toBe(expected);
        };

        await expectContent(() => 0, '0');
        await expectContent(() => null, '');
        await expectContent(() => host.template(), 'first 1');
        // Text rows change to general cells once.
        const [cell] = nodes('nat-table-cell-owner');

        host.rows.update((rows) => rows.with(0, { ...rows[0], done: 4 }));
        await fixture.whenStable();
        expect(cells('owner')[0]).toBe('first 4');

        await expectContent(owner, 'Ann/0');
        const [button] = nodes('owner');

        button.click();
        await expectContent((context) => owner(context), 'Ann/1');
        expect(nodes('owner')[0]).toBe(button);
        await expectContent(
          ({ row }) => flexRenderComponent(Owner, { inputs: { owner: row.original.owner }, key: 'next' } as never),
          'Ann/0'
        );
        expect(button.isConnected).toBe(false);
        await expectContent(() => Injected, '4/0/owner');
        await expectContent(() => undefined, '');
        await expectContent(() => 'text', 'text');
        expect(cell.isConnected).toBe(true);
      });
    });
  });

  describe('GIVEN: a callback that throws for one record', () => {
    describe('WHEN: a neighbor changes before the record is repaired', () => {
      it('THEN: it reports the error once, keeps the neighbor live and recovers', async () => {
        const label = signal('x');

        await show(
          custom(doneColumn, ({ row }) => {
            if (row.original.done < 0) throw new Error('negative');

            return row.original.done;
          }),
          custom(idColumn, ({ row }) => row.original.id + label())
        );
        host.rows.update((rows) => rows.with(0, { ...rows[0], done: -1 }));
        await expect(fixture.whenStable()).rejects.toThrow('negative');
        label.set('y');
        await fixture.whenStable();
        expect(cells('id')).toStrictEqual(['ay', 'by']);

        host.rows.update((rows) => rows.with(0, { ...rows[0], done: 3 }));
        await fixture.whenStable();
        expect(cells('done')).toStrictEqual(['3', '2']);
      });
    });
  });

  describe('GIVEN: components with state of their own', () => {
    describe('WHEN: columns are replaced, hidden, moved and joined by others', () => {
      it('THEN: it follows the new definitions and keeps the components of columns that stay', async () => {
        await show(custom(ownerColumn, owner), doneColumn);
        const [button] = nodes('owner');
        const [row] = nodes('nat-table-row');

        button.click();
        await show(
          custom(ownerColumn, owner),
          custom(doneColumn, () => 'new')
        );
        expect(cells('done')).toStrictEqual(['new', 'new']);

        await show(
          custom(ownerColumn, owner),
          custom(doneColumn, () => 'newer'),
          idColumn
        );
        host.state.set({ columnVisibility: { done: false } });
        await fixture.whenStable();
        host.state.set({ columnVisibility: {}, columnOrder: ['id', 'done', 'owner'] });
        await fixture.whenStable();
        host.rows.update((rows) => rows.toReversed());
        await fixture.whenStable();

        expect(cells('done')).toStrictEqual(['newer', 'newer']);
        expect(nodes('nat-table-row')[1]).toBe(row);
        expect(nodes('owner')[1]).toBe(button);
        expect(text('owner')).toStrictEqual(['Bob/0', 'Ann/1']);
      });
    });

    describe('WHEN: columns leave in the same pass as a signal that their callbacks read', () => {
      it('THEN: it does not call the callbacks of removed, replaced or hidden columns again', async () => {
        const unit = signal('h');
        const read = vi.fn(({ cell }: CellContext<Task>) => cell.id + unit());
        const gone = custom({ id: 'gone' }, read);

        await show(idColumn, gone, custom(doneColumn, read));
        read.mockClear();
        unit.set('d');
        await show(
          idColumn,
          custom(doneColumn, () => 'new')
        );
        expect(read).not.toHaveBeenCalled();
        expect(cells('done')).toStrictEqual(['new', 'new']);

        await show(idColumn, gone);
        read.mockClear();
        unit.set('w');
        host.state.set({ columnVisibility: { gone: false } });
        await fixture.whenStable();
        expect(read).not.toHaveBeenCalled();
        host.state.set({ columnVisibility: {} });
        await fixture.whenStable();
        expect(cells('gone')).toStrictEqual(['a_gonew', 'b_gonew']);
      });
    });

    describe('WHEN: a callback is replaced by one that renders the same component', () => {
      it('THEN: it starts with a new component, as its options can differ', async () => {
        await show(custom(ownerColumn, owner));
        const [button] = nodes('owner');

        button.click();
        await show(custom(ownerColumn, (context) => owner(context)));
        expect(button.isConnected).toBe(false);
        expect(text('owner')).toStrictEqual(['Ann/0', 'Bob/0']);
      });
    });

    describe('WHEN: a callback is replaced while the app queries inside the template that it rendered', () => {
      it('THEN: every row shows the new content and the query follows', async () => {
        await show(custom(doneColumn, () => host.markedTemplate()));
        expect(host.marks()).toHaveLength(2);

        await show(custom(doneColumn, () => host.template()));
        expect(cells('done')).toStrictEqual(['first 1', 'first 2']);
        expect(host.marks()).toHaveLength(0);
      });
    });

    describe('WHEN: the first custom column joins a plain table', () => {
      it('THEN: it renders and follows signals, also after the custom column leaves again', async () => {
        const suffix = signal('!');

        await show(idColumn, doneColumn);
        await show(
          idColumn,
          doneColumn,
          custom(ownerColumn, ({ row }) => row.original.owner.name + suffix())
        );
        suffix.set('?');
        await fixture.whenStable();
        expect(cells('owner')).toStrictEqual(['Ann?', 'Bob?']);

        await show(idColumn, doneColumn);
        host.rows.update((rows) => rows.with(1, { ...rows[1], done: 8 }));
        await fixture.whenStable();
        expect(cells('done')).toStrictEqual(['1', '8']);
      });
    });
  });
});
