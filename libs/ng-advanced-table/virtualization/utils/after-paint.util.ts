import type { NgZone } from '@angular/core';

/**
 * Runs `callback` once the browser has painted, or right away while the page is
 * hidden, because a hidden page has no frames. Returns a function that cancels it.
 */
export const runAfterPaint = (document: Document, zone: NgZone, callback: () => void): (() => void) =>
  // Waiting is no work for the app, but what it draws has to belong to its zone.
  zone.runOutsideAngular(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;

    // The browser paints between the frame and the timer.
    const wait = (): void => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      timer = setTimeout(() => {
        document.removeEventListener('visibilitychange', wait);
        zone.run(callback);
      });
    };

    if (document.hidden) wait();
    else {
      frame = requestAnimationFrame(wait);
      document.addEventListener('visibilitychange', wait);
    }

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wait);
    };
  });
