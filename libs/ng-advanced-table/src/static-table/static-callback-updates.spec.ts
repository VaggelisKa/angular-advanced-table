import { inject, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { CellContext } from '../common/table-features.type';
import type { CellCallback, Task } from '../test-helpers/static-content-host.helper';
import { ContentHost, custom, doneColumn, idColumn, owner, ownerColumn } from '../test-helpers/static-content-host.helper';
import { Units } from '../test-helpers/static-value-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';
import { NatStaticContent } from './static-content.directive';
import { StaticContents } from './static-contents';

describe('FEATURE: Updating NatTable component callbacks', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  afterEach(() => vi.restoreAllMocks());

  describe.each([
    { rows: 200, count: 2 },
    { rows: 100, count: 7 }
  ])('GIVEN: $rows mutable records with $count component callbacks each', ({ rows: size, count }) => {
    describe.each([1, size / 10])('WHEN: the app edits %i records', (edits) => {
      it('THEN: each callback sees its current row without looking up an injector or checking visibility per cell', async () => {
        const fixture = TestBed.createComponent(ContentHost);
        const host = fixture.componentInstance;
        const mounted = new Set<NatStaticContent>();
        const render = vi.fn<CellCallback>(({ getValue }) => {
          const content = inject(NatStaticContent, { optional: true });

          if (content) mounted.add(content);

          return flexRenderComponent(Units, { inputs: { value: Number(getValue()) } });
        });
        const columns = Array.from({ length: count }, (_, i) => custom({ ...(i ? idColumn : doneColumn), id: `amount-${i}` }, render));

        host.columns.set([idColumn, ...columns]);
        host.rows.set(Array.from({ length: size }, (_, done) => ({ id: String(done), done, owner: { name: '' } })));
        await fixture.whenStable();

        const amount = host.table().table.getAllLeafColumns()[1];
        const shown = vi.spyOn(amount, 'getIsVisible');
        const lookups = [...mounted].map(({ container }) => vi.spyOn(container, 'injector', 'get'));
        const notify = vi.spyOn(StaticContents.prototype, 'refresh');

        render.mockClear();
        host.rows.update((rows) => rows.map((row, i) => (i < edits ? { ...row, done: row.done + 1 } : row)));
        await fixture.whenStable();

        const cells = queryAll(fixture, '[data-testid="nat-table-cell-amount-0"]');

        expect(cells.map((cell) => cell.textContent.trim())).toStrictEqual(host.rows().map(({ done }) => String(done)));
        expect(render).toHaveBeenCalledTimes(count * size);
        expect(new Set(render.mock.calls.map(([{ row, column }]) => `${row.id}/${column.id}`)).size).toBe(count * size);
        expect(lookups.length).toBeGreaterThanOrEqual(count * (size - 1));
        expect.soft(lookups.reduce((sum, spy) => sum + spy.mock.calls.length, 0)).toBe(0);
        expect.soft(notify).not.toHaveBeenCalled();
        expect(shown.mock.calls.length).toBeLessThanOrEqual(2);
      });
    });
  });

  describe('GIVEN: two tables showing the same columns', () => {
    describe('WHEN: one table republishes records while a signal read by one cell changes', () => {
      it('THEN: only the publishing table refreshes and the signal still updates just its subscriber', async () => {
        const fixture = TestBed.createComponent(ContentHost);
        const other = TestBed.createComponent(ContentHost);
        const host = fixture.componentInstance;
        const factor = signal(1);
        const render = vi.fn<CellCallback>(({ row, getValue }) =>
          flexRenderComponent(Units, { inputs: { value: getValue<number>() * (row.id === 'a' ? factor() : 1) } })
        );
        const columns = [custom(doneColumn, render), custom(ownerColumn, owner)];

        host.columns.set(columns);
        other.componentInstance.rows.set([{ id: 'c', done: 3, owner: { name: 'C' } }]);
        other.componentInstance.columns.set(columns);
        await fixture.whenStable();

        const refresh = vi.spyOn(NatStaticContent.prototype, 'refresh');
        const amounts = (): string[] =>
          queryAll(fixture, '[data-testid="nat-table-cell-done"]').map((cell) => cell.textContent.trim());

        for (let multiple = 2; multiple <= 10; multiple++) {
          render.mockClear();
          refresh.mockClear();
          factor.set(multiple);
          host.rows.update((rows) => rows.toReversed());
          await fixture.whenStable();
          expect(render).toHaveBeenCalledTimes(2);
          expect(refresh).toHaveBeenCalledTimes(4);
          expect(amounts()).toStrictEqual(host.rows().map(({ id }) => String(id === 'a' ? multiple : 2)));
        }

        render.mockClear();
        refresh.mockClear();
        factor.set(11);
        await fixture.whenStable();
        expect(render).toHaveBeenCalledTimes(1);
        expect(refresh).toHaveBeenCalledTimes(2);
        expect(amounts()).toStrictEqual(['2', '11']);

        render.mockClear();
        refresh.mockClear();
        host.table().table.getRow('a').toggleSelected(true);
        await fixture.whenStable();
        expect(render).not.toHaveBeenCalled();
        expect(refresh).not.toHaveBeenCalled();

        host.rows.update((rows) => [...rows]);
        other.componentInstance.rows.update(([row]) => [{ ...row, done: 8 }]);
        await fixture.whenStable();
        expect(render).toHaveBeenCalledTimes(3);
        expect(refresh).toHaveBeenCalledTimes(6);
        expect(queryAll(other, '[data-testid="units"]')[0].textContent).toBe('8');
      });
    });
  });

  describe('GIVEN: a component callback that reads a signal', () => {
    describe('WHEN: the signal changes while its column hides, returns and is replaced', () => {
      it('THEN: only the visible callback runs and it recovers after a failed read', async () => {
        const fixture = TestBed.createComponent(ContentHost);
        const host = fixture.componentInstance;
        const scale = signal(1);
        const sibling = custom(ownerColumn, owner);
        const render = vi.fn<CellCallback>(({ getValue }) => {
          if (scale() < 0 && getValue() === 1) throw new Error('negative scale');

          return flexRenderComponent(Units, { inputs: { value: getValue<number>() * scale() } });
        });
        const amounts = (): string[] =>
          queryAll(fixture, '[data-testid="nat-table-cell-done"]').map((cell) => cell.textContent.trim());

        host.columns.set([sibling, custom(doneColumn, render)]);
        await fixture.whenStable();
        expect(amounts()).toStrictEqual(['1', '2']);

        render.mockClear();
        scale.set(2);
        host.state.set({ columnVisibility: { done: false } });
        await fixture.whenStable();
        expect(render).not.toHaveBeenCalled();
        expect(amounts()).toStrictEqual([]);

        host.state.set({ columnVisibility: {} });
        await fixture.whenStable();
        expect(amounts()).toStrictEqual(['2', '4']);

        scale.set(-1);
        await expect(fixture.whenStable()).rejects.toThrow('negative scale');
        expect(amounts()).toStrictEqual(['', '-2']);
        scale.set(3);
        await fixture.whenStable();
        expect(amounts()).toStrictEqual(['3', '6']);

        for (const value of [5, 6, 1]) {
          render.mockClear();
          host.rows()[0].done = value;
          host.rows.update((rows) => [...rows]);
          await fixture.whenStable();
          expect(render).toHaveBeenCalledTimes(2);
          expect(amounts()).toStrictEqual([String(3 * value), '6']);
        }

        render.mockClear();
        scale.set(4);
        host.columns.set([sibling, custom(doneColumn, () => 'new')]);
        await fixture.whenStable();
        expect(render).not.toHaveBeenCalled();
        expect(amounts()).toStrictEqual(['new', 'new']);
      });
    });
  });

  describe('GIVEN: a callback that keeps the context for later', () => {
    describe('WHEN: the record moves and its value changes', () => {
      it('THEN: the saved getters and enumerable cell still belong to the original row', async () => {
        const fixture = TestBed.createComponent(ContentHost);
        const host = fixture.componentInstance;
        const contexts: CellContext<Task>[] = [];

        host.columns.set([
          custom(doneColumn, (context) => {
            if (context.row.id === 'a') contexts.push(context);

            return flexRenderComponent(Units, { inputs: { value: context.getValue<number>() } });
          })
        ]);
        await fixture.whenStable();
        const [first] = contexts;
        const { getValue, renderValue } = first;
        const original = first.row.getAllCellsByColumnId()['done'];

        host.rows.update(([a, b]) => [b, { ...a, done: 9 }]);
        await fixture.whenStable();

        expect(contexts).toHaveLength(2);
        const [, current] = contexts;

        expect([getValue(), renderValue(), first.row.index]).toStrictEqual([1, 1, 0]);
        expect({ ...first }.cell).toBe(original);
        expect([current.getValue(), current.renderValue(), current.row.index]).toStrictEqual([9, 9, 1]);
        expect({ ...current }.cell).toBe(host.table().table.getRow('a').getAllCellsByColumnId()['done']);
      });
    });
  });
});
