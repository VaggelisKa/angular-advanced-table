import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import { waitForHydration } from './hydration';

/**
 * Brings a docs topic example into view and waits for its `@defer (on viewport)`
 * preview to replace the placeholder. Hydration or scroll restoration can move
 * the page after a single scroll, leaving the panel outside the viewport so the
 * deferred block never triggers; scrolling again until the preview renders
 * removes that race.
 */
export async function loadDocsExamplePreview(page: Page, exampleId: string, heading: string): Promise<void> {
  const exampleHeading = page.getByTestId(`docs-example-${exampleId}-title`);
  const previewPanel = page.getByTestId(`docs-example-${exampleId}-preview-panel`);
  const placeholder = page.getByTestId(`docs-example-${exampleId}-preview-placeholder`);

  await waitForHydration(page);
  await expect(async () => {
    await previewPanel.scrollIntoViewIfNeeded();
    await expect(placeholder).toHaveCount(0, { timeout: 2_000 });
  }).toPass();
  await expect(exampleHeading).toHaveText(heading);
  await expect(exampleHeading).toBeVisible();
}
