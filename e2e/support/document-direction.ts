import type { Page } from '@playwright/test';

/**
 * Angular CDK's `Directionality` reads `<html dir>` once, at construction. A `dir` set by a plain
 * init script does not survive, because the HTML parser overwrites the `<html>` attributes when it
 * tokenizes the real opening tag. Re-applying on every parse mutation keeps it.
 */
export const applyDocumentDirection = async (page: Page, direction: 'ltr' | 'rtl'): Promise<void> => {
  await page.addInitScript((dir) => {
    const apply = (): void => {
      document.documentElement.setAttribute('dir', dir);
    };

    // `documentElement` is still null at document-start.
    new MutationObserver(apply).observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', apply);
  }, direction);
};
