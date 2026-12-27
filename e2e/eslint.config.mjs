import baseConfig from '../eslint.config.base.mjs';

export default [
  ...baseConfig,
  {
    // `expectNoAxeViolations` (e2e/support/axe.ts) wraps the axe-core assertion.
    files: ['**/*.e2e.ts'],
    rules: {
      'playwright/expect-expect': ['warn', { assertFunctionNames: ['expect', 'expectNoAxeViolations'] }]
    }
  }
];
