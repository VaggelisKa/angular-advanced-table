import type { NatTableBodyState, NatTableDataStatus } from './table-status.type';

export const NAT_TABLE_DATA_STATUS = {
  loading: 'loading',
  error: 'error',
  success: 'success'
} as const satisfies Record<NatTableDataStatus, NatTableDataStatus>;

export const NAT_TABLE_BODY_STATE = {
  rows: 'rows',
  loading: 'loading',
  empty: 'empty',
  error: 'error'
} as const satisfies Record<NatTableBodyState, NatTableBodyState>;
