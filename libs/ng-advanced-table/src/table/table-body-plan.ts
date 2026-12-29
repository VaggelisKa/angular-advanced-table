import type { Signal } from '@angular/core';
import { afterRenderEffect, computed, effect, linkedSignal, signal, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableBodyRenderPlan, NatTableRenderedBodyItem } from '../common/row-render-strategy.type';
import type { NatTableRowRenderedEvent } from '../common/row-render.type';
import type { NatTableSubHeaderGroup } from '../common/sub-header.type';
import type { Row } from '../common/table-features.type';
import type { NatTableState } from '../domain-logic/table.state';
import { buildNatTableBodyRenderPlan } from '../utils/body-render-plan.util';
import { assignNatTableBodyPlanTrackKeys, getNatTableBodyRowIdentity } from '../utils/body-row-slot.util';

export const getGridItemId = <TData extends RowData>(item: NatTableRenderedBodyItem<TData>): string | symbol =>
  item.kind === 'sub-header' ? item.id : (item.trackKey ?? getNatTableBodyRowIdentity(item));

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

/** What one `<tr>` of the body shows. */
type GridRow<TData extends RowData> = {
  readonly id: string | symbol;
  readonly kind: NatTableRenderedBodyItem<TData>['kind'] | 'spacer';
  readonly row?: Row<TData>;
  readonly subHeader?: NatTableSubHeaderGroup<TData>;
  readonly logicalIndex: number;
  /** `data-row-index` */
  readonly rowIndex?: number;
  /** `aria-rowindex` */
  readonly position?: number;
  /** Of a spacer, in pixels. */
  readonly size?: number;
  readonly classes: string;
  readonly testId: string;
};

const TEST_IDS = {
  row: 'nat-table-row',
  placeholder: 'nat-table-row-placeholder',
  'sub-header': 'nat-table-sub-header-row',
  spacer: 'nat-table-virtual-spacer'
} as const;

const createSpacer = <TData extends RowData>(id: string, logicalIndex: number, size: number): GridRow<TData> => ({
  id,
  kind: 'spacer',
  logicalIndex,
  size,
  classes: 'virtual-spacer-row',
  testId: TEST_IDS.spacer
});

/**
 * Every row of the page is an item of one list, because a view around several rows would add anchor
 * nodes that a sort has to move too.
 */
export const createGridRows = <TData extends RowData>(
  state: NatTableState<TData>,
  items: Signal<readonly NatTableRenderedBodyItem<TData>[]>,
  plan: Signal<NatTableBodyRenderPlan<TData>>
): Signal<readonly GridRow<TData>[]> =>
  computed(() => {
    const offsets = state.subHeaderRowOffsets();
    const first = state.headerRowCount() + 1;
    const { afterSize } = plan();

    return items().flatMap<GridRow<TData>>((item, index, list) => {
      const { kind, logicalIndex, beforeSize } = item;
      const isSubHeader = kind === 'sub-header';
      const isPlaceholder = kind === 'placeholder';
      const id = getGridItemId(item);
      const position = first + logicalIndex + (offsets.at(logicalIndex) ?? 0);
      const next = list.at(index + 1);
      const isLast = !next && !afterSize;
      const isBeforeGroup = next?.kind === 'sub-header' && !next.beforeSize;

      const row: GridRow<TData> = {
        // A loaded row does not take over the element of its placeholder.
        id: isPlaceholder ? `${id.toString()}:${kind}` : id,
        kind,
        row: kind === 'row' ? item.row : undefined,
        subHeader: isSubHeader ? item.subHeader : undefined,
        logicalIndex,
        rowIndex: isSubHeader ? undefined : logicalIndex,
        position: isSubHeader ? position - 1 : position,
        classes: isSubHeader
          ? 'sub-header-row'
          : `data-row${isPlaceholder ? ' placeholder-row' : ''}${isLast ? ' is-last' : ''}${isBeforeGroup ? ' before-group' : ''}`,
        testId: TEST_IDS[kind]
      };

      return beforeSize > 0 ? [createSpacer<TData>(index ? `spacer:${logicalIndex}` : 'spacer', logicalIndex, beforeSize), row] : row;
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
