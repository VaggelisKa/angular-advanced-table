import { Directive, TemplateRef, inject } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type {
  NatTableEmptyTemplateContext,
  NatTableErrorTemplateContext,
  NatTableLoadingTemplateContext
} from '../common/table-status.type';

/** The body-row content while `<nat-grid dataStatus="loading">` has no visible rows. */
@Directive({
  selector: 'ng-template[natTableLoading]'
})
export class NatTableLoadingTemplate<TData extends RowData = RowData> {
  public readonly templateRef = inject(TemplateRef<NatTableLoadingTemplateContext<TData>>);

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatTableLoadingTemplate<TData>,
    context: unknown
  ): context is NatTableLoadingTemplateContext<TData> {
    void context;

    return true;
  }
}

/** The body-row content when a successful table view has no matching rows. */
@Directive({
  selector: 'ng-template[natTableEmpty]'
})
export class NatTableEmptyTemplate<TData extends RowData = RowData> {
  public readonly templateRef = inject(TemplateRef<NatTableEmptyTemplateContext<TData>>);

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatTableEmptyTemplate<TData>,
    context: unknown
  ): context is NatTableEmptyTemplateContext<TData> {
    void context;

    return true;
  }
}

/** The body-row content while `<nat-grid dataStatus="error">` is active. */
@Directive({
  selector: 'ng-template[natTableError]'
})
export class NatTableErrorTemplate<TData extends RowData = RowData> {
  public readonly templateRef = inject(TemplateRef<NatTableErrorTemplateContext<TData>>);

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatTableErrorTemplate<TData>,
    context: unknown
  ): context is NatTableErrorTemplateContext<TData> {
    void context;

    return true;
  }
}
