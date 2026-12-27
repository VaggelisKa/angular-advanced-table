import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/**
 * `test.use({ forcedColors: 'active' })` does not apply in this project's Playwright setup, so
 * assertions would silently run in normal colours. The assertion here fails if the emulation ever
 * stops working.
 */
export async function emulateForcedColors(page: Page): Promise<void> {
  await page.emulateMedia({ forcedColors: 'active' });

  await expect.poll(async () => page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
}

/** Same caveat as {@link emulateForcedColors}. */
export async function emulateReducedMotion(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });

  await expect.poll(async () => page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
}

export async function focusIndicatorOf(
  locator: Locator
): Promise<{ outlineStyle: string; outlineWidthPx: number; boxShadow: string }> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);

    return {
      outlineStyle: style.outlineStyle,
      outlineWidthPx: Number.parseFloat(style.outlineWidth),
      boxShadow: style.boxShadow
    };
  });
}

/**
 * Table cells are usually transparent, so the background is the nearest non-transparent one up the
 * ancestor chain.
 */
export async function paintedColorsOf(locator: Locator): Promise<{ color: string; background: string }> {
  return locator.evaluate((element) => {
    const isTransparent = (value: string): boolean => value === 'transparent' || value === 'rgba(0, 0, 0, 0)';

    let node: Element | null = element;
    let background = getComputedStyle(element).backgroundColor;

    while (node && isTransparent(background)) {
      node = node.parentElement;

      if (node) background = getComputedStyle(node).backgroundColor;
    }

    return { color: getComputedStyle(element).color, background };
  });
}

/** Composites the actual CSS colors, including alpha. */
export async function paintedContrast(locator: Locator, foreground: 'color' | 'outlineColor'): Promise<number> {
  const { background } = await paintedColorsOf(locator);

  return locator.evaluate(
    (element, colors) => {
      const context = document.createElement('canvas').getContext('2d');

      if (!context) throw new Error('Canvas unavailable for color measurement');

      const linear = (channel: number): number => {
        const value = channel / 255;

        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      };
      const paint = (color: string): number => {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;

        return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
      };
      const base = paint(colors.background);
      const ink = paint(getComputedStyle(element)[colors.foreground]);

      return (Math.max(base, ink) + 0.05) / (Math.min(base, ink) + 0.05);
    },
    { background, foreground }
  );
}
