/** Looks into open shadow roots only. `onMove` hears of focus that moves inside them, which sends no event out. */
export const innermostFocus = (host: HTMLElement, onMove?: () => void): HTMLElement => {
  const root = host.shadowRoot;
  const inner = root?.activeElement;

  if (onMove) for (const type of ['focusin', 'focusout']) root?.addEventListener(type, onMove, true);

  return inner instanceof HTMLElement ? innermostFocus(inner, onMove) : host;
};

/**
 * Puts `nat-focus-visible` on the table while focus inside it is visible. Finding out in the styles means
 * going through every cell on each key press.
 *
 * A focused control in a shadow root puts it on its host too, which browsers do not match with
 * `:focus-visible`. The styles pair the class with `:focus-within`: it stays when a focused element goes
 * away without an event, and in `:has()`, WebKit misses changes of `:focus` on a host.
 */
export const markVisibleFocus = (table: HTMLElement): void => {
  let marked: Element | null = null;

  const mark = (event?: Event): void => {
    // `focusin` comes next. In a shadow root it may not: focus can move to the host.
    if (event?.type === 'focusout' && event.currentTarget === table && table.contains((event as FocusEvent).relatedTarget as Node))
      return;

    const host = (table.getRootNode() as Document | ShadowRoot).activeElement;

    if (marked !== host) marked?.classList.remove('nat-focus-visible');

    marked = host;

    const inner = host instanceof HTMLElement ? innermostFocus(host, mark) : host;
    const isVisible = inner?.matches(':focus-visible') ?? false;

    host?.classList.toggle('nat-focus-visible', inner !== host && isVisible);

    table.classList.toggle('nat-focus-visible', isVisible && table.contains(host));
  };

  // A key press can make the focus of an earlier click visible.
  for (const type of ['focusin', 'focusout', 'keydown', 'keyup']) table.addEventListener(type, mark, true);

  // A table from the server can have focus before this runs.
  if (table.contains(table.ownerDocument.activeElement)) mark();
};
