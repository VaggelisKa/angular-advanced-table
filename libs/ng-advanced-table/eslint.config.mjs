import { angular, angularTemplate, rxjs, boundaries } from 'lint-suite/eslint';

import baseConfig, { angularOverrides } from '../../eslint.config.base.mjs';

const SHARED_ID = '/data-(column|row)-(id|index)/';
const OWN_PATH = '/^(:scope( > [^ ,]+)+(, )?)+$/';
const ANY_DEPTH = '/[^ >,] +[^ >]/';

// `cell-max-lines` is the exception: it hands `meta.cellMaxLines` to the cell.
const PUBLIC_TOKEN_ON_HOST = {
  selector: 'Property > Literal.key[value=/^\\[style\\.--nat-(table|list)-(?!cell-max-lines\\])/]',
  message:
    'A public token on a host overrides the value a consumer set on an ancestor (#243). Bind a --sys-nat-* token, or put a default in components/theme.css.'
};

const BOUND_DIRECTION_MESSAGE =
  'Hydration writes a bound attribute again, and for `dir` Chromium then styles every cell again. NatMovedFocus writes it without that.';

const BOUND_DIRECTION = { selector: 'BoundAttribute[name="dir"]', message: BOUND_DIRECTION_MESSAGE };

const BOUND_DIRECTION_ON_HOST = {
  selector: 'Property > Literal.key[value=/^\\[(attr\\.)?dir\\]$/]',
  message: BOUND_DIRECTION_MESSAGE
};

const DOCUMENT_FOCUS_MESSAGE = 'In a shadow root this is the host, never the focused element. Use focusedElement().';

const OWNER_DOCUMENT_FOCUS = {
  selector: "MemberExpression[property.name='activeElement'][object.property.name='ownerDocument']",
  message: DOCUMENT_FOCUS_MESSAGE
};

// Focus on the body is lost focus, in a shadow root too.
const DOCUMENT_FOCUS = {
  selector:
    "MemberExpression[property.name='activeElement']:matches([object.name='document'], [object.property.name='document']):not(BinaryExpression:matches([left.property.name='body'], [right.property.name='body']) > *)",
  message: DOCUMENT_FOCUS_MESSAGE
};

const NESTED_TABLE_MATCH = {
  selector: `CallExpression[callee.property.name=/^querySelector(All)?$/] > :matches(${[
    `Literal[value=${SHARED_ID}]:not([value=${OWN_PATH}])`,
    `TemplateLiteral:has(> TemplateElement[value.raw=${SHARED_ID}]):not([quasis.0.value.raw=${OWN_PATH}])`,
    `TemplateLiteral:has(> TemplateElement[value.raw=${SHARED_ID}]):has(> TemplateElement[value.raw=${ANY_DEPTH}])`
  ].join(', ')})`,
  message: 'A cell can hold another table with the same ids (#489). Name each step from the own element: `:scope > … > …`.'
};

// What `showCell` and `showContent` in static-cells.ts write into a copied cell.
const COPIED_BINDINGS = {
  class: ['cell.field.classes', 'cell.isText ? cell.field.classes : cell.field.renderedClasses'],
  'data-column-id': ['cell.field.id'],
  'data-testid': ['cell.field.testId'],
  'aria-colindex': ['cell.field.index + 1'],
  'data-tone': ['cell.tone'],
  natStaticContent: ['content.bind(cell)']
};
const COPIED_ATTRIBUTE = `:matches(${Object.entries(COPIED_BINDINGS)
  .flatMap(([name, sources]) => sources.map((source) => `[name="${name}"][value.source="${source}"]`))
  .join(', ')})`;
const COPIED_TEXT = /^\s*\{\{\s*(cell\.value|cell\.isText \? ` \$\{cell\.value\} ` : ''|rendered)\s*\}\}\s*$/;

const TEXT_CELL = `Template:has(> Element):has(BoundText[value.source=${/\bcell\.value\b/}])`;

const NOT_IN_COPIED_CELL = {
  selector: [
    `BoundAttribute:not(${COPIED_ATTRIBUTE})`,
    `BoundText:not([value.source=${COPIED_TEXT}])`,
    'IfBlockBranch:not([expression.source="!cell.isText"])',
    ':matches(BoundEvent, ForLoopBlock, SwitchBlock, DeferredBlock)'
  ]
    .map((node) => `${TEXT_CELL} ${node}`)
    .join(', '),
  message:
    'Most cells of text are copies, which Angular does not update. Put this on the row or the table, or write it in `showCell` in static-cells.ts with a test in static-cell-copy.spec.ts, and then allow it here.'
};

const NO_TEXT_CELL = {
  selector: `Program:not(:has(${TEXT_CELL}))`,
  message: '`TEXT_CELL` in eslint.config.mjs no longer finds the cells that rows copy, so nothing checks their bindings.'
};

const noTemplateComment = {
  create: (context) => ({
    Program() {
      for (const comment of context.sourceCode.getAllComments()) {
        if (!/^\s*(?:prettier-ignore\s*$|eslint-disable\b)/.test(comment.value)) {
          context.report({
            loc: comment.loc,
            message: 'A comment in a template ships in the package, twice. Put it in the class.'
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
    rules: { 'no-restricted-syntax': ['error', PUBLIC_TOKEN_ON_HOST, BOUND_DIRECTION_ON_HOST, OWNER_DOCUMENT_FOCUS] }
  },
  {
    files: ['**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          checkGlobalObject: true,
          globals: ['requestIdleCallback', 'cancelIdleCallback'].map((name) => ({
            name,
            message:
              'Safari has none. Read it from `globalThis as Partial<typeof globalThis>`, so that the compiler asks what happens there.'
          }))
        }
      ]
    }
  },
  {
    files: ['**/*.ts'],
    ignores: ['**/*.spec.ts', '**/test-helpers/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        PUBLIC_TOKEN_ON_HOST,
        BOUND_DIRECTION_ON_HOST,
        OWNER_DOCUMENT_FOCUS,
        DOCUMENT_FOCUS,
        NESTED_TABLE_MATCH
      ]
    }
  },
  {
    files: ['**/*.html'],
    rules: { 'no-restricted-syntax': ['error', BOUND_DIRECTION] }
  },
  {
    files: ['**/static-table.html', '**/src/table/table.html'],
    rules: { 'no-restricted-syntax': ['error', BOUND_DIRECTION, NOT_IN_COPIED_CELL, NO_TEXT_CELL] }
  },
  {
    files: ['**/*.html'],
    ignores: ['**/*.spec.ts/**', '**/test-helpers/**'],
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
