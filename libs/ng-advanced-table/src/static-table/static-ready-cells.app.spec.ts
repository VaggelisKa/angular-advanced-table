import {
  Component,
  ErrorHandler,
  NgZone,
  input,
  provideZoneChangeDetection,
  provideZonelessChangeDetection,
  signal
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { ComponentFixtureAutoDetect, TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { NatTablePreparableCell } from '../common/preparable-cell.type';
import type { ColumnDef } from '../common/table-features.type';
import { IdleBrowser } from '../test-helpers/idle.helper';
import type { Order } from '../test-helpers/orders-host.helper';
import { Draft, Orders, columns, orders } from '../test-helpers/orders-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

const probes = new Set<Probe>();
let created = 0;

@Component({ selector: 'test-probe', template: '<button data-testid="probe" type="button" (click)="hear()">Probe</button>' })
class Probe implements OnDestroy {
  public readonly value = input<unknown>();
  public readonly heardInZone = signal<boolean | null>(null);

  public constructor() {
    created++;
    probes.add(this);
  }

  protected hear(): void {
    this.heardInZone.set(NgZone.isInAngularZone());
  }

  public ngOnDestroy(): void {
    probes.delete(this);
  }
}

/** The records that the app was asked about. */
const asked: string[] = [];
const currency = signal('EUR');
const editing = signal(false);

type Ask = { readonly row: { readonly original: Order } };

const ask = ({ row }: Ask): string => {
  asked.push(row.original.id);

  return `${row.original.total} ${currency()}`;
};

const plain = columns.slice(0, 2);

const kinds: Record<string, ColumnDef<Order>> = {
  'text from a function': { id: 'kind', header: 'Kind', cell: ask },
  'a component': { id: 'kind', header: 'Kind', cell: (context) => (ask(context) ? flexRenderComponent(Probe) : '') },
  'a component while the app edits': {
    id: 'kind',
    header: 'Kind',
    cell: (context) => (ask(context) && editing() ? flexRenderComponent(Probe) : 'text')
  },
  'a tone': {
    accessorKey: 'total',
    id: 'kind',
    header: 'Kind',
    meta: { cellTone: (context) => (ask(context) ? 'positive' : null) }
  },
  'a computed value': { accessorFn: (original) => ask({ row: { original } }), id: 'kind', header: 'Kind' },
  'a component with the value': { accessorKey: 'total', header: 'Kind', meta: { staticValueComponent: Probe } },
  'an error': {
    id: 'kind',
    header: 'Kind',
    cell: (context) => {
      throw new Error(ask(context));
    }
  }
};

describe.each([
  { table: 'NatTable', isGrid: false },
  { table: 'NatGrid', isGrid: true }
])('FEATURE: Content of the app and the cells that $table draws ahead', ({ isGrid }) => {
  let fixture: ComponentFixture<Orders>;
  let host: Orders;
  let idle: IdleBrowser;

  const all = orders(0, 48);
  const pageSize = 12;
  const handleError = vi.fn();
  const rowIds = (): (string | undefined)[] =>
    queryAll(fixture, '[data-testid="nat-table-row"]').map(({ dataset }) => dataset['rowId']);
  const body = (): HTMLElement => queryAll(fixture, `[data-testid="nat-table-${isGrid ? '' : 'static-'}body"]`)[0];
  const shownProbes = (): number => queryAll(fixture, '[data-testid="probe"]').length;
  const idsOf = (index: number): string[] => all.slice(index * pageSize, (index + 1) * pageSize).map(({ id }) => id);

  /** An error of the app also ends the wait for the table. */
  const settle = async (): Promise<void> => {
    await fixture.whenStable().catch(() => undefined);
  };

  const goTo = async (pageIndex: number): Promise<void> => {
    host.state.set({ pagination: { pageIndex, pageSize } });
    await settle();
  };

  const open = async (shown: ColumnDef<Order>[]): Promise<void> => {
    fixture = TestBed.createComponent(Orders);
    host = fixture.componentInstance;
    host.isGrid.set(isGrid);
    host.isPaged.set(true);
    host.rows.set(all);
    host.columns.set(shown);
    host.state.set({ pagination: { pageIndex: 0, pageSize } });
    await settle();
  };

  beforeEach(() => {
    idle = new IdleBrowser();
    vi.stubGlobal('requestIdleCallback', idle.request);
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: ErrorHandler, useValue: { handleError } }]
    });
    created = 0;
    probes.clear();
    asked.length = 0;
    handleError.mockClear();
    currency.set('EUR');
    editing.set(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe.each(
    Object.keys(kinds).flatMap((kind) => [
      { name: `a column that shows ${kind}`, shown: [...plain, kinds[kind]] },
      { name: `only a column that shows ${kind}`, shown: [kinds[kind]] }
    ])
  )('GIVEN: $name', ({ shown }) => {
    beforeEach(async () => {
      await open(shown);
      asked.length = 0;
      created = 0;
      handleError.mockClear();
    });

    it('WHEN: the browser draws cells ahead, THEN: the app does not notice', async () => {
      idle.run();
      await settle();

      expect(asked).toStrictEqual([]);
      expect(created).toBe(0);
      expect(handleError).not.toHaveBeenCalled();
    });

    it('WHEN: all but one record leave and its signals change, THEN: it only hears about records on the page', async () => {
      idle.run();
      host.rows.set([all[0], ...all.slice(40)]);
      await settle();
      asked.length = 0;
      currency.set('USD');
      editing.set(true);
      await settle();

      expect(rowIds()).toStrictEqual([all[0], ...all.slice(40)].map(({ id }) => id));
      expect(asked.filter((id) => !rowIds().includes(id))).toStrictEqual([]);
      expect(probes.size).toBe(shownProbes());
    });

    it('WHEN: the next page comes, THEN: it hears about each record as often as without them', async () => {
      const turn = async (): Promise<unknown[]> => {
        asked.length = 0;
        created = 0;
        handleError.mockClear();
        await goTo(1);

        return [[...asked], created, handleError.mock.calls.length];
      };
      const expected = await turn();
      const createdBody = body().cloneNode(true);

      fixture.destroy();
      await open(shown);
      idle.run();

      const create = vi.spyOn(document, 'createElement');

      expect(await turn()).toStrictEqual(expected);
      expect(body().isEqualNode(createdBody)).toBe(true);
      expect(create.mock.calls.some(([name]) => name === 'td' || name === 'th')).toBe(false);
      expect(probes.size).toBe(shownProbes());
    });
  });

  it('GIVEN: a cell template, WHEN: the browser draws cells ahead, THEN: it only exists for rows on the page', async () => {
    await open(plain);
    host.hasDrafts.set(true);
    await settle();
    idle.run();

    expect(Draft.open.size).toBe(pageSize);

    await goTo(1);

    expect(Draft.open.size).toBe(pageSize);
    expect(rowIds()).toStrictEqual(idsOf(1));
  });

  describe('GIVEN: a column of the library that draws its content ahead', () => {
    const prepared: NatTablePreparableCell<Order> = Object.assign(() => flexRenderComponent(Probe), {
      ɵprepare: () => flexRenderComponent(Probe)
    });
    const own: ColumnDef<Order> = { id: 'own', header: 'Own', cell: prepared };

    it('WHEN: the next page comes, THEN: the click creates none of it', async () => {
      await open([...plain, own]);
      idle.run();

      expect(probes.size).toBe(2 * pageSize);

      created = 0;
      await goTo(1);

      expect(created).toBe(0);
      expect(shownProbes()).toBe(pageSize);
      expect(probes.size).toBe(pageSize);
    });

    it('WHEN: the app has zone.js, THEN: it hears events inside of its zone', async () => {
      TestBed.resetTestingModule().configureTestingModule({
        providers: [provideZoneChangeDetection(), { provide: ComponentFixtureAutoDetect, useValue: true }]
      });
      await open([...plain, own]);
      idle.run();
      created = 0;
      await goTo(1);

      for (const button of queryAll(fixture, '[data-testid="probe"]')) button.click();

      expect(created).toBe(0);
      expect([...probes].map(({ heardInZone }) => heardInZone())).toStrictEqual(Array.from({ length: pageSize }, () => true));
    });

    it('WHEN: the app shows something else in this column, THEN: the next page shows that', async () => {
      await open([...plain, { ...own, cell: ask }]);
      idle.run();
      await goTo(1);

      expect(probes.size).toBe(0);
      expect(queryAll(fixture, '[data-testid="nat-table-cell-own"]').map(({ textContent }) => textContent.trim())).toStrictEqual(
        all.slice(pageSize, 2 * pageSize).map(({ total }) => `${total} EUR`)
      );
    });

    it('WHEN: all records fit on one page, THEN: it keeps none of it', async () => {
      await open([...plain, own]);
      idle.run();
      host.rows.set(all.slice(0, pageSize));
      await settle();

      expect(probes.size).toBe(pageSize);
    });

    it('WHEN: the app replaces the function of this column, THEN: the next page starts with new content', async () => {
      await open([...plain, own]);
      idle.run();
      host.columns.set([...plain, { ...own, cell: (): unknown => flexRenderComponent(Probe) }]);
      await settle();
      created = 0;
      await goTo(1);

      expect(created).toBe(pageSize);
      expect(probes.size).toBe(pageSize);
    });

    it('WHEN: only text is left, which the rows copy, THEN: it keeps none of it', async () => {
      await open(plain);
      host.columns.set([...plain, own]);
      await settle();
      idle.run();

      expect(probes.size).toBe(2 * pageSize);

      host.columns.set(plain);
      await settle();
      idle.run();

      expect(probes.size).toBe(0);
    });

    it('WHEN: the table is gone, THEN: so is what it drew ahead', async () => {
      await open([...plain, own]);
      idle.run();
      fixture.destroy();

      expect(probes.size).toBe(0);
    });
  });
});
