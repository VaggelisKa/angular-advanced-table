import { afterRenderEffect, effect } from '@angular/core';
import type { ElementRef, Signal } from '@angular/core';

type PagerButton = Signal<ElementRef<HTMLButtonElement> | undefined>;

/**
 * Reaching the first or last page disables a pager button, and a disabled
 * button drops focus to `<body>`. When the button that a render disables held
 * focus, hand it to its sibling, so keyboard users stay in the pager. This
 * follows the rendered page rather than the click, because an app that
 * controls the page may accept it much later. `trackBoundaries` reads the
 * signals that disable the buttons. Must be called in the injection
 * context. Shared by `NatTablePager` and `NatTablePagination`.
 */
export const keepNatPagerFocusOnBoundary = (
  previousButton: PagerButton,
  nextButton: PagerButton,
  trackBoundaries: () => unknown
): void => {
  let focusedBeforeRender: Element | null = null;

  // An effect runs before the buttons update, so it still sees the focused one enabled.
  effect(() => {
    trackBoundaries();
    focusedBeforeRender = previousButton()?.nativeElement.ownerDocument.activeElement ?? null;
  });

  afterRenderEffect({
    write: () => {
      trackBoundaries();

      const previous = previousButton()?.nativeElement;
      const next = nextButton()?.nativeElement;

      if (!previous || !next) {
        return;
      }

      const { activeElement, body } = previous.ownerDocument;
      const [source, sibling] = focusedBeforeRender === previous ? [previous, next] : [next, previous];
      const focusLost = activeElement === source || activeElement === null || activeElement === body;

      if (focusedBeforeRender === source && focusLost && source.disabled && !sibling.disabled) {
        // The page can arrive after the user has scrolled away, so stay where they are now.
        sibling.focus({ preventScroll: true });
      }
    }
  });
};
