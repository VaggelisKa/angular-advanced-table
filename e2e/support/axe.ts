import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { Result } from 'axe-core';

const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] as const;

/** Names the rule and the offending nodes, not just `[] !== [...]`. */
const formatViolations = (violations: readonly Result[]): string =>
  violations
    .map((violation) => {
      const nodes = violation.nodes.map((node) => `    ${node.target.join(' ')}`).join('\n');

      return `[${violation.impact ?? 'unknown'}] ${violation.id}: ${violation.help}\n${nodes}`;
    })
    .join('\n\n');

/** Pass `include` (a CSS selector) to leave out unrelated showcase chrome. */
export async function expectNoAxeViolations(page: Page, include?: string): Promise<void> {
  // Axe reads blended colors during fades. Loading indicators can animate forever.
  await page.evaluate(async () => {
    const animations = document
      .getAnimations()
      .filter((animation) => animation.playState === 'running' && Number.isFinite(animation.effect?.getComputedTiming().endTime));

    await Promise.allSettled(animations.map(async (animation) => animation.finished));
  });

  const builder = new AxeBuilder({ page }).withTags([...WCAG_AA_TAGS]);
  const results = await (include ? builder.include(include) : builder).analyze();

  expect(results.violations, formatViolations(results.violations)).toEqual([]);
}
