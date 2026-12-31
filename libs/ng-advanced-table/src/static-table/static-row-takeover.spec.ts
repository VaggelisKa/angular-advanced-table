import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import type { NatTableDataStatus } from '../common/table-status.type';
import type { Order } from '../test-helpers/orders-host.helper';
import { Orders, order, orders } from '../test-helpers/orders-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

describe.each([
  { table: 'NatTable', isGrid: false },
  { table: 'NatGrid', isGrid: true }
])('FEATURE: Rows of $table that take over the elements of rows that left', ({ isGrid }) => {
  let fixture: ComponentFixture<Orders>;
  let host: Orders;

  const body = isGrid ? 'nat-table-body' : 'nat-table-static-body';
  const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const cells = (target = fixture): HTMLElement[] => queryAll(target, `[data-testid="${body}"] [data-testid^="nat-table-cell-"]`);
  const reported = (): Record<'click' | 'enter', unknown[]> => {
    for (const row of rows()) row.click();

    const click = host.activated.splice(0);

    for (const row of rows()) row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    return { click, enter: host.activated.splice(0) };
  };
  const texts = (): string[][] =>
    rows().map((element) =>
      [...element.querySelectorAll('[data-testid^="nat-table-cell-"]')].map((content) => content.textContent.trim())
    );
  const textsOf = (shown: readonly Order[]): string[][] => shown.map(({ id, team, total }) => [id, team, `${total} EUR`]);

  const update = async (change: () => void): Promise<void> => {
    change();
    await fixture.whenStable();
  };

  const show = async (next: readonly Order[]): Promise<void> => update(() => host.rows.set([...next]));

  const create = (): ComponentFixture<Orders> => {
    const created = TestBed.createComponent(Orders);

    created.componentInstance.isGrid.set(isGrid);

    return created;
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = create();
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GIVEN: a page of text', () => {
    describe('WHEN: the next page comes', () => {
      it('THEN: it shows the new records in the same rows and cells', async () => {
        const before = [rows(), cells()];

        await show(orders(6, 12));

        expect([rows(), cells()]).toStrictEqual(before);
        expect(rows().every((element, place) => element === before[0][place])).toBe(true);
        expect(cells().every((element, place) => element === before[1][place])).toBe(true);
        expect(rows().map(({ dataset }) => dataset['rowId'])).toStrictEqual(orders(6, 12).map(({ id }) => id));
        expect(texts()).toStrictEqual(textsOf(orders(6, 12)));
      });

      it('THEN: a click on any cell belongs to the new record', async () => {
        const next = orders(6, 12);

        await show(next);

        for (const element of cells()) element.click();

        expect(host.activated).toHaveLength(18);
        expect(host.activated.every((record, place) => record === next[Math.floor(place / 3)])).toBe(true);
      });

      it('THEN: a record that comes in selected gets a new row, so its color does not fade in', async () => {
        await update(() => host.state.set({ rowSelection: { 'order-8': true } }));

        const before = rows();

        await show(orders(6, 12));

        expect(rows().map((element) => before.indexOf(element))).toStrictEqual([0, 1, -1, 3, 4, 5]);
      });

      it('THEN: no row is looked at while text is selected', async () => {
        const before: unknown[] = rows();
        const look = vi.spyOn(Node.prototype, 'getRootNode');

        document.getSelection()?.selectAllChildren(document.body);
        await show(orders(6, 12));
        document.getSelection()?.removeAllRanges();

        expect(rows().some((element) => before.includes(element))).toBe(false);
        expect(look.mock.contexts.some((element) => before.includes(element))).toBe(false);
      });

      it('THEN: rows whose ids are numbers, in an app without strict types, report their new records', async () => {
        const next = orders(6, 12);

        await update(() => host.getRowId.set(({ total }) => total as unknown as string));
        await show(next);

        expect(reported()).toStrictEqual({ click: next, enter: isGrid ? next : [] });
      });

      it('THEN: a row reports its new record for an event without an element, as in the unit test of an app', async () => {
        await show(orders(6, 12));
        fixture.debugElement.query(By.css('[data-row-id="order-8"]')).triggerEventHandler('click', { button: 0 });

        expect(host.activated).toStrictEqual([order(8)]);
      });

      it('THEN: later edits and moves keep the elements of the new records', async () => {
        await show(orders(6, 12));

        const before = new Map(rows().map((element) => [element.dataset['rowId'], element]));
        const next = orders(6, 12)
          .toReversed()
          .map((record) => ({ ...record, team: 'C' }));

        await show(next);

        expect(rows().every((element) => before.get(element.dataset['rowId']) === element)).toBe(true);
        expect(texts()).toStrictEqual(textsOf(next));
      });
    });

    describe('WHEN: the table pages through its own rows', () => {
      it('THEN: a shorter last page and the way back show the right records', async () => {
        const all = orders(0, 10);
        const page = async (pageIndex: number): Promise<void> =>
          update(() => {
            host.isPaged.set(true);
            host.rows.set(all);
            host.state.set({ pagination: { pageIndex, pageSize: 4 } });
          });

        await page(0);

        const [first] = rows();

        await page(2);

        expect(texts()).toStrictEqual(textsOf(all.slice(8)));
        expect(rows()[0]).toBe(first);

        await page(0);

        expect(texts()).toStrictEqual(textsOf(all.slice(0, 4)));
        expect(rows()[0]).toBe(first);
      });
    });

    describe('WHEN: some records are replaced and others stay', () => {
      it('THEN: the ones that stay keep their elements and never leave the page', async () => {
        const [first, second, third, fourth, fifth, sixth] = rows();
        const removed: Node[] = [];
        const observer = new MutationObserver((records) => removed.push(...records.flatMap(({ removedNodes }) => [...removedNodes])));

        observer.observe(first.parentElement as HTMLElement, { childList: true });
        await show([order(10), order(1), order(2), order(11), order(12), order(4), order(13)]);
        removed.push(...observer.takeRecords().flatMap(({ removedNodes }) => [...removedNodes]));
        observer.disconnect();

        const [, , , , added] = rows();

        expect([first, second, third, fourth, fifth, sixth]).not.toContain(added);
        expect(rows().map((element) => [first, second, third, fourth, fifth, sixth].indexOf(element))).toStrictEqual([
          0, 1, 2, 3, -1, 4, 5
        ]);
        expect(removed).toStrictEqual([]);
      });

      it('THEN: a new record behind one that moved up takes the row that followed it before', async () => {
        const before = rows();
        const next = [order(2), order(10), order(0), order(11), order(12)];

        await show(next);

        expect(rows().map((element) => before.indexOf(element))).toStrictEqual([2, 3, 0, 1, -1]);
        expect(texts()).toStrictEqual(textsOf(next));
        expect(reported()).toStrictEqual({ click: next, enter: isGrid ? next : [] });
      });
    });

    describe('WHEN: a record comes back next to the one that took over its element', () => {
      it.each<NatTableDataStatus>(['success', 'loading'])('THEN: both show once, with the status %s in between', async (status) => {
        const warn = vi.spyOn(console, 'warn');

        await show(orders(6, 12));
        await update(() => host.status.set(status));
        await update(() => {
          host.status.set('success');
          host.rows.set(orders(0, 12));
        });

        expect(texts()).toStrictEqual(textsOf(orders(0, 12)));
        expect(warn).not.toHaveBeenCalled();
      });
    });
  });

  describe('GIVEN: sub-headers', () => {
    it('WHEN: the next page has its groups in other places, THEN: no row passes from a group to a record', async () => {
      const subHeaders = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-sub-header-row"]');

      await update(() => host.group.set('team'));

      const before = { rows: rows(), subHeaders: subHeaders() };

      await show(orders(8, 14).map((record) => ({ ...record, team: record.total < 100 ? 'C' : 'D' })));

      expect(rows().some((element) => before.subHeaders.includes(element))).toBe(false);
      expect(subHeaders().some((element) => before.rows.includes(element))).toBe(false);
      expect(rows().some((element) => before.rows.includes(element))).toBe(true);
      expect(
        queryAll(fixture, `[data-testid="${body}"] > [data-testid]`).map(
          (element) => element.dataset['rowId'] ?? element.textContent.trim().slice(0, 1)
        )
      ).toStrictEqual(['C', 'order-8', 'order-9', 'D', 'order-10', 'order-11', 'order-12', 'order-13']);
    });

    describe('WHEN: an error of the app ends the update that brings the next page', () => {
      const next = orders(6, 12).map((record, place) => ({ ...record, team: 'CDE'[Math.floor(place / 2)] }));

      it('THEN: a row that still shows the old page does not report a new record', async () => {
        await update(() => host.group.set('team'));
        host.failing.set('D');
        host.rows.set(next);
        expect(() => {
          fixture.detectChanges();
        }).toThrow('No name for D');

        expect(rows().map(({ dataset }) => dataset['rowId'])).toStrictEqual(['order-6', 'order-7', 'order-2', 'order-4']);
        expect(reported()).toStrictEqual({ click: next.slice(0, 2), enter: isGrid ? next.slice(0, 2) : [] });
      });

      it.each([
        { records: 'the same records', after: next },
        { records: 'the first page', after: orders(0, 6) },
        { records: 'a mix of both', after: [next[4], order(1), next[1], order(20), next[5], order(3)] }
      ])('THEN: the next update shows $records right', async ({ after }) => {
        await update(() => host.group.set('team'));
        host.failing.set('D');
        host.rows.set(next);
        expect(() => {
          fixture.detectChanges();
        }).toThrow('No name for D');

        host.failing.set('');
        await show(after);

        const fresh = create();

        fresh.componentInstance.rows.set([...after]);
        fresh.componentInstance.group.set('team');
        await fresh.whenStable();

        expect(cells().map(({ textContent }) => textContent.trim())).toStrictEqual(
          cells(fresh).map(({ textContent }) => textContent.trim())
        );
        expect(rows().map(({ dataset }) => dataset['rowId'])).toStrictEqual(
          queryAll(fresh, '[data-testid="nat-table-row"]').map(({ dataset }) => dataset['rowId'])
        );
      });
    });
  });
});

describe('FEATURE: The active cell of a NatGrid after a page change', () => {
  it.each([
    { state: 'has the focus', leave: false },
    { state: 'had the focus', leave: true }
  ])('WHEN: its record leaves and it $state, THEN: each row that had the active cell is replaced', async ({ leave }) => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    const fixture = TestBed.createComponent(Orders);
    const row = (id: string): HTMLElement => queryRequired(fixture, `[data-testid="nat-table-row"][data-row-id="${id}"]`);

    fixture.componentInstance.isGrid.set(true);
    await fixture.whenStable();

    const [active, passed, other] = [row('order-2'), row('order-3'), row('order-4')];

    queryRequired(fixture, '[data-row-id="order-3"] [data-testid="nat-table-cell-team"]').focus();
    const cell = queryRequired(fixture, '[data-row-id="order-2"] [data-testid="nat-table-cell-team"]');

    cell.focus();

    if (leave) cell.blur();

    await fixture.whenStable();
    fixture.componentInstance.rows.set(orders(6, 12));
    await fixture.whenStable();

    expect(active.isConnected).toBe(false);
    expect(passed.isConnected).toBe(false);
    expect(row('order-10')).toBe(other);
    expect(queryAll(fixture, '[data-testid^="nat-table-cell-"][tabindex="0"]')).toHaveLength(1);
    expect(row('order-8').contains(document.activeElement)).toBe(!leave);
  });
});
