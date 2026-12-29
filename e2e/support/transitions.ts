import type { Locator } from '@playwright/test';

export async function waitForTransitions(root: Locator): Promise<void> {
  await root.evaluate(async (element) => {
    const animations = element.getAnimations({ subtree: true });

    await Promise.all(animations.map(async (animation) => animation.finished.catch(() => undefined)));
  });
}
