/* eslint-disable max-lines -- cohesive integration spec */
import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatGrid } from '../table/table';
import { columns, resizableColumns } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { getHeaderColumnIds, query, queryAll, queryRequired, requireAt } from '../test-helpers/table-dom.helper';
import {
  TableHost,
  TestTableSurface,
  createTableHostFixture,
  getInternalStore,
  getInternalTable
} from '../test-helpers/table-hosts.helper';
import type { NatTableInternals, RecreateHostOptions } from '../test-helpers/table-hosts.helper';

describe('FEATURE: NatGrid', () => {
  let fixture: ComponentFixture<TableHost>;
  let host: TableHost;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();

    ({ fixture, host } = await createTableHostFixture());
  });

  const recreateHost = async (options: RecreateHostOptions = {}): Promise<void> => {
    fixture.destroy();
    ({ fixture, host } = await createTableHostFixture({ enableColumnResizing: true, ...options }));
  };

  describe('GIVEN: a table with resizable columns', () => {
    describe('WHEN: the table renders resize handles', () => {
      it('THEN: it renders resize handles on every column when the surface enables resizing', async () => {
        await recreateHost({ enableColumnResizing: false, columns });
        fixture.detectChanges();

        expect(query(fixture, '.column-resize-handle')).toBeNull();

        await recreateHost({ columns });
        fixture.detectChanges();

        expect(queryAll(fixture, '.column-resize-handle')).toHaveLength(4);
      });
    });

    describe('WHEN: an opted-out column receives Alt+Arrow keyboard resize', () => {
      it('THEN: it renders handles on every column except opt-outs and blocks their keyboard resize', async () => {
        const mixedColumns: ColumnDef<Row, unknown>[] = columns.map((column) =>
          'accessorKey' in column && column.accessorKey === 'region' ? { ...column, enableResizing: false } : column
        );

        await recreateHost({ columns: mixedColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(query(fixture, 'thead th[data-column-id="name"] .column-resize-handle')).not.toBeNull();
        expect(query(fixture, 'thead th[data-column-id="region"] .column-resize-handle')).toBeNull();
        expect(queryAll(fixture, '.column-resize-handle')).toHaveLength(3);

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');
        const sizingEventsBefore = host.columnSizingEvents.length;

        regionHeader.focus();
        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(host.columnSizingEvents).toHaveLength(sizingEventsBefore);
      });
    });

    describe('WHEN: a resizable column is resized from the keyboard', () => {
      it('THEN: it resizes a column from the keyboard, updates width, and emits columnSizingChange', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');

        regionHeader.focus();
        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ region: 148 });

        const regionCell = queryRequired<HTMLElement>(fixture, 'tbody tr:first-child td[data-column-id="region"]');

        expect(regionCell.style.width).toBe('148px');
        expect(regionHeader.style.width).toBe('148px');

        const liveRegion = queryRequired<HTMLElement>(fixture, '[aria-live="polite"]');

        expect(liveRegion.textContent.trim()).toBe('Region column width 148 pixels.');
      });
    });

    describe('WHEN: Alt+ArrowLeft is pressed on a header in LTR', () => {
      it('THEN: it shrinks on first ArrowLeft in LTR without an opposite-direction jump', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');

        regionHeader.focus();

        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ region: 132 });
      });
    });

    describe('WHEN: keyboard resize keys are pressed on a header in RTL', () => {
      it('THEN: it inverts keyboard resize arrows in RTL and clamps to the min bound', async () => {
        await recreateHost({ columns: resizableColumns, direction: 'rtl' });
        fixture.detectChanges();

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');

        regionHeader.focus();

        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ region: 148 });

        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ region: 100 });

        const eventsAtMin = host.columnSizingEvents.length;

        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(host.columnSizingEvents).toHaveLength(eventsAtMin);
      });
    });

    describe('WHEN: the focused header column is resized with Alt+Arrow', () => {
      it('THEN: it resizes the focused header column with Alt+Arrow without focusing the handle', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');

        regionHeader.focus();
        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ region: 148 });

        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ region: 140 });
      });
    });

    describe('WHEN: Alt+Shift+Arrow is pressed on the focused header', () => {
      it('THEN: it does not resize or reorder the focused header on Alt+Shift+Arrow', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');
        const sizingEventsBefore = host.columnSizingEvents.length;
        const orderBefore = getHeaderColumnIds(fixture);

        regionHeader.focus();
        regionHeader.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            altKey: true,
            shiftKey: true,
            bubbles: true
          })
        );
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(getHeaderColumnIds(fixture)).toStrictEqual(orderBefore);
        expect(host.columnSizingEvents).toHaveLength(sizingEventsBefore);
      });
    });

    describe('WHEN: a pointer resize starts on an unsized column', () => {
      it('THEN: it seeds an unsized column from its measured width before the first controlled pointer resize', async () => {
        const unsizedColumns: ColumnDef<Row, unknown>[] = resizableColumns.map((column) =>
          'accessorKey' in column && column.accessorKey === 'region' ? { ...column, size: undefined } : column
        );

        await recreateHost({
          state: { columnSizing: {} },
          columns: unsizedColumns
        });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const internal = getInternalTable(fixture);

        getInternalStore(fixture).measuredHeaderWidths.set({ region: 222 });

        const regionHandle = queryRequired<HTMLElement>(fixture, 'thead th[data-column-id="region"] .column-resize-handle');

        regionHandle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

        const start = internal.table.atoms.columnResizing.get().columnSizingStart.find(([id]) => id === 'region');

        expect(start?.[1]).toBe(222);

        document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      });
    });

    describe('WHEN: a controlled width is set out of range', () => {
      it('THEN: it clamps an out-of-range controlled width so rendered width stays within bounds', async () => {
        const boundedColumns: ColumnDef<Row, unknown>[] = resizableColumns.map((column) =>
          'accessorKey' in column && column.accessorKey === 'region' ? { ...column, maxSize: 200 } : column
        );
        const regionCell = (): HTMLElement => queryRequired<HTMLElement>(fixture, 'tbody tr:first-child td[data-column-id="region"]');

        await recreateHost({
          columns: boundedColumns,
          state: { columnSizing: { region: 9999 } }
        });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(regionCell().style.width).toBe('200px');

        host.state.set({ columnSizing: { region: 1 } });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(regionCell().style.width).toBe('100px');
      });
    });

    describe('WHEN: a column is grown to the viewport edge in fill mode', () => {
      it('THEN: it fits resize to the viewport so the table never grows past the visible region', async () => {
        const wideColumns: ColumnDef<Row, unknown>[] = resizableColumns.map((column) =>
          'accessorKey' in column && column.accessorKey === 'region' ? { ...column, maxSize: 1000 } : column
        );
        const regionHeader = (): HTMLTableCellElement =>
          queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');
        const regionCell = (): HTMLElement => queryRequired<HTMLElement>(fixture, 'tbody tr:first-child td[data-column-id="region"]');

        await recreateHost({
          columns: wideColumns
        });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const store = getInternalStore(fixture);

        store.regionViewportWidth.set(390);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        regionHeader().focus();
        regionHeader().dispatchEvent(new KeyboardEvent('keydown', { key: 'End', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(regionCell().style.width).toBe('174px');
        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ region: 174 });

        const widths = store.resolvedColumnWidths();
        const total = Object.values(widths).reduce((sum, width) => sum + width, 0);

        expect(total).toBe(390);

        expect(widths['status']).toBe(48);
        expect(widths['throughput']).toBe(48);
      });
    });

    describe('WHEN: a column without minSize is shrunk from the keyboard', () => {
      it('THEN: it floors a keyboard shrink at the default minimum for a column without minSize', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const statusHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="status"]');

        statusHeader.focus();
        statusHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ status: 48 });

        const statusColumn = queryAll<HTMLElement>(fixture, '[data-testid="nat-table-col"]')[statusHeader.cellIndex];

        expect(statusColumn.style.width).toBe('48px');
        expect(statusHeader.style.width).toBe('48px');
      });
    });

    describe('WHEN: a keyboard resize starts on a column stretched past its maxSize', () => {
      it('THEN: it clamps the keyboard resize base when fill layout stretches a column past its maxSize', async () => {
        const boundedColumns: ColumnDef<Row, unknown>[] = resizableColumns.map((column) =>
          'accessorKey' in column && column.accessorKey === 'region' ? { ...column, maxSize: 200 } : column
        );

        await recreateHost({ columns: boundedColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const store = getInternalStore(fixture);

        store.measuredHeaderWidths.set({ region: 272 });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');

        const eventsBefore = host.columnSizingEvents.length;

        regionHeader.focus();
        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(host.columnSizingEvents).toHaveLength(eventsBefore);

        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ region: 192 });
      });
    });

    describe('WHEN: a pointer resize drag exceeds the fit budget', () => {
      it('THEN: it clamps the resize guide to the fit budget, not just the column maxSize', async () => {
        const sizedColumns: ColumnDef<Row, unknown>[] = resizableColumns.map((column) =>
          'accessorKey' in column
            ? { ...column, size: 100, minSize: 50, maxSize: column.accessorKey === 'region' ? 1000 : 100 }
            : column
        );

        await recreateHost({ columns: sizedColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const store = getInternalStore(fixture);
        const internal = getInternalTable(fixture) as unknown as {
          readonly table: { readonly atoms: { readonly columnResizing: { get(): { readonly isResizingColumn: string | false } } } };
          columnResizeGuide(): { readonly left: number; readonly offset: number } | null;
        };
        const otherColumnsWidth = (store.visibleColumns().length - 1) * 100;

        store.regionViewportWidth.set(otherColumnsWidth + 250);
        fixture.detectChanges();

        const regionHandle = queryRequired<HTMLElement>(fixture, 'thead th[data-column-id="region"] .column-resize-handle');

        regionHandle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 0 }));
        expect(internal.table.atoms.columnResizing.get().isResizingColumn).toBe('region');
        document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 1000 }));

        expect(internal.columnResizeGuide()?.offset).toBe(150);

        document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 1000 }));
      });
    });

    describe('WHEN: a pointer resize drag moves the column edge', () => {
      it('THEN: it moves the guide with the pointer and removes it on release', async () => {
        let cellRenders = 0;
        const countedColumns = resizableColumns.map((column) => ({
          ...column,
          cell: (): string => {
            cellRenders += 1;

            return 'cell';
          }
        }));

        await recreateHost({ columns: countedColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const store = getInternalStore(fixture);
        const regionHandle = queryRequired<HTMLElement>(fixture, '[data-testid="nat-table-resize-handle-region"]');
        const guide = (): HTMLElement | null => query<HTMLElement>(fixture, '[data-testid="nat-table-resize-guide"]');

        regionHandle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 100 }));
        fixture.detectChanges();
        await fixture.whenStable();

        const visibleColumns = store.visibleColumns();
        const columnRenderStates = store.columnRenderStates();
        const cellRendersBeforeMove = cellRenders;

        expect(cellRendersBeforeMove).toBeGreaterThan(0);

        document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 112 }));
        fixture.detectChanges();
        await fixture.whenStable();

        expect(guide()?.hidden).toBe(false);
        expect(guide()?.style.transform).toBe('translateX(12px)');
        expect(store.visibleColumns()).toBe(visibleColumns);
        expect(store.columnRenderStates()).toBe(columnRenderStates);
        expect(cellRenders).toBe(cellRendersBeforeMove);

        document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 112 }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(guide()).toBeNull();
      });
    });

    describe('WHEN: a fill-flex column is resized from the keyboard', () => {
      it('THEN: it keeps the table filled in fill flex by reflowing the other columns on resize', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const store = getInternalStore(fixture);

        store.regionViewportWidth.set(600);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const widthsBefore = store.resolvedColumnWidths();
        const total = (widths: Record<string, number>): number => Object.values(widths).reduce((sum, width) => sum + width, 0);

        expect(total(widthsBefore)).toBe(600);

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');

        regionHeader.focus();
        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const widthsAfter = store.resolvedColumnWidths();

        expect(widthsAfter['region']).toBe(widthsBefore['region'] + 8);
        expect(total(widthsAfter)).toBe(600);
      });
    });

    describe('WHEN: a pointer resize drag ends', () => {
      it('THEN: it announces the final width once an actual pointer resize drag ends', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const regionHandle = queryRequired<HTMLElement>(fixture, 'thead th[data-column-id="region"] .column-resize-handle');
        const liveRegion = queryRequired<HTMLElement>(fixture, '[aria-live="polite"]');
        const regionCell = queryRequired<HTMLElement>(fixture, 'tbody tr:first-child td[data-column-id="region"]');

        regionHandle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 100 }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(liveRegion.textContent.trim()).toBe('');

        document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 132 }));
        document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 132 }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const announcedWidth = host.columnSizingEvents.at(-1)?.['region'];

        expect(announcedWidth).toBeDefined();
        expect(regionCell.style.width).toBe(`${announcedWidth}px`);
        expect(liveRegion.textContent.trim()).toBe(`Region column width ${announcedWidth} pixels.`);
      });
    });

    describe('WHEN: the resolved text direction changes', () => {
      it('THEN: it forwards the resolved text direction to TanStack column resizing', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();
        await fixture.whenStable();

        expect(getInternalTable(fixture).table.options.columnResizeDirection).toBe('ltr');

        await recreateHost({ columns: resizableColumns, direction: 'rtl' });
        fixture.detectChanges();
        await fixture.whenStable();

        expect(getInternalTable(fixture).table.options.columnResizeDirection).toBe('rtl');
      });
    });

    describe('WHEN: columnSizingMode is "fixed"', () => {
      it('THEN: it uses an authoritative fixed table layout when columnSizingMode is "fixed"', async () => {
        await recreateHost({ columns: resizableColumns, columnSizingMode: 'fixed' });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const table = queryRequired<HTMLElement>(fixture, 'table.data-table');

        expect(table.classList.contains('is-fixed-layout')).toBe(true);

        const cols = Array.from(table.querySelectorAll('colgroup col')) as HTMLElement[];
        const headers = queryAll(fixture, 'thead th[data-column-id]');

        expect(cols).toHaveLength(headers.length);

        const colWidths = cols.map((col) => Number.parseInt(col.style.width, 10));

        expect(colWidths.every((width) => width > 0)).toBe(true);

        const total = colWidths.reduce((sum, width) => sum + width, 0);

        expect(Number.parseInt(table.style.width, 10)).toBe(total);
      });
    });

    describe('WHEN: a fixed-mode column is grown past the viewport', () => {
      it('THEN: it lets a fixed-mode resize grow past the viewport instead of capping at the fit budget', async () => {
        const wideColumns: ColumnDef<Row, unknown>[] = resizableColumns.map((column) =>
          'accessorKey' in column && column.accessorKey === 'region' ? { ...column, maxSize: 1000 } : column
        );

        await recreateHost({ columns: wideColumns, columnSizingMode: 'fixed' });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const store = getInternalStore(fixture);

        store.regionViewportWidth.set(390);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');

        regionHeader.focus();
        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const emittedWidth = host.columnSizingEvents.at(-1)?.['region'];

        expect(emittedWidth).toBe(1000);

        if (emittedWidth === undefined) {
          throw new Error('Expected an emitted width.');
        }

        expect(emittedWidth).toBeGreaterThan(174);
      });
    });

    describe('WHEN: a column width is reset in fixed mode after a stale measured width', () => {
      it('THEN: it resets a column width in fixed mode even after a stale measured width was recorded', async () => {
        await recreateHost({ columns: resizableColumns, columnSizingMode: 'fixed' });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const store = getInternalStore(fixture);

        store.measuredHeaderWidths.set({ region: 300 });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const widths = store.resolvedColumnWidths();

        expect(widths['region']).toBe(140);
        expect(widths['region']).not.toBe(300);
      });
    });

    describe('WHEN: a keyboard shrink reaches the minimum bound', () => {
      it('THEN: it announces the minimum bound on a keyboard shrink at the min without emitting a sizing change', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');
        const liveRegion = queryRequired<HTMLElement>(fixture, '[aria-live="polite"]');

        regionHeader.focus();
        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ region: 100 });

        const eventsAtMin = host.columnSizingEvents.length;

        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        await new Promise<void>((resolve) => setTimeout(resolve, 150));
        await fixture.whenStable();
        fixture.detectChanges();

        expect(host.columnSizingEvents).toHaveLength(eventsAtMin);
        expect(liveRegion.textContent.trim()).toBe('Region column width 100 pixels (minimum).');
      });
    });

    describe('WHEN: a keyboard grow reaches the maximum bound', () => {
      it('THEN: it announces the maximum bound on a keyboard grow at the max without emitting a sizing change', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const store = getInternalStore(fixture);

        store.regionViewportWidth.set(390);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const regionHeader = queryRequired<HTMLTableCellElement>(fixture, 'thead th[data-column-id="region"]');
        const liveRegion = queryRequired<HTMLElement>(fixture, '[aria-live="polite"]');

        regionHeader.focus();
        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(host.columnSizingEvents.at(-1)).toStrictEqual({ region: 174 });

        const eventsAtMax = host.columnSizingEvents.length;

        regionHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        await new Promise<void>((resolve) => setTimeout(resolve, 150));
        await fixture.whenStable();
        fixture.detectChanges();

        expect(host.columnSizingEvents).toHaveLength(eventsAtMax);
        expect(liveRegion.textContent.trim()).toBe('Region column width 174 pixels (maximum).');
      });
    });

    describe('WHEN: a fill-flex column with a small maxSize is distributed surplus width', () => {
      it('THEN: it caps a fill-flex column at its maxSize and never renders it wider', async () => {
        const cappedColumns: ColumnDef<Row, unknown>[] = resizableColumns.map((column) =>
          'accessorKey' in column && column.accessorKey === 'status' ? { ...column, maxSize: 90 } : column
        );

        await recreateHost({ columns: cappedColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const store = getInternalStore(fixture);

        store.regionViewportWidth.set(900);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(store.resolvedColumnWidths()['status']).toBe(90);
      });
    });

    describe('WHEN: fill-flex surplus is distributed across columns', () => {
      it('THEN: it distributes the fill-flex surplus so the widths sum to the region exactly', async () => {
        await recreateHost({ columns: resizableColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const store = getInternalStore(fixture);

        store.regionViewportWidth.set(917);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(store.visibleColumns()).toHaveLength(4);
        const widths = store.resolvedColumnWidths();
        const total = Object.values(widths).reduce((sum, width) => sum + width, 0);

        expect(total).toBe(917);
      });
    });

    describe('WHEN: a pointer resize drag overshoots the column bounds', () => {
      it('THEN: it clamps the resize guide to the column bounds instead of overshooting the cursor', async () => {
        const boundedColumns: ColumnDef<Row, unknown>[] = resizableColumns.map((column) =>
          'accessorKey' in column && column.accessorKey === 'region' ? { ...column, maxSize: 200 } : column
        );

        await recreateHost({ columns: boundedColumns });
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const internal = getInternalTable(fixture) as NatTableInternals & {
          columnResizeGuide(): { readonly left: number; readonly offset: number } | null;
        };
        const regionHandle = queryRequired<HTMLElement>(fixture, 'thead th[data-column-id="region"] .column-resize-handle');

        regionHandle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 0 }));
        expect(internal.table.atoms.columnResizing.get().isResizingColumn).toBe('region');
        document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 1000 }));
        expect(internal.table.atoms.columnResizing.get().deltaOffset).toBe(1000);

        const guide = internal.columnResizeGuide();

        expect(guide).not.toBeNull();
        expect(guide?.offset).toBe(60);

        document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 1000 }));
      });
    });
  });

  describe('GIVEN: columns sized from definitions and metadata', () => {
    describe('WHEN: the table is rendered', () => {
      it('THEN: it renders TanStack size hints and uses them for initial pin offsets', () => {
        host.state.set({
          columnPinning: {
            start: ['name', 'region'],
            end: []
          }
        });
        fixture.detectChanges();

        const headers = queryAll<HTMLElement>(fixture, 'thead th');
        const bodyCells = queryAll<HTMLElement>(fixture, 'tbody tr:first-child th, tbody tr:first-child td');
        const firstHeader = requireAt(headers, 0);
        const secondHeader = requireAt(headers, 1);
        const firstBodyCell = requireAt(bodyCells, 0);
        const secondBodyCell = requireAt(bodyCells, 1);

        expect(query(fixture, 'colgroup')).toBeNull();
        expect(firstHeader.style.width).toBe('');
        expect(firstHeader.style.minWidth).toBe('');
        expect(firstHeader.style.maxWidth).toBe('');
        expect(secondHeader.style.width).toBe('');
        expect(secondHeader.style.minWidth).toBe('');
        expect(secondHeader.style.maxWidth).toBe('');
        expect(firstBodyCell.style.width).toBe('180px');
        expect(firstBodyCell.style.minWidth).toBe('120px');
        expect(firstHeader.style.insetInlineStart).toBe('0px');
        expect(secondHeader.style.insetInlineStart).toBe('180px');
        expect(secondBodyCell.style.insetInlineStart).toBe('180px');
        expect(firstHeader.dataset['columnId']).toBe('name');
      });
    });

    describe('WHEN: a column declares header sizing metadata', () => {
      it('THEN: it applies optional header sizing from column meta without affecting body cells', async () => {
        @Component({
          selector: 'test-header-sizing-host',
          imports: [NatGrid, TestTableSurface],
          template: `
            <nat-table-surface>
              <nat-grid [columns]="columns" [data]="rows()" accessibleName="Operations table" />
            </nat-table-surface>
          `
        })
        class HeaderSizingHost {
          protected readonly rows = signal<Row[]>([
            {
              id: 'svc-header',
              name: 'Service',
              region: 'eu-central-1',
              status: 'Healthy',
              throughput: 1000
            }
          ]);

          protected readonly columns: ColumnDef<Row, unknown>[] = [
            {
              accessorKey: 'name',
              header: 'Service',
              size: 96,
              minSize: 80,
              meta: {
                label: 'Service',
                rowHeader: true,
                headerSize: 140,
                headerMinSize: 120
              },
              cell: (info) => info.getValue<string>()
            }
          ];
        }

        const headerFixture = TestBed.createComponent(HeaderSizingHost);

        await headerFixture.whenStable();
        headerFixture.detectChanges();

        const header = queryRequired<HTMLElement>(headerFixture, 'thead th[data-column-id="name"]');
        const bodyCell = queryRequired<HTMLElement>(headerFixture, 'tbody th[data-column-id="name"]');

        expect(header.style.width).toBe('140px');
        expect(header.style.minWidth).toBe('120px');
        expect(header.style.maxWidth).toBe('140px');
        expect(header.classList.contains('is-width-constrained')).toBe(true);
        expect(bodyCell.style.width).toBe('96px');
        expect(bodyCell.style.minWidth).toBe('80px');
        expect(bodyCell.style.maxWidth).toBe('96px');
      });
    });

    describe('WHEN: columns declare fixed, maximum, and intrinsic sizing', () => {
      it('THEN: it applies fixed, maximum, and intrinsic column sizing from TanStack column definitions', async () => {
        @Component({
          selector: 'test-column-width-host',
          imports: [NatGrid, TestTableSurface],
          template: `
            <nat-table-surface [initialState]="initialState">
              <nat-grid [columns]="columns" [data]="rows()" accessibleName="Operations table" />
            </nat-table-surface>
          `
        })
        class ColumnWidthHost {
          protected readonly rows = signal<Row[]>([
            {
              id: 'svc-width',
              name: 'Very long service name that should be truncated',
              region: 'eu-central-1 with extra routing detail',
              status: 'Healthy',
              throughput: 1000
            }
          ]);

          protected readonly initialState: Partial<NatTableUserState> = {
            columnPinning: {
              start: ['name', 'region', 'status'],
              end: []
            }
          };

          protected readonly columns: ColumnDef<Row, unknown>[] = [
            {
              accessorKey: 'name',
              header: 'Service',
              size: 96,
              minSize: 80,
              enablePinning: true,
              meta: { label: 'Service', rowHeader: true },
              cell: (info) => info.getValue<string>()
            },
            {
              accessorKey: 'region',
              header: 'Region',
              maxSize: 192,
              enablePinning: true,
              meta: { label: 'Region' },
              cell: (info) => info.getValue<string>()
            },
            {
              accessorKey: 'status',
              header: 'Status',
              enablePinning: true,
              meta: { label: 'Status' },
              cell: (info) => info.getValue<string>()
            }
          ];
        }

        const widthFixture = TestBed.createComponent(ColumnWidthHost);

        await widthFixture.whenStable();
        widthFixture.detectChanges();

        const fixedHeader = queryRequired<HTMLElement>(widthFixture, 'thead th[data-column-id="name"]');
        const cappedHeader = queryRequired<HTMLElement>(widthFixture, 'thead th[data-column-id="region"]');
        const fixedCell = queryRequired<HTMLElement>(widthFixture, 'tbody th[data-column-id="name"]');
        const cappedCell = queryRequired<HTMLElement>(widthFixture, 'tbody td[data-column-id="region"]');
        const intrinsicHeader = queryRequired<HTMLElement>(widthFixture, 'thead th[data-column-id="status"]');
        const intrinsicCell = queryRequired<HTMLElement>(widthFixture, 'tbody td[data-column-id="status"]');

        expect(fixedHeader.style.width).toBe('');
        expect(fixedHeader.style.minWidth).toBe('');
        expect(fixedHeader.style.maxWidth).toBe('');
        expect(fixedHeader.classList.contains('is-width-constrained')).toBe(false);
        expect(cappedHeader.style.insetInlineStart).toBe('96px');
        expect(fixedCell.style.width).toBe('96px');
        expect(fixedCell.style.minWidth).toBe('80px');
        expect(fixedCell.style.maxWidth).toBe('96px');
        expect(fixedCell.classList.contains('is-width-constrained')).toBe(true);
        expect(fixedCell.querySelector('.data-cell-content')).toBeTruthy();
        expect(cappedHeader.style.width).toBe('');
        expect(cappedHeader.style.minWidth).toBe('');
        expect(cappedHeader.style.maxWidth).toBe('');
        expect(cappedHeader.classList.contains('is-width-constrained')).toBe(false);
        expect(cappedCell.style.maxWidth).toBe('192px');
        expect(cappedCell.classList.contains('is-width-constrained')).toBe(true);
        expect(intrinsicHeader.style.width).toBe('');
        expect(intrinsicHeader.style.minWidth).toBe('');
        expect(intrinsicHeader.style.maxWidth).toBe('');
        expect(intrinsicCell.classList.contains('is-width-constrained')).toBe(false);
      });
    });

    describe('WHEN: columns declare cell height metadata', () => {
      it('THEN: it clamps body cell content to two lines by default and applies column cell height metadata', async () => {
        @Component({
          selector: 'test-cell-height-host',
          imports: [NatGrid, TestTableSurface],
          template: `
            <nat-table-surface>
              <nat-grid [columns]="columns" [data]="rows()" accessibleName="Operations table" />
            </nat-table-surface>
          `
        })
        class CellHeightHost {
          protected readonly rows = signal<Row[]>([
            {
              id: 'svc-cell-height',
              name: 'Very long service name that should wrap onto multiple visible lines',
              region: 'eu-central-1 with additional routing detail',
              status: 'Healthy',
              throughput: 1000
            }
          ]);

          protected readonly columns: ColumnDef<Row, unknown>[] = [
            {
              accessorKey: 'name',
              header: 'Service',
              meta: {
                label: 'Service',
                rowHeader: true,
                cellHeight: 72,
                cellMaxLines: 3
              },
              cell: (info) => info.getValue<string>()
            },
            {
              accessorKey: 'region',
              header: 'Region',
              meta: {
                label: 'Region',
                cellMaxLines: Infinity
              },
              cell: (info) => info.getValue<string>()
            },
            {
              accessorKey: 'status',
              header: 'Status',
              meta: { label: 'Status' },
              cell: (info) => info.getValue<string>()
            },
            {
              accessorKey: 'throughput',
              header: 'Throughput',
              meta: {
                label: 'Throughput',
                cellMaxLines: 0
              },
              cell: (info) => `${info.getValue<number>()} req/s`
            }
          ];
        }

        const cellHeightFixture = TestBed.createComponent(CellHeightHost);

        await cellHeightFixture.whenStable();
        cellHeightFixture.detectChanges();

        const serviceCell = queryRequired<HTMLElement>(cellHeightFixture, 'tbody th[data-column-id="name"]');
        const regionCell = queryRequired<HTMLElement>(cellHeightFixture, 'tbody td[data-column-id="region"]');
        const statusCell = queryRequired<HTMLElement>(cellHeightFixture, 'tbody td[data-column-id="status"]');
        const throughputCell = queryRequired<HTMLElement>(cellHeightFixture, 'tbody td[data-column-id="throughput"]');

        expect(serviceCell.style.height).toBe('72px');
        expect(serviceCell.style.getPropertyValue('--nat-table-cell-max-lines')).toBe('3');
        expect(serviceCell.classList.contains('is-cell-clamped')).toBe(true);
        expect(regionCell.style.getPropertyValue('--nat-table-cell-max-lines')).toBe('');
        expect(regionCell.classList.contains('is-cell-clamped')).toBe(false);
        expect(getComputedStyle(statusCell).getPropertyValue('--nat-table-cell-max-lines')).toBe('2');
        expect(statusCell.classList.contains('is-cell-clamped')).toBe(true);
        expect(getComputedStyle(throughputCell).getPropertyValue('--nat-table-cell-max-lines')).toBe('2');
        expect(throughputCell.classList.contains('is-cell-clamped')).toBe(true);
      });
    });
  });
});
