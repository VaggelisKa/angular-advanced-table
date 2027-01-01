import { Component, ViewEncapsulation, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatGrid, NatTableService, NatTableSubHeaderTemplate } from 'ng-advanced-table';

import { buildRows, columns } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { NatTableVirtualize } from './table-virtualize.directive';

const REGION = '[data-testid="nat-table-region"]';

const stableRowId = (row: Row): string => row.id;

@Component({
  selector: 'test-shadow-root-host',
  imports: [NatGrid, NatTableSubHeaderTemplate, NatTableVirtualize],
  encapsulation: ViewEncapsulation.ShadowDom,
  providers: [NatTableService],
  template: `
    <nat-grid
      [columns]="columns"
      [data]="rows()"
      [getRowId]="getRowId"
      [natTableVirtualize]="{ rowHeight: 40 }"
      accessibleName="Services"
      subHeaderColumn="region">
      <ng-template let-value natTableSubHeader>
        <input [attr.data-testid]="'note-' + value" aria-label="Note" />
      </ng-template>
    </nat-grid>
  `
})
class ShadowRootHost {
  /** A hundred rows in ten groups of ten, from region-0 to region-9. */
  public readonly rows = signal(buildRows(100).map((row, index): Row => ({ ...row, region: `region-${Math.floor(index / 10)}` })));
  protected readonly columns = columns;
  protected readonly getRowId = stableRowId;
}

describe('FEATURE: focus in a virtualized grid inside a shadow root', () => {
  let fixture: ComponentFixture<ShadowRootHost>;
  let root: ShadowRoot;

  const query = (selector: string): HTMLElement => {
    const element = root.querySelector<HTMLElement>(selector);

    if (!element) {
      throw new Error(`Expected to find an element matching "${selector}".`);
    }

    return element;
  };

  const scrollTo = async (top: number): Promise<void> => {
    const region = query(REGION);

    region.scrollTop = top;
    region.dispatchEvent(new Event('scroll'));
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });
    await fixture.whenStable();
  };

  beforeEach(async () => {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
      return this.matches(REGION) ? 200 : 0;
    });
    // The body moves up by the scrolled distance, like in a browser.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return new DOMRect(0, this.tagName === 'TBODY' ? -(this.closest(REGION)?.scrollTop ?? 0) : 0, 0, 0);
    });

    await TestBed.configureTestingModule({
      imports: [ShadowRootHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
    fixture = TestBed.createComponent(ShadowRootHost);
    root = (fixture.nativeElement as HTMLElement).shadowRoot as ShadowRoot;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GIVEN: a reader in a sub-header far down', () => {
    describe('WHEN: new data moves their group to the top', () => {
      it('THEN: the grid follows the group, and the input keeps focus', async () => {
        await fixture.whenStable();
        await scrollTo(3000);

        const input = query('[data-testid="note-region-7"]');

        input.focus();
        fixture.componentInstance.rows.update((rows) => rows.filter(({ region }) => region >= 'region-5').reverse());
        await fixture.whenStable();

        expect(root.activeElement).toBe(input);
        expect(query(REGION).scrollTop).toBe(880);
      });
    });
  });
});
