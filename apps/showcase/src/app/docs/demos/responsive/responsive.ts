import { Component, computed, signal } from '@angular/core';

import { NatGrid } from 'ng-advanced-table';
import type { ColumnDef, NatTableQueryState } from 'ng-advanced-table';
import { NatTableSurface, withNatTableHeaderActions } from 'ng-advanced-table/components';

import { DemoAside, DemoFacts, DemoLayout, DemoSection, DemoToggleGroup } from '../../../ui';
import type { DemoFact, DemoToggleOption } from '../../../ui';
import { DEMO_ITEMS, demoItemBaseColumns } from '../demo-data';
import type { DemoItem } from '../demo-data';

type Viewport = 'desktop' | 'mobile';

const VIEWPORT_OPTIONS: readonly DemoToggleOption<Viewport>[] = [
  { value: 'desktop', label: 'Desktop' },
  { value: 'mobile', label: 'Mobile' }
];

@Component({
  selector: 'app-responsive',
  imports: [NatGrid, NatTableSurface, DemoAside, DemoFacts, DemoLayout, DemoSection, DemoToggleGroup],
  templateUrl: './responsive.html',
  styles: `
    :host {
      display: block;
    }
  `
})
export class Responsive {
  protected readonly data = DEMO_ITEMS;
  protected readonly viewportOptions = VIEWPORT_OPTIONS;

  // Simulated so that the pattern works on desktop. A real app uses a reactive viewport source
  // instead:
  //   isMobile = toSignal(
  //     inject(BreakpointObserver).observe('(max-width: 767px)').pipe(map((r) => r.matches)),
  //     { initialValue: false }
  //   );
  protected readonly viewport = signal<Viewport>('desktop');
  protected readonly isMobile = computed(() => this.viewport() === 'mobile');

  // Drops the sort and pin header UI on mobile, while TanStack sorting itself stays live.
  protected readonly columns = computed<ColumnDef<DemoItem, unknown>[]>(() => {
    const mobile = this.isMobile();

    return withNatTableHeaderActions(demoItemBaseColumns, {
      enableSortActions: !mobile,
      enableColumnPinActions: !mobile
    });
  });

  protected readonly tableQuery = signal<Partial<NatTableQueryState>>({
    sorting: [{ id: 'name', desc: false }]
  });

  protected readonly facts = computed<DemoFact[]>(() => {
    const sorting = this.tableQuery().sorting;
    const entry = sorting?.[0];

    return [
      {
        label: 'Mode',
        value: this.isMobile() ? 'Mobile (sort, pin, and resize UI hidden)' : 'Desktop',
        testId: 'responsive-mode'
      },
      {
        label: 'Current sort',
        value: entry ? `${entry.id} (${entry.desc ? 'desc' : 'asc'})` : 'None',
        testId: 'responsive-current-sort'
      }
    ];
  });

  // Updates the same state slice as the (now hidden) header sort button.
  protected sortByValue(): void {
    this.tableQuery.update((current) => ({
      ...current,
      sorting: [{ id: 'value', desc: true }]
    }));
  }
}
