import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import { queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTable } from './static-table';

type Item = { readonly id: string };

@Component({
  selector: 'test-static-headers-host',
  imports: [NatTable, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-table [columns]="columns()" [data]="items" accessibleName="Orders" />
    </nat-table-surface>
  `
})
class StaticHeadersHost {
  public readonly items: Item[] = [{ id: 'one' }];
  public readonly columns = signal<ColumnDef<Item, unknown>[]>([]);
}

describe('FEATURE: NatTable text headers', () => {
  let fixture: ComponentFixture<StaticHeadersHost>;

  const header = (id: string): HTMLElement => queryRequired(fixture, `[data-testid="nat-table-header-${id}"]`);

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(StaticHeadersHost);
    await fixture.whenStable();
  });

  describe('GIVEN: one column with a text header and one whose header function returns the same text', () => {
    describe('WHEN: the table renders them', () => {
      // Text headers skip FlexRender (static-table.plain-cells.spec.ts counts it) and function headers use it, so both have to agree.
      it.each([
        ['plain text', 'Code'],
        ['no text', ''],
        ['repeated spaces', '  Two   spaces  '],
        ['a line break', 'One\nTwo'],
        ['markup', '<b>Bold</b> & "quoted"'],
        ['right-to-left text', 'العمود']
      ])('THEN: both headers show %s exactly the same', async (_, text) => {
        fixture.componentInstance.columns.set([
          { id: 'text', accessorKey: 'id', header: text },
          { id: 'function', accessorKey: 'id', header: (): string => text }
        ]);
        await fixture.whenStable();

        expect(header('text').textContent).toBe(header('function').textContent);
        expect(header('text').textContent).toContain(text);
        expect(header('text').querySelector('b')).toBeNull();
      });
    });
  });
});
