import { expect } from '@playwright/test';
import type { Locator } from '@playwright/test';

/**
 * Turns the mouse wheel over a scroll region that the pointer is already in.
 * Chrome sometimes drops the event right after a click on a busy machine, so it
 * is sent again until the region has scrolled.
 */
export const wheelRegion = async (region: Locator, deltaY: number): Promise<void> => {
  const readScrollTop = async (): Promise<number> => region.evaluate((element) => element.scrollTop);
  const scrollTop = await readScrollTop();

  await expect(async () => {
    await region.page().mouse.wheel(0, deltaY);
    await expect.poll(readScrollTop, { timeout: 2000 }).not.toBe(scrollTop);
  }).toPass();
};
