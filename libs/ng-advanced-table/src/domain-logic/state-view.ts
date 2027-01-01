import { computed } from '@angular/core';
import type { Signal, TemplateRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { NAT_TABLE_BODY_STATE } from '../common/table-status.const';
import type { NatTableStateStatus, NatTableStateView } from '../common/table-status.type';
import type { NatTableState } from './table.state';

type StateTemplate = Signal<{ readonly templateRef: TemplateRef<unknown> } | undefined>;

type StateViews<TData extends RowData> = {
  readonly [TStatus in NatTableStateStatus]: NatTableStateView<TData, TStatus>;
} & {
  /** What a renderer shows instead of rows, as a list of at most one so that a template can track it. */
  readonly current: Signal<readonly NatTableStateView<TData>[]>;
};

export const createStateViews = <TData extends RowData>(
  state: NatTableState<TData>,
  loading: StateTemplate,
  empty: StateTemplate,
  error: StateTemplate
): StateViews<TData> => {
  const createView = <TStatus extends NatTableStateStatus>(
    status: TStatus,
    template: StateTemplate
  ): NatTableStateView<TData, TStatus> => ({
    status,
    message: computed(() => state.resolvedAccessibilityText()[`${status}State`] ?? ''),
    templateRef: computed(() => template()?.templateRef ?? null) as NatTableStateView<TData, TStatus>['templateRef'],
    context: computed<unknown>(() => ({
      $implicit: status,
      status,
      table: state.table,
      visibleRowsValue: state.renderedVisibleRowCount(),
      totalRowsValue: state.stateTotalRowCount(),
      visibleColumnsValue: state.visibleColumnCount(),
      filtered: state.isFiltered(),
      ...(status === NAT_TABLE_BODY_STATE.error && { $implicit: state.error(), error: state.error() })
    })) as NatTableStateView<TData, TStatus>['context']
  });
  const views: StateViews<TData> = {
    loading: createView('loading', loading),
    empty: createView('empty', empty),
    error: createView('error', error),
    current: computed(() => {
      const status = state.bodyState();

      return status === NAT_TABLE_BODY_STATE.rows ? [] : [views[status]];
    })
  };

  return views;
};
