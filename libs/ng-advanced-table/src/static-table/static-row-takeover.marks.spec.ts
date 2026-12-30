import type { EnvironmentProviders } from '@angular/core';
import { NgZone, provideCheckNoChangesConfig, provideZoneChangeDetection, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { Order } from '../test-helpers/orders-host.helper';
import { Draft, Orders, columns, notes, orders } from '../test-helpers/orders-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

describe.each([
  { table: 'NatTable', isGrid: false },
  { table: 'NatGrid', isGrid: true }
])('FEATURE: Rows of $table that keep what an app did to them to one record', ({ isGrid }) => {
  let fixture: ComponentFixture<Orders>;
  let host: Orders;

  const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const row = (id: string): HTMLElement => queryRequired(fixture, `[data-testid="nat-table-row"][data-row-id="${id}"]`);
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

  // The tests run with zone.js. Without it nothing shows a listener that the app added by hand.
  describe('GIVEN: a row that holds more than the text of its record', () => {
    it.each<{ holds: string; prepare: () => void }>([
      { holds: 'the selection', prepare: (): void => host.state.set({ rowSelection: { 'order-1': true } }) },
      { holds: 'a class of the app', prepare: (): void => row('order-1').classList.add('flash') },
      { holds: 'a style of the app', prepare: (): void => row('order-1').style.setProperty('color', 'red') },
      { holds: 'a tooltip on a cell', prepare: (): void => cell('order-1', 'team').setAttribute('title', 'All of it') },
      { holds: 'a class of the app on a cell', prepare: (): void => cell('order-1', 'team').classList.add('flash') },
      { holds: 'a style of the app on a cell', prepare: (): void => cell('order-1', 'team').style.setProperty('color', 'red') },
      { holds: 'a note of the app', prepare: (): void => cell('order-1', 'team').setAttribute('data-note', 'late') },
      { holds: 'a note of a library', prepare: (): void => void Object.assign(cell('order-1', 'team'), { tooltip: {} }) },
      {
        holds: 'a note of a library on its text',
        prepare: (): void => void Object.assign(cell('order-1', 'team').firstElementChild as HTMLElement, { tooltip: {} })
      },
      { holds: 'a listener on a cell', prepare: (): void => cell('order-1', 'team').addEventListener('click', vi.fn()) },
      { holds: 'a second click listener', prepare: (): void => row('order-1').addEventListener('click', vi.fn()) },
      { holds: 'a listener of another kind', prepare: (): void => row('order-1').addEventListener('contextmenu', vi.fn()) },
      { holds: 'a key listener', prepare: (): void => row('order-1').addEventListener('keydown', vi.fn()) },
      { holds: 'a listener that runs first', prepare: (): void => row('order-1').addEventListener('click', vi.fn(), true) },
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
        holds: 'text that the app changed in place',
        prepare: (): void => {
          (cell('order-1', 'team').querySelector('span')?.firstChild as Text).data = 'Late';
        }
      },
      {
        holds: 'text of the app',
        prepare: (): void => {
          (cell('order-1', 'team').firstElementChild as HTMLElement).textContent = 'Late';
        }
      },
      {
        holds: 'a text node of its own, because a search marked a word and stopped',
        prepare: (): void => {
          const content = cell('order-1', 'team').firstElementChild as HTMLElement;

          content.replaceChildren(content.textContent);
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

    it('WHEN: the focus left no trace, as on a cell that scrolls, THEN: only this row gets a new element', async () => {
      vi.spyOn(MutationObserver.prototype, 'observe').mockReturnValue();
      await show([...orders(0, 5), { ...orders(5, 6)[0], team: 'C' }]);
      cell('order-1', 'team').tabIndex = 0;
      cell('order-1', 'team').focus();

      const before = rows();

      await show(orders(6, 12));

      expect(rows().map((element) => before.indexOf(element))).toStrictEqual([0, -1, 2, 3, 4, 5]);
    });

    it('WHEN: a script animates it, THEN: only this row gets a new element', async () => {
      const before = rows();
      const getAnimations = vi.fn<(this: Element, options: GetAnimationsOptions) => unknown[]>(function ({ subtree }) {
        return subtree && this === before[1] ? [{}] : [];
      });

      // jsdom has no animations.
      Object.assign(Element.prototype, { getAnimations });

      try {
        await show(orders(6, 12));
      } finally {
        Reflect.deleteProperty(Element.prototype, 'getAnimations');
      }

      expect(rows().map((element) => before.indexOf(element))).toStrictEqual([0, -1, 2, 3, 4, 5]);
    });

    it('WHEN: the app marks it right before the next page renders, THEN: only this row gets a new element', () => {
      const before = rows();

      row('order-1').classList.add('flash');
      host.rows.set(orders(6, 12));
      fixture.detectChanges();

      expect(rows().map((element) => before.indexOf(element))).toStrictEqual([0, -1, 2, 3, 4, 5]);
    });

    it('WHEN: the app marks a row after an error ended an update, THEN: the mark goes with the row', async () => {
      await update(() => host.group.set('team'));
      host.failing.set('B');
      host.rows.set(orders(5, 9));
      expect(() => {
        fixture.detectChanges();
      }).toThrow('No name for B');

      for (const element of rows()) element.classList.add('flash');

      host.failing.set('');
      await show(orders(20, 26));

      expect(texts()).toStrictEqual(textsOf([...orders(20, 22), ...orders(25, 26), ...orders(22, 25)]));
      expect(rows().some((element) => element.classList.contains('flash'))).toBe(false);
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

  describe('GIVEN: a row that only the table changed', () => {
    it.each<{ change: string; run: () => Promise<void> }>([
      {
        change: 'selected and deselected',
        run: async (): Promise<void> => {
          await update(() => host.state.set({ rowSelection: { 'order-1': true } }));
          await update(() => host.state.set({ rowSelection: {} }));
        }
      },
      {
        change: 'pinned a column in',
        run: async (): Promise<void> => update(() => host.state.set({ columnPinning: { start: ['total'], end: [] } }))
      },
      { change: 'resized a column in', run: async (): Promise<void> => update(() => host.state.set({ columnSizing: { team: 321 } })) },
      {
        change: 'hydrated',
        run: async (): Promise<void> => {
          row('order-1').setAttribute('jsaction', 'click:;');
          await fixture.whenStable();
          row('order-1').removeAttribute('jsaction');
        }
      },
      {
        change: 'moved in two steps',
        run: async (): Promise<void> => {
          await show(orders(20, 29));
          await show([...orders(27, 29), ...orders(20, 27)]);
        }
      },
      {
        change: 'updated',
        run: async (): Promise<void> => show(orders(0, 6).map((record) => ({ ...record, team: 'C' })))
      }
    ])('WHEN: the next page comes after the table $change the row, THEN: it still passes on', async ({ run }) => {
      await run();

      const before = rows();

      await show(orders(6, 12));

      expect(rows().every((element, place) => element === before[place])).toBe(true);
      expect(texts().map((line) => line.toSorted())).toStrictEqual(textsOf(orders(6, 12)).map((line) => line.toSorted()));
    });
  });

  describe('GIVEN: an app whose rows come in with an animation', () => {
    it.each([
      { part: 'the row', find: (): Element => row('order-1') },
      { part: 'a cell', find: (): Element => cell('order-1', 'team') },
      { part: 'the text in a cell', find: (): Element => cell('order-1', 'team').firstElementChild as Element }
    ])('WHEN: $part played it, THEN: every record gets a new row to play it', async ({ find }) => {
      const before = rows();

      find().dispatchEvent(new Event('animationstart', { bubbles: true }));
      await show(orders(6, 12));

      expect(rows().some((element) => before.includes(element))).toBe(false);
      expect(texts()).toStrictEqual(textsOf(orders(6, 12)));
    });

    it('WHEN: all rows played one together, THEN: they still pass on', async () => {
      const before = rows();

      before[0].parentElement?.dispatchEvent(new Event('animationstart', { bubbles: true }));

      await show(orders(6, 12));

      expect(rows().every((element, place) => element === before[place])).toBe(true);
    });
  });
});

describe('FEATURE: The watch on the rows of a table', () => {
  const create = async (provider: EnvironmentProviders): Promise<ComponentFixture<Orders>> => {
    TestBed.configureTestingModule({ providers: [provider] });

    const fixture = TestBed.createComponent(Orders);

    fixture.autoDetectChanges();
    await fixture.whenStable();

    return fixture;
  };

  it('WHEN: the app marks a row in an app with zone.js, THEN: Angular does not check the app again', async () => {
    const fixture = await create(provideZoneChangeDetection());
    const checked = vi.fn();

    TestBed.inject(NgZone).onMicrotaskEmpty.subscribe(checked);

    const row = queryRequired(fixture, '[data-testid="nat-table-row"]');

    row.classList.add('flash');
    row.dispatchEvent(new Event('animationstart', { bubbles: true }));
    await Promise.resolve();

    expect(checked).not.toHaveBeenCalled();
  });

  it('WHEN: Angular checks each pass twice in development, THEN: a mark of the app still goes with its row', async () => {
    TestBed.configureTestingModule({ providers: [provideCheckNoChangesConfig({ exhaustive: true })] });

    const fixture = await create(provideZonelessChangeDetection());

    queryRequired(fixture, '[data-row-id="order-1"]').classList.add('flash');
    fixture.componentInstance.rows.set(orders(6, 12));
    await fixture.whenStable();

    expect(queryAll(fixture, '.flash')).toStrictEqual([]);
  });

  it('WHEN: the records go and come back, THEN: nothing keeps watching for the rows that went', async () => {
    const watching = new Set<unknown>();
    const { observe, disconnect } = MutationObserver.prototype;

    vi.spyOn(MutationObserver.prototype, 'observe').mockImplementation(function (this: MutationObserver, target, options) {
      if ((target as Element).tagName === 'TBODY') watching.add(this);

      observe.call(this, target, options);
    });
    vi.spyOn(MutationObserver.prototype, 'disconnect').mockImplementation(function (this: MutationObserver) {
      watching.delete(this);
      disconnect.call(this);
    });

    const fixture = await create(provideZonelessChangeDetection());
    const body = queryRequired(fixture, '[data-testid="nat-table-static-body"]');
    const added = vi.spyOn(body, 'addEventListener');
    const removed = vi.spyOn(body, 'removeEventListener');

    for (const shown of [[], orders(0, 6), [], orders(0, 6), []]) {
      fixture.componentInstance.rows.set(shown);
      await fixture.whenStable();
    }

    vi.restoreAllMocks();

    expect(watching.size).toBe(0);
    expect(added).toHaveBeenCalledTimes(2);
    expect(removed).toHaveBeenCalledTimes(3);
  });
});
