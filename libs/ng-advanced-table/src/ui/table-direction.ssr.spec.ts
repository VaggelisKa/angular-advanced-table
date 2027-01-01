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
      <nat-list [columns]="columns()" [data]="rows()" [enableItemNavigation]="navigation()" accessibleName="List with navigation" />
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

  public readonly navigation = signal(true);
  public readonly direction = signal(inject(DIRECTION));
}

@Component({
  selector: 'test-later',
  imports: [DirectionHost],
  template: `
    @defer (on immediate; hydrate when ready()) {
      <test-direction data-testid="tables" />
    } @placeholder {
      <p>Loading</p>
    }
  `
})
class LaterHost {
  public readonly ready = signal(false);
}

const config = (direction: Direction, later = false): ApplicationConfig => ({
  providers: [
    provideZonelessChangeDetection(),
    later ? provideClientHydration() : provideClientHydration(withNoIncrementalHydration()),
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

  const serve = async (direction: Direction, later = false): Promise<void> => {
    const host = later ? 'test-later' : 'test-direction';
    const html = await renderApplication(
      async (context) =>
        bootstrapApplication(
          later ? LaterHost : DirectionHost,
          mergeApplicationConfig(config(direction, later), { providers: [provideServerRendering()] }),
          context
        ),
      {
        allowedHosts: ['example.test'],
        document: `<!doctype html><html><head></head><body><${host}></${host}></body></html>`,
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

  describe('GIVEN: a list from the server', () => {
    describe('WHEN: it gets item navigation or loses it, which makes its element new', () => {
      it('THEN: the new element has the direction too', async () => {
        await serve('rtl');
        app = await bootstrapApplication(DirectionHost, config('rtl'));
        await app.whenStable();
        const host = app.components[0].instance as DirectionHost;

        for (const navigation of [false, true]) {
          const old = elements()[3];

          host.navigation.set(navigation);
          await app.whenStable();
          expect(elements()[3]).not.toBe(old);
          expect(directions()).toStrictEqual(['rtl', 'rtl', 'rtl', 'rtl']);
        }
      });
    });
  });

  describe('GIVEN: tables in a part of the page that the client takes over later', () => {
    describe('WHEN: it does', () => {
      it('THEN: it does not write the attribute again', async () => {
        await serve('rtl', true);
        const served = elements();
        const tables = document.querySelector('[data-testid="tables"]');
        const written = vi.fn();
        const observer = new MutationObserver(written);

        observer.observe(document.body, { attributeFilter: ['dir'], subtree: true });
        app = await bootstrapApplication(LaterHost, config('rtl', true));
        await app.whenStable();
        expect(tables?.hasAttribute('ngh')).toBe(true);

        (app.components[0].instance as LaterHost).ready.set(true);
        await vi.waitFor(() => expect(tables?.hasAttribute('ngh')).toBe(false));
        await app.whenStable();

        observer.disconnect();
        expect(written).not.toHaveBeenCalled();
        expect(elements().every((element, index) => element === served[index])).toBe(true);
        expect(directions()).toStrictEqual(['rtl', 'rtl', 'rtl', 'rtl']);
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
