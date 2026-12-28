import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatGrid } from './table';

type Item = { id: string; a: number; b: number; c: number };

const rowCount = 200;

@Component({
  selector: 'test-open-work',
  imports: [NatGrid, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-grid [columns]="columns" [data]="items" accessibleName="Items" />
    </nat-table-surface>
  `
})
class OpenWorkHost {
  public readonly items: Item[] = Array.from({ length: rowCount }, (_, i) => ({ id: `r${i}`, a: i, b: i, c: i }));
  public readonly columns: ColumnDef<Item>[] = ['id', 'a', 'b', 'c'].map((accessorKey) => ({ accessorKey, header: accessorKey }));
}

describe('FEATURE: Work done to open a large grid', () => {
  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a grid that renders every row', () => {
    describe('WHEN: it opens', () => {
      // Rows and cells that register one by one, as in `ngGrid`, have to be sorted.
      it('THEN: it never looks up the order of its cells', async () => {
        const compare = vi.spyOn(Node.prototype, 'compareDocumentPosition');

        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(OpenWorkHost);

        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="nat-table-row"]')).toHaveLength(rowCount);
        expect(compare).not.toHaveBeenCalled();
      });
    });
  });
});
