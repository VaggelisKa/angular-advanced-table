export const ROW_ACTIVATE_INTERACTIVE_SELECTOR =
  'a[href], button, input, select, textarea, summary, [contenteditable="true"], ' +
  '[role="button"], [role="link"], [role="checkbox"], [role="menuitem"], ' +
  '[role="menuitemcheckbox"], [role="menuitemradio"], [role="tab"], [role="switch"], ' +
  '[role="combobox"], [role="textbox"], [role="searchbox"]';

/**
 * Set to `"false"` to opt an element and everything inside it out of row activation. The renderers
 * stamp it on body cells whose column sets `meta.rowActivation: false`; consumers may place it on
 * any element inside a cell.
 */
export const ROW_ACTIVATE_OPT_OUT_ATTRIBUTE = 'data-nat-row-activation';

export const ROW_ACTIVATE_OPT_OUT_SELECTOR = `[${ROW_ACTIVATE_OPT_OUT_ATTRIBUTE}="false"]`;
