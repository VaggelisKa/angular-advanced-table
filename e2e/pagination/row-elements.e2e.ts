import { expect, test } from '@playwright/test';
import type { JSHandle, Locator, Page } from '@playwright/test';

import { loadDocsExamplePreview } from '../support/docs-example';

const rowsOf = (page: Page): Locator => page.getByTestId('pagination-client').getByTestId('nat-table-row');

const keepRows = async (page: Page): Promise<JSHandle<Element[]>> =>
  rowsOf(page)
    .first()
    .evaluateHandle((row) => [...(row.parentElement?.children ?? [])]);

const goToNextPage = async (page: Page): Promise<void> => {
  const first = rowsOf(page).first();
  const id = await first.getAttribute('data-row-id');

  await page.getByTestId('pagination-client').getByTestId('nat-table-pagination-next').click();
  await expect(first).not.toHaveAttribute('data-row-id', id ?? '');
};

const areConnected = async (rows: JSHandle<Element[]>): Promise<boolean[]> =>
  rows.evaluate((elements) => elements.map(({ isConnected }) => isConnected));

/** The unit tests run without styles and animations. */
test.describe('FEATURE: The rows of the next page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/docs/pagination');
    await loadDocsExamplePreview(page, 'pagination', 'Client and manual pagination');
    await expect(rowsOf(page)).toHaveCount(3);
  });

  test.describe('GIVEN: a script that highlights a row with an animation', () => {
    test('WHEN: the next page comes, THEN: the highlight leaves with its row', async ({ page }) => {
      const kept = await keepRows(page);

      await rowsOf(page)
        .nth(1)
        .evaluate((row) => row.animate({ opacity: [0, 1] }, 60_000));
      await goToNextPage(page);

      expect(await areConnected(kept)).toStrictEqual([true, false, true]);
      expect(await rowsOf(page).evaluateAll((rows) => rows.map((row) => row.getAnimations().length))).toStrictEqual([0, 0, 0]);
    });
  });

  test.describe('GIVEN: rows that come in with a CSS animation', () => {
    test('WHEN: the next page comes, THEN: every record gets a new row that plays it', async ({ page }) => {
      await page.addStyleTag({
        content: '@keyframes enter { from { opacity: 0 } } [data-row-id] { animation: enter 60s; }'
      });
      await expect
        .poll(async () => rowsOf(page).evaluateAll((rows) => rows.map((row) => row.getAnimations().length)))
        .toStrictEqual([1, 1, 1]);

      const kept = await keepRows(page);

      await goToNextPage(page);

      expect(await areConnected(kept)).toStrictEqual([false, false, false]);
      expect(await rowsOf(page).evaluateAll((rows) => rows.map((row) => row.getAnimations().length))).toStrictEqual([1, 1, 1]);
    });
  });

  // The table cannot see observers. They report an element when they start to observe it.
  for (const kind of ['ResizeObserver', 'IntersectionObserver'] as const) {
    test.describe(`GIVEN: a script that observes every row with one ${kind}`, () => {
      for (const { does, isRestarted, reported } of [
        { does: 'also observes the next page', isRestarted: false, reported: 0 },
        { does: 'starts over on the next page', isRestarted: true, reported: 3 }
      ]) {
        test(`WHEN: it ${does}, THEN: it hears about ${reported} of the new records`, async ({ page }) => {
          const script = await rowsOf(page)
            .first()
            .evaluateHandle((row, name) => {
              const body = row.parentElement as Element;
              const heard = { ids: [] as (string | null)[], finish: (): void => undefined };
              const observer = new globalThis[name]((entries: readonly { target: Element }[]) => {
                heard.ids.push(
                  ...entries.filter(({ target }) => target !== body).map(({ target }) => target.getAttribute('data-row-id'))
                );

                if (entries.some(({ target }) => target === body)) heard.finish();
              });

              return { heard, observer, body };
            }, kind);
          const observeRows = async (): Promise<(string | null)[]> =>
            script.evaluate(async ({ heard, observer, body }, restarts) => {
              if (restarts) observer.disconnect();

              for (const row of body.children) observer.observe(row);

              // Reported together with the rows, so nothing else comes after it.
              await new Promise<void>((resolve) => {
                heard.finish = resolve;
                observer.unobserve(body);
                observer.observe(body);
              });

              return heard.ids.splice(0);
            }, isRestarted);

          expect(await observeRows()).toHaveLength(3);

          await goToNextPage(page);

          const shown = await rowsOf(page).evaluateAll((rows) => rows.map((row) => row.getAttribute('data-row-id')));

          expect(await observeRows()).toStrictEqual(shown.slice(0, reported));
        });
      }
    });
  }

  // The table cannot find out that a page has such a style.
  test.describe('GIVEN: rows that come in with `@starting-style`', () => {
    test('WHEN: the next page comes, THEN: only rows without an earlier element fade in', async ({ page }) => {
      await page.addStyleTag({
        content: '[data-row-id] { opacity: 1; transition: opacity 60s; @starting-style { opacity: 0; } }'
      });

      const kept = await keepRows(page);
      const fading = async (): Promise<number[]> => rowsOf(page).evaluateAll((rows) => rows.map((row) => row.getAnimations().length));

      await rowsOf(page)
        .nth(1)
        .evaluate((row) => row.classList.add('flash'));
      await goToNextPage(page);

      expect(await areConnected(kept)).toStrictEqual([true, false, true]);
      expect(await fading()).toStrictEqual([0, 1, 0]);
    });
  });
});
