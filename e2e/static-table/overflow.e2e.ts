import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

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
  await expect(region).not.toHaveAttribute('aria-labelledby');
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

        test('THEN: it reaches both edges and exits in either direction', async ({ page }) => {
          const region = await test.step('THEN: Tab focuses the named scroll region around the native table', async () => {
            await expect(page.getByTestId('nat-table-row')).toHaveCount(count);

            const wrapper = await tabIntoTable(page);

            await expect(wrapper).toHaveAccessibleName('Orders');
            await expect(page.getByTestId('nat-table-static')).toHaveRole('table');
            await expect(wrapper.evaluate((el) => el.scrollHeight > el.clientHeight && el.scrollWidth > el.clientWidth)).resolves.toBe(
              true
            );

            return wrapper;
          });

          await test.step('THEN: Page Down and Arrow Right reveal the last row and column', async () => {
            await reachEdge(page, region, 'PageDown');
            await reachEdge(page, region, 'ArrowRight');
            await expect(region.getByTestId('nat-table-row').last()).toBeInViewport();
            await expect(page.getByTestId('nat-table-header-field7')).toBeInViewport();
            await expect(region).toBeFocused();
          });

          await test.step('THEN: Tab exits forward and Shift+Tab returns and exits backward', async () => {
            await page.keyboard.press('Tab');
            await expect(page.getByTestId('after')).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(region).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(page.getByTestId('before')).toBeFocused();
          });
        });
      });
    });
  }

  test.describe('GIVEN: a table whose scrolling can change', () => {
    test.describe('WHEN: rows and container width change independently', () => {
      test('THEN: it enters the tab order only while at least one axis overflows', async ({ page }) => {
        await test.step('THEN: the wide layout skips a short table', async () => {
          await page.getByTestId('small').click();
          await expect(page.getByTestId('nat-table-row')).toHaveCount(1);
          await page.setViewportSize(wide);
          await expectTableSkipped(page);
        });

        await test.step('THEN: narrowing the container adds a tab stop until it widens again', async () => {
          await page.setViewportSize(narrow);
          const region = await tabIntoTable(page);

          await page.setViewportSize(wide);
          await expect(region).toHaveAttribute('tabindex', '-1');
          await expect(region).toBeFocused();
          await expect(region).not.toHaveAttribute('role');
          await page.keyboard.press('Shift+Tab');
          await expect(page.getByTestId('before')).toBeFocused();
          await expectTableSkipped(page);
        });

        await test.step('THEN: adding rows restores keyboard access until the rows fit again', async () => {
          await page.getByTestId('large').click();
          await expect(page.getByTestId('nat-table-row')).toHaveCount(100);
          await tabIntoTable(page);
          await page.getByTestId('small').click();
          await expectTableSkipped(page);
        });
      });
    });

    test.describe('WHEN: only the overflow tokens change', () => {
      test('THEN: it updates the tab order without resizing or losing focus', async ({ page }) => {
        const surface = page.getByTestId('surface');

        // WebKit keeps existing scrollbar gutters until scrolling is enabled again.
        await surface.evaluate((el) => el.classList.add('no-scroll'));
        await expect(page.getByTestId(regionId)).not.toHaveAttribute('tabindex');
        await page.addStyleTag({ content: '[data-testid="nat-table-static-region"] { scrollbar-width: none; }' });
        await surface.evaluate((el) => el.classList.remove('no-scroll'));
        const region = await tabIntoTable(page);
        const size = async (): Promise<number[]> => region.evaluate((el) => [el.clientWidth, el.clientHeight]);
        const initial = await size();

        await test.step('THEN: a surface class disables scrolling and keeps current focus', async () => {
          await surface.evaluate((el) => el.classList.add('no-scroll'));
          await expect(region).toHaveCSS('overflow-x', 'hidden');
          await expect(region).toHaveAttribute('tabindex', '-1');
          await expect(region).not.toHaveAttribute('role');
          await expect(region).not.toHaveAttribute('aria-label');
          await expect(region).toBeFocused();
          expect(await size()).toEqual(initial);
        });

        await test.step('THEN: removing the class restores the named tab stop before blur', async () => {
          await surface.evaluate((el) => el.classList.remove('no-scroll'));
          await expect(region).toHaveAttribute('tabindex', '0');
          await expect(region).toHaveAccessibleName('Orders');
          await expect(region).toBeFocused();
          await page.keyboard.press('Shift+Tab');
          await expect(page.getByTestId('before')).toBeFocused();
        });

        await test.step('THEN: an inherited document theme can disable and restore the focused region', async () => {
          const root = page.getByTestId('document-root');

          await page.addStyleTag({
            content: '[data-theme="fixed"] { --nat-table-region-overflow-x: clip; --nat-table-region-overflow-y: clip; }'
          });
          await tabIntoTable(page);
          await root.evaluate((el) => el.setAttribute('data-theme', 'fixed'));
          await expect(region).toHaveCSS('overflow-x', 'clip');
          await expect(region).toHaveAttribute('tabindex', '-1');
          await expect(region).not.toHaveAttribute('role');
          await expect(region).not.toHaveAttribute('aria-label');
          await expect(region).toBeFocused();
          expect(await size()).toEqual(initial);
          await root.evaluate((el) => el.removeAttribute('data-theme'));
          await expect(region).toHaveAttribute('tabindex', '0');
          await expect(region).toHaveAccessibleName('Orders');
          await expect(region).toBeFocused();
          await page.keyboard.press('Shift+Tab');
          await expect(page.getByTestId('before')).toBeFocused();
        });

        await test.step('THEN: a class on the outer wrapper changes keyboard access without resizing', async () => {
          const wrapper = page.getByTestId('container');

          await wrapper.evaluate((el) => el.classList.add('no-scroll'));
          await expectTableSkipped(page);
          expect(await size()).toEqual(initial);
          await wrapper.evaluate((el) => el.classList.remove('no-scroll'));
          await expect(region).toHaveAttribute('tabindex', '0');
          await expect(region).toHaveAccessibleName('Orders');
        });

        for (const owner of ['app', 'host', regionId]) {
          await test.step(`THEN: changing the axes on ${owner} skips the wrapper only while both are clipped`, async () => {
            const target = page.getByTestId(owner);

            await target.evaluate((el) => {
              el.style.setProperty('--nat-table-region-overflow-x', 'clip');
              el.style.setProperty('--nat-table-region-overflow-y', 'clip');
            });
            await expectTableSkipped(page);
            expect(await size()).toEqual(initial);
            await target.evaluate((el) => el.style.setProperty('--nat-table-region-overflow-y', 'auto'));
            await expect(region).toHaveAttribute('tabindex', '0');
            await expect(region).toHaveAccessibleName('Orders');
            await expect(page.getByTestId('after')).toBeFocused();
            await target.evaluate((el) => el.style.setProperty('--nat-table-region-overflow-x', 'auto'));
          });
        }
      });
    });

    test.describe('WHEN: a caption and native controls appear', () => {
      test('THEN: it uses the caption and preserves native control keys and tab order', async ({ page, browserName }) => {
        await page.getByTestId('controls').click();

        const region = await tabIntoTable(page);
        const note = page.getByTestId('note');
        const buttonTab = tabToButton(browserName);

        await test.step('THEN: the caption replaces the label and Enter activates the button', async () => {
          await expect(region).toHaveAccessibleName('Παραγγελίες');
          await expect(region).not.toHaveAttribute('aria-label');
          await expect(region).toHaveAttribute('aria-labelledby');
          await page.keyboard.press(buttonTab);
          await expect(page.getByTestId('action')).toBeFocused();
          await page.keyboard.press('Enter');
          await expect(page.getByTestId('edited')).toHaveText('true');
        });

        await test.step('THEN: Arrow Left moves the text cursor within the input', async () => {
          await page.keyboard.press('Tab');
          await expect(note).toBeFocused();
          await page.keyboard.type('ac');
          await page.keyboard.press('ArrowLeft');
          await page.keyboard.type('b');
          await expect(note).toHaveValue('abc');
        });

        await test.step('THEN: fitting and restoring the wrapper leaves focus and announcements alone', async () => {
          const live = page.getByTestId('nat-table-live-region');
          const message = await live.innerText();

          await page.setViewportSize(wide);
          await region.evaluate((el) => el.style.setProperty('max-height', 'none'));
          await expect(region).not.toHaveAttribute('tabindex');
          await expect(region).not.toHaveAttribute('role');
          await expect(region).not.toHaveAttribute('aria-labelledby');
          await expect(note).toBeFocused();
          await expect(live).toHaveText(message);
          await region.evaluate((el) => el.style.removeProperty('max-height'));
          await page.setViewportSize(narrow);
          await expect(region).toHaveAccessibleName('Παραγγελίες');
          await expect(note).toBeFocused();
          await expect(live).toHaveText(message);
        });

        await test.step('THEN: Tab leaves the table and reverse navigation visits the controls in order', async () => {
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
});
