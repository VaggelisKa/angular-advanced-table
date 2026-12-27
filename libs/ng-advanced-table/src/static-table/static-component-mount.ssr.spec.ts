// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/component-mount" }

import type { ApplicationConfig, ApplicationRef } from '@angular/core';
import {
  Component,
  ErrorHandler,
  destroyPlatform,
  mergeApplicationConfig,
  provideZonelessChangeDetection,
  signal
} from '@angular/core';
import { bootstrapApplication, provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import { Injected, custom, doneColumn, idColumn, owner, ownerColumn } from '../test-helpers/static-content-host.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTable } from './static-table';

@Component({
  selector: 'test-mount-host',
  imports: [NatTable, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-table [columns]="columns" [data]="rows()" accessibleName="Tasks" />
    </nat-table-surface>
  `
})
class MountHost {
  public readonly columns = [idColumn, custom(ownerColumn, owner), custom(doneColumn, () => Injected)];
  public readonly rows = signal([
    { id: 'a', owner: { name: 'Ann' }, done: 1 },
    { id: 'b', owner: { name: 'Bob' }, done: 2 }
  ]);
}

const handleError = vi.fn();
const config = (): ApplicationConfig => ({
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: ErrorHandler, useValue: { handleError } }
  ]
});

describe('FEATURE: Angular component cells during hydration', () => {
  let app: ApplicationRef | undefined;

  beforeEach(() => destroyPlatform());

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.restoreAllMocks();
  });

  describe('GIVEN: a server-rendered component column and a column that injects its cell', () => {
    describe('WHEN: the client takes over, clicks a button and reverses the rows', () => {
      it('THEN: the server nodes receive the events and retain their state and context', async () => {
        const logError = vi.spyOn(console, 'error');
        const html = await renderApplication(
          async (context) =>
            bootstrapApplication(MountHost, mergeApplicationConfig(config(), { providers: [provideServerRendering()] }), context),
          {
            allowedHosts: ['example.test'],
            document: '<!doctype html><html><head></head><body><test-mount-host></test-mount-host></body></html>',
            url: 'https://example.test/component-mount'
          }
        );
        const page = new DOMParser().parseFromString(html, 'text/html');

        document.head.innerHTML = page.head.innerHTML;
        document.body.innerHTML = page.body.innerHTML;
        const nodes = (): HTMLElement[] =>
          Array.from(document.querySelectorAll<HTMLElement>('[data-testid="owner"],[data-testid="injected"]'));
        const served = nodes();

        expect(served).toHaveLength(4);
        app = await bootstrapApplication(MountHost, config());
        await app.whenStable();
        expect(nodes()).toHaveLength(4);
        expect(nodes().every((element, index) => served[index] === element)).toBe(true);
        served[0].click();
        await app.whenStable();
        const host = app.components[0].instance as MountHost;

        host.rows.update((rows) => rows.toReversed());
        await app.whenStable();
        expect(nodes()[2]).toBe(served[0]);
        expect(nodes().map((cell) => cell.textContent.trim())).toStrictEqual(['Bob/0', '2/0/done', 'Ann/1', '1/1/done']);
        expect(handleError).not.toHaveBeenCalled();
        expect(logError).not.toHaveBeenCalled();
      });
    });
  });
});
