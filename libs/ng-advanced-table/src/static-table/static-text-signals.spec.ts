import { InjectionToken, createComponent, inject, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { createApplication } from '@angular/platform-browser';

import type { CellContext, ColumnDef } from '../common/table-features.type';
import type { CellCallback, Task } from '../test-helpers/static-content-host.helper';
import { ContentHost, custom, doneColumn, idColumn, ownerColumn } from '../test-helpers/static-content-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

const UNIT = new InjectionToken<string>('unit');

const name: CellCallback = ({ row }) => row.original.owner.name;
const tasks = (count: number): Task[] =>
  Array.from({ length: count }, (_, index) => ({ id: `t${index}`, done: index, owner: { name: `n${index}` } }));

describe.each(['fill', 'fixed'] as const)(
  'FEATURE: Signals, injection and errors in callbacks that return text, with %s widths',
  (sizing) => {
    let fixture: ComponentFixture<ContentHost>;
    let host: ContentHost;

    const nodes = (id: string): HTMLElement[] => queryAll(fixture, `[data-testid="${id}"]`);
    const cells = (id: string): string[] => nodes(`nat-table-cell-${id}`).map((node) => node.textContent.trim());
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
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), { provide: UNIT, useValue: 'kr.' }] });
      fixture = TestBed.createComponent(ContentHost);
      host = fixture.componentInstance;
      host.sizing.set(sizing);
    });

    afterEach(() => vi.restoreAllMocks());

    describe('GIVEN: callbacks that read signals', () => {
      describe('WHEN: the signals change, also after new records and in the same pass as them', () => {
        it('THEN: it visits only the rows that read them and shows current text', async () => {
          const unit = signal('h');
          const callback = vi.fn(({ row }: CellContext<Task>) => (row.id === 't1' ? `${row.original.done}${unit()}` : row.id));

          host.rows.set(tasks(8));
          await show(idColumn, custom(doneColumn, callback));
          callback.mockClear();
          unit.set('d');
          await fixture.whenStable();
          expect(cells('done').slice(0, 3)).toStrictEqual(['t0', '1d', 't2']);
          expect(callback).toHaveBeenCalledTimes(1);
          expect(plain().every(Boolean)).toBe(true);

          unit.set('w');
          await publish((rows) => rows.with(1, { ...rows[1], done: 9 }));
          expect(cells('done')[1]).toBe('9w');
          callback.mockClear();
          unit.set('m');
          await fixture.whenStable();
          expect(cells('done')[1]).toBe('9m');
          expect(callback).toHaveBeenCalledTimes(1);

          // Removed rows no longer react.
          await publish((rows) => rows.toSpliced(1, 1));
          callback.mockClear();
          unit.set('y');
          await fixture.whenStable();
          expect(callback).not.toHaveBeenCalled();
        });
      });

      describe('WHEN: a row leaves before the first change of its signal', () => {
        it('THEN: it does not call its callback again', async () => {
          const unit = signal('h');
          const callback = vi.fn(({ row }: CellContext<Task>) => row.id + unit());

          await show(idColumn, custom(doneColumn, callback));
          await publish((rows) => rows.slice(1));
          callback.mockClear();
          unit.set('d');
          await fixture.whenStable();
          expect(cells('done')).toStrictEqual(['bd']);
          expect(callback.mock.calls.every(([{ row }]) => row.id === 'b')).toBe(true);
        });
      });

      describe('WHEN: a signal changes in the same pass as the rows or the columns', () => {
        it('THEN: it calls each remaining callback once and no callback of a removed row', async () => {
          const unit = signal('h');
          const callback = vi.fn(({ row }: CellContext<Task>) => row.id + unit());

          host.rows.set(tasks(4));
          await show(idColumn, custom(doneColumn, callback));
          callback.mockClear();
          unit.set('d');
          await publish((rows) => rows.slice(2));
          expect(cells('done')).toStrictEqual(['t2d', 't3d']);
          expect(callback.mock.calls.map(([{ row }]) => row.id)).toStrictEqual(['t2', 't3']);

          callback.mockClear();
          host.state.set({ columnOrder: ['done', 'id'] });
          await fixture.whenStable();
          expect(callback).not.toHaveBeenCalled();
          unit.set('w');
          host.state.set({ columnOrder: ['id', 'done'] });
          await fixture.whenStable();
          expect(cells('done')).toStrictEqual(['t2w', 't3w']);
          expect(callback).toHaveBeenCalledTimes(2);
          unit.set('m');
          await fixture.whenStable();
          expect(cells('done')).toStrictEqual(['t2m', 't3m']);
        });
      });

      describe('WHEN: an error after the table ends the pass that published new records', () => {
        it('THEN: the new rows still follow their signals', async () => {
          const unit = signal('h');

          await show(
            idColumn,
            custom(doneColumn, ({ row }) => row.original.done + unit())
          );
          host.after.set(() => {
            throw new Error('elsewhere');
          });
          host.rows.update((rows) => rows.map((row) => ({ ...row, done: row.done + 5 })));
          await expect(fixture.whenStable()).rejects.toThrow('elsewhere');
          await fixture.whenStable();

          for (const next of ['d', 'w']) {
            unit.set(next);
            await fixture.whenStable();
            expect(cells('done')).toStrictEqual([`6${next}`, `7${next}`]);
          }
        });
      });

      describe('WHEN: the app shuts down with rows on the page, like after server rendering', () => {
        it('THEN: it closes the table without an error', async () => {
          const app = await createApplication({ providers: [provideZonelessChangeDetection()] });
          const { instance, hostView, location } = createComponent(ContentHost, { environmentInjector: app.injector });

          instance.sizing.set(sizing);
          instance.columns.set([idColumn, custom(doneColumn, ({ row }) => `${row.original.done} h`)]);
          app.attachView(hostView);
          await app.whenStable();
          expect((location.nativeElement as HTMLElement).textContent).toContain('2 h');
          expect(() => app.destroy()).not.toThrow();
        });
      });

      describe('WHEN: the column hides in the same pass as its signal and shows again', () => {
        it('THEN: it does not call the hidden callback and shows the current text later', async () => {
          const unit = signal('h');
          const callback = vi.fn(({ row }: CellContext<Task>) => row.id + unit());

          await show(idColumn, custom(doneColumn, callback));

          for (const [next, text] of [
            ['d', ['ad', 'bd']],
            ['w', ['aw', 'bw']]
          ] as const) {
            callback.mockClear();
            unit.set(next);
            host.state.set({ columnVisibility: { done: false } });
            await fixture.whenStable();
            expect(callback).not.toHaveBeenCalled();
            host.state.set({ columnVisibility: {} });
            await fixture.whenStable();
            expect(cells('done')).toStrictEqual(text);
          }
        });
      });

      describe('WHEN: a callback reads the selection', () => {
        it('THEN: it follows it', async () => {
          await show(
            idColumn,
            custom(doneColumn, ({ row }) => (row.getIsSelected() ? 'yes' : 'no'))
          );
          host.table().table.getRow('b').toggleSelected(true);
          await fixture.whenStable();
          expect(cells('done')).toStrictEqual(['no', 'yes']);
          host.table().table.getRow('a').toggleSelected(true);
          host.table().table.getRow('b').toggleSelected(false);
          await fixture.whenStable();
          expect(cells('done')).toStrictEqual(['yes', 'no']);
          expect(plain()).toStrictEqual([true, true]);
        });
      });
    });

    describe('GIVEN: a callback that calls inject()', () => {
      describe('WHEN: rows open, change and follow a signal', () => {
        it('THEN: it can inject every time', async () => {
          const prefix = signal('');

          await show(
            idColumn,
            custom(doneColumn, ({ getValue }) => `${prefix()}${String(getValue())} ${inject(UNIT)}`)
          );
          expect(cells('done')).toStrictEqual(['1 kr.', '2 kr.']);
          expect(plain()).toStrictEqual([true, true]);
          await publish((rows) => rows.with(0, { ...rows[0], done: 3 }));
          prefix.set('~');
          await fixture.whenStable();
          await publish((rows) => rows.with(1, { ...rows[1], done: 4 }));
          expect(cells('done')).toStrictEqual(['~3 kr.', '~4 kr.']);
        });
      });
    });

    describe('GIVEN: a callback that throws for one record', () => {
      const strict: CellCallback = ({ row }) => {
        if (row.original.done < 0) throw new Error('negative');

        return `${row.original.done} h`;
      };

      describe('WHEN: a mounted record starts to fail and is repaired', () => {
        it('THEN: it reports the error once, keeps the old text, updates the other cells of the row and recovers', async () => {
          const suffix = signal('');

          await show(
            custom(idColumn, ({ row }) => row.id + suffix()),
            custom(doneColumn, strict),
            custom(ownerColumn, name)
          );
          host.rows.update(([a, b]) => [
            { ...a, owner: { name: 'Amy' } },
            { ...b, done: -1, owner: { name: 'Ben' } }
          ]);
          await expect(fixture.whenStable()).rejects.toThrow('negative');
          suffix.set('!');
          await fixture.whenStable();
          expect(cells('id')).toStrictEqual(['a!', 'b!']);
          expect(cells('done')).toStrictEqual(['1 h', '2 h']);
          expect(cells('owner')).toStrictEqual(['Amy', 'Ben']);

          await publish((rows) => rows.with(1, { ...rows[1], done: 3 }));
          expect(cells('done')).toStrictEqual(['1 h', '3 h']);
          expect(plain()).toStrictEqual([true, true]);
        });
      });

      describe('WHEN: the last record fails from the start', () => {
        it('THEN: it reports the error and shows the rows above and the rest of its row', async () => {
          host.rows.set(tasks(8).with(7, { id: 't7', done: -1, owner: { name: 'Eve' } }));
          host.columns.set([idColumn, custom(doneColumn, strict), custom(ownerColumn, name)]);
          await expect(fixture.whenStable()).rejects.toThrow('negative');
          await fixture.whenStable();
          expect(cells('done')).toStrictEqual(['0 h', '1 h', '2 h', '3 h', '4 h', '5 h', '6 h', '']);
          expect(cells('owner').slice(5)).toStrictEqual(['n5', 'n6', 'Eve']);
        });
      });

      describe('WHEN: the very first record fails', () => {
        it('THEN: it reports the error like component rows do and recovers', async () => {
          host.rows.set([{ id: 'x', done: -1, owner: { name: 'Eve' } }, ...tasks(2)]);
          host.columns.set([idColumn, custom(doneColumn, strict)]);
          await expect(fixture.whenStable()).rejects.toThrow('negative');
          await publish((rows) => rows.with(0, { ...rows[0], done: 5 }));
          expect(cells('done')).toStrictEqual(['5 h', '0 h', '1 h']);
        });
      });
    });
  }
);
