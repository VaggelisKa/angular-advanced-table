import { inject, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import { NatTableService } from '../domain-logic/table.service';
import type { CellCallback } from '../test-helpers/static-content-host.helper';
import { ContentHost, custom, doneColumn, idColumn, owner, ownerColumn } from '../test-helpers/static-content-host.helper';
import { Units } from '../test-helpers/static-value-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

describe.each(['fixed', 'fill'] as const)('FEATURE: Adding component columns to a %s text table', (sizing) => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;
  let service: NatTableService;
  const scale = signal(1);
  const values = (): string[] => queryAll(fixture, '[data-testid="units"]').map((node) => node.textContent);
  const read = vi.fn<CellCallback>(({ getValue }) => {
    service = inject(NatTableService);

    return flexRenderComponent(Units, { inputs: { value: getValue<number>() * scale() } });
  });
  const called = (): string[] => read.mock.calls.map(([{ row }]) => row.id).sort();
  const amount = custom(doneColumn, read);
  const sibling = custom(ownerColumn, owner);

  describe.each([false, true])('GIVEN: a late component column with immutableRows set to %s', (immutable) => {
    beforeEach(async () => {
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
      fixture = TestBed.createComponent(ContentHost);
      host = fixture.componentInstance;
      scale.set(1);
      host.sizing.set(sizing);
      host.immutable.set(immutable);
      await fixture.whenStable();
      host.columns.set([idColumn, amount, sibling]);
      await fixture.whenStable();
      read.mockClear();
    });

    describe('WHEN: a signal changes while rows move and one leaves', () => {
      it('THEN: only current records reach the callback, once per record', async () => {
        for (const factor of [2, 3, 4]) {
          scale.set(factor);
          host.rows.update((rows) => rows.toReversed().map((row) => ({ ...row, done: row.done + 1 })));
          await fixture.whenStable();
          expect(values()).toStrictEqual(host.rows().map((row) => String(row.done * factor)));
          expect(called()).toStrictEqual(['a', 'b']);
          read.mockClear();
        }

        scale.set(5);
        host.rows.update(([row]) => [row]);
        await fixture.whenStable();
        expect(called()).toStrictEqual(['b']);
        expect(values()).toStrictEqual(['25']);
      });
    });

    describe('WHEN: a signal and a new array of the same records arrive separately', () => {
      it('THEN: each change reaches both callbacks once', async () => {
        scale.set(2);
        await fixture.whenStable();
        expect(called()).toStrictEqual(['a', 'b']);
        expect(values()).toStrictEqual(['2', '4']);

        read.mockClear();
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(called()).toStrictEqual(['a', 'b']);
        expect(values()).toStrictEqual(['2', '4']);

        read.mockClear();
        scale.set(3);
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(called()).toStrictEqual(['a', 'b']);
        expect(values()).toStrictEqual(['3', '6']);
      });
    });

    describe('WHEN: the column hides, returns, then gets a new callback with the same id', () => {
      it('THEN: the table calls only the visible definition', async () => {
        host.state.set({ columnVisibility: { done: false } });
        scale.set(2);
        host.rows.update((rows) => rows.toReversed());
        await fixture.whenStable();
        expect(values()).toHaveLength(0);
        expect(read).not.toHaveBeenCalled();

        host.state.set({ columnVisibility: {} });
        await fixture.whenStable();
        expect(values()).toStrictEqual(['4', '2']);
        expect(called()).toStrictEqual(['a', 'b']);

        read.mockClear();
        scale.set(3);
        host.rows.update((rows) => rows.toReversed());
        host.columns.set([idColumn, custom(doneColumn, () => flexRenderComponent(Units, { inputs: { value: 42 } })), sibling]);
        await fixture.whenStable();
        expect(read).not.toHaveBeenCalled();
        expect(values()).toStrictEqual(['42', '42']);
      });
    });

    describe('WHEN: the table sorts the rows and switches pages', () => {
      it('THEN: the callback keeps following only the current page', async () => {
        const sorting = [{ id: 'done', desc: true }];

        host.state.set({ sorting });
        await fixture.whenStable();
        expect(values()).toStrictEqual(['2', '1']);
        expect(read).not.toHaveBeenCalled();

        service.registerPagination();
        host.state.set({ sorting, pagination: { pageIndex: 0, pageSize: 1 } });
        await fixture.whenStable();
        expect(values()).toStrictEqual(['2']);

        read.mockClear();
        scale.set(3);
        host.state.set({ sorting, pagination: { pageIndex: 1, pageSize: 1 } });
        await fixture.whenStable();
        expect(values()).toStrictEqual(['3']);
        expect(called()).toStrictEqual(['a']);
        service.unregisterPagination();
      });
    });
  });
});
