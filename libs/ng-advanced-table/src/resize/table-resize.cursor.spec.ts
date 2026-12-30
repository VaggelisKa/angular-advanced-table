import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { resizableColumns } from '../test-helpers/table-data.helper';
import { mockClientRect, queryAll, queryRequired, requireAt } from '../test-helpers/table-dom.helper';
import { TableHost, createTableHostFixture } from '../test-helpers/table-hosts.helper';

const ROW_HEIGHT = 40;

describe('FEATURE: Cursor while a column is resized', () => {
  let fixture: ComponentFixture<TableHost>;

  const rows = (): HTMLElement[] => queryAll<HTMLElement>(fixture, '[data-testid="nat-table-row"]');
  const withCursor = (): string[] =>
    queryAll<HTMLElement>(fixture, '[data-resize-cursor]').map((row) => row.dataset['rowId'] ?? 'header');
  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
  };

  /** Puts the row with `firstVisible` at the top of the region, with the others `rowDistance` apart. */
  const scrollTo = (firstVisible: number, rowDistance = window.innerHeight): void => {
    mockClientRect(queryRequired(fixture, '[data-testid="nat-table-header-region"]'), { top: 0, height: ROW_HEIGHT });

    for (const [index, row] of rows().entries()) {
      mockClientRect(row.firstElementChild as HTMLElement, { top: (index - firstVisible) * rowDistance, height: ROW_HEIGHT });
    }
  };
  const setRegionHeight = (height: number): void => {
    mockClientRect(queryRequired(fixture, '[data-testid="nat-table-region"]'), { top: 0, height });
  };

  const press = async (): Promise<void> => {
    queryRequired(fixture, '[data-testid="nat-table-resize-handle-region"]').dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, clientX: 100 })
    );
    await settle();
  };

  const release = async (): Promise<void> => {
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 100 }));
    await settle();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();

    ({ fixture } = await createTableHostFixture({ enableColumnResizing: true, columns: resizableColumns, getRowId: ({ id }) => id }));
    await settle();
    setRegionHeight(window.innerHeight * 10);
  });

  describe('GIVEN: a table with rows out of view', () => {
    describe('WHEN: a resize starts and ends', () => {
      it('THEN: the sticky header and the rows in view have the cursor until it ends', async () => {
        const second = requireAt(rows(), 1);

        scrollTo(1);
        expect(withCursor()).toStrictEqual([]);

        await press();

        expect(withCursor()).toStrictEqual(['header', second.dataset['rowId']]);

        await release();

        expect(withCursor()).toStrictEqual([]);
      });
    });

    describe('WHEN: the region scrolls during a resize', () => {
      it('THEN: the rows that come into view get the cursor too', async () => {
        const ids = rows().map((row) => row.dataset['rowId']);

        scrollTo(0);
        await press();

        expect(withCursor()).toStrictEqual(['header', ids[0]]);

        scrollTo(1);
        queryRequired(fixture, '[data-testid="nat-table-region"]').dispatchEvent(new Event('scroll'));

        expect(withCursor()).toStrictEqual(['header', ids[0], ids[1]]);

        await release();

        expect(withCursor()).toStrictEqual([]);
      });
    });

    describe('WHEN: the pointer reaches a row that came into view without scrolling', () => {
      it('THEN: the row gets the cursor', async () => {
        const second = requireAt(rows(), 1);

        scrollTo(0);
        await press();
        scrollTo(1);
        requireAt([...second.children], 0).dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));

        expect(withCursor()).toContain(second.dataset['rowId']);

        await release();
      });
    });
  });

  describe('GIVEN: a region that is shorter than the window', () => {
    describe('WHEN: a resize starts', () => {
      it('THEN: the rows that the region hides do not get the cursor', async () => {
        const second = requireAt(rows(), 1);
        const regionHeight = window.innerHeight / 4;

        setRegionHeight(regionHeight);
        scrollTo(1, regionHeight);
        await press();

        expect(withCursor()).toStrictEqual(['header', second.dataset['rowId']]);

        await release();
      });
    });
  });

  describe('GIVEN: a browser that starts to select text at the resize handle, as Safari does', () => {
    describe('WHEN: the handle is pressed', () => {
      it('THEN: no selection starts, so the drag does not select the rows', () => {
        const event = new Event('selectstart', { bubbles: true, cancelable: true });

        queryRequired(fixture, '[data-testid="nat-table-resize-handle-region"]').dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
      });
    });
  });
});
