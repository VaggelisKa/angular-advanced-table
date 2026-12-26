import type { Signal } from '@angular/core';
import { effect, linkedSignal, signal } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableBodyRenderPlan } from '../common/row-render-strategy.type';
import type { Row } from '../common/table-features.type';
import type { NatTableState } from '../domain-logic/table.state';
import { buildNatTableBodyRenderPlan } from '../utils/body-render-plan.util';
import { assignNatTableBodyPlanTrackKeys } from '../utils/body-row-slot.util';

/**
 * Body plan for the template. While a row-render strategy windows the body,
 * every row carries the track key of a reusable view slot: rows that stay
 * mounted keep their slot (the focused row included), and rows entering the
 * window take over the views of rows that left, so a scroll frame updates a
 * few row views in place instead of destroying and rebuilding them and every
 * cell inside. Without a strategy rows track by their own identity.
 */
export const createBodyRenderPlan = <TData extends RowData>(state: NatTableState<TData>): Signal<NatTableBodyRenderPlan<TData>> =>
  linkedSignal<NatTableBodyRenderPlan<TData>, NatTableBodyRenderPlan<TData>>({
    source: () => buildNatTableBodyRenderPlan(state.bodyRows(), state.rowRenderStrategy()),
    computation: (plan, previous) => (state.rowRenderStrategy() ? assignNatTableBodyPlanTrackKeys(plan, previous?.value) : plan)
  }).asReadonly();

/**
 * Drives row-render event timing. A cycle is one row-model rebuild; a moved
 * row window restamps the clock without opening one, because the rows that
 * stayed mounted did not re-render — re-timing them would report afterRender
 * latency as render cost.
 */
export class RenderCycle<TData extends RowData> {
  public readonly token = signal(0);
  public readonly startedAt = signal(0);

  /** Must be called in the injection context. */
  public register(enabled: Signal<boolean>, bodyRows: Signal<readonly Row<TData>[]>, plan: Signal<unknown>): void {
    let previousRows: readonly Row<TData>[] | null = null;

    effect(() => {
      if (!enabled()) {
        previousRows = null;
        this.token.set(0);
        this.startedAt.set(0);

        return;
      }

      const rows = bodyRows();

      // Tracked, not read: a moved window hands out a new plan object and
      // restamps the clock below.
      plan();

      this.startedAt.set(performance.now());

      if (rows !== previousRows) {
        previousRows = rows;
        this.token.update((token) => token + 1);
      }
    });
  }
}
