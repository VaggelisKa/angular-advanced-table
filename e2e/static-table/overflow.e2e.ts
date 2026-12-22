import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';

const regionId = 'nat-table-static-region';
const narrow = { width: 960, height: 800 };
const wide = { width: 1400, height: 800 };

// With macOS keyboard navigation off, WebKit uses Option+Tab to include native buttons.
const tabToButton = (browserName: string): string => (browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');

async function tabIntoTable(page: Page): Promise<Locator> {
  const region = page.getByTestId(regionId);

  await expect(region).toHaveRole('region');
  await expect(region).toHaveAttribute('tabindex', '0');
  await page.getByTestId('before').focus();
  await page.keyboard.press('Tab');
  await expect(region).toBeFocused();
  await expect(region).toHaveCSS('outline-style', 'solid');
  await expect(region).toHaveCSS('outline-width', '2px');

  return region;
}

async function expectTableSkipped(page: Page): Promise<void> {
  const region = page.getByTestId(regionId);

  await expect(region).not.toHaveAttribute('tabindex');
  await expect(region).not.toHaveAttribute('role');
  await expect(region).not.toHaveAttribute('aria-label');
  await page.getByTestId('before').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('after')).toBeFocused();
}

// Native key scrolling can animate. Repeat the key until the scrollport
// reaches its actual edge, independent of browser step size or frame rate.
async function reachEdge(page: Page, region: Locator, key: 'PageDown' | 'ArrowRight'): Promise<void> {
  await expect
    .poll(
      async () => {
        await page.keyboard.press(key);

        return region.evaluate(
          (el, direction) =>
            direction === 'PageDown'
              ? el.scrollHeight - el.clientHeight - el.scrollTop
              : el.scrollWidth - el.clientWidth - el.scrollLeft,
          key
        );
      },
      { intervals: [200] }
    )
    .toBeLessThanOrEqual(1);
}

test.describe('FEATURE: Keyboard scrolling in a native table', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(narrow);
    await page.goto('/?fixture=static-table');
    await expect(page.getByTestId('nat-table-row')).toHaveCount(50);
  });

  for (const count of [50, 100]) {
    test.describe(`GIVEN: a read-only ${count} × 8 table overflowing on both axes`, () => {
      test.describe('WHEN: entering from outside the table and scrolling by keyboard', () => {
        if (count === 100) {
          test.beforeEach(async ({ page }) => {
            await page.getByTestId('large').click();
          });
        }

        test('THEN: both edges and both exits are reachable with no axe violations', async ({ page }) => {
          await expect(page.getByTestId('nat-table-row')).toHaveCount(count);

          const region = await tabIntoTable(page);

          await expect(region).toHaveAccessibleName('Orders');
          await expect(page.getByTestId('nat-table-static')).toHaveRole('table');
          await expectNoAxeViolations(page, `[data-testid="${regionId}"]`);
          await expect(region.evaluate((el) => el.scrollHeight > el.clientHeight && el.scrollWidth > el.clientWidth)).resolves.toBe(
            true
          );
          await reachEdge(page, region, 'PageDown');
          await reachEdge(page, region, 'ArrowRight');
          await expect(region.locator('[data-testid="nat-table-row"]:last-child')).toBeInViewport();
          await expect(page.getByTestId('nat-table-header-field7')).toBeInViewport();
          await expect(region).toBeFocused();
          await page.keyboard.press('Tab');
          await expect(page.getByTestId('after')).toBeFocused();
          await page.keyboard.press('Shift+Tab');
          await expect(region).toBeFocused();
          await page.keyboard.press('Shift+Tab');
          await expect(page.getByTestId('before')).toBeFocused();
        });
      });
    });
  }

  test.describe('GIVEN: a table with changing dimensions', () => {
    test.describe('WHEN: rows and container width change independently', () => {
      test('THEN: either axis enables entry and fitting content removes it', async ({ page }) => {
        await page.getByTestId('small').click();
        await page.setViewportSize(wide);
        await expectTableSkipped(page);
        await page.setViewportSize(narrow);
        await tabIntoTable(page);
        await page.setViewportSize(wide);
        await expectTableSkipped(page);
        await page.getByTestId('large').click();
        await tabIntoTable(page);
        await expectNoAxeViolations(page, `[data-testid="${regionId}"]`);
        await page.getByTestId('small').click();
        await expectTableSkipped(page);
      });
    });

    test.describe('WHEN: a caption and native controls appear', () => {
      test('THEN: the caption names the region and controls keep their own keys and tab order', async ({ page, browserName }) => {
        await page.getByTestId('controls').click();

        const region = await tabIntoTable(page);
        const note = page.getByTestId('note');
        const buttonTab = tabToButton(browserName);

        await expect(region).toHaveAccessibleName('Παραγγελίες');
        await expect(region).not.toHaveAttribute('aria-label');
        await expectNoAxeViolations(page, `[data-testid="${regionId}"]`);
        await page.keyboard.press(buttonTab);
        await expect(page.getByTestId('action')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('edited')).toHaveText('true');
        await page.keyboard.press('Tab');
        await expect(note).toBeFocused();
        await page.keyboard.type('ac');
        await page.keyboard.press('ArrowLeft');
        await page.keyboard.type('b');
        await expect(note).toHaveValue('abc');
        await page.keyboard.press('Tab');
        await expect(page.getByTestId('after')).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(note).toBeFocused();
        await page.keyboard.press(`Shift+${buttonTab}`);
        await expect(page.getByTestId('action')).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(region).toBeFocused();
      });
    });
  });
});
