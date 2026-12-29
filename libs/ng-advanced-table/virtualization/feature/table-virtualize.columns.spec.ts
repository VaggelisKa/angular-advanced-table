import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import {
  COLUMN_COUNT,
  TABLE_WIDTH,
  VIEW_WIDTH,
  WidePage,
  buildColumns,
  buildWideRows,
  drawnIn,
  focusedPlace,
  gapsIn,
  layout,
  mockLayout,
  range
} from '../test-helpers/wide-grid.helper';

describe('FEATURE: only the visible columns of a virtual grid are drawn', () => {
  beforeEach(() => {
    mockLayout();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('GIVEN: forty columns of which eight fit in the view', () => {
    describe('WHEN: the grid opens', () => {
      it('THEN: rows hold the columns in and near the view, and one gap for the rest', async () => {
        const page = await WidePage.open();

        expect(drawnIn(page.row())).toStrictEqual([...range(0, 11), 39]);
        expect(gapsIn(page.row())).toStrictEqual([27]);
        expect(page.row().cells).toHaveLength(14);
      });

      it('THEN: the header stays complete and the table tells its real size', async () => {
        const page = await WidePage.open();

        const table = queryRequired(page.fixture, 'table');

        expect(queryAll(page.fixture, 'thead [data-testid^="nat-table-header-"]')).toHaveLength(COLUMN_COUNT);
        expect(queryAll(page.fixture, '[data-testid="nat-table-col"]')).toHaveLength(COLUMN_COUNT);
        expect(table.getAttribute('aria-colcount')).toBe('40');
        expect(page.cell(11).getAttribute('aria-colindex')).toBe('12');
      });

      it('THEN: a gap is hidden from screen readers and takes no focus', async () => {
        const page = await WidePage.open();

        const gap = queryRequired(page.fixture, '[data-testid="nat-table-column-gap"]');

        expect(gap.getAttribute('aria-hidden')).toBe('true');
        expect(gap.hasAttribute('tabindex')).toBe(false);
        expect(gap.textContent).toBe('');
      });
    });

    describe('WHEN: the reader scrolls sideways', () => {
      it('THEN: the drawn columns follow in every row, and the first two stay for the keyboard', async () => {
        const page = await WidePage.open();

        await page.scrollSideways(2000);

        for (const element of queryAll<HTMLTableRowElement>(page.fixture, '[data-testid="nat-table-row"]')) {
          expect(drawnIn(element)).toStrictEqual([0, 1, ...range(16, 31), 39]);
          expect(gapsIn(element)).toStrictEqual([14, 7]);
        }

        expect(page.cell(20).textContent.trim()).toBe('r0:20');
        expect(page.cell(20).getAttribute('aria-colindex')).toBe('21');
      });

      it('THEN: a short distance draws nothing', async () => {
        const page = await WidePage.open();

        await page.scrollSideways(2000);

        const before = [...page.row().cells];

        await page.scrollSideways(2150);

        expect([...page.row().cells].every((cell, index) => cell === before[index])).toBe(true);
      });

      it('THEN: cells that stay in the window keep their elements', async () => {
        const page = await WidePage.open();

        await page.scrollSideways(2000);

        const kept = page.cell(25);

        await page.scrollSideways(2500);

        expect(page.cell(25)).toBe(kept);
        expect(drawnIn(page.row())).toStrictEqual([0, 1, ...range(21, 36), 39]);
      });

      it('THEN: the last columns need no gap behind them', async () => {
        const page = await WidePage.open();

        await page.scrollSideways(TABLE_WIDTH - VIEW_WIDTH);

        expect(drawnIn(page.row())).toStrictEqual([0, 1, ...range(28, 39)]);
        expect(gapsIn(page.row())).toStrictEqual([26]);
      });
    });

    describe('WHEN: a column has an id that looks like the one of a gap', () => {
      it('THEN: its cell is drawn when the reader gets there', async () => {
        const page = await WidePage.open(({ columns }) => {
          columns.update((all) => all.map((column, index) => (index === 20 ? { ...column, id: 'gap:c12' } : column)));
        });

        await page.scrollSideways(2000);

        const cell = [...page.row().cells].find(({ dataset }) => dataset['columnId'] === 'gap:c12');

        expect(cell?.textContent.trim()).toBe('r0:20');
        expect(gapsIn(page.row())).toStrictEqual([14, 7]);
      });
    });

    describe('WHEN: the page and the grid run from right to left', () => {
      it('THEN: the drawn columns follow the scroll position there too', async () => {
        Object.assign(layout, { isPageRightToLeft: true, isGridRightToLeft: true });

        const page = await WidePage.open(({ service }) => {
          service.configure({ direction: 'rtl' });
        });

        expect(drawnIn(page.row())).toStrictEqual([...range(0, 11), 39]);

        await page.scrollSideways(-2000);

        expect(drawnIn(page.row())).toStrictEqual([0, 1, ...range(16, 31), 39]);
      });
    });

    describe('WHEN: only the grid is turned around', () => {
      it('THEN: it draws the columns at its other end, without a scroll event', async () => {
        const page = await WidePage.open();

        layout.isGridRightToLeft = true;
        page.host.service.configure({ direction: 'rtl' });
        await page.nextFrame();

        expect(drawnIn(page.row())).toStrictEqual([0, 1, ...range(28, 39)]);

        await page.scrollSideways(1200);

        expect(drawnIn(page.row())).toStrictEqual([0, 1, ...range(16, 31), 39]);
      });
    });

    describe('WHEN: the page is turned around and the grid is not', () => {
      it('THEN: it draws the columns that are in the view now, without a scroll event', async () => {
        const page = await WidePage.open();

        await page.turnPage(true);

        expect(drawnIn(page.row())).toStrictEqual([0, 1, ...range(28, 39)]);

        await page.turnPage(false);

        expect(drawnIn(page.row())).toStrictEqual([...range(0, 11), 39]);
      });

      it('THEN: it stops watching once it is gone', async () => {
        const page = await WidePage.open();
        const disconnect = vi.spyOn(IntersectionObserver.prototype, 'disconnect');

        page.fixture.destroy();

        expect(disconnect).toHaveBeenCalledTimes(1);
      });
    });

    describe('WHEN: it is shown smaller, as while a dialog opens', () => {
      it('THEN: the scroll position still leads to the same columns', async () => {
        const page = await WidePage.open();
        const measured = vi.mocked(Element.prototype.getBoundingClientRect).getMockImplementation();

        vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
          const rect = measured?.call(this) ?? new DOMRect();

          return new DOMRect(rect.x / 2, rect.y / 2, rect.width / 2, rect.height / 2);
        });
        await page.scrollSideways(2000);

        expect(drawnIn(page.row())).toStrictEqual([0, 1, ...range(16, 31), 39]);
      });
    });

    describe('WHEN: columns are pinned', () => {
      it('THEN: they stay in every row, and the view between them decides about the others', async () => {
        const page = await WidePage.open();

        page.host.grid().table.setColumnPinning({ start: ['c5'], end: ['c30'] });
        await page.scrollSideways(2000);

        const drawn = drawnIn(page.row());

        expect(drawn[0]).toBe(5);
        expect(drawn.at(-1)).toBe(30);
        expect(drawn.length).toBeLessThan(20);
      });
    });

    describe('WHEN: a column names its rows', () => {
      it('THEN: it stays in every row', async () => {
        const page = await WidePage.open(({ columns }) => {
          columns.update((all) => all.map((column, index) => (index === 3 ? { ...column, meta: { rowHeader: true } } : column)));
        });

        await page.scrollSideways(2000);

        expect(drawnIn(page.row())).toStrictEqual([0, 1, 3, ...range(16, 31), 39]);
        expect(page.cell(3).getAttribute('role')).toBe('rowheader');
      });
    });

    describe('WHEN: the view gets wider', () => {
      it('THEN: more columns are drawn', async () => {
        const page = await WidePage.open();

        await page.resize(1600);

        expect(drawnIn(page.row())).toStrictEqual([...range(0, 19), 39]);
      });
    });

    describe('WHEN: it is hidden for a while', () => {
      it('THEN: it keeps the columns it has', async () => {
        const page = await WidePage.open();

        await page.scrollSideways(2000);
        page.region.scrollLeft = 0;
        await page.resize(0);

        expect(drawnIn(page.row())).toStrictEqual([0, 1, ...range(16, 31), 39]);
      });
    });

    describe('WHEN: most columns go away', () => {
      it('THEN: the rest is drawn without a gap, and the table no longer tells a size', async () => {
        const page = await WidePage.open();

        page.host.columns.set(buildColumns(12));
        await page.nextFrame();

        expect(drawnIn(page.row())).toStrictEqual(range(0, 11));
        expect(gapsIn(page.row())).toStrictEqual([]);
        expect(queryRequired(page.fixture, 'table').hasAttribute('aria-colcount')).toBe(false);
      });
    });
  });

  describe('GIVEN: a grid without a layout', () => {
    describe('WHEN: it is rendered', () => {
      it('THEN: it draws every column', async () => {
        layout.width = 0;
        const page = await WidePage.open();

        expect(drawnIn(page.row())).toStrictEqual(range(0, 39));
        expect(gapsIn(page.row())).toStrictEqual([]);
      });
    });
  });

  describe('GIVEN: rows that are not loaded yet', () => {
    describe('WHEN: they are shown', () => {
      it('THEN: they hold the same columns and gaps as loaded rows', async () => {
        const page = await WidePage.open(({ rows, remoteRowCount }) => {
          rows.set(buildWideRows(2));
          remoteRowCount.set(100);
        });

        await page.scrollSideways(2000);

        const [placeholder] = queryAll<HTMLTableRowElement>(page.fixture, '[data-testid="nat-table-row-placeholder"]');

        expect(drawnIn(placeholder)).toStrictEqual([0, 1, ...range(16, 31), 39]);
        expect(gapsIn(placeholder)).toStrictEqual([14, 7]);
        expect(placeholder.cells[3].getAttribute('aria-colindex')).toBe('17');
      });
    });
  });

  describe('GIVEN: rows in groups', () => {
    describe('WHEN: group headers have a cell per column', () => {
      it('THEN: they keep all of them', async () => {
        const page = await WidePage.open(({ subHeaderColumn, subHeaderLayout }) => {
          subHeaderColumn.set('c1');
          subHeaderLayout.set('cells');
        });

        await page.scrollSideways(2000);

        const header = queryRequired<HTMLTableRowElement>(page.fixture, '[data-testid="nat-table-sub-header-row"]');

        expect(drawnIn(header)).toStrictEqual(range(0, 39));
        expect(drawnIn(page.row())).toStrictEqual([0, 1, ...range(16, 31), 39]);
      });

      it('THEN: the down arrow leads from one of their cells into the same column', async () => {
        const page = await WidePage.open(({ subHeaderColumn, subHeaderLayout }) => {
          subHeaderColumn.set('c1');
          subHeaderLayout.set('cells');
        });

        const header = queryRequired<HTMLTableRowElement>(page.fixture, '[data-testid="nat-table-sub-header-row"]');

        header.cells[30].focus();
        await page.press('ArrowDown');

        expect(focusedPlace()).toStrictEqual(['0', 'c30']);
      });
    });
  });
});
