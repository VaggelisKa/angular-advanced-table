import { provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import type { CellCallback, Task } from '../test-helpers/static-content-host.helper';
import {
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
import { NatStaticBody } from './static-body.component';
import { NatStaticContent } from './static-content.directive';

const hours: CellCallback = ({ getValue }) => `${String(getValue())} h`;
const name: CellCallback = ({ row }) => row.original.owner.name;
const tasks = (count: number): Task[] =>
  Array.from({ length: count }, (_, index) => ({ id: `t${index}`, done: index, owner: { name: `n${index}` } }));

describe.each(['fill', 'fixed'] as const)('FEATURE: Callbacks that return text with %s widths', (sizing) => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;

  const nodes = (id: string): HTMLElement[] => queryAll(fixture, `[data-testid="${id}"]`);
  const cells = (id: string): string[] => nodes(`nat-table-cell-${id}`).map((node) => node.textContent.trim());
  const count = (type: typeof NatStaticBody | typeof NatStaticContent): number =>
    fixture.debugElement.queryAll(By.directive(type)).length;
  /** Whether each row shows its cells as plain text. */
  const plain = (): boolean[] =>
    nodes('nat-table-row').map((row) => [...row.children].every((cell) => cell.classList.contains('is-plain')));
  const show = async (...columns: ColumnDef<Task>[]): Promise<void> => {
    host.columns.set(columns);
    await fixture.whenStable();
  };
  const publish = async (change: (rows: Task[]) => Task[]): Promise<void> => {
    host.rows.update(change);
    await fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ContentHost);
    host = fixture.componentInstance;
    host.sizing.set(sizing);
  });

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: formatted columns', () => {
    describe('WHEN: they render and one record is replaced', () => {
      it('THEN: it draws plain text cells and rewrites only the changed text', async () => {
        await show(idColumn, custom(doneColumn, hours), custom(ownerColumn, name));
        expect(cells('done')).toStrictEqual(['1 h', '2 h']);
        expect(plain()).toStrictEqual([true, true]);
        expect(count(NatStaticBody)).toBe(0);
        expect(count(NatStaticContent)).toBe(0);

        const writes: MutationRecord[] = [];
        const observer = new MutationObserver((records) => writes.push(...records));

        observer.observe(fixture.nativeElement as HTMLElement, {
          attributes: true,
          characterData: true,
          childList: true,
          subtree: true
        });
        await publish((rows) => rows.with(1, { ...rows[1], done: 5 }));
        writes.push(...observer.takeRecords());
        observer.disconnect();
        expect(cells('done')).toStrictEqual(['1 h', '5 h']);
        expect(writes.map(({ type }) => type)).toStrictEqual(['characterData']);
      });
    });

    describe('WHEN: they sit beside a computed column', () => {
      it('THEN: the computed column shows its value as text too', async () => {
        await show(
          idColumn,
          { id: 'owner', accessorFn: ({ owner: { name: owned }, done }) => (done > 2 ? null : new URL(`https://${owned}.test`)) },
          custom(doneColumn, hours)
        );
        expect(cells('owner')).toStrictEqual(['https://ann.test/', 'https://bob.test/']);
        expect(plain()).toStrictEqual([true, true]);
        await publish((rows) => rows.with(1, { ...rows[1], done: 3 }));
        expect(cells('owner')).toStrictEqual(['https://ann.test/', '']);
        expect(count(NatStaticContent)).toBe(0);
      });
    });

    describe('WHEN: a callback returns numbers, booleans and nothing at all', () => {
      it('THEN: it shows them like an interpolation and keeps the same cells', async () => {
        const values = new Map<string, unknown>([['a', 0]]);

        await show(
          idColumn,
          custom(doneColumn, ({ row }) => values.get(row.id))
        );
        const mounted = nodes('nat-table-cell-done');

        expect(cells('done')).toStrictEqual(['0', '']);

        for (const [value, text] of [
          [false, 'false'],
          [null, ''],
          [12n, '12'],
          [undefined, ''],
          ['', '']
        ] as const) {
          values.set('b', value);
          await publish((rows) => [...rows]);
          expect(cells('done')).toStrictEqual(['0', text]);
          expect(nodes('nat-table-cell-done')).toStrictEqual(mounted);
          expect(plain()).toStrictEqual([true, true]);
        }
      });
    });

    describe.each([false, true])('WHEN: records change in place with immutableRows set to %s', (immutable) => {
      it('THEN: it calls each callback once for every published row and shows the current record', async () => {
        const callback = vi.fn(name);

        host.immutable.set(immutable);
        host.rows.set(tasks(8));
        await show(idColumn, custom(ownerColumn, callback));
        callback.mockClear();
        host.rows()[7].owner.name = 'Ada';
        await publish((rows) => [...rows]);
        expect(cells('owner').at(-1)).toBe('Ada');
        expect(callback).toHaveBeenCalledTimes(8);

        // A pass over the table that publishes no rows does not call them.
        await show(idColumn, custom(doneColumn, hours), custom(ownerColumn, callback));
        callback.mockClear();
        host.table().table.getRow('t1').toggleSelected(true);
        await fixture.whenStable();
        expect(nodes('nat-table-row')[1].dataset['selected']).toBe('true');

        for (const state of [
          { columnPinning: { start: ['owner'], end: [] } },
          { columnSizing: { owner: 222 } },
          { columnOrder: ['owner', 'id', 'done'] },
          { columnVisibility: { done: false } },
          { sorting: [{ id: 'id', desc: true }] }
        ]) {
          host.state.set(state);
          await fixture.whenStable();
          expect(cells('owner').at(state.sorting ? 0 : -1)).toBe('Ada');
          expect(cells('id').at(state.sorting ? 0 : -1)).toBe('t7');
        }

        expect(callback).not.toHaveBeenCalled();
      });
    });
  });

  describe('GIVEN: a callback that mixes text and components', () => {
    const mixed: CellCallback = ({ row }) =>
      row.original.done < 0 ? flexRenderComponent(Owner, { inputs: { owner: row.original.owner } }) : row.original.owner.name;

    describe('WHEN: the first component appears below rows of text', () => {
      it('THEN: only its row uses general cells, and the component keeps its state', async () => {
        const callback = vi.fn(mixed);

        host.rows.set(tasks(8).with(6, { id: 't6', done: -1, owner: { name: 'Eve' } }));
        await show(idColumn, custom(doneColumn, hours), custom(ownerColumn, callback));
        expect(plain()).toStrictEqual([true, true, true, true, true, true, false, true]);
        expect(cells('owner').slice(5)).toStrictEqual(['n5', 'Eve/0', 'n7']);
        expect(cells('done').slice(5)).toStrictEqual(['5 h', '-1 h', '7 h']);

        const [button] = nodes('owner');

        button.click();
        button.focus();
        callback.mockClear();
        await publish((rows) => rows.toReversed());
        expect(callback).toHaveBeenCalledTimes(8);
        expect(nodes('owner')[0]).toBe(button);
        expect(document.activeElement).toBe(button);
        expect(cells('owner').slice(0, 3)).toStrictEqual(['n7', 'Eve/1', 'n5']);
      });
    });

    describe('WHEN: records and signals switch cells between text and components', () => {
      it('THEN: every row shows what its callback returns now', async () => {
        const editing = signal<string | null>(null);

        await show(
          idColumn,
          custom(doneColumn, hours),
          custom(ownerColumn, (context) => (editing() === context.row.id ? owner(context) : mixed(context)))
        );
        editing.set('b');
        await fixture.whenStable();
        expect(cells('owner')).toStrictEqual(['Ann', 'Bob/0']);
        expect(plain()).toStrictEqual([true, false]);

        const [button] = nodes('owner');

        button.click();
        await publish((rows) => rows.map((row) => ({ ...row, done: row.done + 1 })));
        expect(cells('done')).toStrictEqual(['2 h', '3 h']);
        expect(cells('owner')).toStrictEqual(['Ann', 'Bob/1']);
        expect(nodes('owner')[0]).toBe(button);

        editing.set('a');
        await fixture.whenStable();
        expect(cells('owner')).toStrictEqual(['Ann/0', 'Bob']);
        editing.set(null);
        await fixture.whenStable();
        await publish((rows) => rows.with(0, { ...rows[0], done: -1 }));
        expect(cells('owner')).toStrictEqual(['Ann/0', 'Bob']);
        await publish((rows) => rows.with(0, { ...rows[0], done: 1 }));
        expect(cells('owner')).toStrictEqual(['Ann', 'Bob']);
        expect(plain()).toStrictEqual([true, true]);
      });
    });

    describe('WHEN: a text column is replaced by one with components and back', () => {
      it('THEN: it draws both and keeps the rows', async () => {
        await show(idColumn, custom(ownerColumn, name));
        const rows = nodes('nat-table-row');

        await show(idColumn, custom(ownerColumn, owner));
        expect(cells('owner')).toStrictEqual(['Ann/0', 'Bob/0']);
        await show(
          idColumn,
          custom(ownerColumn, () => Injected)
        );
        expect(cells('owner')).toStrictEqual(['1/0/owner', '2/1/owner']);
        await show(idColumn, custom(ownerColumn, name));
        expect(cells('owner')).toStrictEqual(['Ann', 'Bob']);
        expect(plain()).toStrictEqual([true, true]);
        expect(nodes('nat-table-row')).toStrictEqual(rows);
      });
    });
  });
});
