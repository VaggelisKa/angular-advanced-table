// Rendering on the server makes Angular replace DOM globals of this worker for good. Vitest only
// shares a worker between specs with equal environment options, so setting one here gives this spec
// a worker of its own.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/first-rows" }

import type { ApplicationConfig, ApplicationRef } from '@angular/core';
import { ErrorHandler, destroyPlatform, mergeApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication, provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import { DefaultFirstRowsHost, TOTAL } from '../test-helpers/first-rows-host.helper';

const TAG = 'test-default-first-rows-host';
const handleError = vi.fn();
/** The replay of early events needs scripts, which do not run here. It comes with incremental hydration. */
const config: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: ErrorHandler, useValue: { handleError } }
  ]
};
/** Call it while the server renders. It switches Angular to the server for good otherwise. */
const serverConfig = (): ApplicationConfig => mergeApplicationConfig(config, { providers: [provideServerRendering()] });
const drawnRows = (): Element[] => Array.from(document.querySelectorAll('[data-testid="nat-table-row"]'));

describe('FEATURE: First rows of a large table that the server rendered', () => {
  let app: ApplicationRef | undefined;

  beforeEach(() => {
    destroyPlatform();
  });

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.restoreAllMocks();
  });

  describe('GIVEN: the page of the server with every row', () => {
    describe('WHEN: the app takes it over', () => {
      it('THEN: it keeps every row without an error', async () => {
        const logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')];
        const html = await renderApplication(async (context) => bootstrapApplication(DefaultFirstRowsHost, serverConfig(), context), {
          allowedHosts: ['example.test'],
          document: `<!doctype html><html><head></head><body><${TAG}></${TAG}></body></html>`,
          url: 'https://example.test/first-rows'
        });
        const page = new DOMParser().parseFromString(html, 'text/html');

        document.head.innerHTML = page.head.innerHTML;
        document.body.innerHTML = page.body.innerHTML;

        const rows = drawnRows();

        expect(rows).toHaveLength(TOTAL);
        expect(html).toContain('ngh=');

        app = await bootstrapApplication(DefaultFirstRowsHost, config);
        // It is there only while rows are missing.
        expect(document.querySelector('[data-testid="nat-table-static"]')?.hasAttribute('aria-rowcount')).toBe(false);

        await app.whenStable();
        const hydrated = drawnRows();

        expect(hydrated).toHaveLength(TOTAL);
        expect(rows.every((row, index) => hydrated[index] === row)).toBe(true);
        expect(document.querySelector('[ngh]')).toBeNull();
        expect(handleError).not.toHaveBeenCalled();
        expect(logs.flatMap(({ mock }) => mock.calls)).toStrictEqual([]);
      });
    });
  });
});
