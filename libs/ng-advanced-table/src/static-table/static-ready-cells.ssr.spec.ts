// Needs a worker of its own, see `moved-cells.ssr.spec.ts`.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/ready-cells" }

import type { ApplicationRef } from '@angular/core';
import {
  Component,
  Directive,
  ErrorHandler,
  destroyPlatform,
  inject,
  mergeApplicationConfig,
  provideZonelessChangeDetection,
  signal
} from '@angular/core';
import { bootstrapApplication, provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import { NatTableService } from '../domain-logic/table.service';
import { NatGrid } from '../table/table';
import { IdleBrowser } from '../test-helpers/idle.helper';
import { columns, notes, orders } from '../test-helpers/orders-host.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTable } from './static-table';

@Directive({ selector: '[testPager]' })
class TestPager {
  public constructor() {
    inject(NatTableService).registerPagination();
  }
}

const shown = signal(columns);

@Component({
  selector: 'test-pages',
  imports: [NatGrid, NatTable, TestPager, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()">
      <span testPager></span><nat-table [columns]="columns()" [data]="rows" accessibleName="Table" />
    </nat-table-surface>
    <nat-table-surface [state]="state()">
      <span testPager></span><nat-grid [columns]="columns()" [data]="rows" accessibleName="Grid" />
    </nat-table-surface>
  `
})
class Pages {
  protected readonly columns = shown;
  protected readonly rows = orders(0, 18);
  public readonly state = signal({ pagination: { pageIndex: 0, pageSize: 6 } });
}

const handleError = vi.fn();
const config = {
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: ErrorHandler, useValue: { handleError } }
  ]
};
const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-testid="nat-table-row"]')];

describe('FEATURE: Pages of tables that the server rendered', () => {
  let app: ApplicationRef | undefined;

  beforeEach(() => destroyPlatform());

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    { has: 'a component column', columnDefs: [...columns, notes], requests: 2, created: 0 },
    { has: 'only text, which the rows copy', columnDefs: columns, requests: 0, created: 2 * columns.length }
  ])('GIVEN: $has, WHEN: the app takes them over and the next page comes, THEN: both show it', async (given) => {
    shown.set(given.columnDefs);

    const logError = vi.spyOn(console, 'error');
    const html = await renderApplication(
      async (context) =>
        // Outside of the render it would switch Angular to the server for good.
        bootstrapApplication(Pages, mergeApplicationConfig(config, { providers: [provideServerRendering()] }), context),
      {
        allowedHosts: ['example.test'],
        document: '<!doctype html><html><head></head><body><test-pages></test-pages></body></html>',
        url: 'https://example.test/ready-cells'
      }
    );
    const page = new DOMParser().parseFromString(html, 'text/html');
    const idle = new IdleBrowser();

    vi.stubGlobal('requestIdleCallback', idle.request);
    document.head.innerHTML = page.head.innerHTML;
    document.body.innerHTML = page.body.innerHTML;

    const served = rows();

    app = await bootstrapApplication(Pages, config);
    await app.whenStable();

    expect(rows()).toStrictEqual(served);

    expect(idle.requests).toBe(given.requests);

    idle.run();

    expect(rows()).toStrictEqual(served);

    const create = vi.spyOn(document, 'createElement');

    (app.components[0].instance as Pages).state.set({ pagination: { pageIndex: 1, pageSize: 6 } });
    await app.whenStable();

    const ids = orders(6, 12).map(({ id }) => id);

    expect(create.mock.calls.filter(([name]) => name === 'td' || name === 'th')).toHaveLength(given.created);
    expect(rows().map(({ dataset }) => dataset['rowId'])).toStrictEqual([...ids, ...ids]);
    expect(rows()[0].textContent).toContain('60 EUR');
    expect(rows().some((row) => served.includes(row))).toBe(false);
    expect(handleError).not.toHaveBeenCalled();
    expect(logError).not.toHaveBeenCalled();
  });
});
