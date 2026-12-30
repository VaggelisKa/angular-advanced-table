import { computed } from '@angular/core';
import type { Signal, TemplateRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { NAT_TABLE_BODY_STATE } from '../common/table-status.const';
import type { NatTableStateStatus, NatTableStateView } from '../common/table-status.type';
import type { NatTableState } from './table.state';

type StateTemplate = Signal<{ readonly templateRef: TemplateRef<unknown> } | undefined>;

/** What a renderer shows instead of rows, as a list of at most one so that a template can track it by status. */
export const createStateViews = <TData extends RowData>(
  state: NatTableState<TData>,
  templates: Readonly<Record<NatTableStateStatus, StateTemplate>>
): Signal<readonly NatTableStateView<TData>[]> =>
  computed(() => {
    const status = state.bodyState();

    if (status === NAT_TABLE_BODY_STATE.rows) {
      return [];
    }

    const context = state.getStateTemplateBaseContext();
    const error = state.error();

    return [
      {
        status,
        message: state.resolvedAccessibilityText()[`${status}State`] ?? '',
        templateRef: templates[status]()?.templateRef,
        context:
          status === NAT_TABLE_BODY_STATE.error
            ? { ...context, $implicit: error, status, error }
            : { ...context, $implicit: status, status }
      }
    ];
  });
