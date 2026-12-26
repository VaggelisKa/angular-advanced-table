type NativeDisableableElement = HTMLButtonElement | HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export const isNativeDisableableElement = (element: HTMLElement): element is NativeDisableableElement =>
  element instanceof HTMLButtonElement ||
  element instanceof HTMLInputElement ||
  element instanceof HTMLSelectElement ||
  element instanceof HTMLTextAreaElement;

/**
 * Disables a native control and returns a function that puts the state it had
 * back. A value the app writes in between wins over the earlier state, even
 * when it is the value the control already has.
 */
export const disableNativeElement = (element: HTMLElement): (() => void) => {
  if (!isNativeDisableableElement(element)) {
    return () => undefined;
  }

  const wasDisabled = element.disabled;
  let appWroteDisabled = false;
  const observer = new MutationObserver(() => {
    appWroteDisabled = true;
  });

  element.disabled = true;
  observer.observe(element, { attributeFilter: ['disabled'] });

  return () => {
    const hasPendingWrite = observer.takeRecords().length > 0;

    observer.disconnect();

    if (!appWroteDisabled && !hasPendingWrite) {
      element.disabled = wasDisabled;
    }
  };
};
