/** Consumers write the same escaped form in their stylesheet, such as `customer\.name`. */
const escapeCssIdent = (value: string): string => value.replaceAll(/[^\w-]/gu, (char) => `\\${char}`);

/**
 * The equal-split default is per field, not per line: CSS cannot tell which other tokens are set,
 * so consumers set a token for every visible column once they set one.
 */
export const resolveListFieldWidth = (columnId: string, visibleFieldCount: number): string =>
  `var(--nat-list-field-width-${escapeCssIdent(columnId)}, calc(100% / ${String(Math.max(visibleFieldCount, 1))}))`;
