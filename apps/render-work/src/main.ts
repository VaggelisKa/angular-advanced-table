import { ApplicationRef, Component, inject, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

import { NatGrid, NatTable, NatTableCellTemplate } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';
import { NatTableVirtualize } from 'ng-advanced-table/virtualization';

import { Amount } from './columns';
import type { Scenario, TableInputs } from './scenarios';
import { SCENARIOS, buildRows } from './scenarios';

/** What `tools/check-render-work.mjs` calls in the page. */
type RenderWork = {
  /** Scenario names, each with its step names. */
  readonly scenarios: Readonly<Record<string, readonly string[]>>;
  /** Builds the inputs of a step up front, so that `apply` runs table work only. */
  prepare(scenario: string, step: string): void;
  apply(): Promise<void>;
};

const nextFrame = async (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });

const nextTask = async (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve);
  });

/** Renders one table at a time and changes its inputs step by step. */
@Component({
  selector: 'app-root',
  imports: [Amount, NatGrid, NatTable, NatTableCellTemplate, NatTableSurface, NatTableVirtualize],
  template: `
    @if (mounted(); as table) {
      <nat-table-surface
        [columnSizingMode]="table.columnSizingMode ?? 'fixed'"
        [query]="inputs().query ?? {}"
        [state]="inputs().state ?? {}">
        @switch (table.renderer) {
          @case ('table') {
            <nat-table
              [columns]="table.columns"
              [data]="inputs().rows"
              [immutableRows]="table.immutableRows ?? false"
              accessibleName="Rows"
              enableRowSelection>
              @if (table.cellTemplates) {
                <ng-template let-value natTableCell="field0"><app-amount [value]="value" /></ng-template>
                <ng-template let-value natTableCell="field4"><app-amount [value]="value" /></ng-template>
                <ng-template let-value natTableCell="field8"><app-amount [value]="value" /></ng-template>
              }
            </nat-table>
          }
          @case ('grid') {
            <nat-grid [columns]="table.columns" [data]="inputs().rows" accessibleName="Rows" enableRowSelection />
          }
          @case ('virtual-grid') {
            <nat-grid
              [columns]="table.columns"
              [data]="inputs().rows"
              [natTableVirtualize]="{ rowHeight: 40 }"
              accessibleName="Rows"
              enableRowSelection />
          }
        }
      </nat-table-surface>
    }
  `,
  styles: `
    nat-table-surface {
      --nat-table-max-height: 480px;
    }
  `
})
class RenderWorkApp {
  protected readonly mounted = signal<Scenario | null>(null);
  protected readonly inputs = signal<TableInputs>({ rows: [] });

  private readonly app = inject(ApplicationRef);
  private change?: () => void;

  public constructor() {
    const renderWork: RenderWork = {
      scenarios: Object.fromEntries(
        Object.entries(SCENARIOS).map(([name, { steps }]) => [name, ['open', ...Object.keys(steps), 'close']])
      ),
      prepare: (scenario, step) => this.prepare(SCENARIOS[scenario], step),
      apply: async () => {
        this.change?.();
        await this.app.whenStable();
        // Scroll handlers and resize observers run with the next frames, the
        // observers after the frame callback that ends the wait.
        await nextFrame();
        await nextFrame();
        await nextTask();
        await this.app.whenStable();
      }
    };

    Object.assign(globalThis, { renderWork });
  }

  private prepare(scenario: Scenario, step: string): void {
    if (step === 'close') {
      this.change = (): void => this.mounted.set(null);

      return;
    }

    if (step === 'open') {
      const rows = buildRows(scenario);

      this.change = (): void => {
        this.inputs.set({ rows });
        this.mounted.set(scenario);
      };

      return;
    }

    const next = scenario.steps[step](this.inputs());

    this.change = (): void => {
      this.inputs.set(next);

      if (next.scrollTop !== undefined) {
        document.querySelector('[data-testid="nat-table-region"]')?.scrollTo({ top: next.scrollTop });
      }
    };
  }
}

await bootstrapApplication(RenderWorkApp);
