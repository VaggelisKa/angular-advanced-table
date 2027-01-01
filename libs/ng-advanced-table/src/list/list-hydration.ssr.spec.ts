// Rendering on the server makes Angular replace DOM globals of this worker for good. Vitest only
// shares a worker between specs with equal environment options, so setting one here gives this spec
// a worker of its own.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/list-hydration" }

import type { ApplicationConfig, ApplicationRef } from '@angular/core';
import {
  Component,
  ErrorHandler,
  PendingTasks,
  destroyPlatform,
  inject,
  input,
  mergeApplicationConfig,
  provideZonelessChangeDetection,
  signal
} from '@angular/core';
import { bootstrapApplication, provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatList } from './list';

type Item = { id: string; name: string; price: number | null };

const suffix = signal('');

@Component({ selector: 'test-price', template: '<b data-testid="price">{{ value() }}</b>' })
class Price {
  public readonly value = input<number | null>();
}

@Component({
  selector: 'test-list-hydration-host',
  imports: [NatList, NatTableCellTemplate, TestTableSurface],
  template: `
    @for (navigation of [false, true]; track navigation) {
      <nat-table-surface>
        <nat-list
          [columns]="columns"
          [data]="rows()"
          [enableItemNavigation]="navigation"
          [itemLayout]="navigation ? 'flow' : 'grid'"
          accessibleName="Items"
          enableRowActivation>
          <ng-template let-value natTableCell="name">
            @if (value) {
              <i data-testid="name">{{ value }}</i>
            }
          </ng-template>
          <ng-template let-value natTableCell="price">{{ value }} kr.</ng-template>
        </nat-list>
      </nat-table-surface>
    }
  `
})
class ListHydrationHost {
  protected readonly rows = signal<Item[]>([]);
  protected readonly columns: ColumnDef<Item>[] = [
    { accessorKey: 'id', header: 'Id' },
    { accessorKey: 'name', header: () => 'Name' },
    { accessorKey: 'price', header: 'Price' },
    { id: 'text', header: 'Text', cell: ({ row }) => `${row.original.name}${suffix()}` },
    { id: 'component', header: 'Component', cell: ({ row }) => flexRenderComponent(Price, { inputs: { value: row.original.price } }) },
    { id: 'array', header: 'Array', cell: ({ row }) => [row.original.id, row.original.price] },
    { id: 'boxed', meta: { hiddenHeaderLabel: 'Boxed' }, cell: ({ row }) => row.original.name }
  ];

  public constructor() {
    void inject(PendingTasks).run(async () => {
      await Promise.resolve();
      this.rows.set([
        { id: 'a', name: 'Apple', price: 1 },
        { id: 'b', name: '', price: null }
      ]);
    });
  }
}

const TAG = 'test-list-hydration-host';
const handleError = vi.fn();
const clientConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: ErrorHandler, useValue: { handleError } }
  ]
};
/** Call it while the server renders. It switches Angular to the server for good otherwise. */
const serverConfig = (): ApplicationConfig => mergeApplicationConfig(clientConfig, { providers: [provideServerRendering()] });

describe('FEATURE: List items from the server', () => {
  let app: ApplicationRef | undefined;

  beforeEach(() => {
    destroyPlatform();
  });

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.restoreAllMocks();
  });

  describe('GIVEN: a page with every kind of field', () => {
    describe('WHEN: the app takes it over', () => {
      it('THEN: it keeps the elements and their texts and follows signals', async () => {
        const logError = vi.spyOn(console, 'error');
        const html = await renderApplication(async (context) => bootstrapApplication(ListHydrationHost, serverConfig(), context), {
          allowedHosts: ['example.test'],
          document: `<!doctype html><html><head></head><body><${TAG}></${TAG}></body></html>`,
          url: 'https://example.test/list-hydration'
        });
        const page = new DOMParser().parseFromString(html, 'text/html');

        document.head.innerHTML = page.head.innerHTML;
        document.body.innerHTML = page.body.innerHTML;

        const all = (): HTMLElement[] =>
          Array.from(
            document.querySelectorAll<HTMLElement>('[data-testid^="nat-list-field"], [data-testid="name"], [data-testid="price"]')
          );
        const values = (): string[] =>
          Array.from(document.querySelectorAll('[data-testid="nat-list-field-value"]'), ({ textContent }) => textContent.trim());
        const served = all();
        const servedTexts = served.map(({ textContent }) => textContent);
        const itemValues = ['a', 'Apple', '1 kr.', 'Apple', '1', 'a,1', 'Apple', 'b', '', 'kr.', '', '', 'b,', ''];

        expect(values()).toStrictEqual([...itemValues, ...itemValues]);

        app = await bootstrapApplication(ListHydrationHost, clientConfig);
        await app.whenStable();

        const hydrated = all();

        expect(hydrated).toHaveLength(served.length);
        expect(hydrated.every((element, index) => element === served[index])).toBe(true);
        expect(hydrated.map(({ textContent }) => textContent)).toStrictEqual(servedTexts);

        suffix.set('!');
        await app.whenStable();

        expect(values().filter((text) => text.endsWith('!'))).toStrictEqual(['Apple!', '!', 'Apple!', '!']);
        expect(handleError).not.toHaveBeenCalled();
        expect(logError).not.toHaveBeenCalled();
      });
    });
  });
});
