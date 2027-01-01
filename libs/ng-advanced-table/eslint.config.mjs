import { angular, angularTemplate, rxjs, boundaries } from 'lint-suite/eslint';

import baseConfig, { angularOverrides } from '../../eslint.config.base.mjs';

// What `showCell` and `showContent` in static-cells.ts do for a copied cell.
const staticCell = 'Template[attributes.0.name="natStaticCell"]';
const changesOnlyDrawnCells = [
  'BoundEvent',
  'BoundAttribute:not([name=/^(class|data-column-id|data-testid|aria-colindex|data-tone|colSpan|natStaticContent)$/])',
  'TextAttribute[name=/[A-Z]/]:not([name=/^(natStaticCell|natTableCellInteraction|ngGridCell|natGridCellContent)$/])',
  'Element[name=/-/]',
  'PropertyRead[receiver.type="ImplicitReceiver"]:not([name=/^(cell|content|rendered)$/])',
  'PropertyRead[receiver.name="cell"]:not([name=/^(field|isText|tone|value)$/])',
  'IfBlockBranch:not([expression.source="!cell.isText"])',
  ':matches(ForLoopBlock, SwitchBlock, DeferredBlock)'
];

export default [
  ...baseConfig,
  ...angular,
  ...angularTemplate,
  ...rxjs,
  ...boundaries,
  ...angularOverrides,
  {
    // One table or list; partials would fragment it. A comment in a template ships in the package.
    files: ['**/static-table.html', '**/src/table/table.html', '**/src/list/list.html'],
    rules: { 'max-lines': 'off' }
  },
  {
    files: ['**/static-table.html', '**/src/table/table.html'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: changesOnlyDrawnCells.map((node) => `${staticCell} ${node}`).join(', '),
          message:
            'Most text cells are copies, which Angular does not update: they have no listeners, directives or components. Put this on the row or the table, or add it to `showCell` in static-cells.ts with a test in static-cell-copy.spec.ts, and then allow it here.'
        }
      ]
    }
  },
  {
    files: ['**/src/table/table.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '/table-cell-interaction\\.directive$|^@angular/aria/grid$',
              message: 'A copied cell has the attribute of this directive but not the directive. Use NatGridFocus on the table.'
            }
          ]
        }
      ]
    }
  },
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
        },
        {
          selector: "MemberExpression[property.name='activeElement'][object.property.name='ownerDocument']",
          message: 'In a shadow root this is the host, never the focused element. Use focusedElement().'
        }
      ]
    }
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
