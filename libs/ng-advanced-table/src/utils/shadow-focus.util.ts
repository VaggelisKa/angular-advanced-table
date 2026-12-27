/** Looks into open shadow roots only. */
export const innermostFocus = (host: HTMLElement): HTMLElement => {
  const inner = host.shadowRoot?.activeElement;

  return inner instanceof HTMLElement ? innermostFocus(inner) : host;
};

/**
 * Browsers do not match `:focus-visible` on the host of a focused control in a shadow root. The
 * styles pair the class with `:focus-within`: in `:has()`, WebKit misses changes of `:focus` on a host.
 */
const markVisibleFocus = ({ target }: Event): void => {
  if (!(target instanceof HTMLElement)) return;

  const inner = innermostFocus(target);

  target.classList.toggle('nat-focus-visible', inner !== target && inner.matches(':focus-visible'));
};

/** Focus that moves inside one shadow root sends no `focusin` out of it, so follow the user's input too. */
export const markShadowFocus = (table: HTMLElement): void => {
  for (const type of ['focusin', 'focusout', 'keyup', 'click']) table.addEventListener(type, markVisibleFocus, true);
};
