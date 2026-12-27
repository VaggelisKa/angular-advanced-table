/** Looks into open shadow roots only. `onMove` hears of focus that moves inside them, which sends no event out. */
export const innermostFocus = (host: HTMLElement, onMove?: () => void): HTMLElement => {
  const root = host.shadowRoot;
  const inner = root?.activeElement;

  if (onMove) for (const type of ['focusin', 'focusout']) root?.addEventListener(type, onMove, true);

  return inner instanceof HTMLElement ? innermostFocus(inner, onMove) : host;
};

/**
 * Browsers do not match `:focus-visible` on the host of a focused control in a shadow root. The
 * styles pair the class with `:focus-within`: in `:has()`, WebKit misses changes of `:focus` on a host.
 */
export const markShadowFocus = (table: HTMLElement): void => {
  let marked: Element | null = null;

  const mark = (): void => {
    const host = (table.getRootNode() as Document | ShadowRoot).activeElement;

    if (marked !== host) marked?.classList.remove('nat-focus-visible');

    marked = host;

    if (!(host instanceof HTMLElement)) return;

    const inner = innermostFocus(host, mark);

    host.classList.toggle('nat-focus-visible', inner !== host && inner.matches(':focus-visible'));
  };

  // A key press can make the focus of an earlier click visible.
  for (const type of ['focusin', 'focusout', 'keyup']) table.addEventListener(type, mark, true);
};
