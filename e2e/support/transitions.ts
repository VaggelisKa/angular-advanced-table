import type { Locator } from '@playwright/test';

/**
 * An axe contrast scan taken mid-transition reads a blended background against the already-swapped
 * foreground and reports a violation that does not exist.
 */
export async function waitForTransitions(root: Locator): Promise<void> {
  await root.evaluate(async (element) => {
    const animations = element.getAnimations({ subtree: true });

    await Promise.all(animations.map(async (animation) => animation.finished.catch(() => undefined)));
  });
}
