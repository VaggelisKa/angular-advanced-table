import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { Type } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatList } from '../list/list';
import { NatTable } from '../static-table/static-table';
import { buildRows, columns } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatGrid } from './table';

abstract class BoundTemplatesHost {
  public readonly rows = signal<Row[]>(buildRows(2));
  public readonly columns = columns;
  public readonly ids = signal(['status', 'region']);
  public readonly conditionalId = signal('');
}

@Component({
  selector: 'test-bound-grid-templates-host',
  imports: [NatGrid, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-grid [columns]="columns" [data]="rows()" accessibleName="Operations">
        @for (id of ids(); track id) {
          <ng-template [natTableCell]="id" let-value>
            <span [attr.data-template-id]="id" data-testid="bound-template">{{ value }}</span>
          </ng-template>
        }
        @if (conditionalId(); as id) {
          <ng-template [natTableCell]="id" let-value>
            <span data-testid="conditional-template">{{ value }}</span>
          </ng-template>
        }
      </nat-grid>
    </nat-table-surface>
  `
})
class GridBoundTemplatesHost extends BoundTemplatesHost {}

@Component({
  selector: 'test-bound-table-templates-host',
  imports: [NatTable, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-table [columns]="columns" [data]="rows()" accessibleName="Operations">
        @for (id of ids(); track id) {
          <ng-template [natTableCell]="id" let-value>
            <span [attr.data-template-id]="id" data-testid="bound-template">{{ value }}</span>
          </ng-template>
        }
        @if (conditionalId(); as id) {
          <ng-template [natTableCell]="id" let-value>
            <span data-testid="conditional-template">{{ value }}</span>
          </ng-template>
        }
      </nat-table>
    </nat-table-surface>
  `
})
class TableBoundTemplatesHost extends BoundTemplatesHost {}

@Component({
  selector: 'test-bound-list-templates-host',
  imports: [NatList, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-list [columns]="columns" [data]="rows()" accessibleName="Operations">
        @for (id of ids(); track id) {
          <ng-template [natTableCell]="id" let-value>
            <span [attr.data-template-id]="id" data-testid="bound-template">{{ value }}</span>
          </ng-template>
        }
        @if (conditionalId(); as id) {
          <ng-template [natTableCell]="id" let-value>
            <span data-testid="conditional-template">{{ value }}</span>
          </ng-template>
        }
      </nat-list>
    </nat-table-surface>
  `
})
class ListBoundTemplatesHost extends BoundTemplatesHost {}

const boundText = (fixture: ComponentFixture<unknown>, id: string): string[] =>
  queryAll(fixture, `[data-testid="bound-template"][data-template-id="${id}"]`).map((element) => element.textContent.trim());

const conditionalText = (fixture: ComponentFixture<unknown>): string[] =>
  queryAll(fixture, '[data-testid="conditional-template"]').map((element) => element.textContent.trim());

const render = async (host: Type<BoundTemplatesHost>): Promise<ComponentFixture<BoundTemplatesHost>> => {
  const fixture = TestBed.createComponent(host);

  await fixture.whenStable();

  return fixture;
};

describe('FEATURE: natTableCell templates with a bound id inside control flow', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  describe.each([
    ['nat-grid', GridBoundTemplatesHost],
    ['nat-table', TableBoundTemplatesHost],
    ['nat-list', ListBoundTemplatesHost]
  ])('GIVEN: %s with templates declared in @for and @if', (_renderer, host) => {
    describe('WHEN: it first renders', () => {
      it('THEN: it renders the template of each id in @for', async () => {
        const fixture = await render(host);
        const rows = fixture.componentInstance.rows();

        expect(boundText(fixture, 'status')).toEqual(rows.map((row) => row.status));
        expect(boundText(fixture, 'region')).toEqual(rows.map((row) => row.region));
      });
    });

    describe('WHEN: the ids in @for change', () => {
      it('THEN: it adds and removes the matching templates', async () => {
        const fixture = await render(host);
        const rows = fixture.componentInstance.rows();

        fixture.componentInstance.ids.set(['name', 'status']);
        await fixture.whenStable();

        expect(boundText(fixture, 'name')).toEqual(rows.map((row) => row.name));
        expect(boundText(fixture, 'status')).toEqual(rows.map((row) => row.status));
        expect(boundText(fixture, 'region')).toEqual([]);
      });
    });

    describe('WHEN: the @if turns on and off', () => {
      it('THEN: it renders the template only while the condition holds', async () => {
        const fixture = await render(host);
        const rows = fixture.componentInstance.rows();

        fixture.componentInstance.conditionalId.set('name');
        await fixture.whenStable();

        expect(conditionalText(fixture)).toEqual(rows.map((row) => row.name));

        fixture.componentInstance.conditionalId.set('');
        await fixture.whenStable();

        expect(conditionalText(fixture)).toEqual([]);
      });
    });

    describe('WHEN: the @if template has an id that matches no column', () => {
      it('THEN: it warns once and renders nothing for that template', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const fixture = await render(host);

        fixture.componentInstance.conditionalId.set('missing');
        await fixture.whenStable();
        fixture.componentInstance.rows.set(buildRows(3));
        await fixture.whenStable();

        const warnings = warn.mock.calls.filter(([message]) => String(message).includes('natTableCell="missing"'));

        expect(warnings).toHaveLength(1);
        expect(conditionalText(fixture)).toEqual([]);

        warn.mockRestore();
      });
    });
  });
});
