import type { Browser, Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { loadDocsExamplePreview } from '../support/docs-example';

// Shows about a fifth of the rows.
test.use({ viewport: { width: 1600, height: 500 } });

const RESIZE = 'col-resize';

const cursorOf = async (locator: Locator): Promise<string> => locator.evaluate((element) => getComputedStyle(element).cursor);

const centerOf = async (locator: Locator): Promise<{ x: number; y: number }> => {
  const box = await locator.boundingBox();

  if (!box) throw new Error('Locator has no bounding box.');

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Counts the elements that the browser restyles. */
const countRestyled = async (browser: Browser, page: Page, action: () => Promise<void>): Promise<number> => {
  await browser.startTracing(page, { categories: ['devtools.timeline'] });
  await action();
  await page.evaluate(async () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))));

  const { traceEvents } = JSON.parse((await browser.stopTracing()).toString()) as {
    traceEvents: { name: string; args: { elementCount?: number } }[];
  };

  return traceEvents
    .filter(({ name }) => name === 'UpdateLayoutTree')
    .reduce((total, { args }) => total + (args.elementCount ?? 0), 0);
};

test.describe('FEATURE: Cursor while a column is resized', () => {
  test.describe('GIVEN: a scrolled NatGrid with 100 rows', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/?fixture=scroll-box&renderer=ResizableGrid');

      const region = page.getByTestId('nat-table-region');

      await expect(page.getByTestId('nat-table-row')).toHaveCount(100);
      await region.evaluate((element) => {
        element.scrollTop = element.scrollHeight / 2;
      });
    });

    test.describe('WHEN: the reader drags the resize handle over the rows', () => {
      test('THEN: header and rows show the resize cursor, and cells still get mouse events', async ({ page }) => {
        const handle = page.getByTestId('nat-table-resize-handle-id');
        const header = page.getByTestId('nat-table-header-id');
        const cell = page.getByTestId('nat-table-cell-id').nth(52);
        const start = await centerOf(handle);

        await cell.evaluate((element) => {
          element.addEventListener('mouseenter', () => element.setAttribute('data-entered', ''));
        });
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await expect(page.getByTestId('nat-table-resize-guide')).toBeVisible();

        expect(await cursorOf(header)).toBe(RESIZE);
        expect(await cursorOf(cell)).toBe(RESIZE);

        const target = await centerOf(cell);

        await page.mouse.move(target.x, target.y, { steps: 4 });
        await expect(cell).toHaveAttribute('data-entered', '');

        await page.mouse.up();
        await expect(page.getByTestId('nat-table-resize-guide')).toHaveCount(0);

        expect(await cursorOf(header)).not.toBe(RESIZE);
        expect(await cursorOf(cell)).not.toBe(RESIZE);
        await expect(page.locator('[data-resize-cursor]')).toHaveCount(0);
      });
    });

    test.describe('WHEN: the rows scroll during a drag', () => {
      test('THEN: the rows that come into view show the resize cursor', async ({ page }) => {
        const start = await centerOf(page.getByTestId('nat-table-resize-handle-id'));
        const first = page.getByTestId('nat-table-cell-id').first();

        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await expect(page.getByTestId('nat-table-resize-guide')).toBeVisible();

        expect(await cursorOf(first)).not.toBe(RESIZE);

        await page.getByTestId('nat-table-region').evaluate((element) => {
          element.scrollTop = 0;
        });
        await expect(first).toHaveCSS('cursor', RESIZE);

        await page.mouse.up();
        await expect(first).not.toHaveCSS('cursor', RESIZE);
      });
    });

    test.describe('WHEN: a drag starts and ends', () => {
      test('THEN: the browser does not restyle the rows out of view', async ({ browser, page }) => {
        const start = await centerOf(page.getByTestId('nat-table-resize-handle-id'));
        const elements = await page.getByTestId('nat-table-region').evaluate((element) => element.querySelectorAll('*').length);

        // The first resize of a column also gives its cells a width.
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await expect(page.getByTestId('nat-table-resize-guide')).toBeVisible();
        await page.mouse.up();
        await expect(page.getByTestId('nat-table-resize-guide')).toHaveCount(0);

        const pressed = await countRestyled(browser, page, async () => page.mouse.down());

        await expect(page.getByTestId('nat-table-resize-guide')).toBeVisible();

        const released = await countRestyled(browser, page, async () => page.mouse.up());

        await expect(page.getByTestId('nat-table-resize-guide')).toHaveCount(0);

        expect(pressed).toBeGreaterThan(0);
        expect(pressed).toBeLessThan(elements / 2);
        expect(released).toBeLessThan(elements / 2);
      });
    });
  });

  for (const { change, content, target, display } of [
    {
      change: 'hides the first column',
      content: 'th:first-child, td:first-child { display: none; }',
      target: 'nat-table-cell-name',
      display: 'none'
    },
    {
      change: 'lays out the cells as a grid',
      content: 'table { display: grid; grid-template-columns: repeat(4, 1fr); } thead, tbody, tr { display: contents; }',
      target: 'nat-table-row',
      display: 'contents'
    }
  ]) {
    test.describe(`GIVEN: an app whose CSS ${change}`, () => {
      test.beforeEach(async ({ page }) => {
        await page.goto('/docs/column-layout');
        await loadDocsExamplePreview(page, 'column-resizing', 'Column resizing');
        await page.addStyleTag({ content });
      });

      test.describe('WHEN: the reader drags a resize handle', () => {
        test('THEN: the header and the rows show the resize cursor', async ({ page }) => {
          const table = page.getByRole('grid', { name: 'Column resizing demo table' });
          const handle = table.getByTestId('nat-table-resize-handle-category');

          await expect(table.getByTestId(target).first()).toHaveCSS('display', display);
          await handle.scrollIntoViewIfNeeded();

          const start = await centerOf(handle);

          await page.mouse.move(start.x, start.y);
          await page.mouse.down();
          await expect(page.getByTestId('nat-table-resize-guide')).toBeVisible();

          expect(await cursorOf(table.getByTestId('nat-table-header-category'))).toBe(RESIZE);
          expect(await cursorOf(table.getByTestId('nat-table-cell-category').first())).toBe(RESIZE);

          await page.mouse.up();
        });
      });
    });
  }
});
