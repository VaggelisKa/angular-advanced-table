/** In a shadow root, the document only knows its host. The DOM on the server has no focus and no `getRootNode`. */
export const focusedElement = (near: Element): Element | null => {
  const { activeElement } = near.ownerDocument;

  return activeElement && (near.getRootNode() as Document | ShadowRoot).activeElement;
};
