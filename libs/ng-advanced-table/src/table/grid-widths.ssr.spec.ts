// Rendering on the server makes Angular replace DOM globals of this worker for good. Vitest only
// shares a worker between specs with equal environment options, so setting one here gives this spec
// a worker of its own.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/grid-widths" }

import type { ApplicationConfig, ApplicationRef } from '@angular/core';
import {
  Component,
  ErrorHandler,
  Injector,
  destroyPlatform,
  mergeApplicationConfig,
  provideZonelessChangeDetection,
  viewChild
} from '@angular/core';
import { bootstrapApplication, provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import type { ColumnDef } from '../common/table-features.type';
import { NatTableState } from '../domain-logic/table.state';
import { NatTable } from '../static-table/static-table';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatGrid } from './table';

type Item = { id: string; name: string; price: number };

@Component({
  selector: 'test-grid-widths-host',
  imports: [NatGrid, NatTable, TestTableSurface],
  template: `
    <nat-table-surface [enableColumnResizing]="true" [state]="state" data-testid="grid">
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Items" />
    </nat-table-surface>
    <nat-table-surface [enableColumnResizing]="true" data-testid="static">
      <nat-table [columns]="columns" [data]="rows" accessibleName="Items" />
    </nat-table-surface>
  `
})
class GridWidthsHost {
  public readonly grid = viewChild.required<NatGrid<Item>>(NatGrid);
  public readonly gridInjector = viewChild.required(NatGrid, { read: Injector });
  protected readonly state = { columnSizing: { id: 90 }, columnPinning: { start: ['id', 'name'], end: [] } };
  protected readonly rows: Item[] = [{ id: 'a', name: 'Apple', price: 1 }];
  protected readonly columns: ColumnDef<Item>[] = [
    { accessorKey: 'id', header: 'Id' },
    { accessorKey: 'name', header: 'Name', size: 200 },
    { accessorKey: 'price', header: 'Price', size: 100, maxSize: 120 }
  ];
}

class ExtendedGrid extends NatGrid<Item> {
  public static readOffsets(grid: NatGrid<Item>): (number | null)[] {
    return Object.values((grid as ExtendedGrid).columnRenderStates()).map(({ left }) => left);
  }
}

const TAG = 'test-grid-widths-host';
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

describe('FEATURE: Column widths from the server', () => {
  let app: ApplicationRef | undefined;

  beforeEach(() => {
    destroyPlatform();
  });

  afterEach(() => {
    app?.destroy();
    destroyPlatform();
    vi.restoreAllMocks();
  });

  describe('GIVEN: a resizable grid that the server rendered', () => {
    describe('WHEN: the app takes it over', () => {
      it('THEN: it keeps the column widths that the server described in CSS', async () => {
        const logError = vi.spyOn(console, 'error');
        const html = await renderApplication(async (context) => bootstrapApplication(GridWidthsHost, serverConfig(), context), {
          allowedHosts: ['example.test'],
          document: `<!doctype html><html><head></head><body><${TAG}></${TAG}></body></html>`,
          url: 'https://example.test/grid-widths'
        });
        const page = new DOMParser().parseFromString(html, 'text/html');

        document.head.innerHTML = page.head.innerHTML;
        document.body.innerHTML = page.body.innerHTML;

        const columns = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="nat-table-col"]'));
        const served = columns();

        expect(served.map((column) => column.getAttribute('style'))).toStrictEqual([
          'width: 90px;',
          'width: calc(48px + round(down, var(--sys-nat-table-space) * 200 / 200 + 0.0078125px, 1px) - 0px);',
          'width: calc(48px + min(72px, round(down, 100 * var(--sys-nat-table-share) + 0.0078125px, 1px)));'
        ]);

        const insets = (): string[] =>
          Array.from(
            document.querySelectorAll<HTMLElement>(
              '[data-testid="grid"] :is([data-testid="nat-table-header-name"], [data-testid="nat-table-cell-name"])'
            ),
            (cell) => cell.style.insetInlineStart
          );

        expect(insets()).toStrictEqual(['calc(90px)', 'calc(90px)']);

        app = await bootstrapApplication(GridWidthsHost, config);
        await app.whenStable();

        const hydrated = columns();

        expect(insets()).toStrictEqual(['calc(90px)', 'calc(90px)']);
        expect(hydrated).toHaveLength(served.length);
        expect(hydrated.every((column, index) => column === served[index])).toBe(true);
        expect(document.querySelectorAll('[data-testid="static"] [data-testid="nat-table-col"]')).toHaveLength(0);
        expect(handleError).not.toHaveBeenCalled();
        expect(logError).not.toHaveBeenCalled();

        const host = app.components[0].instance as GridWidthsHost;

        expect(ExtendedGrid.readOffsets(host.grid())).toStrictEqual([0, 90, null]);

        host.gridInjector().get(NatTableState).regionViewportWidth.set(600);
        await app.whenStable();

        expect(insets()).toStrictEqual(['90px', '90px']);
        expect(ExtendedGrid.readOffsets(host.grid())).toStrictEqual([0, 90, null]);
      });
    });
  });
});
