import { afterRenderEffect, effect, inject, isDevMode } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { NAT_EN_LOCALE_ID, NAT_TABLE_INTL, matchNatTableLocaleId } from 'ng-advanced-table/locale';

import { NatTableLocaleWarningState } from './table-locale-warning.service';
import type { NatTableState } from './table.state';

/**
 * Warns once per id about projected cell templates whose id matches no column.
 * Runs after render because a plain `effect` runs before Angular sets the
 * inputs of templates inside `@if` and `@for`, and reading a bound column id
 * that early throws NG0950.
 */
const warnUnknownCellTemplateIds = <TData extends RowData>(state: NatTableState<TData>, columnIds: () => Iterable<string>): void => {
  const warned = new Set<string>();

  afterRenderEffect({
    read: () => {
      const leafColumns = isDevMode() ? state.table.getAllLeafColumns() : [];

      // Columns that arrive later (async, feature-flagged) are not a mismatch yet.
      if (leafColumns.length === 0) return;

      for (const columnId of columnIds()) {
        // Not `table.getColumn()`: TanStack logs its own error for an unknown id.
        if (warned.has(columnId) || leafColumns.some((column) => column.id === columnId)) continue;

        warned.add(columnId);
        console.warn(
          `[ng-advanced-table] natTableCell="${columnId}" matches no column id, so the template is never rendered. ` +
            `Use the column's id, or its accessorKey when no id is set (dots become underscores: 'owner.name' is 'owner_name').`
        );
      }
    }
  });
};

const warnSubHeaderOptions = <TData extends RowData>(state: NatTableState<TData>): void => {
  effect(() => {
    // A disabled renderer deliberately ignores the config — no warnings.
    if (!isDevMode() || !state.enableSubHeaders()) return;

    const columnId = state.subHeaderColumn();
    const hasColumnKey = columnId !== undefined && columnId !== '';
    const leafColumnIds = state.allLeafColumnIds();

    if (hasColumnKey && leafColumnIds.length > 0 && !leafColumnIds.includes(columnId)) {
      console.warn(`[ng-advanced-table] subHeaderColumn "${columnId}" does not match any leaf column id; sub-headers are disabled.`);
    }

    if (!hasColumnKey && state.subHeaderOrder() !== undefined) {
      console.warn('[ng-advanced-table] subHeaderOrder is set but subHeaderColumn is not; the order has no effect.');
    }
  });
};

/**
 * Warns about a `[locale]` id that no provider registered. Every dictionary
 * except English is opt-in, so an unregistered id is otherwise a silent fall
 * back to English copy. Warns once per id per application, since every table
 * on the page resolves the same registry.
 */
const warnUnknownLocale = <TData extends RowData>(state: NatTableState<TData>): void => {
  const { locales } = inject(NAT_TABLE_INTL);
  const warnings = inject(NatTableLocaleWarningState);

  effect(() => {
    if (!isDevMode()) return;

    const localeId = state.localeId();

    if (localeId === NAT_EN_LOCALE_ID || matchNatTableLocaleId(locales, localeId) !== null || !warnings.claim(localeId)) return;

    console.warn(
      `[ng-advanced-table] locale "${localeId}" has no dictionary registered with provideNatTableLocales(), so table ` +
        `copy falls back to English. Register one — the built-in dictionaries are exported from ng-advanced-table/locale ` +
        `— or register {} to keep English copy with this locale's number formatting. Companion controls and ` +
        `render-metrics copy is registered separately and falls back to English without warning.`
    );
  });
};

/**
 * Dev-mode warnings that every renderer shares. Call it in the injection
 * context. `ngDevMode` lets a production build leave out the code and texts.
 */
export const registerStateWarnings = <TData extends RowData>(
  state: NatTableState<TData>,
  cellTemplateIds: () => Iterable<string>
): void => {
  if (typeof ngDevMode === 'undefined' || ngDevMode) {
    warnUnknownCellTemplateIds(state, cellTemplateIds);
    warnSubHeaderOptions(state);
    warnUnknownLocale(state);
  }
};
