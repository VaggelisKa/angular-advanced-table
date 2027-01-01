import { Component, Injector, afterNextRender, inject, input } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row, Table } from 'ng-advanced-table';
import { NAT_EN_LOCALE_ID, NAT_TABLE_CONTROLS_INTL, resolveNatTableControlsIntl } from 'ng-advanced-table/locale';

import { resolveSelectionLabels } from '../../utils/selection-labels.util';

/** `'all'` mode reflects and toggles the whole current row model, `'row'` mode a single row. */
@Component({
  selector: 'nat-table-selection-checkbox',
  templateUrl: './table-selection.html',
  styleUrl: './table-selection.css'
})
export class NatTableSelectionCheckbox<TData extends RowData = RowData> {
  private readonly tableUiIntlConfig = inject(NAT_TABLE_CONTROLS_INTL);
  private readonly injector = inject(Injector);
  public readonly mode = input.required<'row' | 'all'>();
  public readonly table = input.required<Table<TData>>();
  public readonly row = input<Row<TData>>();
  /** Falls back to the active UI locale. */
  public readonly ariaLabel = input('');
  /** Falls back to the active UI locale. */
  public readonly label = input('');

  protected checked(): boolean {
    return this.mode() === 'all' ? this.table().getIsAllRowsSelected() : (this.row()?.getIsSelected() ?? false);
  }

  protected indeterminate(): boolean {
    if (this.mode() !== 'all') return false;

    const table = this.table();

    return table.getIsSomeRowsSelected() && !table.getIsAllRowsSelected();
  }

  // It shows no checkbox: toggling all would do nothing, or select all and then collapse to one.
  protected isSingleSelectHeader(): boolean {
    return this.mode() === 'all' && this.table().options.enableMultiRowSelection === false;
  }

  protected resolvedColumnLabel(): string {
    const explicit = this.label().trim();

    if (explicit) return explicit;

    return this.tableUiIntl().selection?.columnLabel ?? '';
  }

  protected resolvedAriaLabel(): string {
    const explicit = this.ariaLabel().trim();

    if (explicit) return explicit;

    const labels = resolveSelectionLabels(this.tableUiIntlConfig, this.localeId());

    if (this.mode() === 'all') {
      return labels.selectAllAriaLabel ?? '';
    }

    const row = this.row();

    // The table can draw the checkbox before its row is known.
    return (row && labels.selectRowAriaLabel?.({ rowId: row.id })) ?? '';
  }

  protected onChange(event: Event): void {
    const handler = this.mode() === 'all' ? this.table().getToggleAllRowsSelectedHandler() : this.row()?.getToggleSelectedHandler();

    handler?.(event);

    const checkbox = event.target as HTMLInputElement;

    // The browser has already flipped the checkbox, and the bindings skip a value that did not change.
    afterNextRender(
      {
        write: () => {
          checkbox.checked = this.checked();
          checkbox.indeterminate = this.indeterminate();
        }
      },
      { injector: this.injector }
    );
  }

  private tableUiIntl(): ReturnType<typeof resolveNatTableControlsIntl> {
    return resolveNatTableControlsIntl(this.tableUiIntlConfig, this.localeId());
  }

  private localeId(): string {
    const tableMeta = this.table().options.meta as { readonly natTableLocaleId?: unknown } | undefined;

    return typeof tableMeta?.natTableLocaleId === 'string' ? tableMeta.natTableLocaleId : NAT_EN_LOCALE_ID;
  }
}
