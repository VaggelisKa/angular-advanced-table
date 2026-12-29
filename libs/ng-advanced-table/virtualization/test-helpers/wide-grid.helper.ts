import type { Type } from '@angular/core';
import { Component, inject, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import { NatGrid, NatTableService, flexRenderComponent } from 'ng-advanced-table';
import type { ColumnDef } from 'ng-advanced-table';

import { NatTableVirtualize } from '../feature/table-virtualize.directive';
import { mockIntersectionObserver, notifyIntersection } from './intersection-observer.helper';
import { mockResizeObserver, notifyResize } from './resize-observer.helper';
import { queryRequired } from './table-dom.helper';

type WideRow = { readonly id: string; readonly group: string };

const REGION = '[data-testid="nat-table-region"]';

export const COLUMN_COUNT = 40;

const COLUMN_WIDTH = 100;

export const TABLE_WIDTH = COLUMN_COUNT * COLUMN_WIDTH;

/** Eight columns fit in the view. */
export const VIEW_WIDTH = 800;

/** What the browser would lay out. */
export const layout = { width: VIEW_WIDTH, isPageRightToLeft: false, isGridRightToLeft: false };

export const buildColumn = (index: number, content?: Type<unknown>): ColumnDef<WideRow, unknown> => ({
  id: `c${index}`,
  header: `Column ${index}`,
  size: COLUMN_WIDTH,
  enablePinning: true,
  accessorFn: ({ id, group }) => (index === 1 ? group : `${id}:${index}`),
  cell: (info) => (content ? flexRenderComponent(content) : info.getValue<string>())
});

export const buildColumns = (count = COLUMN_COUNT): ColumnDef<WideRow, unknown>[] =>
  Array.from({ length: count }, (_, index) => buildColumn(index));

export const buildWideRows = (count: number): WideRow[] =>
  Array.from({ length: count }, (_, index) => ({ id: `r${index}`, group: `group ${Math.floor(index / 3)}` }));

const rowId = ({ id }: WideRow): string => id;

@Component({
  selector: 'test-wide-host',
  imports: [NatGrid, NatTableVirtualize],
  providers: [NatTableService],
  template: `
    <nat-grid
      [columns]="columns()"
      [data]="rows()"
      [getRowId]="rowId"
      [natTableVirtualize]="{ rowHeight: 40 }"
      [remoteRowCount]="remoteRowCount()"
      [subHeaderColumn]="subHeaderColumn()"
      [subHeaderLayout]="subHeaderLayout()"
      accessibleName="Wide" />
  `
})
export class WideHost {
  public readonly columns = signal(buildColumns());
  public readonly rows = signal(buildWideRows(100));
  public readonly remoteRowCount = signal<number | undefined>(undefined);
  public readonly subHeaderColumn = signal<string | undefined>(undefined);
  public readonly subHeaderLayout = signal<'colspan' | 'cells'>('colspan');
  public readonly grid = viewChild.required<NatGrid<WideRow>>(NatGrid);
  public readonly service = inject(NatTableService);
  protected readonly rowId = rowId;
}

const tableLeft = (region: HTMLElement): number =>
  layout.isPageRightToLeft ? layout.width - region.scrollLeft - TABLE_WIDTH : -region.scrollLeft;

/** jsdom has no layout. Every column is 100 px wide and every row 40 px high. */
const measure = (element: Element): DOMRect => {
  const region = element.closest<HTMLElement>(REGION);

  if (!region || element === region) return new DOMRect(0, 0, layout.width, 200);

  const left = tableLeft(region);

  if (element.matches('table')) return new DOMRect(left, 0, TABLE_WIDTH, 4040);

  if (element.matches('tbody')) return new DOMRect(left, 40 - region.scrollTop, TABLE_WIDTH, 4000);

  const place = Number((element as HTMLElement).dataset['columnId']?.slice(1) ?? 0);

  return new DOMRect(
    layout.isGridRightToLeft ? left + TABLE_WIDTH - (place + 1) * COLUMN_WIDTH : left + place * COLUMN_WIDTH,
    0,
    COLUMN_WIDTH,
    40
  );
};

/** From the first to the last number, both included. */
export const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, index) => from + index);

export const mockLayout = (): void => {
  Object.assign(layout, { width: VIEW_WIDTH, isPageRightToLeft: false, isGridRightToLeft: false });

  mockResizeObserver();
  mockIntersectionObserver();
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
    return this.matches(REGION) ? 200 : 0;
  });
  vi.spyOn(globalThis, 'getComputedStyle').mockImplementation(() => {
    const style: Partial<CSSStyleDeclaration> = { direction: layout.isPageRightToLeft ? 'rtl' : 'ltr', top: 'auto' };

    return style as CSSStyleDeclaration;
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return measure(this);
  });
};

export const drawnIn = (row: HTMLTableRowElement): number[] =>
  [...row.cells].flatMap(({ dataset }) => (dataset['columnId'] ? [Number(dataset['columnId'].slice(1))] : []));

/** The number of columns that each gap covers. */
export const gapsIn = (row: HTMLTableRowElement): number[] =>
  [...row.cells].filter(({ dataset }) => dataset['testid'] === 'nat-table-column-gap').map(({ colSpan }) => colSpan);

/** The row and column with focus. */
export const focusedPlace = (): (string | undefined)[] => {
  const active = document.activeElement as HTMLElement;

  return [active.closest('tr')?.dataset['rowIndex'], active.dataset['columnId']];
};

export const sendKey = (key: string, init: KeyboardEventInit = {}): void => {
  document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
};

export class WidePage {
  private constructor(
    public readonly fixture: ComponentFixture<WideHost>,
    public readonly region: HTMLElement
  ) {}

  public static async open(setUp?: (host: WideHost) => void): Promise<WidePage> {
    const fixture = TestBed.createComponent(WideHost);

    setUp?.(fixture.componentInstance);
    await fixture.whenStable();

    return new WidePage(fixture, queryRequired(fixture, REGION));
  }

  public get host(): WideHost {
    return this.fixture.componentInstance;
  }

  public async nextFrame(): Promise<void> {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });
    await this.fixture.whenStable();
  }

  public async resize(width: number): Promise<void> {
    layout.width = width;
    notifyResize(new DOMRect(0, 0, width, 200));

    if (width === 0) notifyIntersection(width);
    await this.nextFrame();
  }

  public async scrollSideways(left: number): Promise<void> {
    this.region.scrollLeft = left;
    this.region.dispatchEvent(new Event('scroll'));
    await this.nextFrame();
  }

  /** A scrolled region goes back to its start. */
  public async turnPage(isPageRightToLeft: boolean): Promise<void> {
    layout.isPageRightToLeft = isPageRightToLeft;
    this.region.scrollLeft = 0;
    notifyIntersection(layout.width);
    await this.nextFrame();
  }

  public async press(key: string, init?: KeyboardEventInit): Promise<void> {
    sendKey(key, init);
    await this.nextFrame();
  }

  public row(index = 0): HTMLTableRowElement {
    return queryRequired<HTMLTableRowElement>(this.fixture, `[data-testid="nat-table-row"][data-row-index="${index}"]`);
  }

  public cell(column: number): HTMLElement {
    const found = [...this.row().cells].find(({ dataset }) => dataset['columnId'] === `c${column}`);

    if (!found) throw new Error(`Expected column ${column} to be drawn.`);

    return found;
  }
}
