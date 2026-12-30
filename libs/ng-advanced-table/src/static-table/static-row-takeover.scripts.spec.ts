import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { Orders, orders } from '../test-helpers/orders-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

/** Listens as in an app without zone.js, which leaves nothing on the element that the table could find. */
const listen = (element: HTMLElement, type: string, listener: () => void): void => {
  (element as unknown as Record<string, HTMLElement['addEventListener']>)['__zone_symbol__addEventListener'](type, listener);
};

/**
 * The table cannot see that a script holds on to an element. These tests say what such a script
 * gets today, and which way of writing it always works.
 */
describe.each([
  { table: 'NatTable', isGrid: false },
  { table: 'NatGrid', isGrid: true }
])('FEATURE: Scripts of an app that hold on to rows of $table', ({ isGrid }) => {
  let fixture: ComponentFixture<Orders>;
  let host: Orders;

  const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const row = (id: string): HTMLElement => queryRequired(fixture, `[data-testid="nat-table-row"][data-row-id="${id}"]`);
  const cell = (id: string, column: string): HTMLElement =>
    queryRequired(fixture, `[data-row-id="${id}"] [data-testid="nat-table-cell-${column}"]`);
  const showNextPage = async (): Promise<void> => {
    host.rows.set(orders(6, 12));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(Orders);
    host = fixture.componentInstance;
    host.isGrid.set(isGrid);
    await fixture.whenStable();
  });

  describe('GIVEN: a script that keeps an element', () => {
    it('WHEN: the next page comes, THEN: the row shows another record, and `data-row-id` says which', async () => {
      const kept = row('order-1');

      await showNextPage();

      expect(kept).toBe(row('order-7'));
      expect(kept.dataset['rowId']).toBe('order-7');
      expect(kept.textContent).toContain('70 EUR');
      expect(kept.textContent).not.toContain('order-1');
    });

    it('WHEN: it kept a cell, THEN: the cell is in the same column of the other record', async () => {
      const kept = cell('order-1', 'total');

      await showNextPage();

      expect(kept).toBe(cell('order-7', 'total'));
      expect(kept.dataset['columnId']).toBe('total');
      expect(kept.closest<HTMLElement>('[data-row-id]')?.dataset['rowId']).toBe('order-7');
    });

    it('WHEN: it looks up what it knows by element, THEN: it finds what it knew about the record that left', async () => {
      const known = new WeakMap(rows().map((element) => [element, element.dataset['rowId']]));

      await showNextPage();

      expect(known.get(row('order-7'))).toBe('order-1');
    });
  });

  // jsdom then has no active element, and `:focus-within` throws.
  describe('GIVEN: a web component that left the page with the focus', () => {
    const button = document.createElement('button');

    beforeEach(() => {
      const parent = document.body.appendChild(document.createElement('div'));

      parent.appendChild(document.createElement('div')).attachShadow({ mode: 'open' }).append(button);
      button.focus();
      parent.remove();
    });

    afterEach(() => {
      document.body.append(button);
      button.focus();
      button.remove();
    });

    it('WHEN: the next page comes, THEN: the rows still pass on', async () => {
      const before = rows();

      expect(document.activeElement).toBeNull();

      await showNextPage();

      expect(rows()).toStrictEqual(before);
      expect(cell('order-7', 'team').textContent.trim()).toBe(orders(7, 8)[0].team);
    });
  });

  describe('GIVEN: a script that leaves something the table does not look for', () => {
    it.each<{ leaves: string; prepare: () => unknown }>([
      { leaves: 'a listener', prepare: (): void => listen(cell('order-1', 'team'), 'click', vi.fn()) },
      { leaves: 'a click handler', prepare: (): unknown => (row('order-1').onclick = (): void => undefined) },
      { leaves: 'a note under a symbol', prepare: (): unknown => Object.assign(cell('order-1', 'team'), { [Symbol('note')]: {} }) },
      { leaves: 'a hidden note', prepare: (): unknown => Object.defineProperty(cell('order-1', 'team'), 'note', { value: {} }) },
      {
        leaves: 'a note on the text',
        prepare: (): unknown => Object.assign(cell('order-1', 'team').firstElementChild?.firstChild as Text, { note: {} })
      },
      {
        leaves: 'a shadow root',
        prepare: (): unknown => cell('order-1', 'team').firstElementChild?.attachShadow({ mode: 'open' })
      }
    ])('WHEN: it leaves $leaves and the next page comes, THEN: the row still passes on', async ({ prepare }) => {
      const before = rows();

      prepare();
      await showNextPage();

      expect(rows().map((element) => before.indexOf(element))).toStrictEqual([0, 1, 2, 3, 4, 5]);
    });
  });

  describe('GIVEN: a tooltip that listens to every row', () => {
    const show = vi.fn<(id: string | undefined) => void>();

    beforeEach(() => show.mockClear());

    const listenToRows = (isLate: boolean): void => {
      for (const element of rows()) {
        const { rowId } = element.dataset;

        listen(element, 'mouseenter', () => {
          show(isLate ? element.dataset['rowId'] : rowId);
        });
      }
    };

    it('WHEN: it listens again on the next page, THEN: it also shows the record that left', async () => {
      listenToRows(false);
      await showNextPage();
      listenToRows(false);
      row('order-7').dispatchEvent(new MouseEvent('mouseenter'));

      expect(show.mock.calls).toStrictEqual([['order-1'], ['order-7']]);
    });

    it.each([
      { asks: 'when it starts to listen', isLate: false, shown: 'order-1' },
      { asks: 'on each event', isLate: true, shown: 'order-7' }
    ])('WHEN: it asks for the record $asks and the next page comes, THEN: it shows $shown on order-7', async ({ isLate, shown }) => {
      listenToRows(isLate);
      await showNextPage();
      row('order-7').dispatchEvent(new MouseEvent('mouseenter'));

      expect(show.mock.calls).toStrictEqual([[shown]]);
    });

    it('WHEN: it listens on the table instead, THEN: it shows the right record on every page', async () => {
      const body = queryRequired(fixture, `[data-testid="${isGrid ? 'nat-table-body' : 'nat-table-static-body'}"]`);

      body.addEventListener('mouseover', ({ target }) => {
        show((target as Element).closest<HTMLElement>('[data-row-id]')?.dataset['rowId']);
      });
      cell('order-1', 'team').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      await showNextPage();
      cell('order-7', 'team').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));

      expect(show.mock.calls).toStrictEqual([['order-1'], ['order-7']]);
    });
  });

  describe('GIVEN: a drag that starts on one page and ends on the next', () => {
    it.each([
      { keeps: 'only the element', mark: undefined, dropped: 'order-7' },
      { keeps: 'the element and gives it a class', mark: 'dragging', dropped: 'order-1' }
    ])('WHEN: the script keeps $keeps, THEN: it drops $dropped', async ({ mark, dropped }) => {
      const dragged = row('order-1');

      if (mark) dragged.classList.add(mark);

      await showNextPage();

      expect(dragged.dataset['rowId']).toBe(dropped);
      expect(rows().some((element) => element.classList.contains('dragging'))).toBe(false);
    });
  });

  describe('GIVEN: a script that waits for new rows with a MutationObserver', () => {
    const watch = async (options: MutationObserverInit): Promise<MutationRecord[]> => {
      const seen: MutationRecord[] = [];
      const observer = new MutationObserver((records) => seen.push(...records));

      observer.observe(rows()[0].parentElement as HTMLElement, options);
      await showNextPage();

      observer.disconnect();

      return seen;
    };

    it('WHEN: the next page comes, THEN: only rows that could not pass on are added', async () => {
      row('order-1').classList.add('flash');

      const added = (await watch({ childList: true })).flatMap(({ addedNodes }) => [...addedNodes]);

      expect(added.filter((node) => rows().includes(node as HTMLElement))).toStrictEqual([row('order-7')]);
    });

    it('WHEN: it also watches `data-row-id`, THEN: it hears about every record', async () => {
      const changed = (await watch({ attributeFilter: ['data-row-id'], subtree: true })).map(({ target }) => target);

      expect(changed).toStrictEqual(rows());
    });
  });
});

describe.each([
  { table: 'NatTable', isGrid: false },
  { table: 'NatGrid', isGrid: true }
])('FEATURE: Templates and events of $table after several page changes', ({ isGrid }) => {
  let fixture: ComponentFixture<Orders>;
  let host: Orders;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(Orders);
    host = fixture.componentInstance;
    host.isGrid.set(isGrid);
    await fixture.whenStable();
  });

  it('WHEN: a cell has a button of the app, THEN: each button opens its own record', async () => {
    for (const [page, hasButtons] of [false, true, true, false, false, true, false, false].entries()) {
      const next = orders(page * 6 + 6, page * 6 + 12);

      host.hasButtons.set(hasButtons);
      host.rows.set(next);
      await fixture.whenStable();
      host.opened.length = 0;

      for (const button of queryAll(fixture, '[data-testid="open"]')) button.click();

      expect(host.opened).toStrictEqual(hasButtons ? next : []);
    }
  });
});

describe('FEATURE: Keys in a NatGrid after several page changes', () => {
  it('WHEN: the reader activates each row, THEN: the app hears about the right record', async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    const fixture = TestBed.createComponent(Orders);
    const host = fixture.componentInstance;

    host.isGrid.set(true);
    await fixture.whenStable();

    for (const from of [6, 12, 18]) {
      const next = orders(from, from + 6);

      host.rows.set(next);
      await fixture.whenStable();
      host.activated.length = 0;

      for (const { id } of next) {
        const cell = queryRequired(fixture, `[data-row-id="${id}"] [data-testid="nat-table-cell-team"]`);

        cell.focus();
        cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      }

      expect(host.activated).toStrictEqual(next);
    }
  });
});
