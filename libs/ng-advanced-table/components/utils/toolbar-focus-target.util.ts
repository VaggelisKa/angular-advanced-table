/**
 * `@angular/aria` focuses a toolbar widget by calling `element.focus()` on the element carrying the
 * directive, so a wrapper component would otherwise take focus on a non-interactive shell.
 */

/**
 * An **open** shadow root is searched before light DOM. A closed shadow root is unreachable and
 * yields `null`.
 */
export const resolveNatToolbarFocusTarget = (host: HTMLElement, selector: string): HTMLElement | null => {
  const trimmed = selector.trim();

  if (!trimmed) return null;

  // `querySelector` throws on a malformed selector. That is a consumer typo, not a reason to tear
  // down the whole toolbar.
  try {
    return host.shadowRoot?.querySelector<HTMLElement>(trimmed) ?? host.querySelector<HTMLElement>(trimmed);
  } catch {
    return null;
  }
};

/**
 * Elements that take focus on their own. A `natToolbarItem` sitting on one of
 * these *is* the control, so nothing inside it is ever nominated implicitly.
 */
const NAT_TOOLBAR_INTRINSIC_CONTROL_SELECTOR =
  'button, input, select, textarea, a[href], area[href], summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"])';

/**
 * `[tabindex]` counts regardless of value, because the resolved control is itself pulled to
 * `tabindex="-1"` and must be found again on the next pass.
 */
const NAT_TOOLBAR_FOCUSABLE_DESCENDANT_SELECTOR =
  'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), ' +
  'a[href], area[href], summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

export const isNatToolbarIntrinsicControl = (host: HTMLElement): boolean => host.matches(NAT_TOOLBAR_INTRINSIC_CONTROL_SELECTOR);

/**
 * Checks only attribute-level state. CSS `display: none` would need layout, and the result must be
 * the same in a DOM without layout (unit tests, SSR hydration).
 */
const canCandidateTakeFocus = (candidate: HTMLElement): boolean => {
  if (candidate.matches(':disabled')) return false;

  if (candidate.closest('[inert]') !== null) return false;

  return candidate.closest('[hidden]') === null;
};

const firstFocusableCandidate = (candidates: NodeListOf<HTMLElement> | undefined): HTMLElement | null => {
  if (!candidates) return null;

  for (const candidate of candidates) {
    if (canCandidateTakeFocus(candidate)) return candidate;
  }

  return null;
};

/**
 * Skips candidates that cannot currently take focus, so that a hidden or disabled leading control
 * never strands navigation on the wrapper shell. An intrinsic control resolves to `null`: it is the
 * target already.
 */
export const resolveNatToolbarImplicitFocusTarget = (host: HTMLElement): HTMLElement | null => {
  if (isNatToolbarIntrinsicControl(host)) return null;

  return (
    firstFocusableCandidate(host.shadowRoot?.querySelectorAll<HTMLElement>(NAT_TOOLBAR_FOCUSABLE_DESCENDANT_SELECTOR)) ??
    firstFocusableCandidate(host.querySelectorAll<HTMLElement>(NAT_TOOLBAR_FOCUSABLE_DESCENDANT_SELECTOR))
  );
};

/**
 * A closed root is not exposed on the element at all, so it is detected by elimination: a defined
 * custom element with no reachable `shadowRoot` and no light-DOM children.
 */
export const hasUnreachableShadowRoot = (host: HTMLElement): boolean => {
  if (host.shadowRoot) return false;

  if (!host.tagName.includes('-')) return false;

  const registry = globalThis.customElements;

  // The DOM lib types the registry as always present, but it is absent on the server.
  if (typeof registry === 'undefined') return false;

  return registry.get(host.tagName.toLowerCase()) !== undefined && host.childElementCount === 0;
};

/** Without this the wrapper host and the inner control would both be tab stops. */
export const suppressNatToolbarFocusTargetTabStop = (target: HTMLElement): void => {
  if (target.getAttribute('tabindex') === '-1') return;

  target.setAttribute('tabindex', '-1');
};

/**
 * `previousTabIndex` is `null` when the element carried none. A current value other than `-1` means
 * another owner has taken over the attribute since, and is left untouched.
 */
export const restoreNatToolbarFocusTargetTabStop = (target: HTMLElement, previousTabIndex: string | null): void => {
  if (target.getAttribute('tabindex') !== '-1') return;

  if (previousTabIndex === null) {
    target.removeAttribute('tabindex');
  } else {
    target.setAttribute('tabindex', previousTabIndex);
  }
};
