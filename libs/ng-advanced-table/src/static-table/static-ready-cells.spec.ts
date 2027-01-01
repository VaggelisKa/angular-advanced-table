import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import { IdleBrowser } from '../test-helpers/idle.helper';
import type { Order } from '../test-helpers/orders-host.helper';
import { Note, Orders, columns, notes, orders } from '../test-helpers/orders-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';
import { NatStaticRowCells } from './static-row-cells.directive';

describe.each([
  { table: 'NatTable', isGrid: false },
  { table: 'NatGrid', isGrid: true }
])('FEATURE: Cells that $table draws for the next page while the browser is idle', ({ isGrid }) => {
  let fixture: ComponentFixture<Orders>;
  let host: Orders;
  let idle: IdleBrowser;

  const all = orders(0, 48);
  const pageSize = 12;
  const shown = [...columns, notes];
  const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const texts = (): string[][] =>
    rows().map((row) => [...row.querySelectorAll('[data-testid^="nat-table-cell-"]')].map(({ textContent }) => textContent.trim()));
  const textsOf = (records: readonly Order[]): string[][] => records.map(({ id, team, total }) => [id, team, `${total} EUR`, '']);
  const page = (index: number): Order[] => all.slice(index * pageSize, (index + 1) * pageSize);

  const settle = async (): Promise<void> => {
    await fixture.whenStable();
  };

  const goTo = async (pageIndex: number): Promise<void> => {
    host.state.update((state) => ({ ...state, pagination: { pageIndex, pageSize } }));
    await settle();
  };

  const cellsCreatedBy = async (action: () => Promise<void> | void): Promise<number> => {
    const create = vi.spyOn(document, 'createElement');

    await action();

    const created = create.mock.calls.filter(([name]) => name === 'td' || name === 'th').length;

    create.mockRestore();

    return created;
  };

  const open = async (prepare?: () => void): Promise<void> => {
    fixture = TestBed.createComponent(Orders);
    host = fixture.componentInstance;
    host.isGrid.set(isGrid);
    host.isPaged.set(true);
    host.columns.set(shown);
    host.rows.set(all);
    host.state.set({ pagination: { pageIndex: 0, pageSize } });
    prepare?.();
    await settle();
  };

  beforeEach(() => {
    idle = new IdleBrowser();
    vi.stubGlobal('requestIdleCallback', idle.request);
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('GIVEN: a browser that had time to draw them', () => {
    it('WHEN: the reader pages on and back, THEN: the click creates no cells and each row shows its own record', async () => {
      await open();

      for (const index of [1, 2, 0, 3, 1]) {
        idle.run();

        expect(await cellsCreatedBy(async () => goTo(index))).toBe(0);
        expect(texts()).toStrictEqual(textsOf(page(index)));
      }
    });

    it('WHEN: the columns and the values changed since, THEN: the rows show the new ones', async () => {
      await open();
      idle.run();
      host.columns.set([
        columns[2],
        notes,
        { accessorKey: 'team', header: 'Team', cell: ({ row }): string => `Team ${row.original.team}` }
      ]);
      await goTo(1);

      expect(texts()).toStrictEqual(page(1).map(({ team, total }) => [`${total} EUR`, '', `Team ${team}`]));
    });

    it('WHEN: the next page comes with sub-headers, THEN: it looks as if the click had created it', async () => {
      const turn = async (isIdle: boolean): Promise<Node> => {
        await open();

        if (isIdle) idle.run();

        host.group.set('team');
        host.state.set({ pagination: { pageIndex: 3, pageSize } });
        await settle();

        return queryAll(fixture, 'tbody')[0];
      };
      const created = (await turn(false)).cloneNode(true);

      expect(created.textContent).toContain('B group');

      fixture.destroy();

      expect((await turn(true)).isEqualNode(created)).toBe(true);
    });

    it('WHEN: a script of the app waits for changes, THEN: it hears about cells when the page shows them, and not before', async () => {
      await open();

      const known = rows();
      const observer = new MutationObserver(() => undefined);

      observer.observe(document, { childList: true, attributes: true, characterData: true, subtree: true });
      idle.run();

      expect(observer.takeRecords()).toStrictEqual([]);

      await goTo(1);
      observer.disconnect();

      expect(rows().some((row) => known.includes(row))).toBe(false);
      expect(known.map(({ isConnected, dataset }) => [isConnected, dataset['rowId']])).toStrictEqual(
        page(0).map(({ id }) => [false, id])
      );
    });
  });

  describe('GIVEN: an update that ends at the third row, because of an error', () => {
    it('WHEN: the next one comes, THEN: every row shows its own record', async () => {
      await open();
      idle.run();

      const { bind } = NatStaticRowCells.prototype;
      const failing = vi.spyOn(NatStaticRowCells.prototype, 'bind').mockImplementation(function (
        this: NatStaticRowCells,
        fields,
        source
      ) {
        if (source.body.row?.id === page(1)[2].id) throw new Error('Interrupted');

        bind.call(this, fields, source);
      });

      host.state.set({ pagination: { pageIndex: 1, pageSize } });

      expect(() => {
        fixture.detectChanges();
      }).toThrow('Interrupted');
      expect(texts().slice(2).flat().join('')).toBe('');

      failing.mockRestore();
      host.rows.set([...all]);
      await settle();

      expect(texts()).toStrictEqual(textsOf(page(1)));
    });
  });

  describe('GIVEN: a table where most rows are nothing but text', () => {
    const withNotes = (...numbers: readonly number[]): Order[] =>
      all.map((record, number) => (numbers.includes(number) ? { ...record, total: -1 } : record));
    const column: ColumnDef<Order> = {
      accessorKey: 'total',
      header: 'Total',
      cell: (context) => (context.row.original.total < 0 ? flexRenderComponent(Note) : `${context.row.original.total} EUR`)
    };
    const textsWithNotes = (records: readonly Order[]): string[][] =>
      records.map(({ id, team, total }) => [id, team, total < 0 ? '' : `${total} EUR`]);

    const openWith = async (records: Order[]): Promise<void> => {
      await open(() => {
        host.columns.set([columns[0], columns[1], column]);
        host.rows.set(records);
      });
    };
    const show = async (records: Order[]): Promise<void> => {
      host.rows.set(records);
      await settle();
    };

    it('WHEN: the reader goes to the next page, THEN: the click creates no cells', async () => {
      await openWith(withNotes(1, 13));
      idle.run();

      expect(await cellsCreatedBy(async () => goTo(1))).toBe(0);
      expect(texts()).toStrictEqual(textsWithNotes(withNotes(13).slice(pageSize, 2 * pageSize)));
    });

    it('WHEN: a row of text gets a component while cells are ready, THEN: it keeps its own', async () => {
      await openWith(all);
      await show(withNotes(1));
      await show(all);
      await goTo(1);
      idle.run();

      const cells = [...rows()[1].children].slice(0, 2);

      await show(withNotes(13));

      expect([...rows()[1].children].slice(0, 2)).toStrictEqual(cells);
      expect(texts()).toStrictEqual(textsWithNotes(withNotes(13).slice(pageSize, 2 * pageSize)));
    });
  });

  describe('GIVEN: a page that needs several cells', () => {
    it('WHEN: the browser is only idle for a moment, THEN: it draws one row at a time', async () => {
      await open();
      idle.run(0);

      expect(idle.requests).toBe(pageSize);
      expect(await cellsCreatedBy(async () => goTo(1))).toBe(0);
    });

    it('WHEN: the page is long, THEN: it draws 50 rows', async () => {
      const pagination = { pageIndex: 0, pageSize: 60 };

      await open(() => {
        host.rows.set(orders(0, 120));
        host.state.set({ pagination });
      });

      expect(
        await cellsCreatedBy(() => {
          idle.run();
        })
      ).toBe(50 * shown.length);

      host.state.set({ pagination: { ...pagination, pageIndex: 1 } });

      expect(await cellsCreatedBy(settle)).toBe(10 * shown.length);
      expect(texts()).toStrictEqual(textsOf(orders(60, 120)));
    });
  });

  describe('GIVEN: a browser or a test without real idle time', () => {
    it.each<{ has: string; request: unknown }>([
      { has: 'no idle callbacks, like Safari', request: undefined },
      { has: 'a stub that does nothing', request: (): void => undefined },
      {
        has: 'one from the app that passes no deadline',
        request: (work: () => void): void => {
          work();
        }
      }
    ])('WHEN: it has $has, THEN: the click creates the cells', async ({ request }) => {
      vi.stubGlobal('requestIdleCallback', request);
      await open();

      expect(await cellsCreatedBy(async () => goTo(1))).toBe(pageSize * shown.length);
      expect(texts()).toStrictEqual(textsOf(page(1)));
    });

    it('WHEN: a stub calls back at once, THEN: each row shows its own record', async () => {
      vi.stubGlobal('requestIdleCallback', (work: (deadline: unknown) => void) => {
        work({ timeRemaining: () => 50 });
      });
      await open();
      await goTo(1);

      expect(texts()).toStrictEqual(textsOf(page(1)));
    });

    it('WHEN: the table is gone before the browser is idle, THEN: it draws nothing', async () => {
      await open();
      fixture.destroy();

      expect(
        await cellsCreatedBy(() => {
          idle.run();
        })
      ).toBe(0);
    });
  });

  it.each<{ has: string; prepare: () => void }>([
    {
      has: 'one page',
      prepare: (): void => {
        host.rows.set(page(0));
      }
    },
    {
      has: 'nothing but text, which the rows copy',
      prepare: (): void => {
        host.columns.set(columns);
      }
    }
  ])('GIVEN: a table with $has, WHEN: it opens, THEN: it draws nothing ahead', async ({ prepare }) => {
    await open(prepare);

    expect(idle.requests).toBe(0);
  });
});
