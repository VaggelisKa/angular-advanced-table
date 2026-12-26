// Rendering on the server makes Angular replace DOM globals of this worker for
// good. Vitest only shares a worker between specs with equal environment
// options, so setting one here gives this spec a worker of its own.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/page-size" }

import { Component, destroyPlatform, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import { NatGrid } from 'ng-advanced-table';

import { baseColumns, buildRows } from '../../test-helpers/table-data.helper';
import { NatTablePagination } from '../table-pagination/table-pagination';
import { NatTableSurface } from '../table-surface/table-surface';
import { NatTablePageSize } from './table-page-size';

const TAG = 'nat-server-page-size-host';

@Component({
  selector: 'nat-server-page-size-host',
  imports: [NatGrid, NatTablePageSize, NatTablePagination, NatTableSurface],
  template: `
    <nat-table-surface [initialState]="{ pagination: { pageIndex: 0, pageSize: 25 } }">
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Operations table" />
      <nat-table-page-size [pageSizeOptions]="[10, 25, 50]" />
      <nat-table-pagination [pageSizeOptions]="[10, 25, 50]" />
    </nat-table-surface>
  `
})
class ServerPageSizeHost {
  protected readonly rows = buildRows(60);
  protected readonly columns = baseColumns;
}

describe('FEATURE: page size box that the server rendered', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  afterEach(() => {
    destroyPlatform();
  });

  describe('GIVEN: a starting page size that is not the first option', () => {
    describe('WHEN: the page has not started the app yet', () => {
      it('THEN: both controls show the page size in use', async () => {
        const html = await renderApplication(
          async (context) =>
            bootstrapApplication(
              ServerPageSizeHost,
              { providers: [provideZonelessChangeDetection(), provideServerRendering()] },
              context
            ),
          {
            allowedHosts: ['example.test'],
            document: `<!doctype html><html><head></head><body><${TAG}></${TAG}></body></html>`,
            url: 'https://example.test/page-size'
          }
        );
        const page = new DOMParser().parseFromString(html, 'text/html');
        const shownIn = (testId: string): string | undefined =>
          page.querySelector<HTMLSelectElement>(`[data-testid="${testId}"]`)?.value;

        expect(shownIn('nat-table-page-size')).toBe('25');
        expect(shownIn('nat-table-pagination-page-size')).toBe('25');
      });
    });
  });
});
