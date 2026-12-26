import { ErrorHandler, Injector, afterNextRender, provideZoneChangeDetection, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatTableService } from 'ng-advanced-table';

import { FIRST, FirstRowsHost, TOTAL } from '../test-helpers/first-rows-host.helper';
import { buildRows } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

describe('FEATURE: First rows of a large table when something comes in between', () => {
  let fixture: ComponentFixture<FirstRowsHost>;
  let host: FirstRowsHost;
  let descending = false;
  const handleError = vi.fn();

  const drawnRows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const drawnIds = (): (string | null)[] => drawnRows().map((row) => row.getAttribute('data-row-id'));
  const reverse = (): void => {
    descending = !descending;
    fixture.debugElement.injector
      .get<NatTableService<Row>>(NatTableService)
      .controller()
      ?.patchState({ sorting: [{ id: 'name', desc: descending }] });
    fixture.detectChanges();
  };

  /** Shows as many rows as before, all with a new id. */
  const replace = (): void => {
    host.rows.update((rows) => rows.map((row) => ({ ...row, id: `${row.id}'` })));
    fixture.detectChanges();
  };

  const create = (changeDetection = provideZonelessChangeDetection()): void => {
    TestBed.configureTestingModule({
      providers: [changeDetection, { provide: ErrorHandler, useValue: { handleError } }],
      rethrowApplicationErrors: false
    });
    fixture = TestBed.createComponent(FirstRowsHost);
    host = fixture.componentInstance;
  };

  beforeEach(() => {
    descending = false;
    handleError.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('GIVEN: an app with zone.js', () => {
    describe('WHEN: the user activates a row from a later step', () => {
      it('THEN: the handler runs in the Angular zone, as for the first rows', async () => {
        create(provideZoneChangeDetection());
        fixture.autoDetectChanges();
        await vi.waitFor(() => expect(drawnRows()).toHaveLength(TOTAL));

        for (const row of [drawnRows()[0], drawnRows()[TOTAL - 1]]) row.click();

        expect(host.activations).toStrictEqual([true, true]);
      });
    });
  });

  describe('GIVEN: an app that prints from a render hook', () => {
    describe('WHEN: the rows have just arrived', () => {
      it('THEN: every row is there for the printer', async () => {
        let printed = 0;

        create();
        host.rows.set([]);
        await fixture.whenStable();
        host.rows.set(buildRows(TOTAL));
        afterNextRender(
          () => {
            globalThis.dispatchEvent(new Event('beforeprint'));
            printed = drawnRows().length;
          },
          { injector: fixture.debugElement.injector.get(Injector) }
        );
        await fixture.whenStable();

        expect(printed).toBe(TOTAL);
        expect(drawnRows()).toHaveLength(TOTAL);
        expect(handleError).not.toHaveBeenCalled();
      });
    });
  });

  describe('GIVEN: a page that waits for its next frame', () => {
    describe('WHEN: the user switches to another tab', () => {
      it('THEN: it draws every row without that frame', async () => {
        create();
        vi.stubGlobal('requestAnimationFrame', () => 0);
        fixture.detectChanges();
        expect(drawnRows()).toHaveLength(FIRST);

        vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
        document.dispatchEvent(new Event('visibilitychange'));
        await vi.waitFor(() => expect(drawnRows()).toHaveLength(TOTAL));
      });
    });
  });

  describe('GIVEN: a page that the server rendered', () => {
    describe('WHEN: the app takes it over', () => {
      it('THEN: it keeps every row, and later draws in steps again', async () => {
        const find = vi.spyOn(HTMLElement.prototype, 'querySelector').mockImplementation(function query(this: HTMLElement) {
          return this.tagName === 'NAT-TABLE' ? document.createElement('tr') : null;
        });

        create();
        fixture.detectChanges();
        find.mockRestore();
        expect(drawnRows()).toHaveLength(TOTAL);

        reverse();
        expect(drawnRows()).toHaveLength(FIRST);
        await fixture.whenStable();
        expect(drawnRows()).toHaveLength(TOTAL);
      });
    });
  });

  describe('GIVEN: rows that change before the last step', () => {
    beforeEach(async () => {
      create();
      await fixture.whenStable();
      reverse();
    });

    describe('WHEN: their order changes once more', () => {
      it('THEN: it starts with the first rows again', async () => {
        await vi.waitFor(() => expect(drawnRows().length).toBeGreaterThan(FIRST));
        reverse();
        expect(drawnRows()).toHaveLength(FIRST);
      });
    });

    describe.each([
      ['their order changes', (): void => reverse()],
      ['other rows replace them', (): void => replace()]
    ])('WHEN: %s before every step', (_name, change) => {
      it('THEN: it still draws every row', async () => {
        let changes = 0;

        await fixture.whenStable();
        vi.stubGlobal('requestAnimationFrame', (step: () => void) =>
          setTimeout(() => {
            if (++changes < 20) change();

            step();
          })
        );
        change();
        await fixture.whenStable();

        const expected = host
          .rows()
          .toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) * (descending ? -1 : 1));

        expect(changes).toBeLessThan(20);
        expect(drawnIds()).toStrictEqual(expected.map(({ id }) => id));
      });
    });

    describe('WHEN: Safari loses the scroll position as the drawn rows are replaced', () => {
      it('THEN: it returns to where the reader was', () => {
        const region = queryRequired(fixture, '[data-testid="nat-table-static-region"]');
        const [row] = drawnRows();
        const scrollTo = vi.fn();

        expect(drawnRows()).toHaveLength(FIRST);
        vi.stubGlobal('CSS', { supports: () => false });
        Object.defineProperties(region, {
          scrollTop: { get: () => (row.isConnected ? 300 : 0) },
          scrollTo: { value: scrollTo }
        });
        reverse();
        expect(drawnRows()).toHaveLength(FIRST);
        expect(scrollTo.mock.calls).toStrictEqual([[{ left: 0, top: 300, behavior: 'instant' }]]);
      });
    });
  });
});
