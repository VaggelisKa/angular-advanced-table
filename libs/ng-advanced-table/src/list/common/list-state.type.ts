import type { TemplateRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableStateStatus, NatTableStateView } from '../../common/table-status.type';

export type NatListStateView = {
  readonly className: string;
  readonly testId: string;
  readonly state: NatTableStateStatus;
  readonly message: string;
};

export type NatListStateTemplateView<TData extends RowData> = {
  readonly templateRef: TemplateRef<unknown>;
  readonly context: ReturnType<NatTableStateView<TData>['context']>;
};
