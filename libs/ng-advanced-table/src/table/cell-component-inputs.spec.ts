import { Component, input, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { Column, ColumnDef } from '../common/table-features.type';
import { NatTable } from '../static-table/static-table';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatGrid } from './table';

type Task = { id: string };

@Component({ selector: 'test-badge', template: '<span data-testid="badge">{{ label() }} {{ column()?.id }}</span>' })
class Badge {
  public readonly label = input('none');
  public readonly column = input<Column<Task>>();
}

@Component({
  selector: 'test-badge-host',
  imports: [NatGrid, NatTable, TestTableSurface],
  template: `
    <nat-table-surface><nat-table [columns]="columns" [data]="rows()" accessibleName="Table" /></nat-table-surface>
    <nat-table-surface><nat-grid [columns]="columns" [data]="rows()" accessibleName="Grid" /></nat-table-surface>
  `
})
class BadgeHost {
  public readonly labelled = signal(true);
  public readonly rows = signal<Task[]>([{ id: 'a' }]);
  protected readonly columns: ColumnDef<Task>[] = [
    { accessorKey: 'id', header: 'Id' },
    { id: 'badge', header: 'Badge', cell: () => (this.labelled() ? flexRenderComponent(Badge, { inputs: { label: 'new' } }) : Badge) }
  ];
}

describe('FEATURE: Inputs of components in NatTable and NatGrid cells', () => {
  let fixture: ComponentFixture<BadgeHost>;

  const badges = (): HTMLElement[] => queryAll(fixture, '[data-testid="badge"]');
  const texts = (): string[] => badges().map((badge) => badge.textContent.trim());
  const label = async (labelled: boolean): Promise<void> => {
    fixture.componentInstance.labelled.set(labelled);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(BadgeHost);
    await fixture.whenStable();
  });

  describe('GIVEN: a callback that returns a component with inputs of its own', () => {
    describe('WHEN: it returns the bare component, and then the inputs again', () => {
      it('THEN: the component never keeps an input from the other form', async () => {
        expect(texts()).toStrictEqual(['new', 'new']);

        await label(false);
        expect(texts()).toStrictEqual(['none badge', 'none badge']);

        await label(true);
        expect(texts()).toStrictEqual(['new', 'new']);
      });
    });
  });

  describe('GIVEN: a callback that keeps returning the bare component', () => {
    describe('WHEN: the row gets a new record', () => {
      it('THEN: the component stays', async () => {
        await label(false);
        const before = badges();

        fixture.componentInstance.rows.set([{ id: 'a' }]);
        await fixture.whenStable();
        expect(before.map(({ isConnected }) => isConnected)).toStrictEqual([true, true]);
      });
    });
  });
});
