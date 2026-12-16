import { expect, test } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';
import { waitForHydration } from '../support/hydration';

test.describe('FEATURE: Documentation control accessibility', () => {
  test.describe('GIVEN: the pagination example on a phone', () => {
    test.describe('WHEN: a keyboard reader follows the heading and wraps the template', () => {
      test('THEN: it names the link and exposes the toggle state without WCAG A/AA violations', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/docs/pagination');
        await waitForHydration(page);
        const link = page.getByTestId('docs-link-docs-example-pagination-title');
        const wrap = page.getByTestId('docs-example-pagination-html-panel-wrap');

        await expect(link).toHaveAccessibleName('Copy link to Client and manual pagination');
        await page.getByTestId('docs-example-pagination-code-tab').press('Enter');
        await expect(wrap).toHaveAccessibleName('Wrap lines in pagination.html');
        await expect(wrap).toHaveAttribute('aria-pressed', 'false');
        await wrap.press('Space');
        await expect(wrap).toHaveAttribute('aria-pressed', 'true');
        await expect(wrap).toBeFocused();
        await expectNoAxeViolations(page, '[data-testid="docs-article"]');
      });
    });
  });
});
