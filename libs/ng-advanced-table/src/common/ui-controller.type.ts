import type { Signal } from '@angular/core';

import type { RowData, Updater } from '@tanstack/angular-table';

import type { Table } from './table-features.type';
import type { NatTableUiState } from './table-state.type';

export type NatTableUiController<TData extends RowData = RowData> = {
  readonly table: Table<TData>;
  /**
   * Applies pending state to `table` now. Call it from an effect that writes state before it reads
   * `table.atoms`: the renderer otherwise applies changes only in its own change-detection pass.
   */
  flushTableOptions?(): void;
  enableGlobalFilter(): boolean;
  enablePagination(): boolean;
  patchState(
    updaters: Partial<{
      [K in keyof NatTableUiState]: Updater<NatTableUiState[K]>;
    }>
  ): void;
  /** Companion controls bind `aria-controls` to this. */
  readonly tableElementId: Signal<string>;
  readonly tableScrollContainer?: Signal<HTMLElement | null>;
  readonly localeId?: Signal<string>;
};
