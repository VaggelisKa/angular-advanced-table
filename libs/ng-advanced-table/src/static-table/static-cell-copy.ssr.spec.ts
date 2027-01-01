// Needs a worker of its own, see `moved-cells.ssr.spec.ts`.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/copied-cells" }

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
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { columns, orders } from '../test-helpers/text-rows-host.helper';
import { NatTable } from './static-table';

const FIRST_COLUMNS = new InjectionToken<typeof columns>('FIRST_COLUMNS');

@Component({
  selector: 'test-served-orders',
  imports: [NatGrid, NatTable, TestTableSurface],
  template: `
    <nat-table-surface><nat-table [columns]="columns()" [data]="rows()" accessibleName="Table" /></nat-table-surface>
    <nat-table-surface><nat-grid [columns]="columns()" [data]="rows()" accessibleName="Grid" /></nat-table-surface>
  `
})
class ServedOrders {
  public readonly columns = signal(inject(FIRST_COLUMNS));
  public readonly rows = signal(orders(0, 6));

  public constructor() {
    void inject(PendingTasks).run(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 20);
      });
      this.columns.set(columns);
    });
  }
}

const handleError = vi.fn();
const configFor = (firstColumns: typeof columns): ApplicationConfig => ({
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: ErrorHandler, useValue: { handleError } },
    { provide: FIRST_COLUMNS, useValue: firstColumns }
  ]
});
const cells = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-row-id] > [data-testid^="nat-table-cell-"]')];
const texts = (): string[] => cells().map(({ textContent }) => textContent.trim());
const textsInBoth = (from: number, to: number): string[] => {
  const shown = orders(from, to).flatMap(({ id, team, total }) => [id, team, `${total} EUR`]);

  return [...shown, ...shown];
};

describe('FEATURE: Text cells that the server rendered', () => {
  let app: ApplicationRef | undefined;

  beforeEach(() => destroyPlatform());

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.restoreAllMocks();
  });

  describe('GIVEN: a table and a grid of text that got their row headers while the server rendered them', () => {
    describe('WHEN: the app takes them over, moves a column and shows the next page', () => {
      it('THEN: the served cells stay until their records leave, except those that a table moves across its row header', async () => {
        const logError = vi.spyOn(console, 'error');
        const html = await renderApplication(
          async (context) =>
            // Outside of the render it would switch Angular to the server for good.
            bootstrapApplication(
              ServedOrders,
              mergeApplicationConfig(configFor(columns.slice(1)), { providers: [provideServerRendering()] }),
              context
            ),
          {
            allowedHosts: ['example.test'],
            document: '<!doctype html><html><head></head><body><test-served-orders></test-served-orders></body></html>',
            url: 'https://example.test/copied-cells'
          }
        );
        const page = new DOMParser().parseFromString(html, 'text/html');

        document.head.innerHTML = page.head.innerHTML;
        document.body.innerHTML = page.body.innerHTML;

        const served = cells();

        expect(texts()).toStrictEqual(textsInBoth(0, 6));

        app = await bootstrapApplication(ServedOrders, configFor(columns));
        await app.whenStable();
        expect(cells()).toHaveLength(served.length);
        expect(cells().every((cell, index) => cell === served[index])).toBe(true);

        const host = app.components[0].instance as ServedOrders;

        host.columns.set(columns.toReversed());
        await app.whenStable();
        expect(texts().slice(0, 3)).toStrictEqual(textsInBoth(0, 1).slice(0, 3).toReversed());
        expect(cells()[2]).toBe(served[0]);

        host.columns.set(columns);
        host.rows.set(orders(3, 9));
        await app.whenStable();
        expect(texts()).toStrictEqual(textsInBoth(3, 9));
        expect(cells().map((cell) => served.includes(cell))).toStrictEqual(
          [false, true].flatMap((isGrid) =>
            orders(3, 9).flatMap(({ total }) => columns.map(({ meta }) => total < 60 && (isGrid || meta?.rowHeader === true)))
          )
        );
        expect(handleError).not.toHaveBeenCalled();
        expect(logError).not.toHaveBeenCalled();
      });
    });
  });
});
