import { test } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';
import { waitForHydration } from '../support/hydration';

test.describe('FEATURE: Quick start accessibility', () => {
  test.describe('GIVEN: the first table example', () => {
    test.describe('WHEN: a keyboard user expands the component code', () => {
      test('THEN: it has no WCAG A/AA violations', async ({ page }) => {
        await page.goto('/docs/quick-start');
        await waitForHydration(page);
        await page.getByTestId('starter-toggle').press('Space');
        await expectNoAxeViolations(page);
      });
    });
  });
});
