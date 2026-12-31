import type { Signal, TemplateRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Table } from './table-features.type';

export type NatTableDataStatus = 'loading' | 'error' | 'success';

export type NatTableBodyState = 'rows' | 'loading' | 'empty' | 'error';

export type NatTableStateStatus = Exclude<NatTableBodyState, 'rows'>;

type NatTableStateTemplateContext<TData extends RowData = RowData> = {
  readonly table: Table<TData>;
  readonly visibleRowsValue: number;
  /** Total rows represented by the current body state before filtering/pagination. */
  readonly totalRowsValue: number;
  readonly visibleColumnsValue: number;
  readonly filtered: boolean;
};

export type NatTableLoadingTemplateContext<TData extends RowData = RowData> = NatTableStateTemplateContext<TData> & {
  /** Alias for `status`, useful for `let-status` style template bindings. */
  readonly $implicit: 'loading';
  readonly status: 'loading';
};

export type NatTableEmptyTemplateContext<TData extends RowData = RowData> = NatTableStateTemplateContext<TData> & {
  /** Alias for `status`, useful for `let-status` style template bindings. */
  readonly $implicit: 'empty';
  readonly status: 'empty';
};

export type NatTableErrorTemplateContext<TData extends RowData = RowData> = NatTableStateTemplateContext<TData> & {
  /** Alias for `error`, useful for `let-error` style template bindings. */
  readonly $implicit: unknown;
  readonly status: 'error';
  readonly error: unknown;
};

type NatTableStateContexts<TData extends RowData> = {
  readonly loading: NatTableLoadingTemplateContext<TData>;
  readonly empty: NatTableEmptyTemplateContext<TData>;
  readonly error: NatTableErrorTemplateContext<TData>;
};

export type NatTableStateView<TData extends RowData = RowData, TStatus extends NatTableStateStatus = NatTableStateStatus> = {
  readonly status: TStatus;
  readonly message: Signal<string>;
  readonly templateRef: Signal<TemplateRef<NatTableStateContexts<TData>[TStatus]> | null>;
  readonly context: Signal<NatTableStateContexts<TData>[TStatus]>;
};
