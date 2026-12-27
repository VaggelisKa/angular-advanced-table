import type { TemplateRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { NatTableCellTone, NatTableValueComponent } from '../common/column-meta.type';
import type { TableColumnRenderState } from '../common/column-render.type';
import type { CellContext, Column } from '../common/table-features.type';
import type { StyledFields } from './static-cell-style.util';

export type PlainValue = string | number | boolean | bigint;

export type PlannedValue = {
  readonly id: string;
  readonly column: Column<RowData>;
  readonly text: boolean;
};

export type RowPlan = {
  readonly values: readonly PlannedValue[];
  readonly texts: ReadonlySet<Column<RowData>> | null;
  readonly fixed: { readonly fields: StyledFields; readonly styled: boolean } | null;
  readonly immutable: boolean;
};

export type StaticField<TData extends RowData = RowData> = {
  readonly id: string;
  readonly column: Column<TData>;
  readonly testId: string;
  readonly template: TemplateRef<NatTableCellTemplateContext<TData>> | undefined;
  readonly component: NatTableValueComponent | undefined;
  readonly custom: boolean;
  readonly plain: boolean;
  readonly state: TableColumnRenderState;
  readonly classes: string;
  readonly renderedClasses: string;
  readonly styled: boolean;
  readonly style: Readonly<Record<string, string>> | null;
  readonly tone: ((context: CellContext<TData>) => NatTableCellTone | null | undefined) | undefined;
};
