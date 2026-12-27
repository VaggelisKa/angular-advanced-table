// Rendering on the server makes Angular replace DOM globals of this worker for good. Vitest only
// shares a worker between specs with equal environment options, so setting one here gives this spec
// a worker of its own.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/moved-cells" }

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

import type { ColumnDef } from '../common/table-features.type';
import { NatTable } from '../static-table/static-table';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatGrid } from './table';

type Item = { id: string; name: string; price: number };

const FIRST_ORDER = new InjectionToken<string[]>('FIRST_ORDER');
const LAST_ORDER = ['price', 'name', 'id'];

@Component({
  selector: 'test-column-order-host',
  imports: [NatGrid, NatTable, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface [state]="{ columnOrder: order() }" data-testid="static">
      <nat-table [columns]="columns" [data]="rows" accessibleName="Items">
        <ng-template let-value natTableCell="name">
          @if (value) {
            <b data-testid="name">{{ value }}</b>
          }
        </ng-template>
      </nat-table>
    </nat-table-surface>
    <nat-table-surface [state]="{ columnOrder: order() }" data-testid="grid">
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Items">
        <ng-template let-value natTableCell="name">
          @if (value) {
            <b data-testid="name">{{ value }}</b>
          }
        </ng-template>
      </nat-grid>
    </nat-table-surface>
  `
})
class ColumnOrderHost {
  protected readonly order = signal(inject(FIRST_ORDER));
  protected readonly rows: Item[] = [{ id: 'a', name: 'Apple', price: 1 }];
  protected readonly columns: ColumnDef<Item>[] = ['id', 'name', 'price'].map((accessorKey) => ({ accessorKey, header: accessorKey }));

  public constructor() {
    void inject(PendingTasks).run(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 20);
      });
      this.order.set(LAST_ORDER);
    });
  }
}

const TAG = 'test-column-order-host';
const handleError = vi.fn();
const configFor = (order: string[]): ApplicationConfig => ({
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: ErrorHandler, useValue: { handleError } },
    { provide: FIRST_ORDER, useValue: order }
  ]
});
/** Call it while the server renders. It switches Angular to the server for good otherwise. */
const serverConfig = (): ApplicationConfig =>
  mergeApplicationConfig(configFor(['id', 'name', 'price']), { providers: [provideServerRendering()] });

describe('FEATURE: Cells that the server moved', () => {
  let app: ApplicationRef | undefined;

  beforeEach(() => {
    destroyPlatform();
  });

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.restoreAllMocks();
  });

  describe('GIVEN: a page whose columns changed order while the server rendered it', () => {
    describe('WHEN: the app takes it over', () => {
      it('THEN: it keeps every cell without an error', async () => {
        const logError = vi.spyOn(console, 'error');
        const html = await renderApplication(async (context) => bootstrapApplication(ColumnOrderHost, serverConfig(), context), {
          allowedHosts: ['example.test'],
          document: `<!doctype html><html><head></head><body><${TAG}></${TAG}></body></html>`,
          url: 'https://example.test/moved-cells'
        });
        const page = new DOMParser().parseFromString(html, 'text/html');

        document.head.innerHTML = page.head.innerHTML;
        document.body.innerHTML = page.body.innerHTML;

        const cells = (): HTMLElement[] =>
          Array.from(document.querySelectorAll<HTMLElement>('[data-testid="nat-table-row"] > [data-column-id]'));
        const served = cells();

        expect(served.map(({ dataset }) => dataset['columnId'])).toStrictEqual([...LAST_ORDER, ...LAST_ORDER]);

        app = await bootstrapApplication(ColumnOrderHost, configFor(LAST_ORDER));
        await app.whenStable();

        const hydrated = cells();

        expect(hydrated).toHaveLength(served.length);
        expect(hydrated.every((cell, index) => cell === served[index])).toBe(true);
        expect(hydrated.map(({ textContent }) => textContent.trim())).toStrictEqual(['1', 'Apple', 'a', '1', 'Apple', 'a']);
        expect(handleError).not.toHaveBeenCalled();
        expect(logError).not.toHaveBeenCalled();
      });
    });
  });
});
