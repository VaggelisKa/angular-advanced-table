import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

test.use({ viewport: { width: 640, height: 900 } });

const DEFAULT_BUILDER_COLUMN_ORDER = ['name', 'category', 'status', 'owner', 'value'] as const;
const SWAPPED_PINNED_BUILDER_COLUMN_ORDER = ['category', 'name', 'status', 'owner', 'value'] as const;
/** Paces synthetic input to the render loop. */
const nextFrame = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });
  });
};

const boxOf = async (locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> => {
  const box = await locator.boundingBox();

  if (!box) throw new Error('Locator has no bounding box.');

  return box;
};

const geometricColumnOrder = async (grid: Locator): Promise<string[]> =>
  grid.locator('thead th[data-column-id]').evaluateAll((cells) =>
    cells
      .map((cell) => ({ id: cell.getAttribute('data-column-id') ?? '', x: cell.getBoundingClientRect().x }))
      .sort((left, right) => left.x - right.x)
      .map((entry) => entry.id)
  );

const documentColumnOrder = async (grid: Locator): Promise<string[]> =>
  grid.locator('thead th[data-column-id]').evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-column-id') ?? ''));

const pointerReorder = async (page: Page, grid: Locator, columnId: string, targetClientX: number): Promise<void> => {
  const source = grid.locator(`thead th[data-column-id="${columnId}"]`);

  // Raw page.mouse does not auto-scroll, and on Linux CI the header's center sits just past the
  // viewport fold, so the drag would silently never start. Centering also keeps the pointer clear
  // of CDK's window auto-scroll band.
  await source.evaluate((cell) => cell.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await nextFrame(page);

  const box = await boxOf(source);
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  // A first small move triggers CDK's drag start; the frame-paced steps let CDK's sort predicate
  // re-evaluate on each.
  await page.mouse.move(startX - 8, startY);
  await nextFrame(page);

  const steps = 8;

  for (let step = 1; step <= steps; step += 1) {
    await page.mouse.move(startX + ((targetClientX - startX) * step) / steps, startY, { steps: 3 });
    await nextFrame(page);
  }

  // Settle at the target before releasing, so that CDK commits the final slot.
  await page.mouse.move(targetClientX, startY, { steps: 3 });
  await nextFrame(page);
  await nextFrame(page);
  await page.mouse.up();
  await nextFrame(page);
};

/** Targets whatever header owns the pixel under the right border of `cell`. */
const dragResizeEdge = async (page: Page, cell: Locator, deltaX: number): Promise<void> => {
  // Raw page.mouse does not auto-scroll.
  await cell.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await nextFrame(page);

  const box = await boxOf(cell);
  const startX = box.x + box.width - 2;
  const startY = box.y + box.height / 2;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  // The resize handler seeds column sizing on mousedown and needs a frame for that update to settle
  // before it accumulates a delta.
  await nextFrame(page);
  await nextFrame(page);
  await page.mouse.move(startX + deltaX / 2, startY);
  await nextFrame(page);
  await page.mouse.move(startX + deltaX, startY);
  await nextFrame(page);
  await page.mouse.up();
  await nextFrame(page);
};

const configureBuilder = async (page: Page): Promise<Locator> => {
  await page.goto('/examples/builder');

  const grid = page.getByRole('grid', { name: 'Custom configured table preview' });

  await expect(grid).toBeVisible();
  await page.getByTestId('table-builder-feature-withColumnResizing').click();

  const sizingMode = page.getByRole('group', { name: 'Column sizing mode' });
  const fixedSizing = sizingMode.getByRole('button', { name: 'Fixed' });

  await fixedSizing.click();
  await expect(fixedSizing).toHaveAttribute('aria-pressed', 'true');

  await grid.getByTestId('nat-table-header-actions-menu-category').click();
  await page.getByTestId('nat-table-header-pin-left-category').click();
  // Pinning the second column leaves DOM order unchanged. Wait for its offset before checking
  // restored focus, which the menu also sets during dismissal.
  await expect(grid.getByTestId('nat-table-header-category')).toHaveCSS('inset-inline-start', /^[1-9]\d*(?:\.\d+)?px$/);
  await expect(grid.getByTestId('nat-table-header-actions-menu-category')).toBeFocused();
  await expect.poll(async () => documentColumnOrder(grid)).toEqual(DEFAULT_BUILDER_COLUMN_ORDER);

  return grid;
};

test.describe('FEATURE: Pinned column reorder then resize (issue #273)', () => {
  test.describe('GIVEN: two adjacent builder columns are pinned left', () => {
    test.describe('WHEN: they are reordered by pointer drag and the new leftmost column is resized', () => {
      test('THEN: it keeps DOM order and resize targeting aligned after swapping the pinned columns', async ({ page }) => {
        const grid = await configureBuilder(page);
        const categoryCell = grid.locator('thead th[data-column-id="category"]');
        const nameCell = grid.locator('thead th[data-column-id="name"]');

        await test.step('THEN: the pinned columns render in their default left order', async () => {
          await expect.poll(async () => geometricColumnOrder(grid)).toEqual(DEFAULT_BUILDER_COLUMN_ORDER);
        });

        await test.step('THEN: dragging category left of name swaps both DOM and visual order', async () => {
          const nameBoxBefore = await boxOf(nameCell);

          await pointerReorder(page, grid, 'category', nameBoxBefore.x + 4);

          await expect.poll(async () => geometricColumnOrder(grid)).toEqual(SWAPPED_PINNED_BUILDER_COLUMN_ORDER);
          await expect.poll(async () => documentColumnOrder(grid)).toEqual(SWAPPED_PINNED_BUILDER_COLUMN_ORDER);
        });

        await test.step('THEN: resizing category grows it without resizing name', async () => {
          const categoryWidthBefore = (await boxOf(categoryCell)).width;
          const nameWidthBefore = (await boxOf(nameCell)).width;

          await dragResizeEdge(page, categoryCell, 80);

          await expect.poll(async () => (await boxOf(categoryCell)).width).toBeGreaterThan(categoryWidthBefore + 40);
          expect((await boxOf(nameCell)).width).toBeLessThanOrEqual(nameWidthBefore + 2);
        });
      });
    });

    test.describe('WHEN: they are swapped with the keyboard and the new leftmost column is resized', () => {
      test('THEN: it resizes the reordered leftmost column instead of its neighbor', async ({ page }) => {
        const grid = await configureBuilder(page);
        const categoryCell = grid.getByTestId('nat-table-header-category');
        const nameCell = grid.getByTestId('nat-table-header-name');

        await test.step('THEN: the keyboard swap moves category ahead of name', async () => {
          await nameCell.press('ControlOrMeta+Shift+ArrowRight');

          await expect.poll(async () => documentColumnOrder(grid)).toEqual(SWAPPED_PINNED_BUILDER_COLUMN_ORDER);
        });

        await test.step('THEN: resizing category grows it without resizing name', async () => {
          const categoryWidthBefore = (await boxOf(categoryCell)).width;
          const nameWidthBefore = (await boxOf(nameCell)).width;

          await dragResizeEdge(page, categoryCell, 80);

          await expect.poll(async () => (await boxOf(categoryCell)).width).toBeGreaterThan(categoryWidthBefore + 40);
          expect((await boxOf(nameCell)).width).toBeLessThanOrEqual(nameWidthBefore + 2);
        });
      });
    });

    test.describe('WHEN: the leftmost pinned column is resized and the region is scrolled horizontally', () => {
      test('THEN: it shifts the following pinned column and keeps both stuck on horizontal scroll', async ({ page }) => {
        const grid = await configureBuilder(page);
        const region = page.getByTestId('nat-table-region');
        const nameCell = grid.locator('thead th[data-column-id="name"]');
        const categoryCell = grid.locator('thead th[data-column-id="category"]');

        await test.step('THEN: resizing name shifts category right and makes the region scrollable', async () => {
          const categoryXBefore = (await boxOf(categoryCell)).x;

          await dragResizeEdge(page, nameCell, 80);

          await expect.poll(async () => (await boxOf(categoryCell)).x).toBeGreaterThan(categoryXBefore + 60);
          await expect.poll(async () => region.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeGreaterThan(0);
        });

        await test.step('THEN: both pinned columns stay stuck after horizontal scroll', async () => {
          await region.evaluate((element) => {
            element.scrollLeft = Math.min(200, element.scrollWidth - element.clientWidth);
          });
          await nextFrame(page);
          const regionBox = await boxOf(region);
          const nameBox = await boxOf(nameCell);
          const categoryBox = await boxOf(categoryCell);

          expect(Math.abs(nameBox.x - regionBox.x)).toBeLessThanOrEqual(2);
          expect(Math.abs(categoryBox.x - (regionBox.x + nameBox.width))).toBeLessThanOrEqual(2);
        });
      });
    });

    test.describe('WHEN: the pinned group is reordered while the region is scrolled horizontally (issue #288)', () => {
      test('THEN: it swaps the pinned columns despite sticky rects overlapping the scrolled center columns', async ({ page }) => {
        const grid = await configureBuilder(page);
        const region = page.getByTestId('nat-table-region');
        const nameCell = grid.locator('thead th[data-column-id="name"]');

        // A narrow viewport overflows the four columns, so that the center pair can be scrolled
        // deep under the pinned pair, which skews CDK's clientRect-derived drop index (issue #288).
        await page.setViewportSize({ width: 360, height: 900 });
        await nextFrame(page);

        await test.step('THEN: scrolling slides the center columns under the pinned pair', async () => {
          await expect.poll(async () => region.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeGreaterThan(150);
          await region.evaluate((element) => {
            element.scrollLeft = 200;
          });
          await nextFrame(page);
          await expect.poll(async () => region.evaluate((element) => element.scrollLeft)).toBeGreaterThan(150);
        });

        await test.step('THEN: dragging category left of name swaps the pinned order', async () => {
          const nameBoxBefore = await boxOf(nameCell);

          await pointerReorder(page, grid, 'category', nameBoxBefore.x + 4);

          // Not the geometric order: while scrolled, the pinned pair visually overlaps the center
          // columns.
          await expect.poll(async () => documentColumnOrder(grid)).toEqual(SWAPPED_PINNED_BUILDER_COLUMN_ORDER);
        });
      });
    });

    test.describe('WHEN: the pinned pair is swapped and then swapped back', () => {
      test('THEN: it restores the original pinned order on the reverse drag', async ({ page }) => {
        const grid = await configureBuilder(page);
        const nameCell = grid.locator('thead th[data-column-id="name"]');

        await test.step('THEN: dragging category left of name swaps the pinned pair', async () => {
          const nameBox = await boxOf(nameCell);

          await pointerReorder(page, grid, 'category', nameBox.x + 4);
          await expect.poll(async () => documentColumnOrder(grid)).toEqual(SWAPPED_PINNED_BUILDER_COLUMN_ORDER);
        });

        // TanStack's column order never reflects a pinned reorder, so a zone-order lookup that
        // reads it rejects this drag as a no-op.
        await test.step('THEN: dragging category back right of name restores the original order', async () => {
          const nameBox = await boxOf(nameCell);

          await pointerReorder(page, grid, 'category', nameBox.x + nameBox.width - 4);
          await expect.poll(async () => documentColumnOrder(grid)).toEqual(DEFAULT_BUILDER_COLUMN_ORDER);
        });
      });
    });

    test.describe('WHEN: a pinned column drag ends without changing the order while the region is scrolled', () => {
      test('THEN: it keeps the sticky offset so the pinned column does not scroll away', async ({ page }) => {
        const grid = await configureBuilder(page);
        const region = page.getByTestId('nat-table-region');
        const categoryCell = grid.locator('thead th[data-column-id="category"]');

        await page.setViewportSize({ width: 360, height: 900 });
        await nextFrame(page);
        await region.evaluate((element) => {
          element.scrollLeft = 200;
        });
        await nextFrame(page);

        const categoryXBefore = (await boxOf(categoryCell)).x;

        // CDK stomps the dragged header's inline `left` during the drag and restores it to '', so
        // without an explicit re-apply the header unsticks and scrolls away with the center
        // columns.
        await pointerReorder(page, grid, 'category', categoryXBefore + (await boxOf(categoryCell)).width / 2);

        await expect.poll(async () => documentColumnOrder(grid)).toEqual(DEFAULT_BUILDER_COLUMN_ORDER);
        await expect.poll(async () => Math.abs((await boxOf(categoryCell)).x - categoryXBefore)).toBeLessThanOrEqual(1);
        await expect.poll(async () => categoryCell.evaluate((cell) => cell.style.insetInlineStart)).not.toBe('');
      });
    });

    test.describe('WHEN: a pinned column resize drag is held while the region scrolls horizontally', () => {
      test('THEN: the resize guide stays glued to the sticky pinned edge instead of drifting (issue #289)', async ({ page }) => {
        const grid = await configureBuilder(page);
        const region = page.getByTestId('nat-table-region');
        const nameCell = grid.locator('thead th[data-column-id="name"]');
        const guide = page.locator('.column-resize-guide');

        // A pinned (sticky) edge is region-fixed, so this must not move when only the scroll offset
        // changes mid-drag.
        const guideRegionX = async (): Promise<number> => (await boxOf(guide)).x - (await boxOf(region)).x;

        await test.step('GIVEN: growing the pinned name column makes the region horizontally scrollable', async () => {
          await dragResizeEdge(page, nameCell, 120);
          await expect.poll(async () => region.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeGreaterThan(50);
        });

        const startBox = await boxOf(nameCell);
        const startX = startBox.x + startBox.width - 2;
        const startY = startBox.y + startBox.height / 2;

        await page.mouse.move(startX, startY);
        await page.mouse.down();
        await nextFrame(page);
        await nextFrame(page);
        await page.mouse.move(startX + 10, startY);
        await nextFrame(page);

        await expect(guide).toBeVisible();
        const guideXBefore = await guideRegionX();

        // Without moving the pointer, the drift trigger from #289.
        await region.evaluate((element) => {
          element.scrollLeft = Math.min(150, element.scrollWidth - element.clientWidth);
        });
        await nextFrame(page);
        await nextFrame(page);

        const guideXAfter = await guideRegionX();

        expect(Math.abs(guideXAfter - guideXBefore)).toBeLessThanOrEqual(2);

        await page.mouse.up();
        await nextFrame(page);
      });
    });

    test.describe('WHEN: a pinned column is resized far past the viewport in fixed mode', () => {
      test('THEN: the pinned columns stay within the viewport instead of pushing the next pin off-screen', async ({ page }) => {
        const grid = await configureBuilder(page);
        const region = page.getByTestId('nat-table-region');
        const nameCell = grid.locator('thead th[data-column-id="name"]');
        const categoryCell = grid.locator('thead th[data-column-id="category"]');

        // Far wider than the viewport, so that category's sticky offset could exceed it and hide
        // the column (issue #289).
        await dragResizeEdge(page, nameCell, 1400);
        await nextFrame(page);

        const regionBox = await boxOf(region);
        const clientWidth = await region.evaluate((element) => element.clientWidth);
        const nameBox = await boxOf(nameCell);
        const categoryBox = await boxOf(categoryCell);

        // The following pinned column stays visible in the viewport without scrolling.
        expect(categoryBox.x - regionBox.x).toBeLessThan(clientWidth);
        // Both pinned widths fit within the viewport — no oversized pinned column, no empty gap.
        expect(nameBox.width + categoryBox.width).toBeLessThanOrEqual(clientWidth + 2);
        // category still sits flush against name's right edge (pins stay contiguous).
        expect(Math.abs(categoryBox.x - (regionBox.x + nameBox.width))).toBeLessThanOrEqual(2);

        // The pinned block must leave a scrollable strip so the non-pinned columns stay reachable —
        // pins covering the whole viewport would hide them behind the sticky cells forever.
        const pinnedRight = categoryBox.x - regionBox.x + categoryBox.width;

        expect(clientWidth - pinnedRight).toBeGreaterThan(20);

        // Scrolling to the end brings a non-pinned column fully into that strip, clear of the pins.
        await region.evaluate((element) => {
          element.scrollLeft = element.scrollWidth - element.clientWidth;
        });
        await nextFrame(page);

        const valueBox = await boxOf(grid.locator('thead th[data-column-id="value"]'));
        const valueLeft = valueBox.x - (await boxOf(region)).x;

        expect(valueLeft).toBeGreaterThanOrEqual(pinnedRight - 2);
        expect(valueLeft + valueBox.width).toBeLessThanOrEqual(clientWidth + 2);
      });
    });
  });
});
