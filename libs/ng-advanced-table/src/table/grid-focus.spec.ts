import { Directionality } from '@angular/cdk/bidi';
import { afterNextRender } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import { NAT_TABLE_DATA_STATUS } from '../common/table-status.const';
import { GridFocusPage, flatColumns, stock } from '../test-helpers/grid-focus-host.helper';

describe('FEATURE: Keyboard and focus of a grid', () => {
  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a grid that nobody used yet', () => {
    it('THEN: its first header is the only tab stop', async () => {
      const page = await GridFocusPage.open();

      expect(page.tabStops()).toStrictEqual(['-/name']);
      expect(page.table().tabIndex).toBe(-1);
    });

    describe('WHEN: it has no columns yet', () => {
      it('THEN: the table is the tab stop', async () => {
        const page = await GridFocusPage.open((host) => host.columns.set([]));

        expect(page.tabStops()).toStrictEqual([]);
        expect(page.table().tabIndex).toBe(0);
      });
    });

    describe('WHEN: another column becomes the first one', () => {
      it('THEN: the tab stop goes to the new first header', async () => {
        const page = await GridFocusPage.open();

        await page.update((host) => host.state.set({ columnOrder: ['amount', 'price', 'name'] }));

        expect(page.tabStops()).toStrictEqual(['-/amount']);
        expect(page.focused()).toBe('BODY');
      });
    });
  });

  describe('GIVEN: a focused cell', () => {
    describe('WHEN: the reader presses a navigation key', () => {
      it.each([
        ['ArrowRight', {}, 's1/amount'],
        ['ArrowLeft', {}, 's1/name'],
        ['ArrowDown', {}, 's2/price'],
        ['ArrowUp', {}, 's0/price'],
        ['Home', {}, 's1/name'],
        ['End', {}, 's1/amount'],
        ['Home', { ctrlKey: true }, '-/name'],
        ['End', { ctrlKey: true }, 's3/amount']
      ])('THEN: %s with %o goes to %s, the only tab stop', async (key, init, target) => {
        const page = await GridFocusPage.open();

        page.cell(1, 'price').focus();

        expect(await page.press(key, init)).toBe(true);
        expect(page.focused()).toBe(target);
        expect(page.tabStops()).toStrictEqual([target]);
      });
    });

    describe('WHEN: the reader presses a key that the grid has no use for', () => {
      it.each([
        ['ArrowDown', { shiftKey: true }],
        ['ArrowRight', { ctrlKey: true }],
        ['ArrowRight', { metaKey: true }],
        ['Home', { repeat: true }],
        ['PageDown', {}],
        ['a', {}]
      ])('THEN: %s with %o stays available to others', async (key, init) => {
        const page = await GridFocusPage.open();

        page.cell(1, 'price').focus();

        expect(await page.press(key, init)).toBe(false);
        expect(page.focused()).toBe('s1/price');
      });
    });
  });

  describe('GIVEN: a focused cell on a right-to-left page', () => {
    describe('WHEN: the reader presses a key that goes sideways', () => {
      it.each([
        ['ArrowLeft', 's1/amount'],
        ['ArrowRight', 's1/name'],
        ['Home', 's1/name'],
        ['End', 's1/amount']
      ])('THEN: %s goes to %s', async (key, target) => {
        const page = await GridFocusPage.open(() => TestBed.inject(Directionality).valueSignal.set('rtl'));

        page.cell(1, 'price').focus();
        await page.press(key);

        expect(page.focused()).toBe(target);
      });
    });
  });

  describe('GIVEN: focus at the edge of the grid', () => {
    describe('WHEN: the reader goes on in the same direction', () => {
      it('THEN: focus stays, and the page does not scroll', async () => {
        const page = await GridFocusPage.open();

        page.cell(3, 'amount').focus();

        expect(await page.press('ArrowDown')).toBe(true);
        expect(await page.press('ArrowRight')).toBe(true);
        expect(page.focused()).toBe('s3/amount');
      });
    });
  });

  describe('GIVEN: a sub-header that spans every column', () => {
    describe('WHEN: the reader goes up over it', () => {
      it('THEN: focus stays in the same column', async () => {
        const page = await GridFocusPage.open((host) => host.subHeaderColumn.set('name'));

        page.cell(1, 'amount').focus();
        await page.press('ArrowUp');

        expect(page.focused()).toBe('-/-');

        await page.press('ArrowUp');

        expect(page.focused()).toBe('s0/amount');
      });
    });

    describe('WHEN: the reader goes right from it', () => {
      it('THEN: focus stays, because it is the last cell of its row', async () => {
        const page = await GridFocusPage.open((host) => host.subHeaderColumn.set('name'));

        page.cell(1, 'price').focus();
        await page.press('ArrowUp');
        await page.press('ArrowRight');

        expect(page.focused()).toBe('-/-');
      });
    });
  });

  describe('GIVEN: a reader who uses the mouse', () => {
    describe('WHEN: they click a cell', () => {
      it('THEN: the cell becomes the tab stop', async () => {
        const page = await GridFocusPage.open();

        page.cell(2, 'price').dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await page.fixture.whenStable();

        expect(page.tabStops()).toStrictEqual(['s2/price']);
      });
    });

    describe('WHEN: they click a cell and hold a key', () => {
      it.each(['ctrlKey', 'shiftKey', 'altKey', 'metaKey'])('THEN: with %s, the tab stop stays', async (key) => {
        const page = await GridFocusPage.open();

        page.cell(2, 'price').dispatchEvent(new MouseEvent('click', { bubbles: true, [key]: true }));
        await page.fixture.whenStable();

        expect(page.tabStops()).toStrictEqual(['-/name']);
      });
    });
  });

  describe('GIVEN: a focused cell that goes away', () => {
    describe('WHEN: its row is removed', () => {
      it('THEN: the cell that takes its place gets focus', async () => {
        const page = await GridFocusPage.open();

        page.cell(1, 'price').focus();
        await page.update((host) => host.rows.update((rows) => rows.filter(({ id }) => id !== 's1')));

        expect(page.focused()).toBe('s2/price');
        expect(page.tabStops()).toStrictEqual(['s2/price']);
      });
    });

    describe('WHEN: its column is removed and its row moves', () => {
      it('THEN: focus stays in the row', async () => {
        const page = await GridFocusPage.open();

        page.cell(0, 'price').focus();
        await page.update((host) => {
          host.columns.update((columns) => columns.toSpliced(1, 1));
          host.rows.update((rows) => rows.toReversed());
        });

        expect(page.focused()).toBe('s0/amount');
      });
    });

    describe('WHEN: only its column is removed', () => {
      it('THEN: the grid does not scroll, because the reader may have scrolled away from the row', async () => {
        const page = await GridFocusPage.open();

        page.cell(0, 'price').focus();

        const focus = vi.spyOn(HTMLElement.prototype, 'focus');

        await page.update((host) => host.columns.update((columns) => columns.toSpliced(1, 1)));

        expect(focus.mock.lastCall).toStrictEqual([{ preventScroll: true }]);
      });
    });

    describe('WHEN: only fewer rows and columns are left', () => {
      it('THEN: the nearest cell gets focus', async () => {
        const page = await GridFocusPage.open();

        page.cell(3, 'amount').focus();
        await page.update((host) => {
          host.rows.set(stock(2));
          host.state.set({ columnVisibility: { amount: false } });
        });

        expect(page.focused()).toBe('s1/price');
      });
    });

    describe('WHEN: the grid shows that it loads, and then rows again', () => {
      it('THEN: focus stays in the grid all the time', async () => {
        const page = await GridFocusPage.open();

        page.cell(1, 'price').focus();
        await page.update((host) => {
          host.rows.set([]);
          host.status.set(NAT_TABLE_DATA_STATUS.loading);
        });

        expect(page.focused()).toBe('-/-');
        expect(page.tabStops()).toStrictEqual(['-/-']);

        await page.update((host) => {
          host.rows.set(stock(4));
          host.status.set(NAT_TABLE_DATA_STATUS.success);
        });

        expect(page.focused()).toBe('s0/price');
      });
    });
  });

  describe('GIVEN: a cell that the reader left', () => {
    describe('WHEN: its row is removed', () => {
      it('THEN: focus stays where the reader is', async () => {
        const page = await GridFocusPage.open();

        page.cell(1, 'price').focus();
        page.find('before').focus();
        await page.update((host) => host.rows.update((rows) => rows.filter(({ id }) => id !== 's1')));

        expect(page.focused()).toBe('BUTTON');
        expect(page.tabStops()).toStrictEqual(['s2/price']);
      });
    });
  });

  describe('GIVEN: a focused editor in a cell', () => {
    const edit = async (): Promise<GridFocusPage> => {
      const page = await GridFocusPage.open((host) => host.editing.set('s1'));

      page.find('editor').focus();

      return page;
    };

    describe('WHEN: it closes and its row moves', () => {
      it('THEN: the cell gets focus', async () => {
        const page = await edit();

        await page.update((host) => {
          host.editing.set('-');
          host.rows.update((rows) => rows.toReversed());
        });

        expect(page.focused()).toBe('s1/price');
      });
    });

    describe('WHEN: closing it changes the app state, so that the grid is checked twice in one render', () => {
      it('THEN: the cell gets focus as well', async () => {
        const page = await edit();

        await page.update((host) => {
          host.nameAfterEdit = 'Stock, saved';
          host.editing.set('-');
          host.rows.update((rows) => rows.toReversed());
        });

        expect(page.focused()).toBe('s1/price');
      });
    });

    describe('WHEN: it closes, its row moves and the app gives focus to something else', () => {
      it('THEN: the grid does not take focus back', async () => {
        const page = await edit();
        const focus = vi.spyOn(HTMLElement.prototype, 'focus');

        afterNextRender({ earlyRead: () => page.find('before').focus() }, { injector: page.fixture.componentRef.injector });
        await page.update((host) => {
          host.editing.set('-');
          host.rows.update((rows) => rows.toReversed());
        });

        expect(focus.mock.contexts).toStrictEqual([page.find('before')]);
      });
    });

    describe('WHEN: it closes and its row stays', () => {
      it('THEN: the grid does not take focus', async () => {
        const page = await edit();

        await page.update((host) => host.editing.set('-'));

        expect(page.focused()).toBe('BODY');
        expect(page.tabStops()).toStrictEqual(['s1/price']);
      });
    });
  });

  describe('GIVEN: a cell with only a button, which has focus because of an arrow key', () => {
    describe('WHEN: the button goes away and its row moves', () => {
      it('THEN: the cell gets focus', async () => {
        const page = await GridFocusPage.open((host) => host.columns.set([...flatColumns, { id: 'buy', header: 'Buy' }]));

        page.cell(0, 'buy').focus();
        await page.press('ArrowDown');

        expect(document.activeElement).toBe(page.find('buy', 1));

        await page.update((host) => {
          host.soldOut.set('s1');
          host.rows.update((rows) => rows.toReversed());
        });

        expect(page.focused()).toBe('s1/buy');
      });
    });
  });

  describe('GIVEN: a grid without columns that has focus itself, in a shadow root', () => {
    describe('WHEN: the columns arrive', () => {
      it('THEN: a cell gets focus', async () => {
        const page = await GridFocusPage.open((host) => host.columns.set([]));
        const outer = document.body.appendChild(document.createElement('div'));
        const root = outer.attachShadow({ mode: 'open' });

        root.append(page.fixture.nativeElement as HTMLElement);
        page.table().focus();
        await page.update((host) => host.columns.set(flatColumns));

        expect(root.activeElement).toBe(page.find('nat-table-header-name'));

        outer.remove();
      });
    });
  });

  describe('GIVEN: a focused header', () => {
    describe('WHEN: the reader drags it, which takes it out of the table for a while', () => {
      it('THEN: it has focus again, so that Tab continues from it', async () => {
        const page = await GridFocusPage.open();
        const header = page.find('nat-table-header-price');
        const place = document.createComment('');

        header.focus();
        header.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        header.replaceWith(place);
        document.body.append(header);
        await page.update((host) => host.rows.set(stock(5)));

        expect(document.activeElement).toBe(header);

        place.replaceWith(header);
      });
    });
  });
});
