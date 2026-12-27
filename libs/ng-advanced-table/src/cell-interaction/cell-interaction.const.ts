export const NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE = 'data-nat-table-managed-cell-widget';

export const NAT_TABLE_CELL_SELECTOR = '[natTableCellInteraction]';

export const NAT_TABLE_HOST_SELECTOR = 'nat-grid, nat-list';

/**
 * Keep aligned with the interactive selector, the preparation guards and the managed tabindex
 * state: a change to an attribute left out here bypasses cell-control preparation.
 */
export const NAT_TABLE_CELL_CONTROL_ATTRIBUTE_FILTER = [
  'contenteditable',
  'disabled',
  'href',
  'nggridcellwidget',
  'role',
  'tabindex'
] as const;
