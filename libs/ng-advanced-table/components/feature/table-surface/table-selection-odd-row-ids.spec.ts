import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef, NatTableUserState } from 'ng-advanced-table';
import { NatGrid } from 'ng-advanced-table';

import { withNatTableSelectionColumn } from '../../ui/table-selection/with-table-selection-column';
import { NatTableSurface } from './table-surface';

type RowSelection = NatTableUserState['rowSelection'];
type Part = { readonly key: string; readonly name: string };

const getPartKey = ({ key }: Part): string => key;

@Component({
  selector: 'nat-odd-row-ids-host',
  imports: [NatGrid, NatTableSurface],
  template: `
    <nat-table-surface [state]="{ rowSelection: selection() }" (rowSelectionChange)="onSelectionChange($event)">
      <nat-grid [columns]="columns" [data]="parts" [enableRowSelection]="true" [getRowId]="getRowId" accessibleName="Parts" />
    </nat-table-surface>
  `
})
class OddRowIdsHost {
  protected readonly columns = withNatTableSelectionColumn<Part>([
    { accessorKey: 'name', header: 'Name', meta: { label: 'Name', rowHeader: true } } satisfies ColumnDef<Part>
  ]);

  protected readonly parts: readonly Part[] = ['', 'a', 'b', 'a|b'].map((key) => ({ key, name: `Part ${key}` }));

  public readonly selection = signal<RowSelection>({});
  public readonly changes: RowSelection[] = [];

  protected readonly getRowId = getPartKey;

  protected onSelectionChange(selection: RowSelection): void {
    this.changes.push(selection);
    this.selection.set(selection);
  }
}

describe('FEATURE: selecting rows with unusual ids', () => {
  let fixture: ComponentFixture<OddRowIdsHost>;
  let host: OddRowIdsHost;

  const find = <T extends HTMLElement>(testId: string): T[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<T>(`[data-testid="${testId}"]`));

  const clickRow = async (index: number): Promise<void> => {
    // The first checkbox selects all rows.
    find<HTMLInputElement>('nat-table-selection-checkbox')[index + 1].click();
    await fixture.whenStable();
  };

  const announcement = (): string => find('nat-table-live-region')[0].textContent.trim();

  beforeEach(async () => {
    fixture = TestBed.createComponent(OddRowIdsHost);
    host = fixture.componentInstance;
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  describe('GIVEN: a row whose id is empty', () => {
    describe('WHEN: it is the only row that is ticked and unticked', () => {
      it('THEN: both changes are reported and announced', async () => {
        await clickRow(0);

        expect(host.changes).toStrictEqual([{ ['']: true }]);
        expect(announcement()).toBe('1 row selected.');

        await clickRow(0);

        expect(host.changes).toStrictEqual([{ ['']: true }, {}]);
        expect(announcement()).toBe('Selection cleared.');
      });
    });
  });

  describe('GIVEN: a row whose id joins the ids of two other rows with a bar', () => {
    describe('WHEN: the app selects it in place of those two', () => {
      it('THEN: the new count is announced', async () => {
        host.selection.set({ a: true, b: true });
        await fixture.whenStable();

        expect(announcement()).toBe('2 rows selected.');

        host.selection.set({ ['a|b']: true });
        await fixture.whenStable();

        expect(announcement()).toBe('1 row selected.');
      });
    });
  });
});
