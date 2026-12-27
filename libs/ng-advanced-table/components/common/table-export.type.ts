import type { RowData } from '@tanstack/angular-table';

import type { Column, Row, Table } from 'ng-advanced-table';

/** Normalized value exposed to table export handlers before format-specific serialization. */
export type NatTableExportCellValue = string | number | boolean | Date | null;

type NatTableExportDataColumn = {
  readonly id: string;
  readonly header: string;
};

type NatTableExportDataRow = {
  readonly id: string;
  /** Values aligned with `NatTableExportData.columns`. */
  readonly values: readonly NatTableExportCellValue[];
};

export type NatTableExportData = {
  readonly columns: readonly NatTableExportDataColumn[];
  readonly rows: readonly NatTableExportDataRow[];
};

export type NatTableExportContext<TData extends RowData = RowData> = {
  readonly table: Table<TData>;
  /** Rows selected by the directive's current export scope. */
  readonly rows: readonly Row<TData>[];
  /** Columns selected by the directive's current export scope. */
  readonly columns: readonly Column<TData, unknown>[];
  readonly fileName: string;
  /** Lazily resolves structured export data for the same activation. */
  getData(): NatTableExportData;
  exportCsv(): Promise<void>;
};

export type NatTableExportHandler<TData extends RowData = RowData> = (context: NatTableExportContext<TData>) => void | Promise<void>;

export type NatTableExportConfig<TData extends RowData = RowData> = {
  /** Replaces the built-in CSV export handler for all matching directives. */
  readonly handler?: NatTableExportHandler<TData>;
};

/** Factory used when app-level table export configuration needs Angular DI. */
export type NatTableExportConfigFactory<TData extends RowData = RowData> = () => NatTableExportConfig<TData>;

type NatTableColumnExportValue = unknown;

export type NatTableColumnExportValueContext<TData extends RowData = RowData, TValue = unknown> = {
  readonly row: Row<TData>;
  readonly column: Column<TData, TValue>;
  /** Raw value resolved from the row and column before export-specific normalization. */
  readonly value: TValue;
};

export type NatTableColumnExportOptions<TData extends RowData = RowData, TValue = unknown> = {
  /** Whether the column participates in table export. Accessor columns opt in by default. */
  readonly enabled?: boolean;
  /** Defaults to column labels and identifiers. */
  readonly header?: string;
  /** Defaults to the raw accessor value. */
  readonly value?: (context: NatTableColumnExportValueContext<TData, TValue>) => NatTableColumnExportValue;
};
