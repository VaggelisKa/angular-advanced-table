import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { waitForHydration } from '../support/hydration';

test.describe('FEATURE: Quick start', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/docs/quick-start');
    await waitForHydration(page);
  });

  test.describe('GIVEN: a developer installing the library', () => {
    test.describe('WHEN: switching package managers and copying the command', () => {
      test('THEN: it copies only the active command and resets the previous confirmation', async ({ page, context }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        const copy = page.getByTestId('install-copy');

        for (const [manager, name, command, flag] of [
          ['npm', 'npm', 'npm install', '--save-exact'],
          ['yarn', 'Yarn', 'yarn add', '--exact'],
          ['pnpm', 'pnpm', 'pnpm add', '--save-exact']
        ]) {
          await test.step(`THEN: it copies the ${manager} command`, async () => {
            const option = page.getByTestId(`install-${manager}`);
            const target = `${name} install command`;
            const expected = `${command} ng-advanced-table @angular/aria@22 @angular/cdk@22 ${flag}`;

            await option.press('Enter');
            await expect(option).toHaveAttribute('aria-pressed', 'true');
            await expect(copy).toHaveAccessibleName(`Copy ${target}`);
            await expect(page.getByTestId('install-command')).toHaveText(expected);
            await copy.press('Space');
            await expect(copy).toHaveAccessibleName(`Copied ${target}`);
            expect(await page.evaluate(async () => navigator.clipboard.readText())).toBe(expected);
          });
        }
      });
    });
  });

  test.describe('GIVEN: a developer applying the stock theme', () => {
    test.describe('WHEN: copying the stylesheet import from First table', () => {
      test('THEN: it names the global stylesheet and copies a CSS import', async ({ page, context }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await expect(page.getByTestId('docs-article')).toContainText('src/styles.css');
        const copy = page.getByTestId('docs-copy-first-table-2');

        await copy.press('Enter');
        await expect(copy).toHaveAccessibleName(/^Copied /u);
        expect(await page.evaluate(async () => navigator.clipboard.readText())).toBe(
          "@import 'ng-advanced-table/components/theme.css';"
        );
      });
    });
  });

  test.describe('GIVEN: a reader on a phone', () => {
    test.describe('WHEN: opening the first table and its source', () => {
      test('THEN: it shows the running rows and matching component', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByTestId('docs-toc-first-table').click();
        await expect(page).toHaveURL(/#first-table$/u);
        await expect(page.getByTestId('starter-preview')).toContainText('Apple');
        await expect(page.getByTestId('starter-preview')).toContainText('Microsoft');

        const source = page.getByTestId('starter-source');
        const path = resolve(dirname(test.info().file), '../../apps/showcase/src/app/docs/demos/positions-table/positions-table.ts');

        await expect(source).toBeHidden();
        await page.getByTestId('starter-toggle').press('Enter');
        await expect(source).toBeVisible();
        await expect(page.getByTestId('docs-source-first-table-1')).toHaveText((await readFile(path, 'utf8')).trim());
      });
    });
  });
});
