// Needs a worker of its own, see `moved-cells.ssr.spec.ts`.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/next-page" }

import type { ApplicationConfig, ApplicationRef } from '@angular/core';
import {
  Component,
  ErrorHandler,
  InjectionToken,
  PendingTasks,
  destroyPlatform,
  inject,
  mergeApplicationConfig,
  provideZonelessChangeDetection,
  signal
} from '@angular/core';
import { bootstrapApplication, provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import { NatGrid } from '../table/table';
import type { Order } from '../test-helpers/orders-host.helper';
import { columns, orders } from '../test-helpers/orders-host.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTable } from './static-table';

const FIRST_ROWS = new InjectionToken<Order[]>('FIRST_ROWS');
const LOADED_ROWS = orders(6, 12);

@Component({
  selector: 'test-loaded-rows',
  imports: [NatGrid, NatTable, TestTableSurface],
  template: `
    <nat-table-surface><nat-table [columns]="columns" [data]="rows()" accessibleName="Table" /></nat-table-surface>
    <nat-table-surface><nat-grid [columns]="columns" [data]="rows()" accessibleName="Grid" /></nat-table-surface>
  `
})
class LoadedRows {
  protected readonly columns = columns;
  public readonly rows = signal(inject(FIRST_ROWS));

  public constructor() {
    void inject(PendingTasks).run(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 20);
      });
      this.rows.set(LOADED_ROWS);
    });
  }
}

const handleError = vi.fn();
const configFor = (rows: Order[]): ApplicationConfig => ({
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: ErrorHandler, useValue: { handleError } },
    { provide: FIRST_ROWS, useValue: rows }
  ]
});
const rows = (page: Document): HTMLElement[] => [...page.querySelectorAll<HTMLElement>('[data-testid="nat-table-row"]')];
const idsOf = (elements: readonly HTMLElement[]): (string | null)[] => elements.map((row) => row.getAttribute('data-row-id'));
const idsInBoth = (shown: readonly Order[]): string[] => [...shown, ...shown].map(({ id }) => id);

describe('FEATURE: The next page of tables that the server rendered', () => {
  let app: ApplicationRef | undefined;

  beforeEach(() => destroyPlatform());

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.restoreAllMocks();
    handleError.mockClear();
  });

  describe('GIVEN: tables whose records changed while the server rendered them', () => {
    describe('WHEN: the app takes them over and shows the next page', () => {
      // The browser may have played their animations before the app started.
      it('THEN: both show the right records without an error, and only rows that the app drew pass on', async () => {
        const logError = vi.spyOn(console, 'error');
        const html = await renderApplication(
          async (context) =>
            // Outside of the render it would switch Angular to the server for good.
            bootstrapApplication(
              LoadedRows,
              mergeApplicationConfig(configFor(orders(0, 6)), { providers: [provideServerRendering()] }),
              context
            ),
          {
            allowedHosts: ['example.test'],
            document: '<!doctype html><html><head></head><body><test-loaded-rows></test-loaded-rows></body></html>',
            url: 'https://example.test/next-page'
          }
        );
        const page = new DOMParser().parseFromString(html, 'text/html');

        expect(handleError).not.toHaveBeenCalled();
        expect(idsOf(rows(page))).toStrictEqual(idsInBoth(LOADED_ROWS));

        document.head.innerHTML = page.head.innerHTML;
        document.body.innerHTML = page.body.innerHTML;

        const served = rows(document);

        app = await bootstrapApplication(LoadedRows, configFor(LOADED_ROWS));
        await app.whenStable();

        expect(rows(document).every((row, place) => row === served[place])).toBe(true);

        const next = async (records: Order[]): Promise<HTMLElement[]> => {
          (app?.components[0].instance as LoadedRows).rows.set(records);
          await app?.whenStable();

          return rows(document);
        };
        const shown = await next(orders(12, 18));

        expect(shown).toHaveLength(served.length);
        expect(shown.some((row) => served.includes(row))).toBe(false);
        expect(idsOf(shown)).toStrictEqual(idsInBoth(orders(12, 18)));
        expect(shown[0].textContent).toContain('120 EUR');
        expect((await next(orders(18, 24))).every((row, place) => row === shown[place])).toBe(true);
        expect(idsOf(shown)).toStrictEqual(idsInBoth(orders(18, 24)));

        for (const row of shown) row.dispatchEvent(new Event('animationstart', { bubbles: true }));

        expect((await next(orders(24, 30))).some((row) => shown.includes(row))).toBe(false);
        expect(handleError).not.toHaveBeenCalled();
        expect(logError).not.toHaveBeenCalled();
      });
    });
  });
});
