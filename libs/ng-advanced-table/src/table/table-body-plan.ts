import type { Signal } from '@angular/core';
import { afterRenderEffect, computed, effect, linkedSignal, signal, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableBodyRenderPlan, NatTableRenderedBodyItem } from '../common/row-render-strategy.type';
import type { NatTableRowRenderedEvent } from '../common/row-render.type';
import type { Row } from '../common/table-features.type';
import type { NatTableState } from '../domain-logic/table.state';
import { buildNatTableBodyRenderPlan } from '../utils/body-render-plan.util';
import { assignNatTableBodyPlanTrackKeys } from '../utils/body-row-slot.util';

/**
 * While a row-render strategy windows the body, rows entering the window take over the views of
 * rows that left, so a scroll frame updates a few views in place. Rows that stay mounted keep their
 * slot, the focused row included.
 */
export const createBodyRenderPlan = <TData extends RowData>(state: NatTableState<TData>): Signal<NatTableBodyRenderPlan<TData>> =>
  linkedSignal<NatTableBodyRenderPlan<TData>, NatTableBodyRenderPlan<TData>>({
    source: () => buildNatTableBodyRenderPlan(state.bodyRows(), state.rowRenderStrategy()),
    computation: (plan, previous) => (state.rowRenderStrategy() ? assignNatTableBodyPlanTrackKeys(plan, previous?.value) : plan)
  }).asReadonly();

/** A sub-header is an item of its own, so it does not leave with the first row of its group. */
export const createBodyItems = <TData extends RowData>(
  state: NatTableState<TData>,
  plan: Signal<NatTableBodyRenderPlan<TData>>
): Signal<readonly NatTableRenderedBodyItem<TData>[]> =>
  computed(() => {
    const { rows } = plan();
    const subHeaders = state.subHeaderItems();

    if (subHeaders.size === 0) return rows;

    return rows.flatMap<NatTableRenderedBodyItem<TData>>((row) => {
      const item = row.kind === 'row' && subHeaders.get(row.row.id);

      return item
        ? [
            { ...row, ...item, kind: 'sub-header' },
            { ...row, beforeSize: 0 }
          ]
        : row;
    });
  });

/**
 * A cycle is one row-model rebuild. A moved row window restamps the clock without opening one,
 * because the rows that stayed mounted did not re-render.
 */
export class RenderCycle<TData extends RowData> {
  public readonly token = signal(0);
  public readonly startedAt = signal(0);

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

      // Tracked, not read: a moved window hands out a new plan object and restamps the clock below.
      plan();

      this.startedAt.set(performance.now());

      if (rows !== previousRows) {
        previousRows = rows;
        this.token.update((token) => token + 1);
      }
    });
  }

  /** Emits once a cycle for each row in the page. A row that left the page and comes back counts again. */
  public report(items: Signal<readonly NatTableRenderedBodyItem<TData>[]>, emit: (event: NatTableRowRenderedEvent) => void): void {
    let previous = new Set<string>();
    let previousToken = 0;

    afterRenderEffect({
      read: () => {
        const renderToken = this.token();
        const startedAt = this.startedAt();
        const rowIds = renderToken > 0 ? items().flatMap((item) => (item.kind === 'row' ? item.row.id : [])) : [];

        for (const rowId of rowIds) {
          if (renderToken === previousToken && previous.has(rowId)) continue;

          const durationMs = Number(Math.max(performance.now() - startedAt, 0.1).toFixed(1));

          untracked(() => emit({ rowId, renderToken, durationMs }));
        }

        previous = new Set(rowIds);
        previousToken = renderToken;
      }
    });
  }
}
