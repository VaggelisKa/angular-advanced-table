type PrismGlobal = typeof globalThis & {
  Prism?: {
    highlightElement?(element: Element): void;
    highlightAllUnder?(element: Element | Document): void;
  };
};

export const getPrism = (): PrismGlobal['Prism'] => (globalThis as PrismGlobal).Prism;

export const highlightElement = (element: HTMLElement): void => {
  const prism = getPrism();

  if (typeof prism?.highlightElement === 'function') {
    prism.highlightElement(element);
  } else if (typeof prism?.highlightAllUnder === 'function') {
    prism.highlightAllUnder(element.parentElement ?? element);
  }
};

export const highlightWithin = (root: Element | Document): void => {
  const prism = getPrism();

  if (typeof prism?.highlightAllUnder === 'function') {
    prism.highlightAllUnder(root);
  }
};
