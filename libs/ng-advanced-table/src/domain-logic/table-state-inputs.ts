import { effect } from '@angular/core';
import type { Signal } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableState } from './table.state';

type SharedInput =
  | 'data'
  | 'dataStatus'
  | 'error'
  | 'globalFilterFn'
  | 'getRowId'
  | 'accessibleName'
  | 'enableRowSelection'
  | 'selectionMode'
  | 'subHeaderColumn'
  | 'subHeaderOrder'
  | 'enableSubHeaders';

type ReadOnlySignal<T> = T extends Signal<infer V> ? Signal<V> : never;

/** The inputs that `NatGrid`, `NatTable` and `NatList` have in common. */
type RendererInputs<TData extends RowData> = {
  readonly [K in SharedInput]: ReadOnlySignal<NatTableState<TData>[K]>;
} & {
  readonly columns: ReadOnlySignal<NatTableState<TData>['columnDefs']>;
};

/** Copies the inputs that every renderer has to the state. Call it in the injection context. */
export const connectInputs = <TData extends RowData>(state: NatTableState<TData>, inputs: RendererInputs<TData>): void => {
  effect(() => state.data.set(inputs.data()));
  effect(() => state.columnDefs.set(inputs.columns()));
  effect(() => state.dataStatus.set(inputs.dataStatus()));
  effect(() => state.error.set(inputs.error()));
  effect(() => state.globalFilterFn.set(inputs.globalFilterFn()));
  effect(() => state.getRowId.set(inputs.getRowId()));
  effect(() => state.accessibleName.set(inputs.accessibleName()));
  effect(() => state.enableRowSelection.set(inputs.enableRowSelection()));
  effect(() => state.selectionMode.set(inputs.selectionMode()));
  effect(() => state.subHeaderColumn.set(inputs.subHeaderColumn()));
  effect(() => state.subHeaderOrder.set(inputs.subHeaderOrder()));
  effect(() => state.enableSubHeaders.set(inputs.enableSubHeaders()));
};
