import { Component, provideZonelessChangeDetection, signal, viewChildren } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { NatTableUserState } from '../common/table-state.type';
import { NatTableState } from '../domain-logic/table.state';
import type { CellCallback } from '../test-helpers/static-content-host.helper';
import { custom, doneColumn, idColumn } from '../test-helpers/static-content-host.helper';
import { Units } from '../test-helpers/static-value-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatTable } from './static-table';

@Component({
  selector: 'test-paired-tables',
  imports: [NatTable, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()">
      <nat-table [columns]="columns()" [data]="rows" accessibleName="First">
        @if (projected() === 0) {
          <ng-template let-value natTableCell="done">first {{ value }}</ng-template>
        }
      </nat-table>
      <nat-table [columns]="columns()" [data]="rows" accessibleName="Second">
        @if (projected() === 1) {
          <ng-template let-value natTableCell="done">second {{ value }}</ng-template>
        }
      </nat-table>
    </nat-table-surface>
    <nat-table-surface [state]="state()">
      <nat-table [columns]="columns()" [data]="rows" accessibleName="Third">
        @if (projected() === 2) {
          <ng-template let-value natTableCell="done">third {{ value }}</ng-template>
        }
      </nat-table>
    </nat-table-surface>
  `
})
class PairedTables {
  public readonly states = viewChildren(NatTable, { read: NatTableState });
  public readonly rows = [{ id: 'a', done: 1, owner: { name: 'A' } }];
  public readonly factor = signal(1);
  public readonly read = vi.fn<CellCallback>(({ getValue }) =>
    flexRenderComponent(Units, { inputs: { value: getValue<number>() * this.factor() } })
  );

  public readonly columns = signal([idColumn, custom(doneColumn, this.read)]);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly projected = signal(0);
}

describe('FEATURE: Projected templates in tables sharing column definitions', () => {
  describe('GIVEN: two tables on one surface and another bound to the same state and data', () => {
    describe('WHEN: the projected table changes with a signal read by the common callback', () => {
      it('THEN: each visible callback runs once in its own table', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(PairedTables);
        const host = fixture.componentInstance;
        const cells = (): string[] => queryAll(fixture, '[data-testid="nat-table-cell-done"]').map((node) => node.textContent.trim());

        await fixture.whenStable();
        const columns = host.states().map((state) => state.table.getColumn('done'));

        expect(host.states()).toHaveLength(3);
        expect(new Set(host.states()).size).toBe(3);
        expect(new Set(columns).size).toBe(3);
        expect(cells()).toStrictEqual(['first 1', '1', '1']);

        for (const index of [1, 2, 0, 2, 1, 0]) {
          host.read.mockClear();
          host.projected.set(index);
          host.factor.update((current) => current + 1);
          await fixture.whenStable();
          const expected = new Array<string>(3).fill(String(host.factor()));

          expected[index] = ['first 1', 'second 1', 'third 1'][index];

          expect(cells()).toStrictEqual(expected);
          expect(host.read).toHaveBeenCalledTimes(2);
          expect(new Set(host.read.mock.calls.map(([{ column }]) => column))).toStrictEqual(
            new Set(columns.filter((_, i) => i !== index))
          );
        }

        host.read.mockClear();
        host.state.set({ columnVisibility: { done: false } });
        host.factor.set(20);
        await fixture.whenStable();
        expect(cells()).toStrictEqual([]);
        expect(host.read).not.toHaveBeenCalled();

        host.projected.set(1);
        host.columns.set([idColumn, custom(doneColumn, host.read)]);
        host.state.set({ columnVisibility: {} });
        await fixture.whenStable();
        expect(cells()).toStrictEqual(['20', 'second 1', '20']);
        expect(host.read).toHaveBeenCalledTimes(2);
        expect(new Set(host.states().map((state) => state.table.getColumn('done'))).size).toBe(3);
      });
    });
  });
});
