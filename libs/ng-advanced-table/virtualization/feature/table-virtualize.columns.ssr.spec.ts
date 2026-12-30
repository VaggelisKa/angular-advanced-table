// Rendering on the server makes Angular replace DOM globals of this worker for good. Vitest only
// shares a worker between specs with equal environment options, so setting one here gives this spec
// a worker of its own.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/wide-grid" }

import type { ApplicationConfig, ApplicationRef } from '@angular/core';
import { Component, ErrorHandler, destroyPlatform, mergeApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication, provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import { NatGrid, NatTableService } from 'ng-advanced-table';
import type { ColumnDef } from 'ng-advanced-table';

import { NatTableVirtualize } from './table-virtualize.directive';

type Item = { readonly id: string };

const TAG = 'test-wide-page';

@Component({
  selector: 'test-wide-page',
  imports: [NatGrid, NatTableVirtualize],
  providers: [NatTableService],
  template: `<nat-grid [columns]="columns" [data]="rows" [natTableVirtualize]="{ rowHeight: 40 }" accessibleName="Wide" />`
})
class WidePage {
  // One more than the server draws, so that the app also takes over the space of a missing row.
  protected readonly rows: Item[] = Array.from({ length: 11 }, (_, index) => ({ id: `r${index}` }));
  protected readonly columns: ColumnDef<Item, unknown>[] = Array.from({ length: 60 }, (_, index) => ({
    id: `c${index}`,
    header: `Column ${index}`,
    size: 100,
    accessorFn: ({ id }) => `${id}:${index}`
  }));
}

const handleError = vi.fn();
const config: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: ErrorHandler, useValue: { handleError } }
  ]
};
/** Call it while the server renders. It switches Angular to the server for good otherwise. */
const serverConfig = (): ApplicationConfig => mergeApplicationConfig(config, { providers: [provideServerRendering()] });
const firstCells = (): Element[] => Array.from(document.querySelector('[data-testid="nat-table-row"]')?.children ?? []);

describe('FEATURE: a wide virtual grid that the server rendered', () => {
  let app: ApplicationRef | undefined;

  beforeEach(() => {
    destroyPlatform();
  });

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.restoreAllMocks();
  });

  describe('GIVEN: the page of the server, which knows no view', () => {
    describe('WHEN: the app takes it over', () => {
      it('THEN: the server drew enough columns for a large screen, and the app keeps them without an error', async () => {
        const logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')];

        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1600, 40));

        const html = await renderApplication(async (context) => bootstrapApplication(WidePage, serverConfig(), context), {
          allowedHosts: ['example.test'],
          document: `<!doctype html><html><head></head><body><${TAG}></${TAG}></body></html>`,
          url: 'https://example.test/wide-grid'
        });
        const page = new DOMParser().parseFromString(html, 'text/html');

        document.head.innerHTML = page.head.innerHTML;
        document.body.innerHTML = page.body.innerHTML;

        const served = firstCells();

        expect(document.querySelectorAll('[data-testid="nat-table-row"]')).toHaveLength(10);
        expect(served).toHaveLength(26);
        expect((served.at(-2) as HTMLTableCellElement).colSpan).toBe(35);

        app = await bootstrapApplication(WidePage, config);
        await app.whenStable();

        const kept = firstCells();

        expect(served.slice(0, 20).every((cell, index) => kept[index] === cell)).toBe(true);
        expect(document.querySelector('[ngh]')).toBeNull();
        expect(handleError).not.toHaveBeenCalled();
        expect(logs.flatMap(({ mock }) => mock.calls)).toStrictEqual([]);
      });
    });
  });
});
