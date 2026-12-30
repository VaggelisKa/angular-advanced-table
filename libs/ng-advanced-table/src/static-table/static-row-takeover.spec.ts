import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { NatTableDataStatus } from '../common/table-status.type';
import type { Order } from '../test-helpers/orders-host.helper';
import { Draft, Orders, columns, notes, order, orders } from '../test-helpers/orders-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

describe.each([
  { table: 'NatTable', isGrid: false },
  { table: 'NatGrid', isGrid: true }
])('FEATURE: Rows of $table that take over the elements of rows that left', ({ isGrid }) => {
  let fixture: ComponentFixture<Orders>;
  let host: Orders;

  const body = isGrid ? 'nat-table-body' : 'nat-table-static-body';
  const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const row = (id: string): HTMLElement => queryRequired(fixture, `[data-testid="nat-table-row"][data-row-id="${id}"]`);
  const cells = (target = fixture): HTMLElement[] => queryAll(target, `[data-testid="${body}"] [data-testid^="nat-table-cell-"]`);
  const cell = (id: string, column: string): HTMLElement =>
    queryRequired(fixture, `[data-row-id="${id}"] [data-testid="nat-table-cell-${column}"]`);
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
    document.getSelection()?.removeAllRanges();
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

      it('THEN: a click belongs to the new record', async () => {
        await show(orders(6, 12));
        cell('order-7', 'team').click();

        expect(host.activated).toStrictEqual(['order-7']);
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

  describe('GIVEN: a row that holds more than the text of its record', () => {
    it.each<{ holds: string; prepare: () => void }>([
      { holds: 'the selection', prepare: (): void => host.state.set({ rowSelection: { 'order-1': true } }) },
      { holds: 'a class of the app', prepare: (): void => row('order-1').classList.add('flash') },
      { holds: 'a style of the app', prepare: (): void => row('order-1').style.setProperty('color', 'red') },
      { holds: 'a tooltip on a cell', prepare: (): void => cell('order-1', 'team').setAttribute('title', 'All of it') },
      { holds: 'a tooltip on the row', prepare: (): void => row('order-1').setAttribute('title', 'All of it') },
      { holds: 'a mark of the app that hides it', prepare: (): void => void (row('order-1').hidden = true) },
      { holds: 'a mark of the app that turns it off', prepare: (): void => row('order-1').setAttribute('inert', '') },
      {
        holds: 'the focus',
        prepare: (): void => {
          row('order-1').tabIndex = 0;
          row('order-1').focus();
        }
      },
      {
        holds: 'a translation',
        prepare: (): void => {
          const content = cell('order-1', 'team').firstElementChild as HTMLElement;
          const translation = document.createElement('font');

          translation.textContent = 'Equipo';
          content.replaceChildren(translation);
        }
      }
    ])('WHEN: the next page comes and it holds $holds, THEN: only this row gets a new element', async ({ prepare }) => {
      await update(prepare);

      const before = rows();

      await show(orders(6, 12));

      expect(rows().map((element) => before.indexOf(element))).toStrictEqual([0, -1, 2, 3, 4, 5]);
      expect(texts()).toStrictEqual(textsOf(orders(6, 12)));
    });

    it('WHEN: the next page comes and text is selected, THEN: no other text gets selected', async () => {
      document.getSelection()?.setBaseAndExtent(cell('order-1', 'team'), 0, cell('order-3', 'team'), 1);

      const before = rows();

      await show(orders(6, 12));

      expect(rows().some((element) => before.includes(element))).toBe(false);
      expect(document.getSelection()?.toString()).toBe('');
    });

    it('WHEN: text is selected in a shadow root, where Safari and Chrome call it collapsed, THEN: no row passes on', async () => {
      const selection = document.getSelection();
      const before = rows();

      vi.spyOn(document, 'getSelection').mockReturnValue({ ...selection, type: 'Range', isCollapsed: true } as Selection);
      await show(orders(6, 12));
      vi.restoreAllMocks();

      expect(rows().some((element) => before.includes(element))).toBe(false);
    });

    it('WHEN: a column with components came later, THEN: every record gets a component of its own', async () => {
      await update(() => host.columns.set([...columns, notes]));

      const before = queryAll<HTMLInputElement>(fixture, '[data-testid="note"]');

      for (const field of before) field.value = 'draft';

      await show(orders(6, 12));

      const after = queryAll<HTMLInputElement>(fixture, '[data-testid="note"]');

      expect(after.map(({ value }) => value)).toStrictEqual(Array.from({ length: 6 }, () => ''));
      expect(after.some((field) => before.includes(field))).toBe(false);
    });

    it('WHEN: a template with a directive came later, THEN: every record gets a directive of its own', async () => {
      await update(() => host.hasDrafts.set(true));

      const before = [...Draft.open];

      await show(orders(6, 12));

      expect(before).toHaveLength(6);
      expect(Draft.open.size).toBe(6);
      expect(before.some((draft) => Draft.open.has(draft))).toBe(false);
    });

    it('WHEN: the app put a row in between, THEN: every record still gets its own content', async () => {
      const before = rows();

      before[1].before(document.createElement('tr'));
      await show(orders(6, 12));

      expect(rows().map((element) => before.indexOf(element))).toStrictEqual([0, -1, -1, -1, -1, -1]);
      expect(texts()).toStrictEqual(textsOf(orders(6, 12)));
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
  ])('WHEN: its record leaves and it $state, THEN: the next record gets a new row', async ({ leave }) => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    const fixture = TestBed.createComponent(Orders);
    const row = (id: string): HTMLElement => queryRequired(fixture, `[data-testid="nat-table-row"][data-row-id="${id}"]`);

    fixture.componentInstance.isGrid.set(true);
    await fixture.whenStable();

    const [active, other] = [row('order-2'), row('order-3')];
    const cell = queryRequired(fixture, '[data-row-id="order-2"] [data-testid="nat-table-cell-team"]');

    cell.focus();

    if (leave) cell.blur();

    await fixture.whenStable();
    fixture.componentInstance.rows.set(orders(6, 12));
    await fixture.whenStable();

    expect(active.isConnected).toBe(false);
    expect(row('order-9')).toBe(other);
    expect(queryAll(fixture, '[data-testid^="nat-table-cell-"][tabindex="0"]')).toHaveLength(1);
    expect(row('order-8').contains(document.activeElement)).toBe(!leave);
  });
});
