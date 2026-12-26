import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatGrid, NatTableService, NatTableSubHeaderTemplate } from 'ng-advanced-table';

import { buildRows, columns } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { NatTableVirtualize } from './table-virtualize.directive';

const REGION = '[data-testid="nat-table-region"]';
/** Scrolls to the sub-header of region-3, which rows 30 to 39 follow. */
const REGION_3 = 1320;
/** Scrolls to rows near the end, more than a window away from region-3. */
const FAR_AWAY = 3400;

const stableRowId = (row: Row): string => row.id;

/** A hundred rows in ten groups of ten, from region-0 to region-9. */
const buildGroupedRows = (): Row[] => buildRows(100).map((row, index) => ({ ...row, region: `region-${Math.floor(index / 10)}` }));

@Component({
  selector: 'test-sub-header-focus-host',
  imports: [NatGrid, NatTableSubHeaderTemplate, NatTableVirtualize],
  providers: [NatTableService],
  template: `
    <button data-testid="outside-button" type="button">Outside</button>
    <nat-grid
      [columns]="columns"
      [data]="rows()"
      [getRowId]="getRowId"
      [natTableVirtualize]="{ rowHeight: 40 }"
      accessibleName="Services by region"
      subHeaderColumn="region">
      <ng-template let-value natTableSubHeader>
        <input [attr.data-testid]="'note-' + value" aria-label="Note" />
      </ng-template>
    </nat-grid>
  `
})
class SubHeaderFocusHost {
  public readonly rows = signal(buildGroupedRows());
  public readonly grid = viewChild.required<NatGrid<Row>>(NatGrid);
  protected readonly columns = columns;
  protected readonly getRowId = stableRowId;
}

describe('FEATURE: focus in a sub-header of a virtualized grid', () => {
  let fixture: ComponentFixture<SubHeaderFocusHost>;
  let region: HTMLElement;

  const scrollTo = async (top: number): Promise<void> => {
    region.scrollTop = top;
    region.dispatchEvent(new Event('scroll'));
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });
    await fixture.whenStable();
  };

  const rowIndexes = (): number[] =>
    queryAll<HTMLTableRowElement>(fixture, '[data-testid="nat-table-row"]').map((row) => Number(row.dataset['rowIndex']));

  /** Types in the sub-header of region-3, the way a reader does after scrolling to it. */
  const typeNote = async (): Promise<HTMLInputElement> => {
    await scrollTo(REGION_3);

    const input = queryRequired<HTMLInputElement>(fixture, '[data-testid="note-region-3"]');

    input.focus();
    input.value = 'Draft';
    await fixture.whenStable();

    return input;
  };

  const focusRow = (index: number): HTMLElement => {
    const row = queryAll(fixture, '[data-testid="nat-table-row"]').find(({ dataset }) => dataset['rowIndex'] === String(index));
    const cell = row?.querySelector<HTMLElement>('[data-testid^="nat-table-cell-"]');

    if (!cell) {
      throw new Error(`Expected row ${index} to be mounted.`);
    }

    cell.focus();

    return cell;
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
      imports: [SubHeaderFocusHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
    fixture = TestBed.createComponent(SubHeaderFocusHost);
    await fixture.whenStable();
    region = queryRequired(fixture, REGION);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GIVEN: a reader who types in a sub-header', () => {
    describe('WHEN: they scroll it out of the mounted window', () => {
      it('THEN: it keeps its text and focus, and the grid stays where they scrolled', async () => {
        const input = await typeNote();

        await scrollTo(FAR_AWAY);

        expect(region.scrollTop).toBe(FAR_AWAY);
        expect(document.activeElement).toBe(input);
        expect(rowIndexes()[0]).toBe(30);
        expect(rowIndexes()[1]).toBeGreaterThan(60);

        await scrollTo(REGION_3);

        expect(queryRequired(fixture, '[data-testid="note-region-3"]')).toBe(input);
        expect(input.value).toBe('Draft');
      });

      it('THEN: it keeps focus when they scroll past it in small steps', async () => {
        const input = await typeNote();

        for (let top = REGION_3 + 400; top >= REGION_3 - 400; top -= 80) {
          await scrollTo(top);

          expect(document.activeElement, `at ${top}`).toBe(input);
        }

        await scrollTo(0);

        expect(document.activeElement).toBe(input);
        expect(rowIndexes().at(-1)).toBe(30);
      });

      it('THEN: it leaves the page once focus leaves the grid', async () => {
        const input = await typeNote();

        await scrollTo(FAR_AWAY);
        queryRequired<HTMLButtonElement>(fixture, '[data-testid="outside-button"]').focus();
        await fixture.whenStable();

        expect(input.isConnected).toBe(false);
        expect(rowIndexes()).not.toContain(30);
      });

      it('THEN: a click on an empty spot moves neither the grid nor focus back to a cell', async () => {
        const input = await typeNote();

        await scrollTo(FAR_AWAY);
        input.blur();
        await fixture.whenStable();
        await scrollTo(FAR_AWAY - 400);

        expect(region.scrollTop).toBe(FAR_AWAY - 400);
        expect(document.activeElement).toBe(document.body);
        expect(input.value).toBe('Draft');
        expect(input.isConnected).toBe(true);
      });

      it('THEN: it makes room for a row that gets focus next', async () => {
        const input = await typeNote();

        focusRow(35);
        await scrollTo(FAR_AWAY);

        expect(input.isConnected).toBe(false);
        expect(rowIndexes()[0]).toBe(35);
      });
    });

    describe('WHEN: they go to a row, click an empty spot and scroll away', () => {
      it('THEN: the sub-header leaves the page', async () => {
        const input = await typeNote();

        focusRow(35).blur();
        await fixture.whenStable();
        await scrollTo(FAR_AWAY);

        expect(input.isConnected).toBe(false);
      });
    });

    describe('WHEN: a sort gives their group another first row while it is out of view', () => {
      it('THEN: the grid follows the group, and the input keeps its text and focus', async () => {
        const input = await typeNote();

        await scrollTo(FAR_AWAY);
        fixture.componentInstance.grid().patchState({ sorting: [{ id: 'throughput', desc: true }] });
        await fixture.whenStable();

        expect(document.activeElement).toBe(input);
        expect(input.value).toBe('Draft');
        expect(region.scrollTop).toBe(REGION_3);
        expect(input.closest('tr')?.nextElementSibling?.getAttribute('data-row-id')).toBe('svc-00040');
      });
    });

    describe('WHEN: they go to a column header before new data changes the order', () => {
      it('THEN: the grid starts at the top again', async () => {
        await typeNote();

        queryRequired(fixture, '[data-testid="nat-table-header-name"]').focus();
        fixture.componentInstance.rows.update((rows) => [...rows].reverse());
        await fixture.whenStable();

        expect(region.scrollTop).toBe(0);
      });
    });

    describe('WHEN: new data moves their group and gives it another first row', () => {
      it('THEN: the grid follows the group, and the input keeps its text and focus', async () => {
        const input = await typeNote();

        await scrollTo(FAR_AWAY);
        fixture.componentInstance.rows.update((rows) => rows.filter(({ region: name }) => name >= 'region-3').reverse());
        await fixture.whenStable();

        expect(document.activeElement).toBe(input);
        expect(input.value).toBe('Draft');
        expect(rowIndexes()[0]).toBe(0);
        expect(region.scrollTop).toBeLessThan(200);
      });
    });

    describe('WHEN: new data moves their group to the end', () => {
      it('THEN: the input moves along and keeps focus', async () => {
        const input = await typeNote();

        fixture.componentInstance.rows.update((rows) =>
          rows.map((row) => (row.region === 'region-3' ? { ...row, region: 'region-last' } : row))
        );
        await fixture.whenStable();

        expect(document.activeElement).toBe(input);
        expect(queryRequired(fixture, '[data-testid="note-region-last"]')).toBe(input);
        expect(rowIndexes()).toContain(90);
      });
    });

    describe('WHEN: their group disappears', () => {
      it('THEN: the grid starts at the top again', async () => {
        const input = await typeNote();

        fixture.componentInstance.rows.update((rows) => rows.filter(({ region: name }) => name !== 'region-3'));
        await fixture.whenStable();

        expect(input.isConnected).toBe(false);
        expect(region.scrollTop).toBe(0);
      });
    });
  });

  describe('GIVEN: the cell of a sub-header has focus and is out of the mounted window', () => {
    describe.each([
      { key: 'ArrowUp', ctrlKey: false, row: 29 },
      { key: 'ArrowDown', ctrlKey: false, row: 30 },
      { key: 'PageDown', ctrlKey: false, row: 34 },
      { key: 'PageUp', ctrlKey: false, row: 25 },
      { key: 'End', ctrlKey: true, row: 99 }
    ])('WHEN: they press $key', ({ key, ctrlKey, row }) => {
      it(`THEN: focus moves from the sub-header to row ${row}`, async () => {
        const cell = (await typeNote()).closest('td');

        cell?.focus();
        await scrollTo(FAR_AWAY);

        expect(document.activeElement).toBe(cell);

        cell?.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey, bubbles: true, cancelable: true }));
        await fixture.whenStable();

        expect(document.activeElement?.closest('tr')?.dataset['rowIndex']).toBe(String(row));
      });
    });
  });
});
