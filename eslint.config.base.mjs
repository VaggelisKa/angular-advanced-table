import { recommended, vitest, playwright } from 'lint-suite/eslint';

export default [
  {
    // Mirrors .gitignore (flat config only auto-ignores node_modules and .git).
    ignores: [
      'dist/**',
      'tmp/**',
      'out-tsc/**',
      'bazel-out/**',
      '.angular/**',
      '.nx/**',
      'coverage/**',
      'test-results/**',
      'public/**',
      '.omc/**',
      '**/*.d.ts',
      '.vscode/**',
      // Not part of any tsconfig project (projectService).
      '**/*.config*.mjs'
    ]
  },
  ...recommended,
  ...vitest,
  ...playwright,
  {
    // Each subpath of `ng-advanced-table` is its own Nx project. `type:public-api` is the
    // build-only wrapper project; the bare `ng-advanced-table` specifier resolves to it as well as
    // to core, so every entry point is allowed to "see" it.
    files: ['**/*.ts', '**/*.js'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?js$'],
          depConstraints: [
            { sourceTag: 'type:app', onlyDependOnLibsWithTags: ['*'] },
            { sourceTag: 'type:e2e', onlyDependOnLibsWithTags: ['type:app'] },
            { sourceTag: 'type:public-api', onlyDependOnLibsWithTags: ['*'] },
            {
              sourceTag: 'type:components',
              onlyDependOnLibsWithTags: ['type:core', 'type:locale', 'type:public-api']
            },
            {
              sourceTag: 'type:core',
              onlyDependOnLibsWithTags: ['type:locale', 'type:public-api']
            },
            {
              sourceTag: 'type:render-metrics',
              onlyDependOnLibsWithTags: ['type:core', 'type:locale', 'type:public-api']
            },
            {
              sourceTag: 'type:virtualization',
              onlyDependOnLibsWithTags: ['type:core', 'type:locale', 'type:public-api']
            },
            { sourceTag: 'type:locale', onlyDependOnLibsWithTags: [] }
          ]
        }
      ]
    }
  }
];

// Spread these LAST in each project's config (after `...angular`), so that they win over the
// preset.
// TODO(lint-suite with angular v22 support): drop prefer-on-push override once the v22-compatible
// Angular ruleset lands; tracked alongside the angular-eslint@21/Angular22 gap.
export const angularOverrides = [
  {
    rules: {
      '@angular-eslint/prefer-on-push-component-change-detection': 'off'
    }
  }
];
