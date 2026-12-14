import { expect } from '@playwright/test';
import type { Locator } from '@playwright/test';

/**
 * Collapses the caret of a focused text field at a known offset.
 *
 * Home/End do not portably move the caret: Playwright maps editing keys to the
 * host platform's commands, and on macOS End is a no-op inside a single-line
 * input. Tests that depend on the caret position set it explicitly instead.
 */
export const placeCaret = async (field: Locator, position: number | 'end' | 'start'): Promise<void> => {
  const offset = await field.evaluate((element, target) => {
    if (!(element instanceof HTMLInputElement)) throw new Error('placeCaret expects an <input>.');

    const edges: Record<'end' | 'start', number> = { end: element.value.length, start: 0 };
    const index = typeof target === 'number' ? target : edges[target];

    element.setSelectionRange(index, index);

    return index;
  }, position);

  await expect.poll(async () => field.evaluate((element) => (element as HTMLInputElement).selectionStart)).toBe(offset);
};
