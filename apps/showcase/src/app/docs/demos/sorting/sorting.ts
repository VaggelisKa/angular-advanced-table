import { Component, computed, signal } from '@angular/core';

import { NatTable } from 'ng-advanced-table';
import type { NatTableQueryState } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

import { DemoAside, DemoFacts, DemoLayout, DemoSection } from '../../../ui';
import type { DemoFact } from '../../../ui';
import { DEMO_ITEMS, demoItemColumns } from '../demo-data';

@Component({
  selector: 'app-sorting',
  imports: [NatTable, NatTableSurface, DemoAside, DemoFacts, DemoLayout, DemoSection],
  templateUrl: './sorting.html',
  styles: `
    :host {
      display: grid;
      gap: 24px;
    }
  `
})
export class Sorting {
  protected readonly data = DEMO_ITEMS;
  protected readonly columns = demoItemColumns;

  protected readonly tableQuery = signal<Partial<NatTableQueryState>>({
    sorting: [{ id: 'name', desc: false }]
  });

  protected readonly sortFacts = computed<DemoFact[]>(() => {
    const sorting = this.tableQuery().sorting;
    const entry = sorting?.[0];

    return [
      {
        label: 'Current state',
        value: entry ? `${entry.id} (${entry.desc ? 'desc' : 'asc'})` : 'None',
        testId: 'sorting-current-state'
      }
    ];
  });

  protected sortBy(id: string, dir: 'asc' | 'desc'): void {
    this.tableQuery.update((current) => ({
      ...current,
      sorting: [{ id, desc: dir === 'desc' }]
    }));
  }

  protected clearSort(): void {
    this.tableQuery.update((current) => ({
      ...current,
      sorting: []
    }));
  }

  protected readonly multiSortQuery = signal<Partial<NatTableQueryState>>({
    sorting: []
  });

  protected readonly multiSortFacts = computed<DemoFact[]>(() => {
    const sorting = this.multiSortQuery().sorting;

    return [
      {
        label: 'Priority order',
        value: sorting?.length
          ? sorting.map((entry, index) => `${index + 1}. ${entry.id} (${entry.desc ? 'desc' : 'asc'})`).join(', ')
          : 'None',
        testId: 'sorting-priority-order'
      }
    ];
  });

  protected applyMultiPreset(): void {
    this.multiSortQuery.update((current) => ({
      ...current,
      sorting: [
        { id: 'category', desc: false },
        { id: 'value', desc: true }
      ]
    }));
  }

  protected clearMultiSort(): void {
    this.multiSortQuery.update((current) => ({ ...current, sorting: [] }));
  }
}
