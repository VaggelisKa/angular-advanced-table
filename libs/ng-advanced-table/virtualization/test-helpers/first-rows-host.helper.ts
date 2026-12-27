import { Component, NgZone, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';

import { vi } from 'vitest';

import { NatTable, NatTableCellTemplate, NatTableService, NatTableSubHeaderTemplate, flexRenderComponent } from 'ng-advanced-table';
import type { ColumnDef, NatTableDataStatus } from 'ng-advanced-table';

import { NatTableFirstRows } from '../feature/table-first-rows.directive';
import { buildRows, columns } from './table-data.helper';
import type { Row } from './table-data.helper';
import { queryAll } from './table-dom.helper';

export const FIRST = 10;

export const TOTAL = 200;

export const ROW_HEIGHT = 40;

@Component({ selector: 'test-draft', template: '<input data-testid="draft" />' })
export class Draft {}

@Component({ selector: 'test-header', template: '<table><tbody><tr><td>Legend</td></tr></tbody></table>' })
export class TableInHeader {}

/** An input in every row, below a header with a table of its own. */
export const draftColumn: ColumnDef<Row, unknown> = {
  id: 'draft',
  header: () => flexRenderComponent(TableInHeader),
  cell: () => flexRenderComponent(Draft)
};

const fail = (): string => {
  throw new Error('Broken neighbor');
};

@Component({
  selector: 'test-first-rows-host',
  imports: [NatTable, NatTableCellTemplate, NatTableFirstRows, NatTableSubHeaderTemplate],
  providers: [NatTableService],
  template: `
    @if (shown()) {
      <nat-table
        [columns]="columns()"
        [data]="rows()"
        [dataStatus]="status()"
        [natTableFirstRows]="first()"
        [subHeaderColumn]="grouped() ? 'region' : undefined"
        accessibleName="Services"
        (rowActivate)="activations.push(isInZone())">
        @if (numbered()) {
          <ng-template let-position="rowIndex" natTableCell="name"
            ><span data-testid="position">{{ position }}</span></ng-template
          >
        }
        @if (grouped() && notes()) {
          <ng-template natTableSubHeader><input data-testid="group-note" /></ng-template>
        }
      </nat-table>
    }
    {{ broken() ? fail() : '' }}
  `
})
export class FirstRowsHost {
  public readonly shown = signal(true);
  public readonly rows = signal<readonly Row[]>(buildRows(TOTAL));
  public readonly columns = signal(columns);
  public readonly status = signal<NatTableDataStatus>('success');
  public readonly first = signal<number | string | boolean>(FIRST);
  public readonly grouped = signal(false);
  /** Whether group headers show a template with an input instead of their text. */
  public readonly notes = signal(true);
  /** Whether the name shows the place of its row instead. */
  public readonly numbered = signal(false);
  public readonly broken = signal(false);
  /** Whether each activation of a row ran in the Angular zone. */
  public readonly activations: boolean[] = [];
  protected readonly fail = fail;
  protected readonly isInZone = NgZone.isInAngularZone.bind(NgZone);
}

@Component({
  selector: 'test-default-first-rows-host',
  imports: [NatTable, NatTableFirstRows],
  providers: [NatTableService],
  template: `<nat-table [columns]="columns" [data]="rows" accessibleName="Services" natTableFirstRows />`
})
export class DefaultFirstRowsHost {
  protected readonly rows = buildRows(TOTAL);
  protected readonly columns = columns;
}

const rect = (top: number, bottom: number): DOMRect => new DOMRect(0, top, 100, bottom - top);

/** jsdom has no layout. */
export const layOut = (fixture: ComponentFixture<unknown>, scrollTop: number, regionHeight: number): void => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function measure(this: HTMLElement) {
    if (this.tagName === 'TBODY') return rect(-scrollTop, (this as HTMLTableSectionElement).rows.length * ROW_HEIGHT - scrollTop);

    const place = queryAll(fixture, '[data-testid="nat-table-row"]').indexOf(this);

    return place < 0 ? rect(0, regionHeight) : rect(place * ROW_HEIGHT - scrollTop, (place + 1) * ROW_HEIGHT - scrollTop);
  });
};
