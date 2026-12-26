import { expect } from '@playwright/test';
import type { Locator } from '@playwright/test';

/**
 * Scrolls a region by `deltaY` with the mouse wheel. The pointer has to be in
 * the region already. Chrome can drop a wheel event on a busy machine, so what
 * is left of the distance is sent again until the region is there.
 */
export const wheelRegion = async (region: Locator, deltaY: number): Promise<void> => {
  const readScrollTop = async (): Promise<number> => region.evaluate((element) => element.scrollTop);
  const target = (await readScrollTop()) + deltaY;

  await expect(async () => {
    await region.page().mouse.wheel(0, target - (await readScrollTop()));
    await expect.poll(readScrollTop, { timeout: 2000 }).toBeCloseTo(target, 0);
  }).toPass();
};
