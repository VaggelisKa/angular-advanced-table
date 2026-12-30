import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { InnerGrid, TwoButtons } from '../test-helpers/cell-content.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';
import {
  WidePage,
  buildColumn,
  buildWideRows,
  drawnIn,
  focusedPlace,
  mockLayout,
  range,
  sendKey
} from '../test-helpers/wide-grid.helper';

describe('FEATURE: keys and focus in a virtual grid that draws only the visible columns', () => {
  beforeEach(() => {
    mockLayout();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('GIVEN: a reader with focus in a cell', () => {
    describe('WHEN: they scroll its column out of the view', () => {
      it('THEN: the cell keeps its element and focus, and its neighbors stay for the next key', async () => {
        const page = await WidePage.open();

        const active = page.cell(5);

        active.focus();
        await page.scrollSideways(3000);

        expect(document.activeElement).toBe(active);
        expect(drawnIn(page.row())).toStrictEqual([0, 4, 5, 6, ...range(26, 39)]);
      });

      it('THEN: an arrow key continues from there', async () => {
        const page = await WidePage.open();

        page.cell(5).focus();
        await page.scrollSideways(3000);
        await page.press('ArrowRight');

        expect(focusedPlace()).toStrictEqual(['0', 'c6']);

        await page.press('ArrowDown');

        expect(focusedPlace()).toStrictEqual(['1', 'c6']);
      });

      it('THEN: a grid inside the cell keeps focus as well', async () => {
        const page = await WidePage.open(({ columns, rows }) => {
          rows.set(buildWideRows(2));
          columns.update((all) => all.map((column, index) => (index === 5 ? buildColumn(index, InnerGrid) : column)));
        });

        const inner = page.cell(5).querySelector<HTMLElement>('[data-testid="nat-table-cell-inner"]');

        inner?.focus();
        await page.scrollSideways(3000);

        expect(inner?.isConnected).toBe(true);
        expect(document.activeElement).toBe(inner);
      });
    });

    describe('WHEN: they press End', () => {
      it('THEN: focus goes to the last column', async () => {
        const page = await WidePage.open();

        page.cell(2).focus();
        await page.press('End');

        expect(focusedPlace()).toStrictEqual(['0', 'c39']);
      });

      it('THEN: it does so from any control in a cell', async () => {
        const page = await WidePage.open(({ columns }) => {
          columns.update((all) => all.map((column, index) => (index === 2 ? buildColumn(index, TwoButtons) : column)));
        });

        page.cell(2).querySelector<HTMLElement>('[data-testid="second"]')?.focus();
        await page.press('End');

        expect(focusedPlace()).toStrictEqual(['0', 'c39']);
      });

      it('THEN: it does so from a cell that is out of the view', async () => {
        const page = await WidePage.open();

        page.cell(2).focus();
        await page.scrollSideways(1800);
        await page.press('End');

        expect(focusedPlace()).toStrictEqual(['0', 'c39']);

        await page.press('Home');

        expect(focusedPlace()).toStrictEqual(['0', 'c0']);
      });
    });

    describe('WHEN: they hold an arrow key and no frame is drawn in between', () => {
      it('THEN: focus moves one column per key', async () => {
        const page = await WidePage.open();

        page.cell(8).focus();

        for (let count = 0; count < 12; count++) {
          sendKey('ArrowRight');
        }

        await page.nextFrame();

        expect(focusedPlace()).toStrictEqual(['0', 'c20']);
      });
    });

    describe('WHEN: they press Control+End', () => {
      it('THEN: focus goes to the last cell of the last row', async () => {
        const page = await WidePage.open();

        page.cell(2).focus();
        await page.press('End', { ctrlKey: true });
        await page.nextFrame();

        expect(focusedPlace()).toStrictEqual(['99', 'c39']);
      });
    });

    describe('WHEN: the focused column is hidden', () => {
      it('THEN: focus goes to the column that takes its place', async () => {
        const page = await WidePage.open();

        page.cell(5).focus();
        await page.scrollSideways(3000);
        page.host.grid().table.setColumnVisibility({ c5: false });
        await page.nextFrame();

        expect(focusedPlace()).toStrictEqual(['0', 'c6']);
      });
    });
  });

  describe('GIVEN: a reader who clicks a button in Safari, which gives it no focus', () => {
    describe('WHEN: they scroll its column out of the view', () => {
      it('THEN: Tab still enters the grid in that cell', async () => {
        const page = await WidePage.open(({ columns }) => {
          columns.update((all) => all.map((column, index) => (index === 5 ? buildColumn(index, TwoButtons) : column)));
        });

        page.cell(5).querySelector<HTMLElement>('[data-testid="second"]')?.click();
        await page.scrollSideways(3000);

        expect(page.cell(5).tabIndex).toBe(0);
      });
    });
  });

  describe('GIVEN: a header cell with focus above a column out of the view', () => {
    describe('WHEN: the reader presses the down arrow', () => {
      it('THEN: focus enters the same column of the first row', async () => {
        const page = await WidePage.open();

        queryRequired(page.fixture, '[data-testid="nat-table-header-c30"]').focus();
        await page.press('ArrowDown');

        expect(focusedPlace()).toStrictEqual(['0', 'c30']);
      });
    });
  });
});
