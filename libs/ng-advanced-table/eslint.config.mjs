import { angular, angularTemplate, rxjs, boundaries } from 'lint-suite/eslint';

import baseConfig, { angularOverrides } from '../../eslint.config.base.mjs';

const SHARED_ID = '/data-(column|row)-(id|index)/';
const OWN_CHILD = '/^:scope >/';

// `cell-max-lines` is the exception: it hands `meta.cellMaxLines` to the cell.
const PUBLIC_TOKEN_ON_HOST = {
  selector: 'Property > Literal.key[value=/^\\[style\\.--nat-(table|list)-(?!cell-max-lines\\])/]',
  message:
    'A public token on a host overrides the value a consumer set on an ancestor (#243). Bind a --sys-nat-* token, or put a default in components/theme.css.'
};

const NESTED_TABLE_MATCH = {
  selector: `CallExpression[callee.property.name=/^querySelector(All)?$/] > :matches(${[
    `Literal[value=${SHARED_ID}]:not([value=${OWN_CHILD}])`,
    `TemplateLiteral[quasis.0.value.raw=${SHARED_ID}]:not([quasis.0.value.raw=${OWN_CHILD}])`
  ].join(', ')})`,
  message:
    'A cell can hold another table with the same ids (#489). Start at the own element with `:scope > …`, or use queryOwnedNatTableElements.'
};

const noTemplateComment = {
  create: (context) => ({
    Program() {
      for (const comment of context.sourceCode.getAllComments()) {
        if (!/^\s*(?:prettier-ignore|eslint-)/.test(comment.value)) {
          context.report({
            loc: comment.loc,
            message: 'A comment in a template ships in the package. Put it in the class, next to what the template reads.'
          });
        }
      }
    }
  })
};

export default [
  ...baseConfig,
  ...angular,
  ...angularTemplate,
  ...rxjs,
  ...boundaries,
  ...angularOverrides,
  {
    // One table or list; partials would fragment it.
    files: ['**/static-table.html', '**/src/table/table.html', '**/src/list/list.html'],
    rules: { 'max-lines': 'off' }
  },
  {
    files: ['**/*.ts'],
    rules: { 'no-restricted-syntax': ['error', PUBLIC_TOKEN_ON_HOST] }
  },
  {
    files: ['**/*.ts'],
    ignores: ['**/*.spec.ts', '**/test-helpers/**'],
    rules: { 'no-restricted-syntax': ['error', PUBLIC_TOKEN_ON_HOST, NESTED_TABLE_MATCH] }
  },
  {
    files: ['**/src/**/*.html'],
    plugins: { nat: { rules: { 'no-template-comment': noTemplateComment } } },
    rules: { 'nat/no-template-comment': 'error' }
  },
  {
    files: ['**/src/index.ts', '**/src/*/index.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'ExportSpecifier[local.name=/^(NatTableRendered(DataRow|PlaceholderRow|BodyRow|SubHeader|BodyItem)|NatTableBodyRenderPlan|NatTableSubHeaderItems?)$/]',
          message: 'This type is the internal shape that core hands to its own body templates. Keep it out of the public API.'
        },
        {
          selector: 'ExportAllDeclaration[source.value=/(row-render-strategy|sub-header)\\.type$/]',
          message: 'This file also holds internal types. Export the public ones by name.'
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
