export const NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE = 'data-nat-table-managed-cell-widget';

export const NAT_TABLE_CELL_SELECTOR = '[natTableCellInteraction]';

export const NAT_TABLE_HOST_SELECTOR = 'nat-grid, nat-list';

/** Controls that operate without arrow keys or typing. */
export const DELEGATED_CONTROL_SELECTOR =
  'a[href], button, summary, input[type="checkbox"], input[type="button"], ' +
  'input[type="submit"], input[type="reset"], ' +
  '[role="button"], [role="link"], [role="checkbox"], [role="switch"]';

/** A change to an attribute left out here bypasses cell-control preparation. */
export const NAT_TABLE_CELL_CONTROL_ATTRIBUTE_FILTER = [
  'contenteditable',
  'disabled',
  'href',
  'nggridcellwidget',
  'role',
  'tabindex'
] as const;
