import { DEMO_COLUMN_INTL } from '../common/table-builder-locale.const';
import type { TableBuilderFlags } from '../common/table-builder.type';

const collectColumnProps = (size: number, flags: TableBuilderFlags, resizingValue: 'true' | 'false' = 'true'): string[] => {
  const props: string[] = [];

  if (flags.withColumnPinning || flags.withColumnResizing) {
    props.push(`size: ${size}`);
  }

  if (flags.withColumnResizing && resizingValue === 'false') {
    // The last column opts out, so that it absorbs surplus width instead of letting the table
    // overflow the region.
    props.push('enableResizing: false');
  }

  return props;
};

const buildColumnProps = (size: number, flags: TableBuilderFlags): string => {
  const props = collectColumnProps(size, flags);

  return props.length ? `${props.join(', ')}, ` : '';
};

const buildColumnPropsBlock = (size: number, flags: TableBuilderFlags): string => {
  const props = collectColumnProps(size, flags, 'false');

  return props.length ? `${props.map((prop) => `${prop},`).join('\n      ')}\n      ` : '';
};

// With localization on, the column label is omitted so that it inherits the provider's.
const buildSelectionOptions = (flags: TableBuilderFlags): string =>
  flags.withLocalization
    ? `, {
    selectAllAriaLabel: 'Vælg alle rækker',
    selectRowAriaLabel: (row) => \`Vælg \${row.original.name}\`,
  })`
    : `, {
    label: 'Selection',
    selectAllAriaLabel: 'Select all rows',
    selectRowAriaLabel: (row) => \`Select \${row.original.name}\`,
  })`;

// Column headers are the app's own data, so they ship in the demo language.
export const buildColumns = (flags: TableBuilderFlags, headerOptions: string): string => {
  const selectionOpen = flags.withRowSelection ? 'withNatTableSelectionColumn(' : '';
  const selectionClose = flags.withRowSelection ? buildSelectionOptions(flags) : '';
  const headers = DEMO_COLUMN_INTL[flags.withLocalization ? 'da' : 'en'].headers;

  return `  readonly columns: ColumnDef<DemoItem, unknown>[] = withNatTableHeaderActions(${selectionOpen}[
    { accessorKey: 'name', header: '${headers.name}', ${buildColumnProps(150, flags)}meta: { label: '${headers.name}', rowHeader: true } },
    { accessorKey: 'category', header: '${headers.category}', ${buildColumnProps(150, flags)}meta: { label: '${headers.category}' } },
    { accessorKey: 'status', header: '${headers.status}', ${buildColumnProps(120, flags)}meta: { label: '${headers.status}' } },
    { accessorKey: 'owner', header: '${headers.owner}', ${buildColumnProps(150, flags)}meta: { label: '${headers.owner}' } },
    {
      accessorKey: 'value',
      header: '${headers.value}',
      ${buildColumnPropsBlock(150, flags)}meta: { label: '${headers.value}', align: 'end' },
      cell: (context: CellContext<DemoItem, unknown>) => \`$\${context.getValue<number>().toLocaleString()}\`,
    },
  ]${selectionClose}${headerOptions});`;
};
