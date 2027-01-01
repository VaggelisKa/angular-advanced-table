import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnPinningState } from '@tanstack/angular-table';

import { createDropEvent, getHeaderColumnIds, mockClientRect, queryRequired } from '../test-helpers/table-dom.helper';
import { TableHost, createTableHostFixture, getInternalTable } from '../test-helpers/table-hosts.helper';

describe('FEATURE: NatGrid RTL column reordering', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
  });

  describe('GIVEN: a right-to-left table whose columns can be reordered by pointer', () => {
    describe('WHEN: a pointer drop is resolved from header geometry', () => {
      it('THEN: it inserts the dragged column at the matching right-to-left visual position', async () => {
        const { fixture, host } = await createTableHostFixture({ direction: 'rtl', enableReordering: true });

        fixture.detectChanges();

        const table = getInternalTable(fixture);
        const leafHeaderGroup = table.table.getHeaderGroups().at(-1);

        if (!leafHeaderGroup) {
          throw new Error('Expected a leaf header group.');
        }

        const nameHeader = queryRequired<HTMLElement>(fixture, 'thead th[data-column-id="name"]');
        const regionHeader = queryRequired<HTMLElement>(fixture, 'thead th[data-column-id="region"]');
        const statusHeader = queryRequired<HTMLElement>(fixture, 'thead th[data-column-id="status"]');
        const throughputHeader = queryRequired<HTMLElement>(fixture, 'thead th[data-column-id="throughput"]');

        mockClientRect(nameHeader, { left: 300, width: 100 });
        mockClientRect(regionHeader, { left: 200, width: 100 });
        mockClientRect(statusHeader, { left: 100, width: 100 });
        mockClientRect(throughputHeader, { left: 0, width: 100 });

        const dropEvent = createDropEvent('region', 1, 2);

        Object.assign(dropEvent, { dropPoint: { x: 75, y: 0 } });
        table.onHeaderDrop(dropEvent, leafHeaderGroup);
        fixture.detectChanges();

        expect(host.stateEvents.at(-1)?.columnOrder).toStrictEqual(['name', 'status', 'region', 'throughput']);
        expect(getHeaderColumnIds(fixture)).toStrictEqual(['name', 'status', 'region', 'throughput']);
      });
    });
  });

  describe('GIVEN: a right-to-left table whose columns can be reordered by keyboard', () => {
    const createRtlTable = async (
      columnPinning: ColumnPinningState = { start: [], end: [] }
    ): Promise<ComponentFixture<TableHost>> => {
      const { fixture } = await createTableHostFixture({ direction: 'rtl', enableReordering: true, initialState: { columnPinning } });

      return fixture;
    };

    describe.each([
      { key: 'ArrowLeft', order: ['name', 'status', 'region', 'throughput'] },
      { key: 'ArrowRight', order: ['region', 'name', 'status', 'throughput'] }
    ])('WHEN: Ctrl+Shift+$key is pressed on a header', ({ key, order }) => {
      it('THEN: it moves the column the way the arrow points, where the first column is on the right', async () => {
        const fixture = await createRtlTable();

        queryRequired(fixture, '[data-testid="nat-table-header-region"]').dispatchEvent(
          new KeyboardEvent('keydown', { key, ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true })
        );
        await fixture.whenStable();

        expect(getHeaderColumnIds(fixture)).toStrictEqual(order);
      });
    });

    describe.each([
      { side: 'right', pinning: { start: ['name', 'region'], end: [] } },
      { side: 'left', pinning: { start: [], end: ['name', 'region'] } }
    ])('WHEN: a column pinned to the $side edge of the screen is moved', ({ side, pinning }) => {
      it('THEN: it announces that side', async () => {
        const fixture = await createRtlTable(pinning);

        queryRequired(fixture, '[data-testid="nat-table-header-name"]').dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowLeft', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true })
        );
        await fixture.whenStable();

        expect(queryRequired(fixture, 'nat-grid p[aria-live="polite"]').textContent.trim()).toBe(
          `Service column moved to position 2 of 2, ${side} pinned.`
        );
      });
    });

    describe('WHEN: a custom header control moves a column through the table meta', () => {
      it('THEN: left still means toward the first column', async () => {
        const fixture = await createRtlTable();
        const meta = getInternalTable(fixture).table.options.meta;

        expect(meta?.natTableCanMoveColumn?.('name', 'left')).toBe(false);

        meta?.natTableMoveColumn?.('region', 'left');
        await fixture.whenStable();

        expect(getHeaderColumnIds(fixture)).toStrictEqual(['region', 'name', 'status', 'throughput']);
      });
    });
  });
});
