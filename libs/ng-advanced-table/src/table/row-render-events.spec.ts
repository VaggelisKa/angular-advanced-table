import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import type { NatTableRowRenderedEvent } from '../common/row-render.type';
import type { ColumnDef } from '../common/table-features.type';
import type { Stock } from '../test-helpers/grid-focus-host.helper';
import { stock } from '../test-helpers/grid-focus-host.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatGrid } from './table';

@Component({
  selector: 'test-row-render-host',
  imports: [NatGrid, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-grid
        [columns]="columns"
        [data]="rows()"
        [emitRowRenderEvents]="enabled()"
        accessibleName="Stock"
        (rowRendered)="record($event)" />
    </nat-table-surface>
  `
})
class RowRenderHost {
  public readonly rows = signal(stock(2));
  public readonly enabled = signal(true);
  public readonly count = signal(0);
  public readonly events: NatTableRowRenderedEvent[] = [];
  protected readonly columns: ColumnDef<Stock>[] = [{ accessorKey: 'name', header: 'Name' }];

  protected record(event: NatTableRowRenderedEvent): void {
    this.count.set(this.count() + 1);
    this.events.push(event);
  }
}

describe('FEATURE: Row render events of NatGrid', () => {
  /** Runs the change, and returns what the grid reported because of it. */
  const reportedBy = async (
    change: (host: RowRenderHost) => void,
    setUp: (host: RowRenderHost) => void = (): void => undefined
  ): Promise<string[]> => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    const fixture = TestBed.createComponent(RowRenderHost);
    const host = fixture.componentInstance;

    setUp(host);
    await fixture.whenStable();
    host.events.length = 0;
    change(host);
    await fixture.whenStable();

    return host.events.map(({ renderToken, rowId }) => `${renderToken} ${rowId}`);
  };

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a grid with row render events', () => {
    describe('WHEN: it opens', () => {
      it.each([
        [0, 0.1],
        [12.3456, 12.3]
      ])('THEN: after %d ms, each row reports %d ms once', async (elapsed, durationMs) => {
        const now = vi.spyOn(performance, 'now').mockReturnValue(1000);

        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

        const fixture = TestBed.createComponent(RowRenderHost);

        TestBed.tick();
        now.mockReturnValue(1000 + elapsed);
        fixture.componentInstance.events.length = 0;
        fixture.componentInstance.rows.set(stock(2));
        now.mockReturnValueOnce(1000);
        await fixture.whenStable();

        expect(fixture.componentInstance.events.map((event) => event.rowId)).toStrictEqual(['s0', 's1']);
        expect(fixture.componentInstance.events[0].durationMs).toBe(durationMs);
      });
    });

    describe('WHEN: it gets new data', () => {
      it('THEN: every row reports a new cycle', async () => {
        expect(await reportedBy((host) => host.rows.set(stock(3)))).toStrictEqual(['2 s0', '2 s1', '2 s2']);
      });
    });

    describe('WHEN: the listener reads and writes a signal of its own', () => {
      it('THEN: later changes of that signal report nothing', async () => {
        expect(await reportedBy((host) => host.count.set(9))).toStrictEqual([]);
      });
    });
  });

  describe('GIVEN: a grid without row render events', () => {
    const turnOff = (host: RowRenderHost): void => host.enabled.set(false);

    describe('WHEN: it gets new data', () => {
      it('THEN: it reports nothing', async () => {
        expect(await reportedBy((host) => host.rows.set(stock(3)), turnOff)).toStrictEqual([]);
      });
    });

    describe('WHEN: the events are turned on', () => {
      it('THEN: every row reports', async () => {
        expect(await reportedBy((host) => host.enabled.set(true), turnOff)).toStrictEqual(['1 s0', '1 s1']);
      });
    });
  });
});
