import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { getHeaderColumnIds, mockClientRect, queryRequired } from '../test-helpers/table-dom.helper';
import { TableHost, createTableHostFixture, getInternalTable } from '../test-helpers/table-hosts.helper';

describe('FEATURE: NatGrid scrolling to a reordered column', () => {
  let fixture: ComponentFixture<TableHost>;

  const header = (id: string): HTMLElement => queryRequired(fixture, `[data-testid="nat-table-header-${id}"]`);

  const press = async (id: string, key: 'ArrowLeft' | 'ArrowRight'): Promise<void> => {
    header(id).dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
    ({ fixture } = await createTableHostFixture({
      enableReordering: true,
      initialState: { columnPinning: { start: ['name'], end: [] } }
    }));
    await fixture.whenStable();
  });

  describe('GIVEN: a focused header next to a pinned column', () => {
    // Focus comes before the geometry: focusing a hidden cell centers it, and
    // these tests are about the scroll that follows the move.
    describe('WHEN: the keyboard moves it right, past the viewport edge', () => {
      it('THEN: it scrolls the header into view', async () => {
        const region = queryRequired(fixture, '[data-testid="nat-table-region"]');

        header('region').focus();
        mockClientRect(region, { left: 0, width: 300 });
        mockClientRect(header('region'), { left: 280, width: 140 });
        region.scrollLeft = 10;
        await press('region', 'ArrowRight');

        expect(getHeaderColumnIds(fixture)).toStrictEqual(['name', 'status', 'region', 'throughput']);
        expect(region.scrollLeft).toBe(130);
      });
    });

    describe('WHEN: the keyboard moves it left, behind the pinned column', () => {
      it('THEN: it scrolls the header out from under that column and keeps focus', async () => {
        const region = queryRequired(fixture, '[data-testid="nat-table-region"]');
        const status = header('status');

        status.focus();
        mockClientRect(region, { left: 0, width: 300 });
        mockClientRect(header('name'), { left: 0, width: 100 });
        mockClientRect(status, { left: 20, width: 100 });
        region.scrollLeft = 200;
        await press('status', 'ArrowLeft');

        expect(getHeaderColumnIds(fixture)).toStrictEqual(['name', 'status', 'region', 'throughput']);
        expect(document.activeElement).toBe(status);
        expect(region.scrollLeft).toBe(120);
      });
    });
  });

  describe('GIVEN: a custom header control that moves a column through the table meta', () => {
    const move = async (id: string, direction: 'left' | 'right'): Promise<void> => {
      getInternalTable(fixture).table.options.meta?.natTableMoveColumn?.(id, direction);
      await fixture.whenStable();
    };

    const showPastTheEdge = (id: string): HTMLElement => {
      const region = queryRequired(fixture, '[data-testid="nat-table-region"]');

      mockClientRect(region, { left: 0, width: 300 });
      mockClientRect(header(id), { left: 280, width: 140 });
      region.scrollLeft = 10;

      return region;
    };

    describe('WHEN: it moves a header past the viewport edge', () => {
      it('THEN: it scrolls the header into view', async () => {
        const region = showPastTheEdge('region');

        await move('region', 'right');

        expect(getHeaderColumnIds(fixture)).toStrictEqual(['name', 'status', 'region', 'throughput']);
        expect(region.scrollLeft).toBe(130);
      });
    });

    describe('WHEN: the column has no room to move that way', () => {
      it('THEN: it does not scroll', async () => {
        const region = showPastTheEdge('throughput');

        await move('throughput', 'right');

        expect(getHeaderColumnIds(fixture)).toStrictEqual(['name', 'region', 'status', 'throughput']);
        expect(region.scrollLeft).toBe(10);
      });
    });
  });
});
