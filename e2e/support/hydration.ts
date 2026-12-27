import type { Page } from '@playwright/test';

/**
 * Hydration regenerates component-generated DOM ids and replays event bindings late. Angular strips
 * its `ngh`/`jsaction` markers once that is done.
 */
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => !document.querySelector('[ngh], [jsaction]'));
}
