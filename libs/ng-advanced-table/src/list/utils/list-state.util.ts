import type { RowData } from '@tanstack/angular-table';

import { NAT_TABLE_BODY_STATE } from '../../common/table-status.const';
import type {
  NatTableBodyState,
  NatTableEmptyTemplateContext,
  NatTableErrorTemplateContext,
  NatTableLoadingTemplateContext
} from '../../common/table-status.type';
import { LIST_STATE_VIEWS } from '../common/list-state.const';
import type { NatListStateKey, NatListStateView } from '../common/list-state.type';

type StateTemplateBaseContext<TData extends RowData> = Omit<NatTableLoadingTemplateContext<TData>, '$implicit' | 'status'>;

type ListStateMessages = Record<NatListStateKey, string>;

export const resolveListStateView = (bodyState: NatTableBodyState, messages: ListStateMessages): NatListStateView | null => {
  if (bodyState === NAT_TABLE_BODY_STATE.rows) {
    return null;
  }

  return { ...LIST_STATE_VIEWS[bodyState], state: bodyState, message: messages[bodyState] };
};

export const buildListStateTemplateContext = <TData extends RowData>(
  base: StateTemplateBaseContext<TData>,
  bodyState: NatListStateKey,
  error: unknown
): NatTableLoadingTemplateContext<TData> | NatTableEmptyTemplateContext<TData> | NatTableErrorTemplateContext<TData> => {
  if (bodyState === NAT_TABLE_BODY_STATE.error) {
    return { ...base, $implicit: error, status: NAT_TABLE_BODY_STATE.error, error };
  }

  if (bodyState === NAT_TABLE_BODY_STATE.loading) {
    return { ...base, $implicit: NAT_TABLE_BODY_STATE.loading, status: NAT_TABLE_BODY_STATE.loading };
  }

  return { ...base, $implicit: NAT_TABLE_BODY_STATE.empty, status: NAT_TABLE_BODY_STATE.empty };
};
