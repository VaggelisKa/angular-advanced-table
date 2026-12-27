import { angular, angularTemplate, rxjs, boundaries } from 'lint-suite/eslint';

import baseConfig, { angularOverrides } from '../../eslint.config.base.mjs';

export default [
  ...baseConfig,
  ...angular,
  ...angularTemplate,
  ...rxjs,
  ...boundaries,
  ...angularOverrides,
  {
    // `cell-max-lines` is the exception: it hands `meta.cellMaxLines` to the cell.
    files: ['**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Property > Literal.key[value=/^\\[style\\.--nat-(table|list)-(?!cell-max-lines\\])/]',
          message:
            'A public token on a host overrides the value a consumer set on an ancestor (#243). Bind a --sys-nat-* token, or put a default in components/theme.css.'
        }
      ]
    }
  },
  {
    files: ['**/src/common/index.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'ExportSpecifier[local.name=/^(NatTableRendered(DataRow|PlaceholderRow|BodyRow|SubHeader|BodyItem)|NatTableBodyRenderPlan|NatTableSubHeaderItems?)$/]',
          message: 'This type is the internal shape that core hands to its own body templates. Keep it out of the public API.'
        }
      ]
    }
  },
  {
    files: ['**/src/static-table/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@angular/aria', '@angular/aria/*', '@angular/cdk/drag-drop'],
              message: 'Apps that only use NatTable must be able to tree-shake the grid and drag code away.'
            }
          ]
        }
      ]
    }
  },
  {
    files: ['**/components/**/*.ts'],
    ignores: ['**/*.spec.ts', '**/table-header-menu/table-header-menu.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '/(table-header-menu|header-menu-labels\\.util)$',
              allowTypeImports: true,
              message: 'Load the column menu with import(), or its code moves back into the bundle of every table.'
            }
          ]
        }
      ]
    }
  },
  {
    // An object spread is not provably side-effect free, so a bundler keeps any dictionary built
    // with one: 45.4 kB of locale code in an English-only app, against 13.8 kB without. Compose
    // from named exports instead; see locale/common/*-list.const.ts.
    files: ['**/locale/common/**/*.const.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ObjectExpression > SpreadElement',
          message:
            'Object spread pins this dictionary into every consumer bundle. Export the parts individually and reference them by name.'
        }
      ]
    }
  }
];
