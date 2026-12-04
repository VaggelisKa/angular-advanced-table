import type { NatTableUserState } from 'ng-advanced-table';

import { buildColumns } from './table-builder-source-columns.util';
import { buildLocaleSourceFragments } from './table-builder-source-locale.util';
import {
  buildStateObject,
  formatStateLiteral,
  needsQueryBinding,
  needsViewBinding,
  pickQueryState,
  pickViewState
} from './table-builder.util';
import type { TableBuilderFlags } from '../common/table-builder.type';

const buildUiImports = (flags: TableBuilderFlags): string[] => {
  const uiImports = ['NatTableSurface', 'withNatTableHeaderActions'];

  if (flags.withGlobalFilter || flags.showColumnVisibility || flags.withExport) {
    uiImports.push('NatTableToolbar');
  }

  // app-table-search is a user-defined component, not a library import.
  if (flags.showColumnVisibility) {
    uiImports.push('NatTableColumnVisibility');
  }

  if (flags.withPagination) {
    uiImports.push('NatTablePagination');
  }

  if (flags.showScrollControl) {
    uiImports.push('NatTableScrollControl');
  }

  if (flags.withExport) {
    uiImports.push('NatTableExport', 'NatToolbarItem');
  }

  if (flags.withRowSelection) {
    uiImports.push('withNatTableSelectionColumn');
  }

  return uiImports;
};

const buildSourceHeader = (uiImports: string[], extraImports: string, flags: TableBuilderFlags): string => {
  const coreValues = flags.withDataStates
    ? 'NatTable, NatTableEmptyTemplate, NatTableErrorTemplate, NatTableLoadingTemplate'
    : 'NatTable';
  const coreTypes = [
    'CellContext',
    'ColumnDef',
    ...(flags.withDataStates ? ['NatTableDataStatus'] : []),
    ...(needsQueryBinding(flags) ? ['NatTableQueryState'] : []),
    ...(needsViewBinding(flags) ? ['NatTableViewState'] : [])
  ].join(', ');
  const usesSignal = flags.withDataStates || needsQueryBinding(flags) || needsViewBinding(flags);
  const coreImport = usesSignal ? `import { Component, signal } from '@angular/core';` : `import { Component } from '@angular/core';`;
  const stateImports = flags.withDataStates
    ? '\n    NatTableEmptyTemplate,\n    NatTableErrorTemplate,\n    NatTableLoadingTemplate,'
    : '';
  const { localeImport, providersLine } = buildLocaleSourceFragments(flags);

  return `${coreImport}
import { ${coreValues} } from 'ng-advanced-table';
import type { ${coreTypes} } from 'ng-advanced-table';
import {
  ${uiImports.join(',\n  ')}
} from 'ng-advanced-table/components';${localeImport}

type DemoItem = {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly status: string;
  readonly value: number;
};

@Component({
  selector: 'app-custom-table',
  imports: [
    NatTable,
    NatTableSurface,${extraImports}${stateImports}
  ],${providersLine}
  templateUrl: './custom-table.html',
})`;
};

const buildExtraFields = (flags: TableBuilderFlags): string => {
  const fields: string[] = [];

  if (flags.withDataStates) {
    fields.push(`  readonly dataStatus = signal<NatTableDataStatus>('success');`);
  }

  return fields.length ? `${fields.join('\n')}\n` : '';
};

const buildStateFields = (flags: TableBuilderFlags, currentState: Partial<NatTableUserState>): string => {
  const stateObj = buildStateObject(flags, currentState);
  const fields: string[] = [];

  if (needsQueryBinding(flags)) {
    fields.push(`  readonly tableQuery = signal<Partial<NatTableQueryState>>(${formatStateLiteral(pickQueryState(stateObj))});`);
  }

  if (needsViewBinding(flags)) {
    fields.push(`  readonly tableState = signal<Partial<NatTableViewState>>(${formatStateLiteral(pickViewState(stateObj))});`);
  }

  return fields.length ? `\n\n${fields.join('\n')}` : '';
};

const buildSourceBody = (columnsBlock: string, stateFields: string, extraFields: string): string =>
  `export class CustomTableComponent {
  readonly data: DemoItem[] = [
    { id: 'item-1', name: 'Alpha Searcher', category: 'Analytics', status: 'Active', owner: 'Maya Patel', value: 4500 },
    { id: 'item-2', name: 'Beta Runner', category: 'Infrastructure', status: 'Active', owner: 'Liam Chen', value: 1200 },
    { id: 'item-3', name: 'Gamma Processor', category: 'Data Science', status: 'Paused', owner: 'Sofia Berg', value: 7800 },
    { id: 'item-4', name: 'Delta Watcher', category: 'Security', status: 'Alert', owner: 'Noah Kim', value: 3100 },
    { id: 'item-5', name: 'Epsilon Shield', category: 'Security', status: 'Active', owner: 'Amelia Jones', value: 9200 },
    { id: 'item-6', name: 'Zeta Pipeline', category: 'Data Science', status: 'Halted', owner: 'Ethan Okafor', value: 500 },
  ];
${extraFields}
${columnsBlock}${stateFields}
}`;

export const buildComponentSource = (flags: TableBuilderFlags, currentState: Partial<NatTableUserState>): string => {
  const uiImports = buildUiImports(flags);
  const extraImports = uiImports
    // Only Angular declarables belong in `@Component({ imports })`; exclude the
    // already-listed surface and every `with*` column helper (they are functions
    // used in the columns field, not directives).
    .filter((imp) => imp !== 'NatTableSurface' && !imp.startsWith('with'))
    .map((imp) => `\n    ${imp},`)
    .join('');
  // Sorting and pinning are surface-driven now, so the helper needs no options for them.
  // The reorder menu is the exception: `enableColumnReorderActions` defaults to false, so
  // opt it in explicitly when reordering is on to expose the move-left/move-right menu items.
  const headerOptions = flags.withColumnReorder
    ? `, {
    enableColumnReorderActions: true,
  }`
    : '';
  const columnsBlock = buildColumns(flags, headerOptions);

  return `${buildSourceHeader(uiImports, extraImports, flags)}
${buildSourceBody(columnsBlock, buildStateFields(flags, currentState), buildExtraFields(flags))}`;
};
