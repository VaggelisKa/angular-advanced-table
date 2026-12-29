import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatTableService, flexRenderComponent } from 'ng-advanced-table';

import { Draft, FIRST, FirstRowsHost, TOTAL, draftColumn, layOut } from '../test-helpers/first-rows-host.helper';
import { buildRows, columns } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

describe('FEATURE: First rows of a large table with components', () => {
  let fixture: ComponentFixture<FirstRowsHost>;
  let host: FirstRowsHost;

  const drawnRows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const drawnIds = (): (string | null)[] => drawnRows().map((row) => row.getAttribute('data-row-id'));
  /** The places of the rows that show a new value. */
  const changed = (): number[] => drawnRows().flatMap((row, place) => (row.textContent.includes('Changed') ? [place] : []));
  const changeEveryRow = (): void => {
    host.rows.update((rows) => rows.map((row) => ({ ...row, name: `Changed ${row.name}` })));
  };

  /** Rows below the header of another group. */
  const misplaced = (): HTMLElement[] => {
    const items = queryAll(fixture, '[data-testid="nat-table-row"], [data-testid="nat-table-sub-header-row"]');
    const isHeader = (item: HTMLElement): boolean => item.dataset['testid'] === 'nat-table-sub-header-row';

    return items.filter((item, place) => {
      const region = item.querySelector('[data-testid="nat-table-cell-region"]')?.textContent.trim() ?? '';

      return !items
        .slice(0, place + 1)
        .findLast(isHeader)
        ?.textContent.includes(region);
    });
  };

  const sorted = (): string[] =>
    host
      .rows()
      .toSorted((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }))
      .map(({ id }) => id);
  const setSorting = (desc: boolean): void =>
    fixture.debugElement.injector
      .get<NatTableService<Row>>(NatTableService)
      .controller()
      ?.patchState({ sorting: [{ id: 'name', desc }] });
  const sort = (): void => {
    setSorting(true);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(FirstRowsHost);
    host = fixture.componentInstance;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('GIVEN: rows with content that can hold state', () => {
    describe('WHEN: the table opens on a slow device', () => {
      it('THEN: its steps grow as fast as those of rows with text', async () => {
        const counts = new Set<number>();
        const observer = new MutationObserver(() => counts.add(drawnRows().length));
        let time = 0;

        vi.spyOn(performance, 'now').mockImplementation(() => (time += 1000));
        host.columns.set([...columns, draftColumn]);
        observer.observe(fixture.nativeElement as HTMLElement, { childList: true, subtree: true });
        await fixture.whenStable();
        observer.disconnect();
        expect([...counts]).toStrictEqual([FIRST, 15, 45, TOTAL]);
      });
    });

    describe('WHEN: sorting moves the rows', () => {
      it('THEN: every row stays, with its focus and draft, and the first ones take their place first', async () => {
        host.columns.set([...columns, draftColumn]);
        await fixture.whenStable();
        document.body.append(fixture.nativeElement as HTMLElement);

        const elements = new Set(drawnRows());
        const [draft] = queryAll<HTMLInputElement>(fixture, '[data-testid="draft"]');

        draft.value = 'Unsaved';
        draft.focus();
        sort();
        expect(drawnRows()).toHaveLength(TOTAL);
        expect(drawnRows().every((row) => elements.has(row))).toBe(true);
        expect(drawnIds().slice(0, FIRST)).toStrictEqual(sorted().slice(0, FIRST));
        expect(document.activeElement).toBe(draft);

        await fixture.whenStable();
        expect(drawnIds()).toStrictEqual(sorted());
        expect(drawnRows().every((row) => elements.has(row))).toBe(true);
        expect(queryAll<HTMLInputElement>(fixture, '[data-testid="draft"]').at(-1)).toBe(draft);
        expect(document.activeElement).toBe(draft);
      });
    });

    describe('WHEN: sorting moves rows that show their `rowIndex`', () => {
      it('THEN: rows that wait for their step know their new place already', async () => {
        host.numbered.set(true);
        host.columns.set([...columns, draftColumn]);
        await fixture.whenStable();
        sort();
        const order = sorted();
        const indexById = new Map(order.map((id, index) => [id, index]));
        const positions = queryAll(fixture, '[data-testid="position"]').map(({ textContent }) => Number(textContent));

        expect(drawnIds()).not.toStrictEqual(order);
        expect(positions).toStrictEqual(drawnIds().map((id) => indexById.get(id ?? '')));
      });
    });

    describe('WHEN: every record changes while the reader has scrolled down', () => {
      it('THEN: the rows in view show it first', async () => {
        host.columns.set([...columns, draftColumn]);
        await fixture.whenStable();
        layOut(1000, 400);
        changeEveryRow();
        fixture.detectChanges();
        expect(changed()).toStrictEqual([25, 26, 27, 28, 29, 30, 31, 32, 33, 34]);

        await fixture.whenStable();
        expect(changed()).toHaveLength(TOTAL);
      });
    });

    describe('WHEN: rows change and more arrive while a table without a height is scrolled to what hangs out of its last row', () => {
      it('THEN: no space for missing rows ends that scroll', async () => {
        host.rows.set(buildRows(32));
        host.columns.set([...columns, draftColumn]);
        await fixture.whenStable();

        const [region] = queryAll(fixture, '[data-testid="nat-table-static-region"]');

        region.scrollTop = 200;
        host.rows.set(buildRows(TOTAL));
        fixture.detectChanges();
        expect(drawnRows()).toHaveLength(TOTAL);
      });
    });

    describe('WHEN: the order changes again right before the next step', () => {
      it('THEN: that step starts over with the first rows only', async () => {
        host.columns.set([...columns, draftColumn]);
        await fixture.whenStable();
        sort();
        // Plans the step ahead of the next update of the page.
        document.dispatchEvent(new Event('visibilitychange'));
        setSorting(false);
        await new Promise((resolve) => setTimeout(resolve));

        const ascending = sorted().toReversed();

        expect(drawnIds().slice(0, FIRST)).toStrictEqual(ascending.slice(0, FIRST));
        expect(drawnIds()[FIRST]).not.toBe(ascending[FIRST]);

        await fixture.whenStable();
        expect(drawnIds()).toStrictEqual(ascending);
      });
    });

    describe('WHEN: every record changes and the user switches to another tab', () => {
      it('THEN: the next step takes every row that is left', async () => {
        const counts = new Set<number>();
        const observer = new MutationObserver(() => counts.add(changed().length));

        host.columns.set([...columns, draftColumn]);
        await fixture.whenStable();
        changeEveryRow();
        fixture.detectChanges();
        observer.observe(fixture.nativeElement as HTMLElement, { characterData: true, childList: true, subtree: true });
        vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
        document.dispatchEvent(new Event('visibilitychange'));
        await fixture.whenStable();
        observer.disconnect();
        expect([...counts]).toStrictEqual([TOTAL]);
      });
    });

    describe('WHEN: only one row shows a component', () => {
      it('THEN: every row stays', async () => {
        const [name, ...rest] = columns;

        host.columns.set([
          {
            ...name,
            cell: ({ row, getValue }): unknown => (row.index === TOTAL - 1 ? flexRenderComponent(Draft) : getValue<string>())
          },
          ...rest
        ]);
        await fixture.whenStable();
        expect(queryAll(fixture, '[data-testid="draft"]')).toHaveLength(1);
        sort();
        expect(drawnRows()).toHaveLength(TOTAL);
      });
    });

    describe('WHEN: group headers show a template', () => {
      it('THEN: they stay, and every row is always below the header of its own group', async () => {
        host.grouped.set(true);
        await fixture.whenStable();

        const notes = queryAll(fixture, '[data-testid="group-note"]');

        sort();
        expect(drawnRows()).toHaveLength(TOTAL);
        expect(misplaced()).toStrictEqual([]);
        expect(notes).toHaveLength(2);
        expect(queryAll(fixture, '[data-testid="group-note"]')).toStrictEqual(notes);

        await fixture.whenStable();
        expect(misplaced()).toStrictEqual([]);
      });
    });

    describe('WHEN: every row of a group gets another group name', () => {
      it('THEN: no row shows its old group below the new header', async () => {
        host.notes.set(false);
        host.grouped.set(true);
        host.columns.set([...columns, draftColumn]);
        await fixture.whenStable();
        host.rows.update((rows) => rows.map((row) => ({ ...row, region: row.region.replace('us-east-1', 'us-west-2') })));
        fixture.detectChanges();
        expect(misplaced()).toStrictEqual([]);
      });
    });

    describe('WHEN: every record changes but not its group', () => {
      it('THEN: the first rows show it first', async () => {
        host.notes.set(false);
        host.grouped.set(true);
        host.columns.set([...columns, draftColumn]);
        await fixture.whenStable();
        changeEveryRow();
        fixture.detectChanges();
        expect(changed()).toHaveLength(FIRST);
      });
    });
  });

  describe('GIVEN: rows with components that change before every step', () => {
    describe('WHEN: they change more often than the steps can start over', () => {
      it('THEN: it still updates every row', async () => {
        host.columns.set([...columns, draftColumn]);
        await fixture.whenStable();

        let changes = 0;
        const change = (): void => {
          changes++;
          host.rows.update((rows) => rows.map((row, index) => ({ ...row, name: `Change ${changes} of ${index}` })));
          fixture.detectChanges();
        };

        vi.stubGlobal('requestAnimationFrame', (step: () => void) =>
          setTimeout(() => {
            if (changes < 50) change();

            step();
          })
        );
        change();
        await fixture.whenStable();

        const names = queryAll(fixture, '[data-testid="nat-table-cell-name"]').map(({ textContent }) => textContent.trim());

        expect(changes).toBeLessThan(50);
        expect(names).toStrictEqual(host.rows().map(({ name }) => name));
      });
    });
  });
});
