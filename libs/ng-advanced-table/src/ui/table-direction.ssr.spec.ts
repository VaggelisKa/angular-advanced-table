// Needs a worker of its own, see `../table/moved-cells.ssr.spec.ts`.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/direction" }

import type { ApplicationConfig, ApplicationRef } from '@angular/core';
import {
  Component,
  InjectionToken,
  destroyPlatform,
  inject,
  mergeApplicationConfig,
  provideZonelessChangeDetection,
  signal
} from '@angular/core';
import { bootstrapApplication, provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import { NatList } from '../list/list';
import { NatTable } from '../static-table/static-table';
import { NatGrid } from '../table/table';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';

type Direction = 'ltr' | 'rtl';

const DIRECTION = new InjectionToken<Direction>('DIRECTION');

@Component({
  selector: 'test-direction',
  imports: [NatGrid, NatList, NatTable, TestTableSurface],
  template: `
    <nat-table-surface [direction]="direction()">
      <nat-table [columns]="columns()" [data]="rows()" accessibleName="Table" />
    </nat-table-surface>
    <nat-table-surface [direction]="direction()">
      <nat-grid [columns]="columns()" [data]="rows()" accessibleName="Grid" />
    </nat-table-surface>
    <nat-table-surface [direction]="direction()">
      <nat-list [columns]="columns()" [data]="rows()" accessibleName="List" />
    </nat-table-surface>
    <nat-table-surface [direction]="direction()">
      <nat-list [columns]="columns()" [data]="rows()" [enableItemNavigation]="true" accessibleName="List with navigation" />
    </nat-table-surface>
  `
})
class DirectionHost {
  public readonly columns = signal([
    { accessorKey: 'name', header: 'Name', meta: { label: 'Name' } },
    { accessorKey: 'id', header: 'Number', meta: { label: 'Number' } }
  ]);

  public readonly rows = signal([
    { id: '1', name: 'Ada' },
    { id: '2', name: 'Grace' }
  ]);

  public readonly direction = signal(inject(DIRECTION));
}

const config = (direction: Direction): ApplicationConfig => ({
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: DIRECTION, useValue: direction }
  ]
});
const elements = (): HTMLElement[] =>
  Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-testid="nat-table-static"], [data-testid="nat-table-region"] > table, [data-testid="nat-list"]'
    )
  );
const directions = (): (string | null)[] => elements().map((element) => element.getAttribute('dir'));

describe('FEATURE: Direction of a table that the server rendered', () => {
  const client = { Element, HTMLElement };
  let app: ApplicationRef | undefined;

  const serve = async (direction: Direction): Promise<void> => {
    const html = await renderApplication(
      async (context) =>
        bootstrapApplication(
          DirectionHost,
          mergeApplicationConfig(config(direction), { providers: [provideServerRendering()] }),
          context
        ),
      {
        allowedHosts: ['example.test'],
        document: '<!doctype html><html><head></head><body><test-direction></test-direction></body></html>',
        url: 'https://example.test/direction'
      }
    );

    // The server replaced them with its own.
    vi.stubGlobal('Element', client.Element);
    vi.stubGlobal('HTMLElement', client.HTMLElement);
    const page = new DOMParser().parseFromString(html, 'text/html');

    document.head.innerHTML = page.head.innerHTML;
    document.body.innerHTML = page.body.innerHTML;
  };

  beforeEach(() => destroyPlatform());

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.unstubAllGlobals();
  });

  describe.each<Direction>(['ltr', 'rtl'])('GIVEN: tables, a grid and lists that the server rendered as %s', (direction) => {
    describe('WHEN: the client takes over with the same direction', () => {
      it('THEN: it does not write the attribute again, and still follows a later change', async () => {
        await serve(direction);
        const served = elements();

        expect(directions()).toStrictEqual([direction, direction, direction, direction]);
        // An observer also reports a write of the same value.
        const written = vi.fn();
        const observer = new MutationObserver(written);

        observer.observe(document.body, { attributeFilter: ['dir'], subtree: true });
        app = await bootstrapApplication(DirectionHost, config(direction));
        await app.whenStable();

        expect(written).not.toHaveBeenCalled();
        expect(elements().every((element, index) => element === served[index])).toBe(true);
        const other = direction === 'ltr' ? 'rtl' : 'ltr';

        observer.disconnect();
        (app.components[0].instance as DirectionHost).direction.set(other);
        await app.whenStable();
        expect(directions()).toStrictEqual([other, other, other, other]);
      });
    });
  });

  describe('GIVEN: tables from the server with a `dir` that the app set by hand', () => {
    let host: DirectionHost;

    beforeEach(async () => {
      await serve('ltr');
      app = await bootstrapApplication(DirectionHost, config('ltr'));
      await app.whenStable();
      host = app.components[0].instance as DirectionHost;
      elements().forEach((element) => {
        element.setAttribute('dir', 'rtl');
      });
    });

    describe('WHEN: rows and columns change', () => {
      it('THEN: it stays', async () => {
        host.rows.update((rows) => rows.toReversed());
        host.columns.update((columns) => columns.toReversed());
        await app?.whenStable();
        elements().forEach((element) => {
          expect(element.textContent).toMatch(/Grace.*Ada/u);
        });
        expect(directions()).toStrictEqual(['rtl', 'rtl', 'rtl', 'rtl']);
      });
    });

    describe('WHEN: the direction of the tables changes', () => {
      it('THEN: the new direction counts', async () => {
        host.direction.set('rtl');
        await app?.whenStable();
        expect(directions()).toStrictEqual(['rtl', 'rtl', 'rtl', 'rtl']);
        host.direction.set('ltr');
        await app?.whenStable();
        expect(directions()).toStrictEqual(['ltr', 'ltr', 'ltr', 'ltr']);
      });
    });
  });

  describe('GIVEN: tables that the server rendered in another direction than the client', () => {
    describe('WHEN: the client takes over', () => {
      it('THEN: the direction of the client counts', async () => {
        await serve('ltr');
        app = await bootstrapApplication(DirectionHost, config('rtl'));
        await app.whenStable();
        expect(directions()).toStrictEqual(['rtl', 'rtl', 'rtl', 'rtl']);
      });
    });
  });
});
