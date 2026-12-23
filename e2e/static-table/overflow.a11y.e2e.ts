import { expect, test } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';

const region = '[data-testid="nat-table-static-region"]';

test.describe('FEATURE: Native table scroll region accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 800 });
    await page.goto('/?fixture=static-table');
    await expect(page.getByTestId('nat-table-row')).toHaveCount(50);
    await expect(page.getByTestId('nat-table-static-region')).toHaveAccessibleName('Orders');
  });

  test.describe('GIVEN: a read-only table with eight columns', () => {
    test.describe('WHEN: the table grows from 50 to 100 rows', () => {
      test('THEN: it has no WCAG A/AA violations at either size', async ({ page }) => {
        await test.step('THEN: the initial 50 rows pass axe', async () => {
          await expectNoAxeViolations(page, region);
        });

        await test.step('THEN: the expanded 100 rows pass axe', async () => {
          await page.getByTestId('large').click();
          await expect(page.getByTestId('nat-table-row')).toHaveCount(100);
          await expectNoAxeViolations(page, region);
        });
      });
    });

    test.describe('WHEN: content shrinks to one row and the container widens', () => {
      test('THEN: it has no WCAG A/AA violations with horizontal overflow or when it fits', async ({ page }) => {
        await test.step('THEN: horizontal overflow passes axe', async () => {
          await page.getByTestId('small').click();
          await expect(page.getByTestId('nat-table-row')).toHaveCount(1);
          await expectNoAxeViolations(page, region);
        });

        await test.step('THEN: fitting content passes axe', async () => {
          await page.setViewportSize({ width: 1400, height: 800 });
          await expect(page.getByTestId('nat-table-static-region')).not.toHaveAttribute('tabindex');
          await expectNoAxeViolations(page, region);
        });
      });
    });

    test.describe('WHEN: a surface class changes the overflow tokens', () => {
      test('THEN: it passes axe as scrolling switches off and back on', async ({ page }) => {
        const surface = page.getByTestId('surface');
        const wrapper = page.getByTestId('nat-table-static-region');

        await test.step('THEN: the hidden overflow state passes axe', async () => {
          await surface.evaluate((el) => el.classList.add('no-scroll'));
          await expect(wrapper).not.toHaveAttribute('tabindex');
          await expectNoAxeViolations(page, region);
        });

        await test.step('THEN: the restored scroll region passes axe', async () => {
          await surface.evaluate((el) => el.classList.remove('no-scroll'));
          await expect(wrapper).toHaveAccessibleName('Orders');
          await expectNoAxeViolations(page, region);
        });
      });
    });

    test.describe('WHEN: a caption and controls appear', () => {
      test('THEN: it has no WCAG A/AA violations with a button and input inside', async ({ page }) => {
        await page.getByTestId('controls').click();
        await expect(page.getByTestId('nat-table-static-region')).toHaveAccessibleName('Παραγγελίες');
        await expectNoAxeViolations(page, region);
      });
    });
  });
});
