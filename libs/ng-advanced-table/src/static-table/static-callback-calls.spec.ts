import { provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { CellCallback, Task } from '../test-helpers/static-content-host.helper';
import { ContentHost, custom, doneColumn, idColumn, owner, ownerColumn } from '../test-helpers/static-content-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

const ROWS = 8;
const tasks = (): Task[] =>
  Array.from({ length: ROWS }, (_, index) => ({ id: `t${index}`, done: index, owner: { name: `n${index}` } }));
const name: CellCallback = ({ row }) => row.original.owner.name;
const hours: CellCallback = ({ row }) => `${row.original.done} h`;

describe.each(['fill', 'fixed'] as const)('FEATURE: How often callbacks run with %s widths', (sizing) => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;

  const cells = (id: string): string[] =>
    queryAll(fixture, `[data-testid="nat-table-cell-${id}"]`).map((node) => node.textContent.trim());

  /** Runs a change and returns how often each callback ran for it. */
  const calls = async (change: () => void, ...callbacks: ReturnType<typeof vi.fn>[]): Promise<number[]> => {
    for (const callback of callbacks) callback.mockClear();

    change();
    await fixture.whenStable();

    return callbacks.map(({ mock }) => mock.calls.length);
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ContentHost);
    host = fixture.componentInstance;
    host.sizing.set(sizing);
    host.rows.set(tasks());
  });

  describe('GIVEN: columns that show text', () => {
    describe('WHEN: they open, are defined again, hide and show', () => {
      it('THEN: each visible callback runs once per row, and only when its cells are new', async () => {
        const [first, second] = [vi.fn(hours), vi.fn(name)];
        const columns = [idColumn, custom(doneColumn, first), custom(ownerColumn, second)];

        host.state.set({ columnVisibility: { owner: false } });
        expect(await calls(() => host.columns.set(columns), first, second)).toStrictEqual([ROWS, 0]);
        expect(await calls(() => host.state.set({ columnVisibility: { owner: true } }), first, second)).toStrictEqual([0, ROWS]);
        expect(cells('owner')).toStrictEqual(tasks().map(({ owner: { name: text } }) => text));
        expect(await calls(() => host.state.set({ columnVisibility: { owner: false } }), first, second)).toStrictEqual([0, 0]);
        expect(await calls(() => host.columns.set([...columns]), first, second)).toStrictEqual([ROWS, 0]);
      });
    });

    describe('WHEN: a hidden column with components shows', () => {
      it('THEN: the other cells keep their text without another call', async () => {
        const [text, component] = [vi.fn(hours), vi.fn(owner)];

        host.state.set({ columnVisibility: { owner: false } });
        host.columns.set([idColumn, custom(doneColumn, text), custom(ownerColumn, component)]);
        await fixture.whenStable();

        expect(await calls(() => host.state.set({ columnVisibility: { owner: true } }), text, component)).toStrictEqual([0, ROWS]);
        expect(cells('done')).toStrictEqual(tasks().map(({ done }) => `${done} h`));
        expect(cells('owner').at(-1)).toBe('n7/0');
      });
    });

    describe('WHEN: a column that was shown later hides, and then a signal that it read changes', () => {
      it('THEN: the row no longer depends on it, and the other cells keep their text', async () => {
        const unit = signal('h');
        const [first, second] = [vi.fn(name), vi.fn<CellCallback>(({ row }) => `${row.original.done} ${unit()}`)];
        const show = (done: boolean) => (): void => host.state.set({ columnVisibility: { done } });

        show(false)();
        host.columns.set([idColumn, custom(ownerColumn, first), custom(doneColumn, second)]);
        await fixture.whenStable();
        expect(await calls(show(true), first, second)).toStrictEqual([0, ROWS]);
        expect(await calls(show(false), first, second)).toStrictEqual([0, 0]);
        expect(await calls(() => unit.set('d'), first, second)).toStrictEqual([0, 0]);
        expect(await calls(show(true), first, second)).toStrictEqual([0, ROWS]);
        expect(cells('done')).toStrictEqual(tasks().map(({ done }) => `${done} d`));

        expect(await calls(() => unit.set('w'), second)).toStrictEqual([ROWS]);
        expect(cells('done').at(-1)).toBe('7 w');
      });
    });

    describe('WHEN: a column shows after a signal changed the text beside it', () => {
      it('THEN: every cell is current', async () => {
        const unit = signal('h');

        host.state.set({ columnVisibility: { owner: false } });
        host.columns.set([idColumn, custom(doneColumn, ({ row }) => `${row.original.done} ${unit()}`), custom(ownerColumn, name)]);
        await fixture.whenStable();
        unit.set('d');
        host.state.set({ columnVisibility: { owner: true } });
        await fixture.whenStable();
        expect(cells('done')).toStrictEqual(tasks().map(({ done }) => `${done} d`));
        expect(cells('owner').at(-1)).toBe('n7');

        unit.set('w');
        await fixture.whenStable();
        expect(cells('done').at(-1)).toBe('7 w');
      });
    });
  });

  describe('GIVEN: a column that has both a callback and a projected template', () => {
    describe('WHEN: the template leaves after a record changed in place', () => {
      it('THEN: the callback runs for the first time and shows current text', async () => {
        const callback = vi.fn(hours);
        const rows = tasks();

        host.templated.set(true);
        host.rows.set(rows);
        expect(await calls(() => host.columns.set([idColumn, custom(doneColumn, callback)]), callback)).toStrictEqual([0]);
        expect(cells('done')[0]).toBe('template 0');

        rows[0].done = 9;
        expect(await calls(() => host.templated.set(false), callback)).toStrictEqual([ROWS]);
        expect(cells('done')).toStrictEqual(rows.map(({ done }) => `${done} h`));
      });
    });
  });

  describe('GIVEN: a callback that reads a signal beside one that does not', () => {
    describe('WHEN: the signal changes twice', () => {
      it('THEN: only the first change runs the other callback again', async () => {
        const unit = signal('h');
        const [first, second] = [vi.fn<CellCallback>(({ row }) => `${row.original.done} ${unit()}`), vi.fn(name)];

        host.columns.set([idColumn, custom(doneColumn, first), custom(ownerColumn, second)]);
        await fixture.whenStable();
        expect(await calls(() => unit.set('d'), first, second)).toStrictEqual([ROWS, ROWS]);
        expect(await calls(() => unit.set('w'), first, second)).toStrictEqual([ROWS, 0]);
        expect(cells('done').at(-1)).toBe('7 w');
      });
    });
  });

  describe.each([
    ['the first row', 0],
    ['a row below the first ones', 6]
  ])('GIVEN: a callback that returns components from %s on', (_, start) => {
    describe('WHEN: the table opens and publishes its records again', () => {
      it('THEN: each callback runs once per row', async () => {
        const text = vi.fn(hours);
        const mixed = vi.fn<CellCallback>((context) => (context.row.original.done < start ? name(context) : owner(context)));

        expect(
          await calls(() => host.columns.set([idColumn, custom(doneColumn, text), custom(ownerColumn, mixed)]), text, mixed)
        ).toStrictEqual([ROWS, ROWS]);
        expect(cells('owner').at(-1)).toBe('n7/0');
        expect(await calls(() => host.rows.update((rows) => [...rows]), text, mixed)).toStrictEqual([ROWS, ROWS]);
      });
    });
  });

  describe('GIVEN: an app that finds callback cells by their class', () => {
    describe('WHEN: the callback returns text', () => {
      it('THEN: the class is still there', async () => {
        host.columns.set([idColumn, custom(doneColumn, hours)]);
        await fixture.whenStable();

        const classes = queryAll(fixture, '[data-testid="nat-table-cell-done"]').map((cell) =>
          cell.classList.contains('rendered-cell')
        );

        expect(classes).toStrictEqual(tasks().map(() => true));
      });
    });
  });
});
