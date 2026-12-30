// Needs a worker of its own, see `moved-cells.ssr.spec.ts`.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/component-rows" }

import { isPlatformServer } from '@angular/common';
import type { ApplicationConfig, ApplicationRef } from '@angular/core';
import {
  Component,
  ErrorHandler,
  PLATFORM_ID,
  destroyPlatform,
  inject,
  mergeApplicationConfig,
  provideZonelessChangeDetection,
  signal
} from '@angular/core';
import { bootstrapApplication, provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import { custom, doneColumn, idColumn, owner, ownerColumn } from '../test-helpers/static-content-host.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTable } from './static-table';

@Component({
  selector: 'test-component-rows',
  imports: [NatTable, TestTableSurface],
  template: `
    <nat-table-surface columnSizingMode="fixed">
      <nat-table [columns]="columns" [data]="rows()" accessibleName="Tasks" (rowActivate)="activated.push($event.rowData.id)" />
    </nat-table-surface>
  `
})
class ComponentRows {
  private readonly meta = isPlatformServer(inject(PLATFORM_ID)) ? { rowActivation: false } : undefined;
  protected readonly columns = [
    { ...idColumn, meta: this.meta },
    custom({ ...ownerColumn, meta: { ...this.meta, rowHeader: true } }, owner),
    doneColumn
  ];

  public readonly activated: string[] = [];
  public readonly rows = signal(Array.from({ length: 65 }, (_, done) => ({ id: String(done), done, owner: { name: `u${done}` } })));
}

const handleError = vi.fn();
const config: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: ErrorHandler, useValue: { handleError } }
  ]
};
const editors = (): HTMLButtonElement[] => Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid="owner"]'));
const cells = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="nat-table-cell-"]'));

describe('FEATURE: Component rows that the server rendered', () => {
  let app: ApplicationRef | undefined;

  beforeEach(() => destroyPlatform());

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('GIVEN: a server-rendered table with activation off for two columns', () => {
    describe('WHEN: the client takes over, reorders and adds rows', () => {
      it('THEN: the same cells allow activation on the client and update in place', async () => {
        const client = { Element, HTMLElement };
        const log = vi.spyOn(console, 'error');
        const html = await renderApplication(
          async (context) =>
            bootstrapApplication(ComponentRows, mergeApplicationConfig(config, { providers: [provideServerRendering()] }), context),
          {
            allowedHosts: ['example.test'],
            document: '<!doctype html><html><head></head><body><test-component-rows></test-component-rows></body></html>',
            url: 'https://example.test/component-rows'
          }
        );

        // The server replaced them with its own.
        vi.stubGlobal('Element', client.Element);
        vi.stubGlobal('HTMLElement', client.HTMLElement);
        const page = new DOMParser().parseFromString(html, 'text/html');

        document.head.innerHTML = page.head.innerHTML;
        document.body.innerHTML = page.body.innerHTML;
        const served = cells();
        const controls = editors();

        expect(served[0]).toBeInstanceOf(Element);

        expect(served).toHaveLength(195);
        expect(controls).toHaveLength(65);
        const first = served.slice(0, 2);

        for (const cell of first) {
          expect(cell.hasAttribute('style')).toBe(false);
          expect(cell.getAttribute('data-nat-row-activation')).toBe('false');
        }

        // jsdom's focus-visible heuristics are not reliable.
        vi.spyOn(controls[0], 'matches').mockReturnValue(true);
        controls[0].focus();
        app = await bootstrapApplication(ComponentRows, config);
        await app.whenStable();

        expect(document.querySelector('[data-testid="nat-table-static"]')?.classList).toContain('nat-focus-visible');

        expect(cells()).toHaveLength(195);
        expect(cells().every((cell, index) => cell === served[index])).toBe(true);
        expect(editors()).toHaveLength(65);
        expect(editors().every((button, index) => button === controls[index])).toBe(true);
        expect(served[1].tagName).toBe('TH');
        expect(served[1].getAttribute('scope')).toBe('row');
        controls[0].click();
        await app.whenStable();
        const host = app.components[0].instance as ComponentRows;

        for (const cell of first) {
          expect(cell.hasAttribute('data-nat-row-activation')).toBe(false);
          cell.click();
        }

        expect(host.activated).toStrictEqual(['0', '0']);
        host.rows.update((rows) => [{ id: 'new', done: -1, owner: { name: 'new' } }, ...rows.toReversed()]);
        await app.whenStable();
        expect(cells()).toHaveLength(198);
        expect(
          cells()
            .slice(0, 3)
            .map((cell) => cell.textContent.trim())
        ).toStrictEqual(['new', 'new/0', '-1']);
        expect(cells().at(-1)).toBe(served[2]);
        expect(editors().at(-1)).toBe(controls[0]);
        expect(controls[0].textContent).toBe('u0/1');
        expect(handleError).not.toHaveBeenCalled();
        expect(log).not.toHaveBeenCalled();
      });
    });
  });
});
