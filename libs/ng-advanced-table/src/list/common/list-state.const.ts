import type { NatTableBodyState } from '../../common/table-status.type';

/**
 * Presentation for the non-row body states. All three share the `list-state`
 * base class and add one state modifier, so consumers can theme them together
 * through the shared `--nat-list-state-*` tokens or individually through
 * the per-state accent tokens.
 */
export const LIST_STATE_VIEWS = {
  loading: { className: 'list-state list-state-loading', testId: 'nat-list-loading-state' },
  empty: { className: 'list-state list-state-empty', testId: 'nat-list-empty-state' },
  error: { className: 'list-state list-state-error', testId: 'nat-list-error-state' }
} as const satisfies Partial<Record<NatTableBodyState, unknown>>;
