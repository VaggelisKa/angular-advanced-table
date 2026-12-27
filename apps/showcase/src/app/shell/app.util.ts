/** Only call this in the browser (e.g. from `afterNextRender`): `navigator` is unavailable on the server. */
export const isApplePlatform = (navigator: Navigator | undefined): boolean => {
  if (!navigator) {
    return false;
  }

  return /mac|iphone|ipad|ipod/iu.test(navigator.platform || navigator.userAgent);
};

/**
 * Prefers the click-event target: Safari and Firefox on macOS do not focus buttons on click, so
 * `activeElement` stays `body` there. `body` is never a restore target.
 */
export const resolveDialogOpener = (eventTarget: EventTarget | null | undefined, doc: Document): HTMLElement | null => {
  if (eventTarget instanceof HTMLElement) {
    return eventTarget;
  }

  const activeElement = doc.activeElement;

  return activeElement instanceof HTMLElement && activeElement !== doc.body ? activeElement : null;
};
