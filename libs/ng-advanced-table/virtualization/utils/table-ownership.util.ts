export const isOwnedNatTableElement = (host: HTMLElement, element: Element): boolean => element.closest('nat-grid') === host;

/** Finds the nearest matching ancestor owned by `host`, skipping nested NatGrid matches. */
export const findOwnedNatTableAncestor = <TElement extends HTMLElement>(
  host: HTMLElement,
  element: EventTarget | null,
  selector: string
): TElement | null => {
  if (!(element instanceof Element)) {
    return null;
  }

  let candidate = element.closest<TElement>(selector);

  while (candidate && host.contains(candidate)) {
    if (isOwnedNatTableElement(host, candidate)) {
      return candidate;
    }

    candidate = candidate.parentElement?.closest<TElement>(selector) ?? null;
  }

  return null;
};

export const findOwnedNatTableCell = (host: HTMLElement, target: EventTarget | null): HTMLElement | null =>
  target instanceof Element && isOwnedNatTableElement(host, target)
    ? findOwnedNatTableAncestor(host, target, '[ngGridCell][data-column-id]')
    : null;

/** A cell that spans all columns has no column id. */
export const findOwnedNatTableSubHeaderCell = (host: HTMLElement, target: EventTarget | null): HTMLElement | null =>
  target instanceof Element && isOwnedNatTableElement(host, target)
    ? findOwnedNatTableAncestor(host, target, 'tr.sub-header-row [ngGridCell]')
    : null;

/** An unfetched remote-windowing slot. */
export const findOwnedNatTablePlaceholderRow = (host: HTMLElement, target: EventTarget | null): HTMLTableRowElement | null =>
  findOwnedNatTableAncestor(host, target, 'tr.placeholder-row[data-row-index]');

/** Loaded or placeholder: both carry the logical `data-row-index`, which header rows never do. */
export const findOwnedNatTableBodyRow = (host: HTMLElement, target: EventTarget | null): HTMLTableRowElement | null =>
  findOwnedNatTableAncestor(host, target, 'tr.data-row[data-row-index]');

/** The row that opens its group is the next one. */
export const findOwnedNatTableSubHeaderRow = (host: HTMLElement, target: EventTarget | null): HTMLTableRowElement | null =>
  findOwnedNatTableAncestor(host, target, 'tr.sub-header-row');

/** Queries only matches owned by `host`, excluding descendants of nested NatTables. */
export const queryOwnedNatTableElements = <TElement extends HTMLElement>(host: HTMLElement, selector: string): TElement[] =>
  [...host.querySelectorAll<TElement>(selector)].filter((candidate) => isOwnedNatTableElement(host, candidate));
